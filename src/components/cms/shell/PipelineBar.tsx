/**
 * Sticky 56px Pipeline Bar: a five-state machine (synced, dirty, saving,
 * draft ahead, invalid) visualizing `Draft r42 ──●── Valid ── Live r39`.
 *
 * Never relies on hue alone: every state pairs color with an icon/glyph,
 * dash pattern, or explicit label. Includes the clickable issue jump list,
 * hydration-safe relative save timestamp, ⌘K trigger, single accent Publish
 * button, and the phone top bar + bottom glass action bar.
 */
import {
	type ComponentProps,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { RollingNumber } from "../../motion/RollingNumber";
import { Button } from "../../ui/button";
import { Kbd } from "../../ui/portfolio";
import {
	Popover,
	PopoverContent,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
} from "../../ui/popover";
import { useDraftSelector, useDraftStore } from "../draft/context";
import { useSettledIssues } from "../draft/use-settled-issues";
import { focusField } from "../fields";
import { sentenceCase } from "../fields/FieldFrame";
import { REDUCED, SPRING_MOVE } from "../motion";
import { resolvePathTarget } from "../release/diff";
import {
	AlertTriangleIcon,
	CheckCircleIcon,
	MenuIcon,
	PublishIcon,
	SaveIcon,
	SearchIcon,
} from "./cms-icons";
import { draftActionAvailability, saveDraftIfAvailable } from "./draft-actions";
import { LiveTrafficLink } from "./LiveTrafficLink";
import { StatusMark } from "./StatusMark";
import { useRelativeTime } from "./time";
import { useLiveReducedMotion } from "./use-live-reduced-motion";

export type PipelineStage = "synced" | "dirty" | "saving" | "ahead" | "invalid";

function usePipelineStage(
	publishFailed: boolean,
	saveFeedback: SaveFeedback,
): {
	stage: PipelineStage;
	phase: ComponentProps<typeof StatusMark>["phase"];
	label: string;
} {
	const count = useSettledIssues().all.length;
	return useDraftSelector((state) => {
		if (state.authExpired) {
			return { stage: "invalid", phase: "invalid", label: "Signed out" };
		}
		if (state.status === "conflict") {
			return { stage: "invalid", phase: "invalid", label: "Conflict" };
		}
		if (state.status === "error") {
			return {
				stage: "invalid",
				phase: "invalid",
				label: publishFailed ? "Publish failed" : "Save failed",
			};
		}
		if (count > 0) {
			return {
				stage: "invalid",
				phase: "invalid",
				label: `${count} ${count === 1 ? "error" : "errors"}`,
			};
		}
		if (state.status === "publishing") {
			return { stage: "saving", phase: "saving", label: "Publishing…" };
		}
		if (state.status === "saving" || saveFeedback === "saving") {
			return { stage: "saving", phase: "saving", label: "Saving…" };
		}
		if (state.dirty) {
			return { stage: "dirty", phase: "dirty", label: "Unsaved" };
		}
		const stage = state.ahead ? "ahead" : "synced";
		return {
			stage,
			phase: saveFeedback === "saved" ? "saved" : stage,
			label: state.ahead ? "Draft ahead" : "Synced",
		};
	});
}

function focusFieldAfterNavigation(path: string) {
	if (typeof window === "undefined") return;
	let attempts = 0;
	const tryFocus = () => {
		if (focusField(path)) return;
		attempts += 1;
		if (attempts < 20) window.requestAnimationFrame(tryFocus);
	};
	window.requestAnimationFrame(tryFocus);
}

function PipelineStatus({
	stage,
	phase,
	label,
	relativeSaved,
	draftRevision,
	publishedRevision,
	onResolveConflict,
	onReviewRelease,
}: ReturnType<typeof usePipelineStage> & {
	relativeSaved: string | null;
	draftRevision: number;
	publishedRevision: number;
	onResolveConflict: () => void;
	onReviewRelease: () => boolean;
}) {
	const [open, setOpen] = useState(false);
	const reviewingGate = useRef(false);
	const jumping = useRef(false);
	const navigate = useNavigate();
	const store = useDraftStore();
	const issues = useSettledIssues().all;
	const conflict = useDraftSelector((state) => state.conflict !== null);

	const jumpToIssue = (path: string) => {
		jumping.current = true;
		setOpen(false);
		const target = resolvePathTarget(path, store.getState().draft);
		if (target) {
			void navigate({
				to: "/cms/content/$section",
				params: { section: target.sectionId },
				search: target.itemId ? { item: target.itemId } : {},
				resetScroll: false,
				viewTransition: false,
			}).then(() => {
				focusFieldAfterNavigation(path);
			});
		} else {
			focusFieldAfterNavigation(path);
		}
	};

	return (
		<Popover
			open={open && !conflict}
			onOpenChange={(next) => {
				if (next && conflict) {
					setOpen(false);
					onResolveConflict();
				} else {
					if (next) {
						reviewingGate.current = false;
						jumping.current = false;
					}
					setOpen(next);
				}
			}}
		>
			<PopoverTrigger
				className="cms-status-pill cms-chrome-control cms-press min-h-[30px] w-[116px] flex-none rounded-(--cms-radius-toolbar) border border-(--status-line) bg-(--status-fill) px-2 text-[12px] font-[570] whitespace-nowrap text-(--status-ink) transition-[border-color] duration-(--cms-dur-fast) max-lg:min-h-11 max-sm:w-[112px] pointer-coarse:min-h-11 pointer-fine:hover:border-[color-mix(in_srgb,var(--status-ink)_26%,transparent)] aria-expanded:border-[color-mix(in_srgb,var(--status-ink)_27%,transparent)] aria-expanded:bg-[color-mix(in_srgb,var(--status-ink)_6%,var(--status-fill))]"
				data-stage={stage}
				aria-label={label}
			>
				<span className="flex items-center justify-center gap-[5px]" aria-hidden="true">
					<StatusMark phase={phase} />
					<span key={phase === "saved" ? "Saved" : label} className="cms-status-copy">
						{phase === "saved" ? "Saved" : label}
					</span>
				</span>
			</PopoverTrigger>
			<PopoverContent
				sideOffset={18}
				positionMethod="fixed"
				finalFocus={() => !reviewingGate.current && !jumping.current}
				className="cms-release-positioner w-auto rounded-none border-0 bg-transparent p-0 shadow-none ring-0 data-[ending-style]:animate-none data-[starting-style]:animate-none"
			>
				<div className="cms-release-popover cms-overlay cms-glass grid w-[min(292px,calc(100vw-24px))] gap-2.5 rounded-(--cms-radius-panel) border border-(--cms-glass-rim) p-3">
					<PopoverHeader className="flex flex-row items-center gap-2.5">
						<span
							data-stage={stage}
							className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-(--cms-well) text-primary-text data-[stage=invalid]:text-destructive data-[stage=synced]:text-success"
						>
							<StatusMark phase={phase} />
						</span>
						<div className="grid gap-0.5">
							<PopoverTitle className="text-[13px] leading-tight font-semibold">
								{issues.length > 0 ? "Validation errors" : "Release status"}
							</PopoverTitle>
							<span className="text-[11px] leading-tight text-muted-foreground">
								{issues.length > 0 ? "Select an error to open its field" : label}
							</span>
						</div>
					</PopoverHeader>
					<dl className="m-0 grid grid-cols-2 divide-x divide-line rounded-[12px] bg-(--cms-well) py-2.5">
						<div className="grid min-w-0 gap-0.5 px-2.5">
							<dt className="text-[11px] text-muted-foreground">Draft</dt>
							<dd className="m-0 font-mono text-[13px] font-medium tabular-nums">
								r{draftRevision}
							</dd>
							{relativeSaved ? (
								<dd className="m-0 text-[11px] text-muted-foreground">Saved {relativeSaved}</dd>
							) : null}
						</div>
						<div className="grid min-w-0 content-start gap-0.5 px-2.5">
							<dt className="text-[11px] text-muted-foreground">Live</dt>
							<dd className="m-0 font-mono text-[13px] font-medium tabular-nums">
								r{publishedRevision}
							</dd>
						</div>
					</dl>
					{issues.length === 0 ? (
						<Link
							to="/cms/release"
							preload="intent"
							viewTransition={false}
							onClick={(event) => {
								if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
									if (onReviewRelease()) {
										reviewingGate.current = true;
										event.preventDefault();
									}
									setOpen(false);
								}
							}}
							className="cms-press cms-chrome-control flex min-h-11 items-center justify-between gap-2 rounded-[10px] px-2.5 text-[13px] font-medium text-primary-text no-underline"
						>
							Review changes <span aria-hidden="true">→</span>
						</Link>
					) : (
						<ul className="m-0 grid max-h-[300px] list-none gap-1 overflow-y-auto p-0">
							{issues.map((issue, index) => {
								const target = resolvePathTarget(issue.path, store.getState().draft);
								return (
									<li key={`${issue.path}-${index}`}>
										<button
											type="button"
											onClick={() => jumpToIssue(issue.path)}
											className="cms-press cms-chrome-control grid min-h-11 w-full gap-0.5 rounded-[10px] border border-transparent px-2.5 py-2 text-left transition-colors duration-150 hover:border-line hover:bg-[color-mix(in_srgb,var(--theme-ink)_5%,transparent)]"
										>
											<div className="flex items-center justify-between gap-2">
												<span className="text-[12.5px] font-medium text-foreground">
													{target ? `${target.sectionLabel} · ${target.fieldLabel}` : issue.path}
												</span>
												<span
													aria-hidden="true"
													className="font-mono text-[11px] text-primary-text"
												>
													→
												</span>
											</div>
											<code className="truncate font-mono text-[11px] text-muted-foreground">
												{issue.path}
											</code>
											<span className="text-[12px] text-destructive">
												{sentenceCase(issue.message)}
											</span>
										</button>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}

export function PipelineBar({
	onOpenCommandBar,
	onOpenDrawer,
	onResolveConflict,
	onRequestPublish,
	onReviewRelease,
	publishFailed,
	publishSweepKey,
	saveFeedback,
	children,
}: {
	onOpenCommandBar: (trigger: HTMLButtonElement) => void;
	onOpenDrawer: () => void;
	onResolveConflict: () => void;
	onRequestPublish: () => void;
	onReviewRelease: () => boolean;
	publishFailed: boolean;
	publishSweepKey: number;
	saveFeedback: SaveFeedback;
	children: ReactNode;
}) {
	const { stage, phase, label } = usePipelineStage(publishFailed, saveFeedback);
	const draftRevision = useDraftSelector((state) => state.draftRevision);
	const announcedSave = useRef<number | null>(null);
	if (stage === "ahead" && phase === "saved") announcedSave.current = draftRevision;
	else if (stage !== "ahead") announcedSave.current = null;
	// The live region speaks once per settled outcome: progress (Unsaved,
	// Saving…, Publishing…) stays in the visible pill, and each completed save
	// names its revision so a second save in a row is still announced.
	const settledAnnouncement = useRef("");
	if (stage !== "dirty" && stage !== "saving") {
		settledAnnouncement.current =
			announcedSave.current === draftRevision
				? `Draft saved as revision ${draftRevision}. ${label}`
				: label;
	}
	const publishedRevision = useDraftSelector((state) => state.publishedRevision);
	const draftUpdatedAt = useDraftSelector((state) => state.draftUpdatedAt);
	const relativeSaved = useRelativeTime(draftUpdatedAt, 10_000);
	const [scrolled, setScrolled] = useState(false);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	return (
		<header
			data-slot="cms-pipeline-bar"
			data-stage={stage}
			data-scrolled={scrolled || undefined}
			className="cms-topbar @container/cms-toolbar sticky z-(--z-sticky)"
		>
			<div className="mx-auto flex min-h-14 max-w-(--cms-content-max) items-center justify-between gap-1 sm:gap-2">
				<button
					type="button"
					onClick={onOpenDrawer}
					aria-label="Open navigation menu"
					aria-haspopup="dialog"
					className="cms-press cms-chrome-control grid size-11 shrink-0 place-items-center rounded-(--cms-radius-toolbar) text-ink-soft lg:hidden"
				>
					<MenuIcon className="size-5" />
				</button>

				<div className="flex min-w-0 items-center justify-center gap-1 rounded-(--cms-radius-panel) tabular-nums sm:max-lg:bg-(--cms-well) sm:max-lg:p-1 lg:justify-start lg:@min-[740px]/cms-toolbar:bg-(--cms-well) lg:@min-[740px]/cms-toolbar:p-1">
					<span className="sr-only sm:max-lg:hidden lg:@min-[740px]/cms-toolbar:hidden">
						Draft revision {draftRevision}, live revision {publishedRevision}
					</span>
					<span className="hidden items-center gap-1.5 px-2 text-[11px] whitespace-nowrap text-muted-foreground sm:max-lg:inline-flex lg:@min-[740px]/cms-toolbar:inline-flex">
						Draft
						<span className="font-mono text-foreground">
							r<RollingNumber value={draftRevision} pad={1} />
						</span>
					</span>
					<PipelineStatus
						stage={stage}
						phase={phase}
						label={label}
						relativeSaved={relativeSaved}
						draftRevision={draftRevision}
						publishedRevision={publishedRevision}
						onResolveConflict={onResolveConflict}
						onReviewRelease={onReviewRelease}
					/>
					<Link
						to="/cms/release"
						preload="intent"
						aria-label={`Live revision ${publishedRevision}`}
						className="cms-chrome-control cms-press hidden min-h-8 shrink-0 items-center gap-1.5 rounded-(--cms-radius-toolbar) px-2 text-[11px] whitespace-nowrap text-muted-foreground no-underline sm:max-lg:inline-flex lg:@min-[740px]/cms-toolbar:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11"
					>
						Live
						<span className="font-mono text-foreground">
							r<RollingNumber value={publishedRevision} pad={1} />
						</span>
					</Link>
					<span role="status" className="sr-only">
						{settledAnnouncement.current}
					</span>
				</div>

				<div className="flex shrink-0 items-center gap-1 sm:gap-2">
					<LiveTrafficLink />
					<button
						type="button"
						onClick={(event) => onOpenCommandBar(event.currentTarget)}
						aria-label="Search and commands"
						aria-haspopup="dialog"
						aria-keyshortcuts="Meta+K Control+K"
						data-slot="cms-command-trigger"
						className="cms-press cms-chrome-control flex size-11 shrink-0 items-center justify-center gap-2 rounded-(--cms-radius-toolbar) text-ink-soft lg:h-9 lg:w-auto lg:border lg:border-(--cms-glass-rim) lg:bg-(--cms-well) lg:px-2.5 pointer-coarse:min-h-11"
					>
						<SearchIcon />
						<span className="hidden text-[12px] xl:inline">Search</span>
						<span className="hidden lg:inline">
							<Kbd>⌘K</Kbd>
						</span>
					</button>

					<div className="hidden items-center gap-2 lg:flex">
						<PipelineActions onRequestPublish={onRequestPublish} saveFeedback={saveFeedback} />
					</div>
				</div>
			</div>

			{publishSweepKey > 0 ? (
				<span key={publishSweepKey} aria-hidden="true" className="cms-publish-sweep" />
			) : null}
			{children}
		</header>
	);
}

function useRevisionFeedback(revision: number) {
	const previous = useRef(revision);
	const [recent, setRecent] = useState(false);
	useEffect(() => {
		if (previous.current === revision) return;
		previous.current = revision;
		setRecent(true);
		const reset = window.setTimeout(() => setRecent(false), 1500);
		return () => window.clearTimeout(reset);
	}, [revision]);
	return recent;
}

type SaveFeedback = "saving" | "saved" | null;

export function useSaveFeedback(): SaveFeedback {
	const store = useDraftStore();
	const [feedback, setFeedback] = useState<SaveFeedback>(null);
	const savingSince = useRef(0);

	useLayoutEffect(() => {
		// Count the minimum from the committed label, including on a fast save.
		if (feedback === "saving") savingSince.current = performance.now();
	}, [feedback]);

	useEffect(() => {
		let previous = store.getState().status;
		let timer: number | undefined;
		const showSaved = () => {
			const remaining = 400 - (performance.now() - savingSince.current);
			if (remaining > 0) {
				timer = window.setTimeout(showSaved, remaining);
				return;
			}
			setFeedback("saved");
			timer = window.setTimeout(() => setFeedback(null), 1000);
		};
		const unsubscribe = store.subscribe(() => {
			const { status } = store.getState();
			if (status === previous) return;
			window.clearTimeout(timer);
			if (status === "saving") {
				savingSince.current = performance.now();
				setFeedback("saving");
			} else if (previous === "saving" && status === "idle") {
				showSaved();
			} else {
				setFeedback(null);
			}
			previous = status;
		});
		return () => {
			unsubscribe();
			window.clearTimeout(timer);
		};
	}, [store]);

	return feedback;
}

function PipelineActions({
	onRequestPublish,
	saveFeedback,
}: {
	onRequestPublish: () => void;
	saveFeedback: SaveFeedback;
}) {
	const store = useDraftStore();
	const { dirty, ahead, canSave, canPublish, status, publishedRevision } = useDraftSelector(
		(state) => {
			return {
				dirty: state.dirty,
				ahead: state.ahead,
				...draftActionAvailability(state),
				status: state.status,
				publishedRevision: state.publishedRevision,
			};
		},
	);
	const publishedRecently = useRevisionFeedback(publishedRevision);
	const saving = status === "saving" || (status === "idle" && saveFeedback === "saving");
	const publishing = status === "publishing";
	const justPublished = publishedRecently && !ahead && !dirty && !saving && !publishing;

	return (
		<>
			<Button
				variant="outline"
				size="sm"
				disabled={!canSave}
				focusableWhenDisabled
				aria-busy={saving || undefined}
				className="cms-action cms-save-action min-h-11 min-w-[104px] rounded-(--cms-radius-toolbar) whitespace-nowrap lg:min-h-9 pointer-coarse:min-h-11"
				onClick={() => saveDraftIfAvailable(store)}
			>
				<SaveIcon />
				{saving ? "Saving…" : "Save"}
			</Button>
			<Button
				size="sm"
				disabled={!canPublish}
				focusableWhenDisabled
				aria-busy={publishing || undefined}
				data-complete={justPublished || undefined}
				className="cms-action cms-publish-action min-h-11 min-w-[128px] rounded-(--cms-radius-toolbar) whitespace-nowrap lg:min-h-9 pointer-coarse:min-h-11"
				onClick={onRequestPublish}
			>
				{justPublished ? <CheckCircleIcon /> : <PublishIcon />}
				{publishing ? "Publishing…" : justPublished ? "Published" : "Publish"}
			</Button>
		</>
	);
}

/** Keep mobile actions visible while there are draft changes to save or publish. */
export function MobileActionBar({
	onRequestPublish,
	saveFeedback,
	visible,
}: {
	onRequestPublish: () => void;
	saveFeedback: SaveFeedback;
	/** Owned by the shell so the bar and the content padding agree. */
	visible: boolean;
}) {
	const reduce = useLiveReducedMotion();
	const bar = useRef<HTMLDivElement>(null);
	const errors = useSettledIssues().all.length;

	useLayoutEffect(() => {
		if (!visible && bar.current?.contains(document.activeElement)) {
			document.querySelector<HTMLElement>(".cms-status-pill")?.focus({ preventScroll: true });
		}
	}, [visible]);

	return (
		<AnimatePresence initial={false}>
			{visible ? (
				<motion.div
					ref={bar}
					data-slot="cms-mobile-action-bar"
					className="cms-overlay cms-glass fixed inset-x-[var(--cms-chrome-inset)] bottom-[max(var(--cms-chrome-inset),env(safe-area-inset-bottom))] z-(--z-dock) flex items-center gap-2 rounded-[20px] p-2 lg:hidden"
					initial={{ y: reduce ? 0 : 20, opacity: 0 }}
					animate={{ y: 0, opacity: 1 }}
					exit={{ y: reduce ? 0 : 20, opacity: 0, pointerEvents: "none" }}
					transition={reduce ? REDUCED : SPRING_MOVE}
				>
					{errors > 0 ? (
						// Save and Publish are both blocked: offer the one useful action.
						<Button
							variant="outline"
							size="sm"
							className="cms-action min-h-11 flex-1 border-destructive/35 text-destructive"
							onClick={() => {
								const pill = document.querySelector<HTMLElement>(".cms-status-pill");
								if (pill?.getAttribute("aria-expanded") === "true") pill.focus();
								else pill?.click();
							}}
						>
							<AlertTriangleIcon />
							<span className="tabular-nums">
								{errors} {errors === 1 ? "error" : "errors"}
							</span>
							<span aria-hidden="true">→</span> Fix
						</Button>
					) : (
						<PipelineActions onRequestPublish={onRequestPublish} saveFeedback={saveFeedback} />
					)}
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
