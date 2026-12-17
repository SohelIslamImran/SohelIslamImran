import { apps } from "../content/apps";
import { appsOrigin, isAppsHost } from "../lib/apps-host";
import { createFileRoute } from "@tanstack/react-router";
import { ORIGIN } from "../lib/seo";
import { readPublished } from "../server/cms.server";
import { linkableProjects } from "../components/work/project-utils";
import { hasPublicNotes, listedWriting } from "../lib/field-notes";
export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				if (isAppsHost(new URL(request.url).hostname)) {
					const paths = ["/", ...apps.map((app) => "/" + app.id)];
					return new Response(
						'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
							paths.map((path) => "<url><loc>" + appsOrigin + path + "</loc></url>").join("") +
							"</urlset>",
						{
							headers: {
								"Content-Type": "application/xml; charset=utf-8",
								"Cache-Control": "public, max-age=3600",
							},
						},
					);
				}
				const content = await readPublished();
				const writing = listedWriting(content);
				const writingPaths = writing
					.map((item) => item.href)
					.filter((href) => href.startsWith("/") && !href.startsWith("//"));
				const projectPaths = linkableProjects(content.projects).map(
					(project) => `/work/${encodeURIComponent(project.slug.trim())}`,
				);
				const paths = [
					...new Set([
						"/",
						"/work",
						"/story",
						...(hasPublicNotes(content) ? ["/field-notes"] : []),
						"/resume",
						"/links",
						...projectPaths,
						...writingPaths,
					]),
				];
				const lastModified = new Map<string, string | undefined>([
					["/resume", content.resume.updatedAt ?? undefined],
					...writing.map((item) => [item.href, item.publishedAt] as const),
				]);
				const urls = paths
					.map((path) => {
						const lastmod = lastModified.get(path);
						return `<url><loc>${escapeXml(`${ORIGIN}${path}`)}</loc>${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ""}</url>`;
					})
					.join("");
				return new Response(
					`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
					{
						headers: {
							"Content-Type": "application/xml; charset=utf-8",
							"Cache-Control": "public, max-age=3600",
						},
					},
				);
			},
		},
	},
});

function escapeXml(value: string) {
	return value.replace(
		/[<>&'"]/g,
		(character) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character] ??
			character,
	);
}
