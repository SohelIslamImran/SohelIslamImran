import "../work/project-hue.css";
import { useEffect, useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CopyButton } from "../motion/CopyButton";
import { usePointerFine, usePrefersReducedMotion } from "../motion/hooks";
import { TraceLine } from "../motion/TraceLine";
import { Kbd } from "../ui/portfolio";
import { cn } from "@/lib/utils";
import { useCommandPalette } from "./CommandPaletteProvider";
import { ArrowRightIcon } from "./icons";
import { useRoutePublicContent } from "./public-content";
import { AccentSwitcher } from "../AccentSwitcher";
import { hasPublicNotes } from "@/lib/field-notes";

const footerLinkClassName =
	"inline-flex min-h-11 items-center text-[15px] text-ink-soft no-underline transition-colors duration-(--motion-control) hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9";
const bottomLinkClassName =
	"inline-flex min-h-11 items-center text-ink-soft no-underline transition-colors duration-(--motion-control) hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9";
const wordmarkTypeClass =
	"block text-[clamp(2rem,13.02cqi,14rem)] leading-[0.86] font-[540] tracking-[-0.045em] whitespace-nowrap";

const SOURCE_HREF = "https://github.com/SohelIslamImran/SohelIslamImran";

function isExternal(href: string) {
	return /^https?:\/\//iu.test(href);
}

const PROJECT_ENDINGS: Record<string, string> = {
	kuno: "Who should be allowed to do what?",
	tilleli: "What happens after someone taps Buy?",
	rizq: "How do the zakat rules become code?",
};

function pageEnding(pathname: string, notes: boolean) {
	if (pathname === "/" || pathname === "/story" || pathname === "/links") return null;
	if (pathname === "/resume") {
		return { title: "Hiring for something like this?", text: "Tell me what the team will own." };
	}
	if (pathname === "/work") {
		return {
			title: "Have a product that needs this kind of care?",
			text: "Tell me what it does and what worries you.",
		};
	}
	if (pathname.startsWith("/work/")) {
		const title = PROJECT_ENDINGS[pathname.slice("/work/".length).replace(/\/$/u, "")];
		if (title) return { title, text: "Ask. I like explaining the parts that don't fit on a page." };
		return {
			title: "Want to know how a part of this works?",
			text: "Ask. I like explaining the parts that don't fit on a page.",
		};
	}
	if (notes && pathname.startsWith("/field-notes")) {
		return { title: "Been there too?", text: "Write back. I read everything." };
	}
	return { title: "Looking for something else?", text: "Ask me. Email reaches me fastest." };
}

function FooterContact({
	ending,
	email,
	elsewhere,
	hue,
}: {
	ending: { title: string; text: string };
	email: string;
	elsewhere: { label: string; href: string }[];
	hue?: string;
}) {
	return (
		<section
			aria-label="Contact"
			data-slot="footer-contact"
			data-hue={hue}
			data-field={hue ? "" : undefined}
			data-ending={hue ? undefined : ""}
			className="mb-[clamp(40px,5vw,64px)] rounded-tile bg-surface-solid p-[clamp(24px,4vw,56px)] max-[344px]:px-2.5 grid min-w-0 items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto]"
		>
			<div className="min-w-0">
				<h2 className="m-0 max-w-[24ch] text-title text-balance">{ending.title}</h2>
				<p className="mt-3 mb-0 max-w-[52ch] text-body text-ink-soft">{ending.text}</p>
			</div>
			<div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
				<CopyButton
					value={email}
					label={email}
					copiedLabel="Email copied. Talk soon."
					variant="ink"
					announcement="Email copied. Talk soon."
					className="max-w-full"
				/>
				{elsewhere.map((link) =>
					isExternal(link.href) ? (
						<a
							key={link.href}
							href={link.href}
							target="_blank"
							rel="noreferrer"
							className={cn(footerLinkClassName, "gap-1.5")}
						>
							{link.label}
							<span aria-hidden="true">↗</span>
							<span className="sr-only">, opens in a new tab</span>
						</a>
					) : null,
				)}
			</div>
		</section>
	);
}

