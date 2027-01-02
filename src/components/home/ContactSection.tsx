import { withListKeys } from "../list-keys";
import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, m } from "motion/react";
import type { LinkContent } from "../../types/content";
import {
	LocalTime,
	TraceLine,
	useCopyToClipboard,
	usePrefersReducedMotion,
	useSpotlight,
} from "@/components/motion";
import { Section, StatusDot } from "@/components/ui/portfolio";
import { SmartLink } from "./links";

interface ContactSectionProps {
	title: string;
	intro: string;
	availability: string;
	responseTime?: string;
	email: string;
	links: LinkContent[];
	timeZone?: string;
	city?: string;
}

const TAUGHT_KEY = "copy-email-taught";

function wasTaught(): boolean {
	try {
		return sessionStorage.getItem(TAUGHT_KEY) !== null;
	} catch {
		return false;
	}
}

function subscribeNever() {
	return () => undefined;
}

function notTaught() {
	return false;
}

function rememberTaught() {
	try {
		sessionStorage.setItem(TAUGHT_KEY, "1");
	} catch {
		return;
	}
}

const SPRING = { type: "spring", stiffness: 420, damping: 26, mass: 0.7 } as const;

function CopyEmail({ email }: { email: string }) {
	const { status, copy } = useCopyToClipboard(2400);
	const reduceMotion = usePrefersReducedMotion();
	const [burst, setBurst] = useState(0);
	const [copiedHere, setCopiedHere] = useState(false);
	const taughtBefore = useSyncExternalStore(subscribeNever, wasTaught, notTaught);
	const taught = copiedHere || taughtBefore;
	const copied = status === "copied";
	const failed = status === "failed";
	return (
		<>
			<m.button
				type="button"
				onClick={async () => {
					const ok = await copy(email);
					if (ok) {
						setCopiedHere(true);
						rememberTaught();
					}
					if (ok && !reduceMotion) setBurst((value) => value + 1);
				}}
				whileTap={reduceMotion ? undefined : { scale: 0.96 }}
				transition={SPRING}
				aria-label={`Copy my email address, ${email}`}
				data-wisp-target="contact-email"
				className="peer group/copy relative isolate inline-flex min-h-16 max-w-full items-center gap-3 rounded-full bg-foreground py-3 pr-2.5 pl-5 text-left text-background outline-offset-4 transition-[box-shadow] duration-(--motion-surface) ease-route pointer-fine:hover:shadow-[0_0_0_6px_color-mix(in_srgb,var(--theme-ink)_18%,transparent)] sm:gap-4 sm:pr-3 sm:pl-7"
			>
				<AnimatePresence>
					{burst > 0 && !reduceMotion ? (
						<m.span
							key={burst}
							aria-hidden="true"
							initial={{ opacity: 0.55, scale: 1 }}
							animate={{ opacity: 0, scale: 1.35 }}
							exit={{ opacity: 0 }}
							transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
							className="pointer-events-none absolute inset-0 -z-10 rounded-full border-2 border-primary-line"
						/>
					) : null}
				</AnimatePresence>
				<span className="min-w-0 text-[clamp(0.8125rem,3.8vw,1.5rem)] leading-tight font-[600] tracking-[-0.02em] wrap-anywhere">
					{email}
				</span>
				<span
					aria-hidden="true"
					className="relative grid size-10 shrink-0 place-items-center rounded-full bg-current/18"
				>
					<AnimatePresence mode="popLayout" initial={false}>
						{copied ? (
							<m.svg
								key="check"
								viewBox="0 0 16 16"
								className="size-[18px] fill-none stroke-current stroke-[2] [stroke-linecap:round] [stroke-linejoin:round]"
								initial={reduceMotion ? false : { scale: 0.4, opacity: 0, rotate: -20 }}
								animate={{ scale: 1, opacity: 1, rotate: 0 }}
								exit={reduceMotion ? undefined : { scale: 0.4, opacity: 0 }}
								transition={SPRING}
							>
								<m.path
									d="m3.5 8.4 3 2.85 6-6.5"
									initial={{ pathLength: reduceMotion ? 1 : 0 }}
									animate={{ pathLength: 1 }}
									transition={{ duration: 0.35, delay: 0.05 }}
								/>
							</m.svg>
						) : (
							<m.svg
								key="copy"
								viewBox="0 0 16 16"
								className="size-[18px] fill-none stroke-current stroke-[1.5] [stroke-linejoin:round]"
								initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
								animate={{ scale: 1, opacity: 1 }}
								exit={reduceMotion ? undefined : { scale: 0.4, opacity: 0 }}
								transition={SPRING}
							>
								<rect x="5.25" y="5.25" width="8" height="8" rx="2" />
								<path d="M10.75 5.25v-1.5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1.5" />
							</m.svg>
						)}
					</AnimatePresence>
				</span>
			</m.button>
			<p className="quiet-label m-0 min-h-5 text-muted-foreground" aria-live="polite">
				{copied ? (
					<span className="text-success">Email address copied.</span>
				) : failed ? (
					<span className="text-destructive">Couldn't copy. Use the mail link.</span>
				) : taught ? null : (
					<span className="font-sans text-[13px] tracking-normal normal-case opacity-0 transition-opacity duration-(--motion-control) pointer-coarse:opacity-100 [.peer:hover~*_&]:opacity-100 [.peer:focus-visible~*_&]:opacity-100">
						Press to copy the address.
					</span>
				)}
			</p>
		</>
	);
}

