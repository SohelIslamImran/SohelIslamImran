export const CLOUDFLARE_WORKER_NAME = "portfolio";
export const CLOUDFLARE_MEDIA_BUCKET = "portfolio-media-production";

const DASHBOARD = "https://dash.cloudflare.com/?to=/:account";
const WORKER_PATH = `/workers/services/view/${CLOUDFLARE_WORKER_NAME}/production`;

export type CloudflareLinkId = "worker" | "deployments" | "logs" | "database" | "access" | "domain";

export interface CloudflareLink {
	id: CloudflareLinkId;
	label: string;
	detail: string;
	keywords: string;
	href: string;
}

export function dashboardUrl(path: string): string {
	return `${DASHBOARD}${path}`;
}

export const CLOUDFLARE_PAGES = {
	deployments: dashboardUrl(`${WORKER_PATH}/deployments`),
	logs: dashboardUrl(`${WORKER_PATH}/observability`),
	metrics: dashboardUrl(`${WORKER_PATH}/metrics`),
	triggers: dashboardUrl(`${WORKER_PATH}/settings`),
	database: dashboardUrl("/workers/d1"),
	bucket: dashboardUrl(`/r2/default/buckets/${CLOUDFLARE_MEDIA_BUCKET}`),
} as const;

export const CLOUDFLARE_DASHBOARD_URL = dashboardUrl(WORKER_PATH);

export function cloudflareZone(publicOrigin: string): string | null {
	const host = new URL(publicOrigin).hostname.replace(/^www\./u, "");
	const local = !host.includes(".") || /^[\d.]+$/u.test(host) || host.endsWith(".localhost");
	return local ? null : host;
}

export function cloudflareLinks(publicOrigin: string): CloudflareLink[] {
	const zone = cloudflareZone(publicOrigin);
	return [
		{
			id: "worker",
			label: "Worker overview",
			detail: "Requests, errors, and CPU time",
			keywords: "worker metrics requests errors cpu overview",
			href: CLOUDFLARE_DASHBOARD_URL,
		},
		{
			id: "deployments",
			label: "Deployments",
			detail: "Builds from main, versions, and rollbacks",
			keywords: "rollback ci deploy history",
			href: dashboardUrl(`${WORKER_PATH}/deployments`),
		},
		{
			id: "logs",
			label: "Logs",
			detail: "Worker logs and exceptions",
			keywords: "logs observability errors exceptions events tail",
			href: dashboardUrl(`${WORKER_PATH}/observability`),
		},
		{
			id: "database",
			label: "D1 database",
			detail: "Console, tables, and Time Travel restores",
			keywords: "d1 database sql console tables time travel backup restore",
			href: dashboardUrl("/workers/d1"),
		},
		{
			id: "access",
			label: "Access",
			detail: "Who can sign in to this CMS",
			keywords: "access zero trust sign in login policy owner",
			href: dashboardUrl("/one/access-controls/apps"),
		},
		{
			id: "domain",
			label: zone ?? "Domains",
			detail: zone ? "DNS, caching, and security for the domain" : "Every domain on the account",
			keywords: "domain zone dns cache security ssl waf",
			href: dashboardUrl(zone ? `/${zone}` : "/domains/overview"),
		},
	];
}

export const INSIGHTS_RANGES = ["24h", "7d", "30d"] as const;
export type InsightsRange = (typeof INSIGHTS_RANGES)[number];

export interface CmsBuildInfo {
	id: string;
	tag: string;
	timestamp: string;
}

export function shortVersionId(id: string): string {
	return id.slice(0, 8);
}

const MERGE_PR_PATTERN = /^Merge pull request #(\d+) from [^/\s]+\/(.+)$/iu;

export function formatDeploymentMessage(message: string): string {
	const trimmed = message.trim();
	const match = MERGE_PR_PATTERN.exec(trimmed);
	if (match) return `PR #${match[1]} · ${match[2]}`;
	return trimmed;
}

const NON_ERROR_WORKER_STATUSES = new Set(["success", "clientDisconnected"]);

export function countWorkerErrors(worker: {
	errors: number;
	statuses: readonly { status: string; requests: number }[];
}): number {
	const failures = worker.statuses
		.filter((row) => !NON_ERROR_WORKER_STATUSES.has(row.status))
		.reduce((sum, row) => sum + row.requests, 0);
	return Math.max(worker.errors, failures);
}
