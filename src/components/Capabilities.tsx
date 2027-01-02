import "@/styles/capabilities.css";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { CapabilityContent } from "../types/content";
import { usePointerFine, usePrefersReducedMotion } from "@/components/motion";
import { Section, SectionHeading, TagList } from "@/components/ui/portfolio";
import { plateSag, supportsFor } from "./home/supports";

const SLIP_IN_VIEW = 0.6;
const SLIP_REST_MS = 1100;
const SLIP_HOLD_MS = 3200;
const supportHeadlineClass =
	"m-0 mt-3 max-w-[26ch] text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[1.2] font-[600] tracking-[-0.022em] text-balance text-foreground";

type Phase = "waiting" | "steady" | "slipped" | "standing";

export function HowIWork({ capabilities }: { capabilities: CapabilityContent[] }) {
	const baseId = useId();
	const supports = supportsFor(capabilities);
	const count = supports.length;
	const reducedMotion = usePrefersReducedMotion();
	const pointerFine = usePointerFine();
	const [goneId, setGoneId] = useState<string | null>(null);
	const manualGone = supports.findIndex((support) => support.id === goneId);
	if (goneId !== null && manualGone < 0) setGoneId(null);
	const [hovered, setHovered] = useState<string | null>(null);
	const [phase, setPhase] = useState<Phase>("waiting");
	const [announce, setAnnounce] = useState(false);
	const sceneRef = useRef<HTMLDivElement>(null);
	const controlRefs = useRef(new Map<string, HTMLButtonElement>());
	const hasSupports = count > 0;
	const invited = supports.findIndex((support) => support.capability.id === "access");
	const gone = phase === "slipped" && !reducedMotion ? Math.max(0, invited) : manualGone;

	useEffect(() => {
		const scene = sceneRef.current;
		if (!scene || !hasSupports || phase !== "waiting" || reducedMotion) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry || entry.intersectionRatio < SLIP_IN_VIEW) return;
				observer.disconnect();
				setPhase((current) => (current === "waiting" ? "steady" : current));
			},
			{ threshold: SLIP_IN_VIEW },
		);
		observer.observe(scene);
		return () => observer.disconnect();
	}, [phase, reducedMotion, hasSupports]);

	useEffect(() => {
		if (phase !== "steady" && phase !== "slipped") return;
		const timer = window.setTimeout(
			() => setPhase((current) => (current === "steady" ? "slipped" : "standing")),
			phase === "steady" ? SLIP_REST_MS : SLIP_HOLD_MS,
		);
		return () => window.clearTimeout(timer);
	}, [phase]);

	if (!hasSupports) return null;

	const takeOver = () => {
		setPhase("standing");
		setAnnounce(true);
	};
	const toggle = (id: string) => {
		takeOver();
		setGoneId(supports[gone]?.id === id ? null : id);
	};
	const restore = () => {
		takeOver();
		setGoneId(null);
		if (goneId !== null) controlRefs.current.get(goneId)?.focus();
	};

	const out = supports[manualGone];
	const announcement = out
		? `${out.label} is out. ${out.without}`
		: "Every support is back. Everything works.";

	const { tilt, drop } = plateSag(gone, count);
	const crackAt = gone < 0 ? 50 : ((gone + 0.5) / count) * 100;

	return (
		<Section aria-labelledby="approach-title" id="how-i-work" className="-mb-14 text-foreground">
			<SectionHeading
				id="approach-title"
				title="What a feature stands on."
				description="Pull a support out to see what your users would feel, and what I do about it."
			/>

			<div
				data-slot="supports"
				className="hw group/hw relative isolate min-w-0 overflow-hidden p-[clamp(16px,3.6vw,48px)]"
				style={
					{
						"--n": count,
						"--tilt": `${tilt}deg`,
						"--drop": `${drop}px`,
						"--crack": `${crackAt}%`,
						"--pivot":
							gone < 0
								? "50%"
								: gone < (count - 1) / 2
									? "100%"
									: gone > (count - 1) / 2
										? "0%"
										: "50%",
					} as CSSProperties
				}
				data-broken={gone >= 0 ? "" : undefined}
				data-self={gone >= 0 && manualGone < 0 ? "" : undefined}
				data-touched={announce ? "" : undefined}
			>
				<div ref={sceneRef} aria-hidden="true" className="relative [--gap:clamp(8px,2vw,20px)]">
					<div className="hw-plate relative z-2 flex min-h-[clamp(52px,6vw,64px)] flex-wrap items-center justify-between gap-x-3 py-1.5 rounded-[18px] border border-line-strong px-[clamp(16px,2.4vw,26px)] group-data-[broken]/hw:border-[color-mix(in_srgb,var(--theme-signal)_38%,var(--theme-line-strong))]">
						<span className="text-[15px] font-[620] tracking-[-0.012em] whitespace-nowrap">
							Your product
						</span>
						<span className="inline-flex min-w-0 items-center gap-2 text-[13px] whitespace-nowrap text-ink-soft">
							<span className="hw-plate-dot relative size-[7px] flex-none rounded-full" />
							<span className="hw-plate-label grid justify-items-start *:col-start-1 *:row-start-1">
								<span className="hw-plate-ok">Everything works</span>
								<span className="hw-plate-bad">Something’s wrong</span>
							</span>
						</span>
						<svg className="hw-crack" viewBox="0 0 24 40" preserveAspectRatio="none">
							<path pathLength={1} d="M11 0 L14 12 L9 22 L13 31 L12 40" />
						</svg>
					</div>
					<div className="grid [grid-template-columns:repeat(var(--n),minmax(0,1fr))] gap-(--gap)">
						{supports.map((support, index) => (
							<span
								key={support.id}
								className="hw-pillar relative grid h-[clamp(84px,11vw,136px)] justify-items-center overflow-clip"
								data-out={index === gone ? "" : undefined}
								data-hover={
									pointerFine && support.id === hovered && index !== gone ? "" : undefined
								}
							>
								<span className="hw-ghost" />
								<span className="hw-pillar-body" />
							</span>
						))}
					</div>
					<span className="hw-rule block h-px" />
				</div>

				<div
					role="group"
					aria-labelledby={`${baseId}-controls`}
					className="mt-4 grid min-w-0 grid-cols-2 gap-2 md:grid-cols-3 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))] lg:gap-[clamp(8px,2vw,20px)]"
				>
					<p id={`${baseId}-controls`} className="sr-only">
						Pull one out
					</p>
					{supports.map((support, index) => (
						<button
							key={support.id}
							ref={(node) => {
								if (node) controlRefs.current.set(support.id, node);
								else controlRefs.current.delete(support.id);
							}}
							type="button"
							aria-pressed={index === gone}
							onClick={() => toggle(support.id)}
							onPointerEnter={(event) => {
								if (pointerFine && event.pointerType === "mouse") setHovered(support.id);
							}}
							onPointerLeave={() => setHovered(null)}
							className="hw-control group/control flex min-h-12 min-w-0 cursor-pointer flex-col justify-start max-md:justify-center rounded-inner border border-line bg-ink/2 px-3.5 py-3 text-left text-foreground pointer-fine:hover:not-aria-pressed:border-line-strong pointer-fine:hover:not-aria-pressed:bg-ink/4 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-signal/45 aria-pressed:bg-signal/7"
						>
							<span className="flex w-full min-w-0 items-center justify-between gap-2">
								<span className="min-w-0 text-[15px] leading-tight font-semibold tracking-tight max-[359px]:text-[14px] wrap-anywhere">
									{support.label}
								</span>
								<span
									aria-hidden="true"
									className="hw-control-icon grid size-4 flex-none text-muted-foreground group-aria-pressed/control:rotate-180 group-aria-pressed/control:text-signal"
								>
									<svg viewBox="0 0 16 16" fill="none">
										<path
											d="M8 3v10M4 9l4 4 4-4"
											stroke="currentColor"
											strokeWidth="1.6"
											strokeLinecap="round"
											strokeLinejoin="round"
										/>
									</svg>
								</span>
							</span>
							<span className="mt-0.5 block text-[13px] leading-snug text-ink-soft max-md:hidden">
								{index === gone ? "Out. Tap to put it back." : support.capability.title}
							</span>
						</button>
					))}
				</div>

				<p className="sr-only" aria-live="polite">
					{announce ? announcement : ""}
				</p>
				<div className="hw-readouts mt-[clamp(24px,3vw,36px)] grid min-w-0">
					<div className="hw-readout" data-on={gone < 0 ? "" : undefined} inert={gone >= 0}>
						<p className="m-0 max-w-[58ch] text-lead text-ink-soft">
							{"Your users never notice any of this. That’s the point: pull one out."}
						</p>
					</div>
					{supports.map((support, index) => (
						<div
							key={support.id}
							className="hw-readout"
							data-on={index === gone ? "" : undefined}
							inert={index !== gone}
						>
							<div className="grid min-w-0 gap-x-[clamp(32px,5vw,72px)] gap-y-5 md:grid-cols-2">
								<div className="min-w-0">
									<p className="quiet-label m-0 flex items-center gap-2 text-signal">
										<span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
										Without {support.label.toLowerCase()}
									</p>
									<p className={supportHeadlineClass}>{support.without}</p>
								</div>
								<div className="grid min-w-0 content-start gap-2">
									<p className="m-0 text-small text-ink-soft">
										What I do about it ·{" "}
										<span className="font-semibold text-foreground">
											{support.capability.title}
										</span>
									</p>
									{support.capability.description ? (
										<p className="m-0 max-w-[62ch] text-[16px] leading-[1.55] text-ink-soft">
											{support.capability.description}
										</p>
									) : null}
									{support.capability.tools.length > 0 ? (
										<TagList items={support.capability.tools} className="mt-1.5" />
									) : null}
									<button
										type="button"
										onClick={restore}
										disabled={manualGone !== index}
										className="pressable disabled:invisible mt-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-line-strong px-4 text-[14px] font-medium text-foreground transition-[border-color,scale] duration-(--motion-control) ease-trace pointer-fine:hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
									>
										<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="size-3.5">
											<path
												d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3M3.5 2.5v2.6h2.6"
												stroke="currentColor"
												strokeWidth="1.5"
												strokeLinecap="round"
												strokeLinejoin="round"
											/>
										</svg>
										Put it back
									</button>
								</div>
							</div>
						</div>
					))}
				</div>
			</div>
		</Section>
	);
}
