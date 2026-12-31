import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { absolute, pageHead } from "../lib/seo";
import { workSearchSchema } from "../lib/search";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";
import { WorkIndex } from "../components/WorkIndex";
import { PageHeader, PageShell } from "../components/ui/portfolio";
import { linkableProjects } from "../components/work/project-utils";

export const Route = createFileRoute("/work")({
	validateSearch: workSearchSchema,
	loader: ({ context }) => context.publishedContent.read(),
	head: ({ loaderData }) => {
		const c = loaderData ?? EMPTY_PORTFOLIO_CONTENT;
		const name = c.identity.name.trim() || "Sohel Islam Imran";
		const description =
			"Products, open-source work, and experiments, each with what it does and the part I played.";
		return pageHead(c, {
			title: `${name} · Work`,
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
		<PageShell data-page="work" aria-label="Work">
			<PageHeader
				className="max-w-none"
				titleClassName="max-w-[22ch]"
				title="Shipped, maintained, and still experimenting."
				description="Open a project to see what it does, my part in it, and how it works underneath."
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
