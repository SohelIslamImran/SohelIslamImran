import type { ExperienceContent } from "../../../types/content";

export const CAREER_LAYERS = [
	{ id: "interface", label: "Interface" },
	{ id: "api", label: "API" },
	{ id: "data", label: "Data" },
	{ id: "access", label: "Security" },
	{ id: "cloud", label: "Infrastructure" },
	{ id: "release", label: "Release" },
] as const;

export type CareerLayerId = (typeof CAREER_LAYERS)[number]["id"];

const SIGNALS: Record<CareerLayerId, RegExp> = {
	interface:
		/\b(react|react native|expo|tanstack|figma|sass|bootstrap|ui|interfaces?|screens?|web apps?|mobile|admin portal)\b/iu,
	api: /\b(elysia|bun|cloud functions|services?|apis?|stripe)\b/iu,
	data: /\b(postgresql|drizzle|redis|firebase|firestore|database|data models?)\b/iu,
	access:
		/\b(sign-in|sign in|single sign-on|sso|oidc|permissions?|role-based|access|auth|privacy)\b/iu,
	cloud: /\b(aws|terraform|docker|cloudflare|infrastructure|deployment)\b/iu,
	release: /\b(releases?|eas|ci|app store|google play|rollback|playwright|beta channels|tests)\b/iu,
};

export function layersTouched(role: ExperienceContent): CareerLayerId[] {
	const text = [...role.technologies, ...role.highlights].join(" \n ");
	return CAREER_LAYERS.filter((layer) => SIGNALS[layer.id].test(text)).map((layer) => layer.id);
}
