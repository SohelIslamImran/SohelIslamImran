import { Link } from "@tanstack/react-router";
import type { ProfileLinkContent } from "@/types/content";
import { LinkIcon } from "@/components/LinkIcon";
import type { LinkKind } from "@/components/LinksFilter";
import { classifyDestination, destinationArrows, linkTitles } from "./link-utils";
import { usePointerTilt } from "./usePointerTilt";

function Tile({ link, kind }: { link: ProfileLinkContent; kind: LinkKind }) {
	const tilt = usePointerTilt<HTMLDivElement>();
	const destination = classifyDestination(link.href);
	const opensNewTab = destination === "web";
	const { platform, title, detail } = linkTitles(link);
	const description = link.description?.trim();
	return (
		<div
			data-slot="link-tile"
			className="group relative isolate flex min-h-[156px] min-w-0 flex-col rounded-[26px] border border-line bg-surface-solid px-4 pt-4 pb-[18px] shadow-[inset_0_1px_0_var(--theme-highlight),0_1px_2px_var(--theme-shadow-soft),0_14px_34px_-24px_var(--theme-shadow-strong)] has-[a:active]:scale-[0.97] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-[3px] has-[a:focus-visible]:outline-ring data-[tilting]:border-line-strong data-[tilting]:shadow-[inset_0_1px_0_var(--theme-highlight),0_2px_4px_var(--theme-shadow-soft),0_30px_60px_-30px_var(--theme-shadow-strong)] sm:min-h-[196px] sm:px-5 sm:pt-5 sm:pb-[22px]"
			{...tilt}
		>
			<span aria-hidden="true" data-tile-light="" />
			<div data-tile-face="" className="flex items-start justify-between gap-3">
				<LinkIcon platform={platform} size="lg" />
				<span
					aria-hidden="true"
					data-tile-arrow=""
					className="text-lg leading-none text-primary-text"
				>
					{destinationArrows[destination]}
				</span>
			</div>
			<h3 className="m-0 min-w-0 pt-6 sm:pt-8 text-[17px] font-semibold leading-tight tracking-[-0.015em] sm:text-[19px]">
				<Link
					to="/links/$linkId"
					params={{ linkId: link.id }}
					search={{ kind }}
					target={opensNewTab ? "_blank" : undefined}
					rel={opensNewTab ? "noopener noreferrer" : undefined}
					aria-describedby={description ? `${link.id}-tile-description` : undefined}
					className="rounded-[inherit] after:absolute after:inset-0 after:z-[3] after:rounded-[inherit] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					{title}
					{opensNewTab ? <span className="sr-only">, opens in a new tab</span> : null}
				</Link>
			</h3>
			{detail ? (
				<p className="m-0 mt-1 truncate font-mono text-[11.5px] text-muted-foreground">{detail}</p>
			) : null}
			{description ? (
				<p
					id={`${link.id}-tile-description`}
					className="m-0 mt-2.5 text-caption leading-snug text-ink-soft max-sm:sr-only sm:min-h-[2lh]"
				>
					{description}
				</p>
			) : null}
		</div>
	);
}

export function FeaturedTiles({ links, kind }: { links: ProfileLinkContent[]; kind: LinkKind }) {
	if (!links.length) return null;
	return (
		<section aria-labelledby="featured-links-title" data-slot="links-featured">
			<h2 id="featured-links-title" className="mono-label m-0 mb-4 text-muted-foreground">
				Good places to start
			</h2>
			<ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:gap-4">
				{links.map((link) => (
					<li key={link.id} className="grid min-w-0">
						<Tile link={link} kind={kind} />
					</li>
				))}
			</ul>
		</section>
	);
}
