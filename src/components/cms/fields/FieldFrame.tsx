import { AnimatePresence, motion } from "motion/react";
import {
	createContext,
	use,
	useEffect,
	useRef,
	useState,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
} from "react";
import { useLiveReducedMotion } from "../shell/use-live-reduced-motion";
import type { ValidationIssue } from "../../../lib/validation";
import { cn } from "../../../lib/utils";
import { useDraftSelector } from "../draft/context";
import { ISSUE_IDLE_MS } from "../draft/use-settled-issues";
import { REDUCED, SPRING_SNAPPY } from "../motion";
import { correspondingPath, getAt, parsePath } from "../draft/paths";
import { AlertTriangleIcon } from "../shell/cms-icons";
import { RevertIcon } from "./field-icons";

/**
 * Deterministic DOM id for the control at a content path, so a validation
 * summary, the command bar, or a release diff can focus it:
 * `focusField("projects[2].title")`.
 */
export function fieldId(path: string): string {
	return `cms-field-${path.replace(/[^A-Za-z0-9_-]+/gu, "-").replace(/-+$/u, "")}`;
}

export function editorFocusTop(target: HTMLElement): number {
	const toolbar = document.querySelector(".cms-topbar")?.getBoundingClientRect().bottom ?? 0;
	const back = target.closest(".cms-collection-detail")?.querySelector(".cms-collection-back");
	const backBottom = back?.contains(target) ? 0 : (back?.getBoundingClientRect().bottom ?? 0);
	return Math.max(0, toolbar, backBottom);
}

export function editorFocusBottom(): number {
	return (
		document.querySelector('[data-slot="cms-mobile-action-bar"]')?.getBoundingClientRect().top ??
		window.innerHeight
	);
}

/** Scroll to and focus the control for a path. Returns whether focus reached it. */
export function focusField(path: string, touch = false): boolean {
	if (typeof document === "undefined") return false;
	const id = fieldId(path);
	const first = document.getElementById(id);
	const control = first?.closest("[inert]")
		? document.querySelector<HTMLElement>(`[id="${id}"]:not([inert] *)`)
		: first;
	if (!(control instanceof HTMLElement) || !control.getClientRects().length) return false;
	const frame = control.closest<HTMLElement>('[data-slot="cms-field"]');
	const visibleControls = Array.from(
		frame?.querySelectorAll<HTMLElement>("[data-visible-field-control]") ?? [],
	).filter((element) => element.closest('[data-slot="cms-field"]') === frame);
	const visible =
		visibleControls.find((element) => element.matches("[aria-checked=true], [data-checked]")) ??
		visibleControls[0];
	const touchTarget = touch
		? (control.closest(".cms-sortable-row")?.querySelector<HTMLElement>("[data-row-menu]") ?? frame)
		: null;
	const target =
		touchTarget ??
		(control.getAttribute("aria-hidden") === "true"
			? visible
			: control.matches(":disabled")
				? frame
				: (visible ?? control));
	if (!target) return false;
	// Keep nearby controls in place when they already clear the sticky bars.
	const rect = target.getBoundingClientRect();
	const inView = rect.top >= editorFocusTop(target) && rect.bottom <= editorFocusBottom();
	if (!inView) target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
	target.focus({ preventScroll: true });
	return document.activeElement === target;
}

export interface FieldFrameBaseProps {
	path: string;
	label: ReactNode;
	description?: ReactNode;
	optional?: boolean;
	issues: readonly ValidationIssue[];
	changed: boolean;
	onRevert?: () => void;
	/** Render the label as a legend-like title, not a `<label for>` (for groups). */
	asGroup?: boolean;
	className?: string;
	children: ReactNode;
}

export interface FieldFrameProps extends FieldFrameBaseProps {
	/** Right side of the label row: a character count, a hint. */
	meta?: ReactNode;
}

interface FieldFrameContextValue {
	description?: ReactNode;
	descriptionId?: string;
	errorId: string;
	message: string;
	labelNode: ReactNode;
	revert: ReactNode;
}

const FieldFrameContext = createContext<FieldFrameContextValue | null>(null);

function useFieldFrameContext(): FieldFrameContextValue {
	const value = use(FieldFrameContext);
	if (!value) throw new Error("FieldFrame subcomponents must render inside FieldFrameShell");
	return value;
}

