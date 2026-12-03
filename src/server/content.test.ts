import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";
import { createPublishedContentCache, publicContentFreshnessMs } from "./content";

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("./cms.functions", () => ({ getPublishedContent: read }));

describe("published portfolio snapshot", () => {
	beforeEach(() => read.mockReset());
	afterEach(() => vi.unstubAllGlobals());

	it("deduplicates simultaneous route reads but isolates different routers", async () => {
		read.mockResolvedValue(EMPTY_PORTFOLIO_CONTENT);
		const first = createPublishedContentCache();
		await Promise.all([first.read(), first.read()]);
		await first.read();
		expect(read).toHaveBeenCalledTimes(1);
		await createPublishedContentCache().read();
		expect(read).toHaveBeenCalledTimes(2);
	});

	it("uses fresh loader data without a request and refreshes at expiry", async () => {
		const fresh = createPublishedContentCache();
		fresh.seed(EMPTY_PORTFOLIO_CONTENT, Date.now());
		await expect(fresh.read()).resolves.toBe(EMPTY_PORTFOLIO_CONTENT);
		expect(read).not.toHaveBeenCalled();

		const expired = createPublishedContentCache();
		expired.seed(EMPTY_PORTFOLIO_CONTENT, Date.now() - publicContentFreshnessMs);
		read.mockResolvedValue(EMPTY_PORTFOLIO_CONTENT);
		await expired.read();
		expect(read).toHaveBeenCalledTimes(1);
	});

	it("does not let an invalidated request make the snapshot fresh", async () => {
		const cache = createPublishedContentCache();
		const old = Promise.withResolvers<typeof EMPTY_PORTFOLIO_CONTENT>();
		const next = Promise.withResolvers<typeof EMPTY_PORTFOLIO_CONTENT>();
		read.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
		const preload = cache.read();
		cache.invalidate();
		const refresh = cache.read();
		old.resolve(EMPTY_PORTFOLIO_CONTENT);
		await preload;
		expect(cache.isFresh()).toBeFalse();
		const concurrent = cache.read();
		expect(read).toHaveBeenCalledTimes(2);
		const updated = { ...EMPTY_PORTFOLIO_CONTENT };
		next.resolve(updated);
		await expect(refresh).resolves.toBe(updated);
		await expect(concurrent).resolves.toBe(updated);
		expect(cache.isFresh()).toBeTrue();
	});

	it("preserves an invalidated snapshot offline and tries a new request on the next online visit", async () => {
		const cache = createPublishedContentCache();
		cache.seed(EMPTY_PORTFOLIO_CONTENT, Date.now());
		cache.invalidate();
		read
			.mockRejectedValueOnce(new Error("Temporary failure"))
			.mockRejectedValueOnce(new Error("Temporary failure"))
			.mockResolvedValue(EMPTY_PORTFOLIO_CONTENT);
		await expect(cache.read({ keepStaleOnError: false })).rejects.toThrow("Temporary failure");
		await expect(cache.read()).resolves.toBe(EMPTY_PORTFOLIO_CONTENT);
		expect(cache.isFresh()).toBeFalse();

		vi.stubGlobal("navigator", { onLine: false });
		await expect(cache.read()).resolves.toBe(EMPTY_PORTFOLIO_CONTENT);
		expect(read).toHaveBeenCalledTimes(2);

		vi.stubGlobal("navigator", { onLine: true });
		await expect(cache.read()).resolves.toBe(EMPTY_PORTFOLIO_CONTENT);
		expect(cache.isFresh()).toBeTrue();
		expect(read).toHaveBeenCalledTimes(3);
	});
});
