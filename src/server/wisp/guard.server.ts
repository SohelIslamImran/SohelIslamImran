import { isCmsHostname } from "../../lib/cms-host";
import type { PortfolioContent } from "../../types/content";
import type { BrainHealth } from "./brains.server";

type Limiter = { limit(input: { key: string }): Promise<{ success: boolean }> };

export interface WispEnvironment {
	AI?: Pick<Ai, "run">;
	DB?: D1Database;
	/** Turns per visitor per minute. */
	WISP_LIMITER?: Limiter;
	/** Bot checks per visitor per minute. */
	WISP_PASS_LIMITER?: Limiter;
	CMS_ORIGIN?: string;
	APP_ORIGIN?: string;
	ENVIRONMENT?: string;
	/**
	 * Optional key that signs bot-check challenges and passes. Without it the
	 * Worker creates one and keeps it in D1 (`wisp_secret`).
	 */
	WISP_PASS_SECRET?: string;
	/** Backup brain (Gemma on Google AI Studio), used once Workers AI is spent. */
	GOOGLE_AI_API_KEY?: string;
	/** Backup brains and ears (Groq), used once Workers AI is spent. */
	GROQ_API_KEY?: string;
	/** Backup brain (Gemma on OpenRouter's free models). */
	OPENROUTER_API_KEY?: string;
	/** `1` lets `vite dev` use real AI; otherwise local testing never spends the visitors' allowance. */
	WISP_DEV_AI?: string;
}

export interface WispDependencies {
	loadContent?: (env: WispEnvironment) => Promise<PortfolioContent>;
	now?: () => number;
	/** Outbound fetch (the backup brains); replaceable in tests. */
	fetch?: typeof fetch;
	/** Keeps the Worker alive for bookkeeping after the response ends. */
	waitUntil?: (promise: Promise<unknown>) => void;
	/** Which brains are resting; one per isolate unless a test brings its own. */
	brainHealth?: BrainHealth;
}

/**
 * `vite dev` without `WISP_DEV_AI=1` uses no real AI, so local testing never
 * spends the visitors' daily allowance. (`MODE` is "test" under `bun test`.)
 */
export function devWithoutAi(env: Pick<WispEnvironment, "WISP_DEV_AI">): boolean {
	return import.meta.env?.MODE === "development" && env.WISP_DEV_AI !== "1";
}

const encoder = new TextEncoder();

async function digest(value: string): Promise<string> {
	const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
	return Array.from(bytes.subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(request: Request): string {
	return request.headers.get("CF-Connecting-IP") ?? "local";
}

/** Same-origin browser requests from the public host only (never the CMS host). */
export function isAllowedOrigin(request: Request, env: WispEnvironment): boolean {
	const url = new URL(request.url);
	if (isCmsHostname(url.hostname)) return false;
	if (env.CMS_ORIGIN && env.CMS_ORIGIN !== env.APP_ORIGIN && url.origin === env.CMS_ORIGIN) {
		return false;
	}
	return request.headers.get("Origin") === url.origin;
}

/** A per-visitor key for rate limits and passes. The IP is hashed so it never sits in a key or a log in clear. */
export function visitorKey(request: Request): Promise<string> {
	return digest(`wisp:${clientIp(request)}`);
}

/** A per-visitor key for one UTC day's usage row; unlinkable across days. */
export function dailyVisitorKey(request: Request, day: string): Promise<string> {
	return digest(`wisp-usage:${day}:${clientIp(request)}`);
}

export async function isRateLimited(key: string, limiter: Limiter | undefined): Promise<boolean> {
	if (!limiter) return false;
	try {
		return !(await limiter.limit({ key })).success;
	} catch {
		// The daily budget in D1 still bounds spend if the limiter is unreachable.
		return false;
	}
}

/**
 * Whether turns need a pass from the bot check. Always in production; in
 * development only when `WISP_PASS_SECRET` is set (to test the check itself).
 */
export function passRequired(env: WispEnvironment): boolean {
	return env.ENVIRONMENT === "production" || !!env.WISP_PASS_SECRET;
}

export const noStore = { "Cache-Control": "no-store" } as const;

export function jsonError(status: number, code: string, headers: HeadersInit = {}) {
	return Response.json({ type: "error", code }, { status, headers: { ...noStore, ...headers } });
}