function FieldFrameShell({
	path,
	label,
	description,
	optional,
	issues,
	changed,
	onRevert,
	asGroup = false,
	labelHidden = false,
	layout,
	className,
	children,
}: FieldFrameBaseProps & {
	labelHidden?: boolean;
	layout: "stack" | "inline";
}) {
	const id = fieldId(path);
	const descriptionId = description ? `${id}-description` : undefined;
	const errorId = `${id}-error`;
	const reduced = useLiveReducedMotion();
	const frame = useRef<HTMLDivElement>(null);
	const pointer = useActionPointer();
	const LabelTag = asGroup ? "p" : "label";
	const changedFromLive = useDraftSelector(({ draft, published }) => {
		if (!changed) return false;
		const livePath = correspondingPath(draft, published, parsePath(path));
		if (!livePath) return false;
		// New rows and new embeds have no published parent to revert to.
		const parent = getAt(published, livePath.slice(0, -1));
		const key = livePath.at(-1);
		return parent != null && (typeof key !== "number" || getAt(parent, [key]) !== undefined);
	});
	const message = issues.map(fieldIssueMessage).join(" ");
	const labelNode = (
		<LabelTag
			id={`${id}-label`}
			{...(asGroup ? undefined : { htmlFor: id })}
			className={cn("cms-field-label", labelHidden && "sr-only")}
		>
			{label}
			{optional ? (
				<span className="ms-1.5 text-[12px] font-normal text-muted-foreground">Optional</span>
			) : null}
			{changedFromLive ? <span className="sr-only"> (changed from live)</span> : null}
		</LabelTag>
	);
	const revert = (
		<AnimatePresence initial={false}>
			{changedFromLive && onRevert ? (
				<motion.button
					type="button"
					initial={{ opacity: 0, x: reduced ? 0 : 4 }}
					animate={{ opacity: 1, x: 0 }}
					exit={{ opacity: 0, x: reduced ? 0 : 4, pointerEvents: "none" }}
					transition={reduced ? REDUCED : SPRING_SNAPPY}
					onPointerDown={pointer.onPointerDown}
					onClick={(event) => {
						onRevert();
						if (pointer.isTouchClick(event) || !focusField(path)) {
							frame.current?.focus({ preventScroll: true });
						}
					}}
					className="cms-field-revert cms-press -my-1 inline-flex min-h-6 items-center gap-1 rounded-full bg-primary-soft px-2 text-xs font-medium text-primary-text pointer-fine:hover:bg-primary/14 pointer-coarse:-my-3 pointer-coarse:min-h-11"
				>
					<RevertIcon className="size-3.5" /> Revert
					<span className="sr-only"> {typeof label === "string" ? label : "field"} to live</span>
				</motion.button>
			) : null}
		</AnimatePresence>
	);
	return (
		<div
			data-slot="cms-field"
			ref={frame}
			tabIndex={-1}
			data-changed={changedFromLive || undefined}
			data-invalid={issues.length > 0 || undefined}
			data-layout={layout}
			className={cn("cms-field group/cms-field relative grid min-w-0 content-start", className)}
		>
			<span aria-hidden="true" data-slot="cms-trace-mark" className="cms-trace-mark" />
			<FieldFrameContext
				value={{ description, descriptionId, errorId, message, labelNode, revert }}
			>
				{children}
			</FieldFrameContext>
		</div>
	);
}

function FieldFrameHeader({ meta }: { meta?: ReactNode }) {
	const { labelNode, revert } = useFieldFrameContext();
	return (
		<div className="cms-field-head mb-2 flex min-h-5 min-w-0 flex-wrap items-center justify-between gap-x-2">
			{labelNode}
			<div className="flex shrink-0 items-center gap-2">
				{meta}
				{revert}
			</div>
		</div>
	);
}

function FieldFrameFooter({ includeDescription = true }: { includeDescription?: boolean }) {
	const { errorId, message, description, descriptionId } = useFieldFrameContext();
	return (
		<FieldMessage
			id={errorId}
			message={message}
			description={includeDescription ? description : undefined}
			descriptionId={includeDescription ? descriptionId : undefined}
		/>
	);
}

const fieldDescriptionClass =
	"cms-field-description m-0 text-[12.5px] leading-normal text-muted-foreground transition-opacity duration-(--cms-dur-fast) ease-(--cms-ease-out)";

function FieldFrameInlineRow({ children }: { children: ReactNode }) {
	const { labelNode, description, descriptionId, revert } = useFieldFrameContext();
	return (
		<div className="cms-field-inline flex min-h-11 min-w-0 items-center justify-between gap-4">
			<div className="grid min-w-0 gap-0.5">
				{labelNode}
				{description ? (
					<p id={descriptionId} className={fieldDescriptionClass}>
						{description}
					</p>
				) : null}
			</div>
			<div className="flex shrink-0 items-center gap-2">
				{revert}
				{children}
			</div>
		</div>
	);
}

function FieldFrameHeadlessContent({ meta, children }: { meta?: ReactNode; children: ReactNode }) {
	const { labelNode, revert } = useFieldFrameContext();
	return (
		<>
			{/* Revert and the counter follow the control, so their arrival
			    never moves the control being edited. */}
			{labelNode}
			{children}
			<FieldFrameFooter />
			<div className="flex items-center justify-end gap-2 has-[.cms-counter,.cms-field-revert]:mt-2 has-[.cms-counter,.cms-field-revert]:min-h-5">
				{meta}
				{revert}
			</div>
		</>
	);
}

/**
 * Stacked field frame: label row on top, control below, description/errors underneath.
 * The trace mark (2px accent bar + SR text) appears when the draft differs from live.
 */
