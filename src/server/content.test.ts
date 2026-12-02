import { QueryClient } from "@tanstack/query-core";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";
import { getPublishedContent, publishedContentQuery } from "./content";

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("./cms.functions", () => ({ getPublishedContent: read }));

describe("published portfolio query", () => {
	beforeEach(() => read.mockReset());

	it("deduplicates simultaneous route reads but isolates different routers", async () => {
		read.mockResolvedValue(EMPTY_PORTFOLIO_CONTENT);
		const first = new QueryClient();
		await Promise.all([getPublishedContent(first), getPublishedContent(first)]);
		await getPublishedContent(first);
		expect(read).toHaveBeenCalledTimes(1);
		await getPublishedContent(new QueryClient());
		expect(read).toHaveBeenCalledTimes(2);
	});

	it("refreshes an invalidated snapshot and retries on the next visit after a failure", async () => {
		const client = new QueryClient();
		client.setQueryData(publishedContentQuery.queryKey, EMPTY_PORTFOLIO_CONTENT);
		await getPublishedContent(client);
		expect(read).not.toHaveBeenCalled();

		await client.invalidateQueries({
			queryKey: publishedContentQuery.queryKey,
			refetchType: "none",
		});
		read
			.mockRejectedValueOnce(new Error("Temporary failure"))
			.mockResolvedValue(EMPTY_PORTFOLIO_CONTENT);
		await expect(getPublishedContent(client)).rejects.toThrow("Temporary failure");
		await expect(getPublishedContent(client)).resolves.toEqual(EMPTY_PORTFOLIO_CONTENT);
		expect(read).toHaveBeenCalledTimes(2);
	});
});
