import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getPublishedContent } from "../server/content";
import { articleJsonLd, pageHead } from "../lib/seo";
import { EMPTY_PORTFOLIO_CONTENT } from "../types/content";
import { EmptyState, PageShell } from "../components/ui/portfolio";
import { chapterItems } from "../components/pages/story/chapters";
import { useStoryProgress } from "../components/pages/story/useStoryProgress";
import { StoryOpening } from "../components/pages/story/StoryOpening";
import { DepthBar, DepthRail } from "../components/pages/story/DepthRail";
import { ChapterPlane } from "../components/pages/story/ChapterPlane";
import { StoryEnding } from "../components/pages/story/StoryEnding";

export const Route = createFileRoute("/story")({
	loader: getPublishedContent,
	head: ({ loaderData }) => {
		const c = loaderData ?? EMPTY_PORTFOLIO_CONTENT;
		const name = c.identity.name.trim() || "Sohel Islam Imran";
		// The on-page heading ends with a period; titles in tabs and share cards do not.
		const title = (c.story.title.trim() || "Career story").replace(/\.$/u, "");
		const description = c.story.intro.trim() || "A public account of the work behind the work.";
		const writing = c.writing.find((item) => item.href === "/story");
		const image = "/images/social-story.png";
		const published = writing?.publishedAt.trim() || undefined;
		return pageHead(c, {
			title: `${name} — ${title}`,
			crumb: title,
			description,
			path: "/story",
			image,
			type: "article",
			publishedTime: published,
			structuredData: [articleJsonLd(title, description, "/story", image, published)],
		});
	},
	component: Story,
});

function Story() {
	const content = Route.useLoaderData();
	const chapters = useMemo(() => chapterItems(content.story.chapters), [content.story.chapters]);
	const chapterIds = useMemo(() => chapters.map((chapter) => chapter.domId), [chapters]);
	const [activeId, setActiveId, progress] = useStoryProgress(chapterIds);
	const writing = content.writing.find((item) => item.href === "/story");
	const quote = content.story.quote.trim();

	return (
		<PageShell width="wide" data-page="story">
			<article
				className="min-w-0 [overflow-wrap:anywhere]"
				data-slot="story-article"
				aria-labelledby="story-title"
			>
				<StoryOpening
					identity={content.identity}
					story={content.story}
					writing={writing}
					chapters={chapters}
				/>

				{quote ? (
					<figure className="mt-0 mr-0 mb-[clamp(72px,10vw,136px)] ml-0 grid grid-cols-[minmax(0,1fr)] gap-x-[clamp(14px,3vw,40px)] gap-y-0 border-y border-line py-[clamp(40px,6vw,80px)] min-[561px]:grid-cols-[auto_minmax(0,1fr)]">
						<span
							aria-hidden="true"
							className="text-[clamp(4.5rem,10vw,8.5rem)] leading-[0.72] font-semibold text-primary-text"
						>
							“
						</span>
						<blockquote className="m-0">
							<p className="m-0 max-w-[28ch] text-[clamp(1.55rem,3.3vw,2.8rem)] leading-[1.14] font-semibold tracking-[-0.035em] text-balance">
								{quote}
							</p>
						</blockquote>
						<figcaption className="mono-label col-start-1 mt-6 text-muted-foreground min-[561px]:col-start-2">
							{content.identity.name.trim() || "Sohel Islam Imran"} · on learning
						</figcaption>
					</figure>
				) : null}

				{chapters.length > 0 ? (
					<div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,780px)] lg:justify-between lg:gap-[clamp(48px,6vw,112px)]">
						<DepthBar
							chapters={chapters}
							progress={progress}
							activeId={activeId}
							onSelect={setActiveId}
						/>
						<div className="hidden lg:block">
							<DepthRail
								chapters={chapters}
								progress={progress}
								activeId={activeId}
								onSelect={setActiveId}
							/>
						</div>
						<div className="min-w-0">
							{chapters.map((chapter) => (
								<ChapterPlane key={chapter.domId} chapter={chapter} />
							))}
						</div>
					</div>
				) : (
					<EmptyState
						level={2}
						title="This story is being revised."
						description="The next chapter will appear when it is ready to share."
					/>
				)}

				<StoryEnding content={content} />
			</article>
		</PageShell>
	);
}
