import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { ProjectContent } from "../../types/content";
import type { PreviewAnchor } from "./ProjectPreviewCard";
import { projectSlug, type WorkGroup } from "./project-utils";

const loadCard = () => import("./ProjectPreviewCard");
const ProjectPreviewCard = lazy(loadCard);

function measure(link: HTMLAnchorElement): PreviewAnchor {
	const page = link.ownerDocument;
	return {
		rect: link.getBoundingClientRect(),
		viewWidth: page.documentElement.clientWidth,
		viewHeight: page.documentElement.clientHeight,
		portal: page.body,
	};
}

const OPEN_DELAY = 500;
const CLOSE_DELAY = 120;

export function ProjectPreviewLink({
	project,
	children,
	className,
	workGroup,
	viewTransition,
}: {
	project: ProjectContent;
	children: ReactNode;
	className?: string;
	workGroup?: WorkGroup;
	viewTransition?: boolean;
}) {
	const linkRef = useRef<HTMLAnchorElement>(null);
	const timer = useRef<number | undefined>(undefined);
	const [anchor, setAnchor] = useState<PreviewAnchor | null>(null);

	const clear = () => window.clearTimeout(timer.current);
	const show = (delay: number) => {
		clear();
		timer.current = window.setTimeout(() => {
			const element = linkRef.current;
			if (element) setAnchor(measure(element));
		}, delay);
	};
	const hide = (delay = 0) => {
		clear();
		timer.current = window.setTimeout(() => setAnchor(null), delay);
	};

	const open = anchor !== null;
	useEffect(() => {
		if (!open) return;
		let frame = 0;
		const follow = () => {
			if (frame) return;
			frame = window.requestAnimationFrame(() => {
				frame = 0;
				const link = linkRef.current;
				if (!link) {
					setAnchor(null);
					return;
				}
				const next = measure(link);
				const inView = next.rect.bottom > 0 && next.rect.top < next.viewHeight;
				setAnchor(inView || link === link.ownerDocument.activeElement ? next : null);
			});
		};
		window.addEventListener("scroll", follow, { passive: true });
		window.addEventListener("resize", follow);
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("scroll", follow);
			window.removeEventListener("resize", follow);
		};
	}, [open]);
	useEffect(() => clear, []);

	return (
		<>
			<Link
				ref={linkRef}
				to="/work/$slug"
				params={{ slug: projectSlug(project) }}
				state={workGroup ? { workGroup } : undefined}
				viewTransition={viewTransition}
				className={className}
				onPointerEnter={(event) => {
					if (event.pointerType !== "mouse") return;
					void loadCard();
					show(OPEN_DELAY);
				}}
				onPointerLeave={() => hide(CLOSE_DELAY)}
				onFocus={(event) => {
					if (event.currentTarget.matches(":focus-visible")) show(0);
				}}
				onBlur={() => hide()}
				onKeyDown={(event) => {
					if (event.key === "Escape" && open) {
						event.stopPropagation();
						hide();
					}
				}}
				onClick={() => hide()}
			>
				{children}
			</Link>
			{anchor ? (
				<Suspense fallback={null}>
					<ProjectPreviewCard project={project} anchor={anchor} />
				</Suspense>
			) : null}
		</>
	);
}