export function FieldFrame({ meta, children, ...props }: FieldFrameProps) {
	return (
		<FieldFrameShell {...props} layout="stack">
			<FieldFrameHeader meta={meta} />
			{children}
			<FieldFrameFooter />
		</FieldFrameShell>
	);
}

/** Inline settings-row field frame: label and description on the left, control on the right. */
export function InlineFieldFrame({ children, ...props }: FieldFrameBaseProps) {
	return (
		<FieldFrameShell {...props} layout="inline">
			<FieldFrameInlineRow>{children}</FieldFrameInlineRow>
			<FieldFrameFooter includeDescription={false} />
		</FieldFrameShell>
	);
}

/**
 * Stacked field frame whose label is for assistive tech only (when a visible
 * group heading already names the field), placing meta and Revert below the control.
 */
export function HeadlessFieldFrame({ meta, children, ...props }: FieldFrameProps) {
	return (
		<FieldFrameShell {...props} layout="stack" labelHidden>
			<FieldFrameHeadlessContent meta={meta}>{children}</FieldFrameHeadlessContent>
		</FieldFrameShell>
	);
}

/**
 * The line under a control. With a description, the error takes the
 * description's place, so the field keeps its height. Without one, the
 * line opens only while there is an error. The live region stays mounted.
 */
export function FieldMessage({
	id,
	message,
	description,
	descriptionId,
}: {
	id: string;
	message: string;
	description?: ReactNode;
	descriptionId?: string;
}) {
	const hasDescription = description != null && description !== false && description !== "";
	return (
		<div
			className="cms-field-foot"
			data-open={Boolean(message) || hasDescription || undefined}
			data-error={Boolean(message) || undefined}
		>
			<div className="min-h-0 overflow-hidden">
				<div className="grid pt-1.5 text-[12.5px] leading-normal *:col-start-1 *:row-start-1 *:min-w-0">
					{hasDescription ? (
						<p id={descriptionId} className={fieldDescriptionClass}>
							{description}
						</p>
					) : null}
					<div className="cms-field-message" aria-live="polite" aria-atomic="true">
						<p
							id={id}
							data-open={Boolean(message) || undefined}
							className="m-0 flex items-start gap-1.5 wrap-anywhere text-destructive"
						>
							{message ? <AlertTriangleIcon className="mt-px size-3.5" /> : null}
							<span>{message}</span>
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

/** Keyboard and assistive clicks have no pointer, even after a touch. */
export function useActionPointer() {
	const pointerType = useRef("");
	return {
		onPointerDown: (event: PointerEvent) => {
			pointerType.current = event.pointerType;
		},
		isTouchClick: (event: MouseEvent) =>
			event.detail > 0 &&
			((event.nativeEvent as globalThis.PointerEvent).pointerType || pointerType.current) ===
				"touch",
	};
}

const NO_ISSUES: readonly ValidationIssue[] = [];

/** Keep draft validation live. Delay the input's message and ARIA state together. */
export function useFieldIssueFeedback(issues: readonly ValidationIssue[], value: string | number) {
	const [editing, setEditing] = useState(false);
	const [revealed, setRevealed] = useState(false);
	const invalid = issues.length > 0;
	useEffect(() => {
		if (!invalid) {
			setRevealed(false);
			return;
		}
		if (!editing || revealed) return;
		const timer = setTimeout(() => setRevealed(true), ISSUE_IDLE_MS);
		return () => clearTimeout(timer);
	}, [editing, invalid, revealed, value]);

	function commit() {
		setEditing(false);
	}

	return {
		issues: editing && !revealed ? NO_ISSUES : issues,
		onFocus: () => {
			setEditing(true);
			setRevealed(invalid);
		},
		onBlur: commit,
		commit,
	};
}

export function fieldIssueMessage(issue: ValidationIssue): string {
	if (issue.path === "site.url" && issue.message.startsWith("must be an https,")) {
		return "Enter the full public address, such as https://example.com.";
	}
	return sentenceCase(issue.message);
}

/** `aria-describedby` for a control rendered inside `FieldFrame`. */
export function describedBy(path: string, hasDescription: boolean, issues: readonly unknown[]) {
	const id = fieldId(path);
	const ids = [hasDescription ? `${id}-description` : null, issues.length ? `${id}-error` : null];
	const value = ids.filter(Boolean).join(" ");
	return value === "" ? undefined : value;
}

export function sentenceCase(message: string): string {
	const trimmed = message.trim();
	if (trimmed === "") return trimmed;
	const text = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
	return /[.!?]$/u.test(text) ? text : `${text}.`;
}

/** Responsive two-column pair of fields that collapses cleanly on narrow viewports. */
export function FieldPair({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<div
			className={cn(
				"grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-start gap-x-4 gap-y-5",
				className,
			)}
		>
			{children}
		</div>
	);
}

/** Shared control chrome for the CMS density tier. */
export const controlClass = "cms-control min-w-0 w-full px-3";

/** Shared media selector card chrome across Select trigger and disabled/loading states. */
export const mediaCardClass =
	"cms-media-card grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] py-1.5 ps-1.5 pe-3 text-start data-[disabled]:cursor-default";