export function ContactSection({
	title,
	intro,
	availability,
	responseTime,
	email,
	links,
	timeZone = "Asia/Dhaka",
	city = "Dhaka",
}: ContactSectionProps) {
	const spotlight = useSpotlight<HTMLDivElement>({ size: 640 });
	const rowClass =
		"group/row flex min-h-14 w-full min-w-0 items-center justify-between gap-4 border-b border-line py-3 text-[15.5px] font-medium text-foreground no-underline active:scale-[0.985] transition-[color,translate,scale] duration-(--motion-control) motion-safe:pointer-fine:hover:translate-x-1.5 pointer-fine:hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
	return (
		<Section aria-labelledby="contact-title" id="contact">
			<div
				{...spotlight}
				data-ending=""
				className="relative isolate min-w-0 overflow-hidden rounded-tile px-[clamp(24px,5vw,72px)] pt-[clamp(40px,5vw,72px)] pb-[clamp(32px,4.4vw,64px)]"
			>
				<TraceLine
					orientation="horizontal"
					duration={6}
					restAt={0.62}
					className="absolute inset-x-[clamp(24px,6vw,88px)] top-0 w-auto"
				/>
				<div className="grid min-w-0 gap-x-[clamp(48px,6vw,96px)] gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
					<div className="min-w-0">
						<h2
							id="contact-title"
							className="m-0 max-w-[11ch] text-display text-balance wrap-anywhere"
						>
							{title}
						</h2>
						<p className="mt-7 mb-0 max-w-[46ch] text-lead text-ink-soft">{intro}</p>
						{email ? (
							<div className="mt-10 grid min-w-0 justify-items-start gap-3 md:mt-12">
								<CopyEmail email={email} />
							</div>
						) : null}
					</div>

					<div className="flex min-w-0 flex-col justify-start gap-10 border-t border-line pt-8 lg:justify-end lg:border-t-0 lg:pt-0">
						<dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-1">
							<div data-needs-script="" className="min-w-0">
								<dt className="text-[14px] text-muted-foreground">{city} time</dt>
								<dd className="m-0 mt-2 text-[1.75rem] leading-none font-[600] tracking-[-0.03em] text-foreground">
									<LocalTime
										timeZone={timeZone}
										showOffset
										className="[&>span]:ml-[0.6ch] [&>span]:font-mono [&>span]:text-[13px] [&>span]:font-normal [&>span]:tracking-normal"
									/>
								</dd>
							</div>
							{availability || responseTime ? (
								<div className="min-w-0">
									<dt className="text-[14px] text-muted-foreground">Availability</dt>
									<dd className="m-0 mt-2 flex items-start gap-2.5 text-[15.5px] leading-snug text-ink-soft">
										<StatusDot className="mt-[0.45em]" />
										<span>
											{availability}
											{availability && responseTime ? <br /> : null}
											{responseTime ? (
												<span className="text-muted-foreground">{responseTime}</span>
											) : null}
										</span>
									</dd>
								</div>
							) : null}
						</dl>
						<div className="min-w-0">
							<h3 className="m-0 text-[14px] font-normal text-muted-foreground">Or reach me</h3>
							<ul className="m-0 mt-2 grid list-none border-t border-line p-0">
								{email ? (
									<li className="min-w-0">
										<a href={`mailto:${email}`} className={rowClass}>
											<span>Open in your mail app</span>
											<span aria-hidden="true" className="text-muted-foreground">
												@
											</span>
										</a>
									</li>
								) : null}
								{withListKeys(links, (link) => JSON.stringify([link.href, link.label])).map(
									({ item: link, key }) => (
										<li key={key} className="min-w-0">
											<SmartLink link={link} describe className={rowClass} />
										</li>
									),
								)}
							</ul>
						</div>
					</div>
				</div>
			</div>
		</Section>
	);
}
