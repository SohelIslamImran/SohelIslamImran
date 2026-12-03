import type { WispPassConfig, WispPassGrant } from "../../lib/wisp/protocol";
import { wispPassRequest } from "./schemas.server";
import { WISP_PASS_TTL_SECONDS } from "./config.server";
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

/**
 * Bot protection. Before Wisp spends any AI allowance, the browser proves it
 * is a person with an invisible Turnstile check (free, unlimited) and gets a
 * signed pass for 30 minutes, bound to the visitor's IP. Turns then carry the
 * pass instead of a Turnstile token each time, so a conversation pays the
 * check once.
 *
 * The pass is `<expiry>.<HMAC>`: the HMAC key is derived from the Turnstile
 * secret (HKDF, separate purpose label), so no extra secret is needed.
 */

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Turnstile's documented always-pass test secret: it reports hostname "example.com" and no action. */
const TEST_SECRET_PREFIX = "1x0000000000000000000000000000000";
const ACTION = "wisp";
const encoder = new TextEncoder();
const keys = new Map<string, Promise<CryptoKey>>();

function passKey(secret: string): Promise<CryptoKey> {
	let key = keys.get(secret);
	if (!key) {
		key = crypto.subtle
			.importKey("raw", encoder.encode(secret), "HKDF", false, ["deriveKey"])
			.then((base) =>
				crypto.subtle.deriveKey(
					{
						name: "HKDF",
						hash: "SHA-256",
						salt: encoder.encode("wisp-pass"),
						info: encoder.encode("v1"),
					},
					base,
					{ name: "HMAC", hash: "SHA-256", length: 256 },
					false,
					["sign", "verify"],
				),
			);
		keys.set(secret, key);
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

interface SiteverifyResult {
	success?: boolean;
	hostname?: string;
	action?: string;
}

/** Server-side Turnstile validation. Returns false on any doubt (network errors included). */
export async function verifyTurnstile(
	secret: string,
	token: string,
	request: Request,
	fetcher: typeof fetch = fetch,
): Promise<boolean> {
	const body = new FormData();
	body.set("secret", secret);
	body.set("response", token);
	const ip = request.headers.get("CF-Connecting-IP");
	if (ip) body.set("remoteip", ip);
	try {
		const response = await fetcher(SITEVERIFY, { method: "POST", body });
		if (!response.ok) return false;
		const result = (await response.json()) as SiteverifyResult;
		if (!result.success) return false;
		if (secret.startsWith(TEST_SECRET_PREFIX)) return true;
		return result.hostname === new URL(request.url).hostname && result.action === ACTION;
	} catch {
		return false;
	}
}

/** Checks a turn's pass. Resolves true when no pass is required (local development). */
export async function hasValidPass(
	request: Request,
	env: WispEnvironment,
	header: string,
	now: number,
): Promise<boolean> {
	if (!passRequired(env)) return true;
	if (!env.TURNSTILE_SECRET_KEY) return false;
	return verifyPass(
		env.TURNSTILE_SECRET_KEY,
		request.headers.get(header),
		await visitorKey(request),
		now,
	);
}

/** `GET /api/wisp/pass` (site key) and `POST /api/wisp/pass` (Turnstile token → pass). */
export async function handleWispPass(
	request: Request,
	env: WispEnvironment,
	deps: WispDependencies = {},
): Promise<Response> {
	const required = passRequired(env);
	if (request.method === "GET") {
		const config: WispPassConfig = { siteKey: required ? env.TURNSTILE_SITE_KEY || null : null };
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
		parsed = wispPassRequest.safeParse(JSON.parse(await request.text()));
	} catch {
		return jsonError(400, "bad_request");
	}
	if (!parsed.success) return jsonError(400, "bad_request");
	const now = (deps.now ?? Date.now)();

	if (!required) {
		const grant: WispPassGrant = { pass: "development", expiresIn: 3600 };
		return Response.json(grant, { headers: noStore });
	}
	const secret = env.TURNSTILE_SECRET_KEY;
	// Misconfigured production: fail closed. Wisp still works from its offline notes.
	if (!secret || !env.TURNSTILE_SITE_KEY) return jsonError(503, "unavailable");
	const token = parsed.data.token;
	if (!token || !(await verifyTurnstile(secret, token, request, deps.fetch))) {
		return jsonError(403, "forbidden");
	}
	const grant: WispPassGrant = {
		pass: await issuePass(secret, key, now),
		expiresIn: WISP_PASS_TTL_SECONDS,
	};
	return Response.json(grant, { headers: noStore });
}
