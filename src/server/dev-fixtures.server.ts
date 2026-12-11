import { DEV_DATASETS, devDataset, type DevDataset } from "../content/worst-case";
import type { PortfolioContent } from "../types/content";

export const DEV_DATA_COOKIE = "dev-data";

function pick(value: string | null | undefined): DevDataset | null {
	return value && (DEV_DATASETS as readonly string[]).includes(value)
		? (value as DevDataset)
		: null;
}

export function devFixtureFor(request: Request): PortfolioContent | null {
	const fromUrl = (raw: string | null) => {
		try {
			return raw ? pick(new URL(raw).searchParams.get("data")) : null;
		} catch {
			return null;
		}
	};
	const cookie = /(?:^|;\s*)dev-data=([a-z]+)/u.exec(request.headers.get("cookie") ?? "")?.[1];
	const name = fromUrl(request.url) ?? fromUrl(request.headers.get("referer")) ?? pick(cookie);
	return name ? devDataset(name) : null;
}
