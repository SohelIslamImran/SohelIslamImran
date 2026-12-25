import { isCmsHostname } from "../../lib/cms-host";
import type { PortfolioContent } from "../../types/content";
import type { BrainHealth } from "./brains.server";

type Limiter = { limit(input: { key: string }): Promise<{ success: boolean }> };

export interface WispEnvironment {
	AI?: Pick<Ai, "run">;
	DB?: D1Database;
	WISP_LIMITER?: Limiter;
	WISP_PASS_LIMITER?: Limiter;
	CMS_ORIGIN?: string;
	APP_ORIGIN?: string;
	ENVIRONMENT?: string;
	WISP_PASS_SECRET?: string;
	GOOGLE_AI_API_KEY?: string;
	GROQ_API_KEY?: string;
	OPENROUTER_API_KEY?: string;
	WISP_DEV_AI?: string;
	WISP_FREE_AI?: string;
	WISP_FREE_BACKUPS?: string;
}

export interface WispDependencies {
	loadContent?: (env: WispEnvironment) => Promise<PortfolioContent>;
	now?: () => number;
	fetch?: typeof fetch;
	waitUntil?: (promise: Promise<unknown>) => void;
	brainHealth?: BrainHealth;
}

function localDevelopment(env: Pick<WispEnvironment, "ENVIRONMENT">): boolean {
	return import.meta.env?.MODE === "development" && env.ENVIRONMENT === "development";
}

export function devWithoutAi(env: Pick<WispEnvironment, "WISP_DEV_AI" | "ENVIRONMENT">): boolean {
	return localDevelopment(env) && env.WISP_DEV_AI !== "1";
}

export function workersAiAllowed(
	env: Pick<WispEnvironment, "WISP_DEV_AI" | "WISP_FREE_AI" | "ENVIRONMENT">,
): boolean {
	if (localDevelopment(env)) return env.WISP_DEV_AI === "1";
	return env.WISP_FREE_AI === "1";
}

const encoder = new TextEncoder();

async function digest(value: string): Promise<string> {
	const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
	return Array.from(bytes.subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(request: Request): string {
	return request.headers.get("CF-Connecting-IP") ?? "local";
}

export function isAllowedOrigin(request: Request, env: WispEnvironment): boolean {
	const url = new URL(request.url);
	if (isCmsHostname(url.hostname)) return false;
	if (env.CMS_ORIGIN && env.CMS_ORIGIN !== env.APP_ORIGIN && url.origin === env.CMS_ORIGIN) {
		return false;
	}
	return request.headers.get("Origin") === url.origin;
}

export function visitorKey(request: Request): Promise<string> {
	return digest(`wisp:${clientIp(request)}`);
}

export function dailyVisitorKey(request: Request, day: string): Promise<string> {
	return digest(`wisp-usage:${day}:${clientIp(request)}`);
}

export async function isRateLimited(key: string, limiter: Limiter | undefined): Promise<boolean> {
	if (!limiter) return false;
	try {
		return !(await limiter.limit({ key })).success;
	} catch {
		return false;
	}
}

export function passRequired(env: WispEnvironment): boolean {
	return env.ENVIRONMENT === "production" || !!env.WISP_PASS_SECRET;
}

export const noStore = { "Cache-Control": "no-store" } as const;

export function jsonError(status: number, code: string, headers: HeadersInit = {}) {
	return Response.json({ type: "error", code }, { status, headers: { ...noStore, ...headers } });
}
