import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import type { ProfileLinkContent } from "@/types/content";
import type { LinkKind } from "@/components/LinksFilter";
import { classifyDestination, destinationArrows, linkTitles } from "./link-utils";

function FeaturedLink({ link, kind }: { link: ProfileLinkContent; kind: LinkKind }) {
	const destination = classifyDestination(link.href);
	const opensNewTab = destination === "web";
	const { title, detail } = linkTitles(link);
	const description = link.description?.trim();
	return (
		<li
			data-slot="link-featured"
			className="group relative grid scroll-my-6 has-[a:focus-visible]:-mx-4 has-[a:focus-visible]:px-4 min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1.5 border-t border-line-strong py-[clamp(14px,1.6vw,20px)] last:border-b has-[a:focus-visible]:rounded-inner has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring md:grid-cols-[minmax(0,5fr)_minmax(0,5fr)_auto]"
		>
			<h3 className="m-0 min-w-0 text-[clamp(1.625rem,2.6vw,2.25rem)] leading-[1.1] font-[540] tracking-[-0.03em] transition-[translate] duration-(--motion-surface) ease-trace motion-safe:pointer-fine:group-hover:translate-x-3">
				<Link
					to="/links/$linkId"
					params={{ linkId: link.id }}
					search={{ kind }}
					target={opensNewTab ? "_blank" : undefined}
					rel={opensNewTab ? "noopener noreferrer" : undefined}
					aria-describedby={description ? `${link.id}-featured-description` : undefined}
					className="text-foreground no-underline outline-hidden after:absolute after:inset-0 after:z-1"
				>
					{title}
					{opensNewTab ? <span className="sr-only">, opens in a new tab</span> : null}
				</Link>
			</h3>
			<div className="min-w-0 max-md:col-start-1 max-md:row-start-2">
				{detail ? (
					<p className="m-0 text-[16px] font-medium text-foreground wrap-anywhere">
						{detail.split("@").map((part, index) => (
							<Fragment key={part}>
								{index > 0 ? (
									<>
										<wbr />@
									</>
								) : null}
								{part}
							</Fragment>
						))}
					</p>
				) : null}
				{description ? (
					<p
						id={`${link.id}-featured-description`}
						className="m-0 mt-0.5 text-[15px] leading-snug text-muted-foreground"
					>
						{description}
					</p>
				) : null}
			</div>
			<span
				aria-hidden="true"
				className="grid size-12 place-items-center rounded-full border border-line-strong text-lg text-foreground transition-[background-color,color,border-color] duration-(--motion-control) ease-trace group-has-[a:active]:scale-95 max-md:row-span-2 pointer-fine:group-hover:border-foreground pointer-fine:group-hover:bg-foreground pointer-fine:group-hover:text-background"
			>
				{destinationArrows[destination]}
			</span>
		</li>
	);
}

export function FeaturedLinks({ links, kind }: { links: ProfileLinkContent[]; kind: LinkKind }) {
	if (!links.length) return null;
	return (
		<section aria-labelledby="featured-links-title" data-slot="links-featured">
			<h2 id="featured-links-title" className="sr-only">
				Good places to start
			</h2>
			<ul className="m-0 grid list-none p-0">
				{links.map((link) => (
					<FeaturedLink key={link.id} link={link} kind={kind} />
				))}
			</ul>
		</section>
	);
}
