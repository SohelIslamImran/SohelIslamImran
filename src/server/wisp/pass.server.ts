import { checkProof } from "../../lib/wisp/proof";
import type { WispPassConfig, WispPassGrant } from "../../lib/wisp/protocol";
import { wispPassRequest } from "./schemas.server";
import {
	WISP_CHALLENGE_TTL_SECONDS,
	WISP_PASS_TTL_SECONDS,
	WISP_PROOF_BITS,
} from "./config.server";
import {
	isAllowedOrigin,
	isRateLimited,
	jsonError,
	noStore,
	passRequired,
	visitorKey,
	type WispDependencies,
	type WispEnvironment,
} from "./guard.server";

const encoder = new TextEncoder();
const keys = new Map<string, Promise<CryptoKey>>();

function passKey(secret: string, purpose = "v1"): Promise<CryptoKey> {
	const id = `${purpose}:${secret}`;
	let key = keys.get(id);
	if (!key) {
		key = crypto.subtle
			.importKey("raw", encoder.encode(secret), "HKDF", false, ["deriveKey"])
			.then((base) =>
				crypto.subtle.deriveKey(
					{
						name: "HKDF",
						hash: "SHA-256",
						salt: encoder.encode("wisp-pass"),
						info: encoder.encode(purpose),
					},
					base,
					{ name: "HMAC", hash: "SHA-256", length: 256 },
					false,
					["sign", "verify"],
				),
			);
		keys.set(id, key);
	}
	return key;
}

function toBase64Url(bytes: ArrayBuffer): string {
	let binary = "";
	for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | undefined {
	try {
		const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
		return bytes;
	} catch {
		return undefined;
	}
}

export async function issuePass(secret: string, visitor: string, now: number): Promise<string> {
	const expires = Math.floor(now / 1000) + WISP_PASS_TTL_SECONDS;
	const signature = await crypto.subtle.sign(
		"HMAC",
		await passKey(secret),
		encoder.encode(`${expires}.${visitor}`),
	);
	return `${expires}.${toBase64Url(signature)}`;
}

export async function verifyPass(
	secret: string,
	pass: string | null,
	visitor: string,
	now: number,
): Promise<boolean> {
	if (!pass || pass.length > 128) return false;
	const match = /^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(pass);
	if (!match) return false;
	const expires = Number(match[1]);
	if (expires * 1000 <= now || expires * 1000 > now + WISP_PASS_TTL_SECONDS * 1000 + 60_000) {
		return false;
	}
	const signature = fromBase64Url(match[2]!);
	if (!signature) return false;
	return crypto.subtle.verify(
		"HMAC",
		await passKey(secret),
		signature,
		encoder.encode(`${expires}.${visitor}`),
	);
}

const CHALLENGE_PURPOSE = "challenge-v1";

export async function issueChallenge(
	secret: string,
	visitor: string,
	now: number,
): Promise<string> {
	const expires = Math.floor(now / 1000) + WISP_CHALLENGE_TTL_SECONDS;
	const random = toBase64Url(crypto.getRandomValues(new Uint8Array(12)).buffer);
	const signature = await crypto.subtle.sign(
		"HMAC",
		await passKey(secret, CHALLENGE_PURPOSE),
		encoder.encode(`${expires}.${random}.${visitor}`),
	);
	return `${expires}.${random}.${toBase64Url(signature)}`;
}

export async function verifyChallenge(
	secret: string,
	challenge: string,
	visitor: string,
	now: number,
): Promise<boolean> {
	const match = /^(\d{10})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{43})$/.exec(challenge);
	if (!match) return false;
	const expires = Number(match[1]);
	if (expires * 1000 <= now || expires * 1000 > now + WISP_CHALLENGE_TTL_SECONDS * 1000 + 60_000) {
		return false;
	}
	const signature = fromBase64Url(match[3]!);
	if (!signature) return false;
	return crypto.subtle.verify(
		"HMAC",
		await passKey(secret, CHALLENGE_PURPOSE),
		signature,
		encoder.encode(`${expires}.${match[2]}.${visitor}`),
	);
}

let storedSecret: Promise<string | undefined> | undefined;

export function passSecret(env: WispEnvironment): Promise<string | undefined> {
	if (env.WISP_PASS_SECRET) return Promise.resolve(env.WISP_PASS_SECRET);
	const db = env.DB;
	if (!db) return Promise.resolve(undefined);
	storedSecret ??= (async () => {
		const fresh = toBase64Url(crypto.getRandomValues(new Uint8Array(32)).buffer);
		await db
			.prepare("INSERT OR IGNORE INTO wisp_secret (id, value) VALUES (1, ?)")
			.bind(fresh)
			.run();
		const row = await db
			.prepare("SELECT value FROM wisp_secret WHERE id = 1")
			.first<{ value: string }>();
		return row?.value;
	})().catch(() => {
		storedSecret = undefined;
		return undefined;
	});
	return storedSecret;
}

export function forgetPassSecret() {
	storedSecret = undefined;
}

export async function hasValidPass(
	request: Request,
	env: WispEnvironment,
	header: string,
	now: number,
): Promise<boolean> {
	if (!passRequired(env)) return true;
	const secret = await passSecret(env);
	if (!secret) return false;
	return verifyPass(secret, request.headers.get(header), await visitorKey(request), now);
}

export async function handleWispPass(
	request: Request,
	env: WispEnvironment,
	deps: WispDependencies = {},
): Promise<Response> {
	const required = passRequired(env);
	const now = (deps.now ?? Date.now)();
	if (request.method === "GET") {
		let config: WispPassConfig = { challenge: null, bits: 0 };
		if (required) {
			const secret = await passSecret(env);
			if (!secret) return jsonError(503, "unavailable");
			config = {
				challenge: await issueChallenge(secret, await visitorKey(request), now),
				bits: WISP_PROOF_BITS,
			};
		}
		return Response.json(config, { headers: noStore });
	}
	if (request.method !== "POST") return jsonError(405, "bad_request", { Allow: "GET, POST" });
	if (!isAllowedOrigin(request, env)) return jsonError(403, "forbidden");
	const length = Number(request.headers.get("Content-Length"));
	if (!Number.isFinite(length) || length > 4096) return jsonError(413, "bad_request");
	const key = await visitorKey(request);
	if (await isRateLimited(`pass:${key}`, env.WISP_PASS_LIMITER)) {
		return jsonError(429, "rate_limited");
	}
	let parsed;
	try {
		const text = await request.text();
		if (text.length > 4096) return jsonError(413, "bad_request");
		parsed = wispPassRequest.safeParse(JSON.parse(text));
	} catch {
		return jsonError(400, "bad_request");
	}
	if (!parsed.success) return jsonError(400, "bad_request");

	if (!required) {
		const grant: WispPassGrant = { pass: "development", expiresIn: 3600 };
		return Response.json(grant, { headers: noStore });
	}
	const secret = await passSecret(env);
	if (!secret) return jsonError(503, "unavailable");
	const { challenge, nonce } = parsed.data;
	if (
		!challenge ||
		!nonce ||
		!(await verifyChallenge(secret, challenge, key, now)) ||
		!checkProof(challenge, nonce, WISP_PROOF_BITS)
	) {
		return jsonError(403, "forbidden");
	}
	const grant: WispPassGrant = {
		pass: await issuePass(secret, key, now),
		expiresIn: WISP_PASS_TTL_SECONDS,
	};
	return Response.json(grant, { headers: noStore });
}
