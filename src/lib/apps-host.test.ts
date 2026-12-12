import { describe, expect, it } from "bun:test";
import { siteRewrite, appsOrigin } from "./apps-host";
describe("apps route tree", () => {
	it("round trips public paths, queries and fragments", () => {
		for (const path of ["/", "/remac?from=catalog#setup"]) {
			const url = new URL(path, appsOrigin);
			const internal = siteRewrite.input({ url });
			expect(internal?.pathname).toBe(path === "/" ? "/apps" : "/apps/remac");
			expect(siteRewrite.output({ url: internal! })?.href).toBe(url.href);
		}
	});
	it("keeps the site shells and assets independent", () => {
		for (const path of [
			"/shelf/remac.png",
			"/assets/client.js",
			"/robots.txt",
			"/sitemap.xml",
			"/apps/remac",
		])
			expect(siteRewrite.input({ url: new URL(path, appsOrigin) })).toBeUndefined();
		expect(
			siteRewrite.input({ url: new URL("https://sohelislamimran.com/remac") }),
		).toBeUndefined();
		expect(
			siteRewrite.input({ url: new URL("https://cms.sohelislamimran.com/content") })?.pathname,
		).toBe("/cms/content");
	});
});
