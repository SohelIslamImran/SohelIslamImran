import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { CmsBuildInfo } from "../lib/cloudflare-dashboard";
import { MAX_CONTENT_BYTES } from "../lib/validation";
import {
	readAdminSnapshot,
	readPublished,
	saveStoredDraft,
	publishStored,
	uploadStored,
} from "./cms.server";

const revision = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

const csrfToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/u, "Invalid CSRF token.");

function assertContentSize(content: unknown): void {
	let json: string;
	try {
		json = JSON.stringify(content) ?? "";
	} catch {
		throw new Response("The document could not be read.", { status: 400 });
	}
	if (new TextEncoder().encode(json).byteLength > MAX_CONTENT_BYTES) {
		throw new Response("The document is too large to save.", { status: 413 });
	}
}

export const getPublishedContent = createServerFn({ method: "GET" }).handler(() => {
	if (getRequest().headers.get("x-tsr-serverfn") === "true") {
		setResponseHeader("Cache-Control", "no-store");
	}
	if (import.meta.env.DEV) {
		return import("./dev-fixtures.server").then(
			({ devFixtureFor }) => devFixtureFor(getRequest()) ?? readPublished(),
		);
	}
	return readPublished();
});

export type CmsSnapshotResult =
	| {
			ok: true;
			snapshot: Awaited<ReturnType<typeof readAdminSnapshot>>["snapshot"];
			csrfToken: string;
			owner: string;
			mediaEnabled: boolean;
			publicOrigin: string;
			build: CmsBuildInfo | null;
	  }
	| {
			ok: false;
			code: "unauthenticated" | "forbidden" | "configuration" | "unavailable";
			message: string;
	  };

export const getCmsSnapshot = createServerFn({ method: "GET" }).handler(
	async (): Promise<CmsSnapshotResult> => {
		setResponseHeader("Cache-Control", "private, no-store");
		try {
			const result = await readAdminSnapshot(getRequest());
			if (result.setCookie) setResponseHeader("Set-Cookie", result.setCookie);
			return {
				ok: true,
				snapshot: result.snapshot,
				csrfToken: result.csrfToken,
				owner: result.owner,
				mediaEnabled: result.mediaEnabled,
				publicOrigin: result.publicOrigin,
				build: result.build,
			};
		} catch (error) {
			if (error instanceof Response) {
				if (error.status === 403)
					return {
						ok: false,
						code: "forbidden",
						message: "This CMS account is not on the owner allowlist.",
					};
				if (error.status === 503)
					return {
						ok: false,
						code: "configuration",
						message: "CMS authentication is not configured on this Worker yet.",
					};
				return {
					ok: false,
					code: "unauthenticated",
					message: "Sign in through Cloudflare Access to open the CMS.",
				};
			}
			return {
				ok: false,
				code: "unavailable",
				message: "The CMS snapshot could not be loaded. Try again in a moment.",
			};
		}
	},
);

export const saveDraft = createServerFn({ method: "POST" })
	.validator(
		z.object({
			content: z.unknown(),
			expectedRevision: revision,
			csrfToken,
		}),
	)
	.handler(async ({ data }) => {
		assertContentSize(data.content);
		return saveStoredDraft(getRequest(), data);
	});

export const publishDraft = createServerFn({ method: "POST" })
	.validator(z.object({ expectedDraftRevision: revision, csrfToken }))
	.handler(({ data }) => publishStored(getRequest(), data));

const uploadInput = z.object({
	file: z.custom<File>((value) => typeof File !== "undefined" && value instanceof File),
	alt: z.string().max(240),
	csrfToken,
});

export const uploadMedia = createServerFn({ method: "POST" })
	.validator((data: FormData) => {
		if (!(data instanceof FormData)) throw new Error("Upload expects form data.");
		return uploadInput.parse({
			file: data.get("file"),
			alt: data.get("alt") ?? "",
			csrfToken: data.get("csrfToken"),
		});
	})
	.handler(({ data }) => uploadStored(getRequest(), data));
