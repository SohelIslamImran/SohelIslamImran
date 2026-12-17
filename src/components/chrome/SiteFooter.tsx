import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CopyButton } from "../motion/CopyButton";
import { usePointerFine, usePrefersReducedMotion } from "../motion/hooks";
import { TraceLine } from "../motion/TraceLine";
import { Kbd, MonoLabel, StatusDot } from "../ui/portfolio";
import { buttonVariants } from "../ui/button";
import { cn } from "@/lib/utils";
import { useCommandPalette } from "./CommandPaletteProvider";
import { ArrowRightIcon } from "./icons";
import { useRoutePublicContent } from "./public-content";
import { TraceStack } from "./StatusScene";
import { hasPublicNotes } from "@/lib/field-notes";

const footerLinkClassName =
	"inline-flex min-h-11 items-center text-[15px] text-ink-soft no-underline transition-colors duration-200 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9";
const bottomLinkClassName =
	"inline-flex min-h-11 items-center text-ink-soft no-underline transition-colors duration-200 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-6";
const wordmarkTypeClass =
	"block text-[clamp(2rem,12.8cqi,14rem)] leading-[0.9] font-[640] tracking-[-0.055em] whitespace-nowrap";

const END_LAYERS = [
	{ label: "Interface" },
	{ label: "API" },
	{ label: "Data" },
	{ label: "Security" },
	{ label: "Infrastructure" },
	{ label: "Release", note: "end of trace", tone: "accent" as const },
];

const SOURCE_HREF = "https://github.com/SohelIslamImran/SohelIslamImran";

function isExternal(href: string) {
	return /^https?:\/\//iu.test(href);
}

export function SiteFooter() {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const compact = pathname === "/" || pathname === "/story" || pathname === "/links";
	const content = useRoutePublicContent();
	const palette = useCommandPalette();
	const [spread, setSpread] = useState(false);
	const wordmarkRef = useRef<HTMLParagraphElement>(null);
	const pointerFine = usePointerFine();
	const reduceMotion = usePrefersReducedMotion();
	const traceLightEnabled = pointerFine && !reduceMotion;
	const name = content?.identity.name.trim() || "Sohel Islam Imran";
	const email = (content?.identity.email || content?.contact.email || "").trim();
	const availability = content?.identity.availability.trim() ?? "";
	const hasNotes = hasPublicNotes(content);
	const siteProject = content?.projects.find((project) => project.slug.trim() === "portfolio");
	const elsewhere = (content?.contact.links ?? [])
		.map((link) => ({ label: link.label.trim(), href: link.href.trim() }))
		.filter((link) => link.label && link.href && !link.href.startsWith("#"));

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
		<footer
			data-slot="site-footer"
			className="relative mt-section-sm min-w-0 overflow-x-clip pb-[calc(var(--dock-space-bottom)+28px)] md:pb-10"
		>
			<div className="shell">
				<TraceLine orientation="horizontal" duration={5.5} restAt={0.18} className="w-full" />
				{!compact && (
					<div
						className="grid min-w-0 items-center gap-x-10 gap-y-6 pt-[clamp(40px,6vw,80px)] md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]"
						onPointerEnter={(event) => {
							if (event.pointerType === "mouse") setSpread(true);
						}}
						onPointerLeave={() => setSpread(false)}
						onFocus={() => setSpread(true)}
						onBlur={(event) => {
							if (!event.currentTarget.contains(event.relatedTarget as Node | null))
								setSpread(false);
						}}
					>
						<div className="min-w-0">
							<MonoLabel tone="muted" className="flex items-center gap-2.5">
								<StatusDot />
								<span>{availability || "Contact"}</span>
							</MonoLabel>
							<h2 className="mt-5 mb-0 max-w-[16ch] text-title text-balance">
								What is your team building?
							</h2>
							<p className="mt-4 mb-0 max-w-[44ch] text-lead text-muted-foreground">
								Hiring? Tell me what the team will own. Email reaches me fastest.
							</p>
							<div className="mt-8 flex min-w-0 flex-wrap items-center gap-3">
								{email ? (
									<CopyButton
										value={email}
										label={email}
										copiedLabel="Email copied. Talk soon."
										variant="ink"
										announcement="Email copied. Talk soon."
										className="max-w-full"
									/>
								) : null}
								{elsewhere.map((link) =>
									isExternal(link.href) ? (
										<a
											key={link.href}
											href={link.href}
											target="_blank"
											rel="noreferrer"
											className={cn(buttonVariants({ variant: "outline" }), "gap-1.5")}
										>
											{link.label}
											<span aria-hidden="true">↗</span>
											<span className="sr-only">, opens in a new tab</span>
										</a>
									) : null,
								)}
							</div>
						</div>
						<div className="relative min-w-0 max-md:-mx-4 max-md:-mb-4">
							<TraceStack
								layers={END_LAYERS}
								open={spread}
								className="trace-stack--footer h-[300px] w-full md:h-[380px]"
							/>
							<p
								aria-hidden="true"
								className="mono-label m-0 -mt-3 text-center text-muted-foreground md:-mt-6"
							>
								6 layers · trace complete
							</p>
						</div>
					</div>
				)}
				<nav
					aria-label="Footer"
					className="mt-[clamp(48px,7vw,88px)] grid min-w-0 grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3"
				>
					<div className="min-w-0">
						<MonoLabel className="mb-3 block">Site</MonoLabel>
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
						<MonoLabel className="mb-3 block">More</MonoLabel>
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
						<MonoLabel className="mb-3 block">Search</MonoLabel>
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
					</div>
				</nav>
				<p
					ref={wordmarkRef}
					aria-hidden="true"
					data-slot="footer-wordmark"
					className="relative m-0 mt-[clamp(56px,9vw,120px)] @container select-none"
				>
					<span className={cn("footer-wordmark__back absolute inset-0", wordmarkTypeClass)}>
						{name}
					</span>
					<span
						className={cn(
							"footer-wordmark__front relative bg-linear-to-b/srgb from-ink from-10% to-paper to-92% bg-clip-text text-transparent",
							wordmarkTypeClass,
						)}
					>
						{name}
					</span>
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
				<FooterBottom name={name} siteSlug={siteProject?.slug.trim()} />
			</div>
		</footer>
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