export function SiteFooter() {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const content = useRoutePublicContent();
	const palette = useCommandPalette();
	const name = content?.identity.name.trim() || "Sohel Islam Imran";
	const email = (content?.identity.email || content?.contact.email || "").trim();
	const hasNotes = hasPublicNotes(content);
	const ending = pageEnding(pathname, hasNotes);
	const slug = pathname.startsWith("/work/")
		? pathname.slice("/work/".length).replace(/\/$/u, "")
		: "";
	const project = slug ? content?.projects.find((item) => item.slug.trim() === slug) : undefined;
	const siteProject = content?.projects.find((project) => project.slug.trim() === "portfolio");
	const elsewhere = (content?.contact.links ?? [])
		.map((link) => ({ label: link.label.trim(), href: link.href.trim() }))
		.filter((link) => link.label && link.href && !link.href.startsWith("#"));

	return (
		<footer
			data-slot="site-footer"
			className={cn(
				"relative min-w-0 overflow-x-clip",
				ending ? "mt-section-sm" : "mt-[clamp(24px,3vw,48px)]",
				"pb-[calc(var(--dock-space-bottom)+28px)] md:pb-10",
			)}
		>
			<div className="shell">
				{ending && email ? (
					<FooterContact ending={ending} email={email} elsewhere={elsewhere} hue={project?.id} />
				) : null}
				<TraceLine orientation="horizontal" duration={5.5} restAt={0.18} once className="w-full" />
				<nav
					aria-label="Footer"
					className="mt-[clamp(32px,4vw,56px)] grid min-w-0 grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3"
				>
					<div className="min-w-0">
						<h2 className="m-0 mb-3 text-[14px] font-normal text-muted-foreground">Site</h2>
						<ul className="m-0 grid list-none p-0">
							<li>
								<Link preload={false} to="/" className={footerLinkClassName}>
									Home
								</Link>
							</li>
							<li>
								<Link
									preload={false}
									to="/work"
									search={{ group: "all" }}
									className={footerLinkClassName}
								>
									Work
								</Link>
							</li>
							<li>
								<Link preload={false} to="/story" className={footerLinkClassName}>
									Story
								</Link>
							</li>
							<li>
								<Link preload={false} to="/resume" className={footerLinkClassName}>
									Résumé
								</Link>
							</li>
						</ul>
					</div>
					<div className="min-w-0">
						<h2 className="m-0 mb-3 text-[14px] font-normal text-muted-foreground">More</h2>
						<ul className="m-0 grid list-none p-0">
							<li>
								<Link
									preload={false}
									to="/links"
									search={{ kind: "all" }}
									className={footerLinkClassName}
								>
									Links
								</Link>
							</li>
							{hasNotes && (
								<li>
									<Link preload={false} to="/field-notes" className={footerLinkClassName}>
										Field notes
									</Link>
								</li>
							)}
							<li>
								<a href="/rss.xml" className={footerLinkClassName}>
									RSS
								</a>
							</li>
							<li>
								<a
									href={SOURCE_HREF}
									target="_blank"
									rel="noreferrer"
									className={footerLinkClassName}
								>
									Source <span aria-hidden="true">&nbsp;↗</span>
									<span className="sr-only">, opens in a new tab</span>
								</a>
							</li>
						</ul>
					</div>
					<div className="min-w-0 max-sm:col-span-2">
						<h2 className="m-0 mb-3 text-[14px] font-normal text-muted-foreground">Search</h2>
						{palette ? (
							<button
								type="button"
								onClick={() => palette.open()}
								className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full whitespace-nowrap border-0 bg-transparent px-0 text-[14px] text-ink-soft outline-hidden hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9"
							>
								<span>
									<span className="max-lg:hidden">Search, or type</span>
									<span className="lg:hidden">Type</span>
								</span>
								<Kbd>&gt;</Kbd>
								<span>for a terminal</span>
								<ArrowRightIcon className="size-4" />
							</button>
						) : null}
						<div className="mt-1 flex min-h-11 items-center gap-2 text-[14px] text-ink-soft md:hidden">
							<span aria-hidden="true">Appearance</span>
							<AccentSwitcher />
						</div>
					</div>
				</nav>
				{pathname === "/" || pathname === "/story" ? <FooterWordmark name={name} /> : null}
				<FooterBottom name={name} siteSlug={siteProject?.slug.trim()} />
			</div>
		</footer>
	);
}

