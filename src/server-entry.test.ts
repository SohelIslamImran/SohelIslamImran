import { describe, expect, it, vi } from "bun:test";

const startFetch = vi.fn(async (request: Request) => new Response(new URL(request.url).pathname));

vi.mock("@tanstack/react-start/server", () => ({
	createStartHandler: () => startFetch,
	defaultStreamHandler: {},
}));

const { default: worker } = await import("./server-entry");

const env = {
	APP_ORIGIN: "https://sohelislamimran.com",
	CMS_ORIGIN: "https://cms.sohelislamimran.com",
} as Env;

describe("CMS host routing", () => {
	it("serves the CMS at the root of its host; the router rewrites to /cms", async () => {
		const response = await worker.fetch(new Request("https://cms.sohelislamimran.com/"), env);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe("/");
		expect(response.headers.get("Permissions-Policy")).toContain("microphone=()");
		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
		expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow, noarchive");
	});

	it("serves CMS sections on the CMS host", async () => {
		const response = await worker.fetch(
			new Request("https://cms.sohelislamimran.com/content/projects"),
			env,
		);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe("/content/projects");
	});

	it("moves old /cms bookmarks on the CMS host to clean URLs", async () => {
		const root = await worker.fetch(new Request("https://cms.sohelislamimran.com/cms"), env);
		expect(root.status).toBe(308);
		expect(root.headers.get("Location")).toBe("https://cms.sohelislamimran.com/");
		const nested = await worker.fetch(
			new Request("https://cms.sohelislamimran.com/cms/analytics?range=7d"),
			env,
		);
		expect(nested.headers.get("Location")).toBe(
			"https://cms.sohelislamimran.com/analytics?range=7d",
		);
	});

	it("sends /cms and /resume/edit on the public host to the CMS host", async () => {
		const cms = await worker.fetch(new Request("https://sohelislamimran.com/cms/release"), env);
		expect(cms.headers.get("Location")).toBe("https://cms.sohelislamimran.com/release");
		const edit = await worker.fetch(new Request("https://sohelislamimran.com/resume/edit"), env);
		expect(edit.headers.get("Location")).toBe("https://cms.sohelislamimran.com/");
	});

	it("keeps the CMS host out of search engines", async () => {
		const response = await worker.fetch(
			new Request("https://cms.sohelislamimran.com/robots.txt"),
			env,
		);
		expect(await response.text()).toContain("Disallow: /");
	});

	it("allows visitor-initiated microphone use on public HTML pages", async () => {
		startFetch.mockResolvedValueOnce(
			new Response("/work", { headers: { "content-type": "text/html" } }),
		);
		const response = await worker.fetch(new Request("https://sohelislamimran.com/work"), env);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe("/work");
		expect(response.headers.get("Permissions-Policy")).toContain("microphone=(self)");
		// Cross-origin isolated, so the on-device voice runs on several threads.
		expect(response.headers.get("Cross-Origin-Embedder-Policy")).toBe("credentialless");
		expect(response.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
		// Wisp's bot check is a self-hosted proof of work: no third-party script or frame.
		const csp = response.headers.get("Content-Security-Policy") ?? "";
		expect(csp).not.toContain("challenges.cloudflare.com");
		expect(csp).toContain("frame-src 'none'");
		// Wisp's on-device voice compiles ONNX Runtime's WebAssembly (served from this origin).
		expect(csp).toMatch(/script-src [^;]*'wasm-unsafe-eval'/);
		expect(csp).toMatch(/connect-src 'self'[^;]*;/);
	});
});

describe("microphone for every public page", () => {
	it("keeps the microphone for a visitor who sends cookies", async () => {
		startFetch.mockResolvedValueOnce(
			new Response("<main>Work</main>", { headers: { "content-type": "text/html" } }),
		);
		const response = await worker.fetch(
			new Request("https://sohelislamimran.com/work", { headers: { Cookie: "a=b" } }),
			env,
		);
		expect(response.headers.get("Permissions-Policy")).toContain("microphone=(self)");
		expect(response.headers.get("Cache-Control")).toBeNull();
	});
});

describe("public document caching", () => {
	const documentHeaders = { "Content-Type": "text/html; charset=utf-8" };

	it("bounds public edge freshness and requires browser revalidation", async () => {
		startFetch.mockResolvedValueOnce(
			new Response("<main>Work</main>", { headers: documentHeaders }),
		);
		const response = await worker.fetch(new Request("https://sohelislamimran.com/work"), env);
		expect(response.headers.get("Cache-Control")).toBe(
			"public, max-age=0, s-maxage=30, must-revalidate",
		);
	});

	it.each([
		["/work", { Cookie: "session=value" }, documentHeaders],
		["/work", { Authorization: "Bearer example" }, documentHeaders],
		["/work", {}, { ...documentHeaders, "Set-Cookie": "session=value" }],
		["/work", {}, { ...documentHeaders, "Cache-Control": "private, no-store" }],
		["/unlisted", {}, documentHeaders],
	] as const)(
		"does not opt %s into shared caching",
		async (path, requestHeaders, responseHeaders) => {
			startFetch.mockResolvedValueOnce(
				new Response("<main>View</main>", { headers: responseHeaders }),
			);
			const response = await worker.fetch(
				new Request(`https://sohelislamimran.com${path}`, { headers: requestHeaders }),
				env,
			);
			expect(response.headers.get("Cache-Control") ?? "").not.toContain("public");
		},
	);
});
