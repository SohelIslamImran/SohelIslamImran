import { Link } from "@tanstack/react-router";
import type { PortfolioContent } from "../../../types/content";
import { DraftStack } from "./DraftStack";

/** Written once, on the draft itself; the page around it never repeats it. */
const HEADLINE = "The first note is still ahead.";

function Arrow() {
	return (
		<span
			aria-hidden="true"
			className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong [transition:translate_var(--motion-control)_var(--theme-ease),background-color_var(--motion-control)_var(--theme-ease),color_var(--motion-control)_var(--theme-ease)] pointer-fine:group-hover/way:translate-x-1 pointer-fine:group-hover/way:bg-foreground pointer-fine:group-hover/way:text-paper"
		>
			→
		</span>
	);
}

/**
 * No published notes yet. Says so plainly, shows a draft that is visibly
 * still a draft, and offers three real ways onward.
 */
export function NotesEmpty({
	content,
	eyebrow,
	title,
	intro,
}: {
	content: PortfolioContent;
	eyebrow: string;
	title: string;
	intro: string;
}) {
	// The story heading ends with a period; inline it reads better without one.
	const storyTitle = content.story.title.trim().replace(/\.$/u, "");
	const storyWriting = content.writing.find((item) => item.href === "/story");
	const readingTime = storyWriting?.readingTime?.trim();
	const projectCount = content.projects.length;
	const linkCount = content.profileLinks.length;

	const wayClass =
		"group/way flex min-h-[76px] items-center justify-between gap-4 px-1 py-3.5 text-foreground focus-visible:rounded-[14px]";

	return (
		<div className="fn-empty grid grid-cols-[minmax(0,1fr)] items-center gap-[clamp(48px,7vw,104px)] min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
			<div className="min-w-0">
				<p className="mono-label m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
					<span className="text-primary-text">{eyebrow}</span>
					<span className="text-muted-foreground">0 published</span>
				</p>
				<h1 className="mt-6 mb-0 max-w-[14ch] text-display [overflow-wrap:anywhere]">{title}</h1>
				<p className="mt-7 mb-0 max-w-[48ch] text-lead text-ink-soft [overflow-wrap:anywhere]">
					{intro}
				</p>

				<nav aria-label="Start here" className="mt-10">
					<ul className="m-0 mt-5 list-none border-t border-line p-0">
						<li className="border-b border-line">
							<Link to="/story" className={wayClass}>
								<span className="grid min-w-0 gap-[3px]">
									<span className="text-[17px] font-[560] tracking-[-0.012em]">Read my story</span>
									<span className="text-[14px] text-muted-foreground [overflow-wrap:anywhere]">
										{[storyTitle, readingTime ? `${readingTime} read` : ""]
											.filter(Boolean)
											.join(" · ")}
									</span>
								</span>
								<Arrow />
							</Link>
						</li>
						<li className="border-b border-line">
							<Link to="/work" search={{ group: "all" }} className={wayClass}>
								<span className="grid min-w-0 gap-[3px]">
									<span className="text-[17px] font-[560] tracking-[-0.012em]">See the work</span>
									<span className="text-[14px] text-muted-foreground [overflow-wrap:anywhere]">
										{projectCount > 0 ? `${projectCount} projects` : "Projects and experiments"}
									</span>
								</span>
								<Arrow />
							</Link>
						</li>
						<li className="border-b border-line">
							<Link to="/links" search={{ kind: "all" }} className={wayClass}>
								<span className="grid min-w-0 gap-[3px]">
									<span className="text-[17px] font-[560] tracking-[-0.012em]">
										Find me elsewhere
									</span>
									<span className="text-[14px] text-muted-foreground [overflow-wrap:anywhere]">
										{linkCount > 0 ? `${linkCount} links` : "Profiles and contact"}
									</span>
								</span>
								<Arrow />
							</Link>
						</li>
					</ul>
				</nav>
			</div>
			<DraftStack headline={HEADLINE} published={0} />
		</div>
	);
}