function FooterWordmark({ name }: { name: string }) {
	const wordmarkRef = useRef<HTMLParagraphElement>(null);
	const pointerFine = usePointerFine();
	const reduceMotion = usePrefersReducedMotion();
	const traceLightEnabled = pointerFine && !reduceMotion;

	useEffect(() => {
		const element = wordmarkRef.current;
		if (!element || !traceLightEnabled) return;

		let frame = 0;
		let clientX = 0;
		let clientY = 0;

		const writePosition = () => {
			frame = 0;
			const rect = element.getBoundingClientRect();
			element.style.setProperty("--wm-x", `${clientX - rect.left}px`);
			element.style.setProperty("--wm-y", `${clientY - rect.top}px`);
		};

		const schedulePosition = (x: number, y: number) => {
			clientX = x;
			clientY = y;
			if (!frame) frame = window.requestAnimationFrame(writePosition);
		};

		const onPointerEnter = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;
			const rect = element.getBoundingClientRect();
			element.style.setProperty("--wm-x", `${event.clientX - rect.left}px`);
			element.style.setProperty("--wm-y", `${event.clientY - rect.top}px`);
			element.setAttribute("data-lit", "");
		};

		const onPointerMove = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;
			if (!element.hasAttribute("data-lit")) {
				element.setAttribute("data-lit", "");
			}
			schedulePosition(event.clientX, event.clientY);
		};

		const onPointerLeave = () => {
			if (frame) {
				window.cancelAnimationFrame(frame);
				frame = 0;
			}
			element.removeAttribute("data-lit");
		};

		element.addEventListener("pointerenter", onPointerEnter);
		element.addEventListener("pointermove", onPointerMove, { passive: true });
		element.addEventListener("pointerleave", onPointerLeave);

		return () => {
			if (frame) window.cancelAnimationFrame(frame);
			element.removeEventListener("pointerenter", onPointerEnter);
			element.removeEventListener("pointermove", onPointerMove);
			element.removeEventListener("pointerleave", onPointerLeave);
			element.removeAttribute("data-lit");
		};
	}, [traceLightEnabled]);

	return (
		<p
			ref={wordmarkRef}
			aria-hidden="true"
			data-slot="footer-wordmark"
			className="relative m-0 mt-[clamp(56px,9vw,120px)] @container select-none"
		>
			<span className={cn("footer-wordmark__front relative", wordmarkTypeClass)}>{name}</span>
			<span
				aria-hidden="true"
				className={cn(
					"footer-wordmark__light pointer-events-none absolute inset-0",
					wordmarkTypeClass,
				)}
			>
				{name}
			</span>
		</p>
	);
}

function FooterBottom({ name, siteSlug }: { name: string; siteSlug?: string }) {
	return (
		<div className="mt-8 flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6 text-[13px] text-muted-foreground">
			<p className="m-0" suppressHydrationWarning>
				© {new Date().getUTCFullYear()} {name}
			</p>
			<div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
				{siteSlug ? (
					<Link
						preload={false}
						to="/work/$slug"
						params={{ slug: siteSlug }}
						className={bottomLinkClassName}
					>
						How this site is built
					</Link>
				) : null}
				<a href="#main-content" className={bottomLinkClassName}>
					Back to top&nbsp;<span aria-hidden="true">↑</span>
				</a>
			</div>
		</div>
	);
}
