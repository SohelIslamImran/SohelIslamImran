import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { getPublishedContent, publicContentFreshnessMs } from "../server/content";
import { absolute, pageHead } from "../lib/seo";
import { workSearchSchema } from "../lib/search";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";
import { WorkIndex } from "../components/WorkIndex";
import { PageHeader, PageShell } from "../components/ui/portfolio";
import { linkableProjects } from "../components/work/project-utils";

export const Route = createFileRoute("/work")({
	validateSearch: workSearchSchema,
	staleTime: publicContentFreshnessMs,
	loader: getPublishedContent,
	head: ({ loaderData }) => {
		const c = loaderData ?? EMPTY_PORTFOLIO_CONTENT;
		const name = c.identity.name.trim() || "Sohel Islam Imran";
		const description =
			"Products I've worked on, open-source tools I maintain, and smaller experiments.";
		return pageHead(c, {
			title: `${name} — Work`,
			crumb: "Work",
			description,
			path: "/work",
			image: "/images/social-work.png",
			page: {
				"@type": "CollectionPage",
				mainEntity: {
					"@type": "ItemList",
					itemListElement: linkableProjects(c.projects).map((project, index) => ({
						"@type": "ListItem",
						position: index + 1,
						name: project.title.trim(),
						url: absolute(`/work/${encodeURIComponent(project.slug.trim())}`),
					})),
				},
			},
		});
	},
	component: Work,
});

function Work() {
	const content = Route.useLoaderData();
	const { group } = Route.useSearch();
	const navigate = useNavigate({ from: "/work" });

	return (
		<PageShell data-page="work">
			<PageHeader
				eyebrow="Work"
				title="Shipped, maintained, and still experimenting."
				description="Open any project to see what it does and the part I played."
			/>
			<WorkIndex
				projects={content.projects}
				group={group}
				onGroupChange={(next) => {
					void navigate({
						search: (previous) => ({ ...previous, group: next }),
						replace: true,
						resetScroll: false,
					});
				}}
			/>
		</PageShell>
	);
}
