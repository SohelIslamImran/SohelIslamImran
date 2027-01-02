import "./invite-trace.css";
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type CSSProperties,
	type RefObject,
} from "react";
import { useEnterViewportOnce, usePrefersReducedMotion } from "@/components/motion/hooks";
import { cn } from "@/lib/utils";
import { isAbort, wait } from "./demo-hooks";

const EMAIL = "maya@example.com";
const SEATS = 3;

type Role = "Admin" | "Member";

const SPANS = [
	{ id: "auth", name: "auth.can(invite)", start: 6, width: 9, result: "admin ✓" },
	{ id: "seats", name: "db.seats.count", start: 15, width: 16, result: "3 free ✓" },
	{ id: "insert", name: "db.invites.insert", start: 31, width: 36, result: "saved ✓" },
	{ id: "queue", name: "jobs.enqueue(email)", start: 67, width: 14, result: "queued ✓" },
] as const;

const ROLES: readonly Role[] = ["Admin", "Member"];
const LAST = SPANS.length - 1;
const IDLE = -2;
const TYPING = -1;
const DONE = SPANS.length;
const TYPE_MS = 52;
const SPAN_MS = 620;
const ANNOUNCE: Record<Role, string> = {
	Admin:
		"As an admin: permission checked, seats counted, invite saved, email queued. The server answers 201 Created.",
	Member:
		"As a member: the permission check refuses. The server answers 403 Forbidden, and nothing after it runs.",
};

const bar = "block rounded-full bg-ink/9";

const MEMBERS = [
	{
		initials: "AK",
		tone: "bg-[color-mix(in_srgb,#f59e0b_26%,var(--theme-surface-solid))] text-[color-mix(in_srgb,#b45309_80%,var(--theme-ink))]",
		role: "Admin",
		width: "w-[46%]",
	},
	{
		initials: "JL",
		tone: "bg-[color-mix(in_srgb,#10b981_24%,var(--theme-surface-solid))] text-[color-mix(in_srgb,#047857_80%,var(--theme-ink))]",
		role: "Member",
		width: "w-[38%]",
	},
	{
		initials: "RS",
		tone: "bg-[color-mix(in_srgb,#a855f7_22%,var(--theme-surface-solid))] text-[color-mix(in_srgb,#7e22ce_78%,var(--theme-ink))]",
		role: "Member",
		width: "w-[52%]",
	},
] as const;

function useInviteRun(rootRef: RefObject<HTMLElement | null>) {
	const reduceMotion = usePrefersReducedMotion();
	const [phase, setPhase] = useState<number>(DONE);
	const [typed, setTyped] = useState(EMAIL.length);
	const [pressed, setPressed] = useState(false);
	const [role, setRole] = useState<Role>("Admin");
	const current = useRef<AbortController | null>(null);
	const played = useRef(false);
	const [announce, setAnnounce] = useState("");

	const play = useCallback(async (signal: AbortSignal, as: Role, type: boolean) => {
		if (type) {
			setPhase(IDLE);
			setTyped(0);
			await wait(500, signal);
			setPhase(TYPING);
			for (let count = 1; count <= EMAIL.length; count += 1) {
				setTyped(count);
				await wait(TYPE_MS, signal);
			}
			await wait(220, signal);
		} else {
			setTyped(EMAIL.length);
			setPhase(TYPING);
		}
		setPressed(true);
		await wait(160, signal);
		setPressed(false);
		const last = as === "Member" ? 0 : LAST;
		for (let span = 0; span <= last; span += 1) {
			setPhase(span);
			await wait(SPAN_MS, signal);
		}
		setPhase(DONE);
	}, []);

	const start = (as: Role, type: boolean) => {
		current.current?.abort();
		const abort = new AbortController();
		current.current = abort;
		play(abort.signal, as, type)
			.then(() => {
				if (!type) setAnnounce(ANNOUNCE[as]);
			})
			.catch((error) => {
				if (!isAbort(error)) throw error;
			});
	};
	useEffect(() => () => current.current?.abort(), []);

	useEnterViewportOnce(
		rootRef,
		() => {
			if (reduceMotion || played.current) return;
			played.current = true;
			start("Admin", true);
		},
		{ rootMargin: "-120px 0px" },
	);

	const invite = (as: Role) => {
		played.current = true;
		setRole(as);
		setAnnounce("");
		if (reduceMotion) {
			current.current?.abort();
			setTyped(EMAIL.length);
			setPhase(DONE);
			window.setTimeout(() => setAnnounce(ANNOUNCE[as]), 60);
			return;
		}
		start(as, false);
	};

	return { phase, typed, pressed, role, announce, invite };
}

function roleView(role: Role, phase: number) {
	const refused = role === "Member";
	const running = phase >= 0 && phase < DONE;
	const done = phase === DONE;
	const inserted = !refused && (phase > 2 || done);
	return { refused, running, done, inserted };
}

export function InviteTrace() {
	const rootRef = useRef<HTMLDivElement>(null);
	const { phase, typed, pressed, role, announce, invite } = useInviteRun(rootRef);

	return (
		<div ref={rootRef} data-print-whole="" className="min-w-0">
			<div
				data-needs-script=""
				className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
			>
				<fieldset className="m-0 flex min-w-0 items-center gap-3 border-0 p-0">
					<legend className="sr-only">Send the invite as</legend>
					<span aria-hidden="true" className="text-[14px] text-muted-foreground">
						Invite as
					</span>
					<span className="inline-flex flex-wrap rounded-[1.6rem] border border-line-strong bg-surface-solid p-[3px]">
						{ROLES.map((item) => (
							<button
								key={item}
								type="button"
								aria-pressed={role === item}
								onClick={() => invite(item)}
								className="pressable relative min-h-9 pointer-coarse:min-h-11 rounded-full px-4 text-[14px] font-medium whitespace-nowrap text-ink-soft transition-colors duration-(--motion-control) before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:bg-ink/6 hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background"
							>
								{item}
							</button>
						))}
					</span>
				</fieldset>
				<p className="m-0 text-[14px] text-muted-foreground">Simulated example</p>
			</div>
			<div className="grid min-w-0 items-start gap-3 sm:gap-5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
				<TeamWindow
					role={role}
					phase={phase}
					typed={typed}
					pressed={pressed}
					onInvite={() => invite(role)}
				/>
				<TracePanel role={role} phase={phase} />
				<p className="sr-only" aria-live="polite">
					{announce}
				</p>
			</div>
		</div>
	);
}

type RunView = { role: Role; phase: number };

function TeamWindow({
	role,
	phase,
	typed,
	pressed,
	onInvite,
}: RunView & { typed: number; pressed: boolean; onInvite: () => void }) {
	const { refused, running, done, inserted } = roleView(role, phase);
	const seatsLeft = inserted ? SEATS - 1 : SEATS;
	return (
		<div
			role="group"
			aria-label="A small web app: invite a teammate"
			className="relative z-0 w-full min-w-0 overflow-hidden rounded-[16px] border border-line-strong bg-surface-solid shadow-[0_24px_50px_-28px_color-mix(in_srgb,var(--theme-ink)_45%,transparent)]"
		>
			<div
				aria-hidden="true"
				className="flex h-7 items-center gap-[5px] border-b border-line bg-surface-tint-3 px-2.5"
			>
				{[0, 1, 2].map((dot) => (
					<span key={dot} className="size-[7px] rounded-full bg-ink/18" />
				))}
				<span className="ml-2.5 flex-1 truncate rounded-full bg-ink/6 px-2.5 py-0.5 font-mono text-[11px] leading-[1.4] text-muted-foreground">
					/settings/team
				</span>
			</div>
			<div className="grid min-w-0 gap-2.5 p-3 sm:pr-6">
				<div className="flex min-w-0 items-center justify-between gap-2">
					<span className="text-[12px] font-semibold tracking-tight text-foreground">Team</span>
					<span
						key={seatsLeft}
						className="ws-pop font-mono text-[11px] text-muted-foreground tabular-nums"
					>
						{seatsLeft} seats left
					</span>
				</div>
				<div className="flex min-w-0 items-center gap-1.5">
					<EmailField phase={phase} typed={typed} />
					<span
						aria-hidden="true"
						className="hidden h-7 shrink-0 items-center gap-1 rounded-[8px] border border-line px-2 text-[11px] text-ink-soft min-[400px]:inline-flex"
					>
						Learner
						<svg viewBox="0 0 10 10" className="size-2" fill="none">
							<path
								d="M2 3.5l3 3 3-3"
								stroke="currentColor"
								strokeWidth="1.3"
								strokeLinecap="round"
							/>
						</svg>
					</span>
					<button
						type="button"
						onClick={onInvite}
						data-pressed={pressed || undefined}
						className="pressable relative inline-flex h-7 pointer-coarse:h-11 min-w-[62px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-[11.5px] font-semibold text-primary-foreground transition-[scale,opacity] duration-(--motion-quick) before:absolute before:-inset-2 before:content-[''] hover:opacity-85 data-pressed:scale-[0.94]"
					>
						{running ? <span aria-hidden="true" className="ws-spin" /> : null}
						Invite
						<span className="sr-only"> (demo: runs one invite through the stack)</span>
					</button>
				</div>
				<p
					aria-hidden="true"
					data-on={refused && done ? "" : undefined}
					className="ws-refusal m-0 text-[12px] text-ink-soft"
				>
					Only admins can invite people.
				</p>
				<ul
					aria-hidden="true"
					className="m-0 grid h-[100px] list-none content-start overflow-hidden p-0"
				>
					<InvitedRow inserted={inserted} done={done} />
					{MEMBERS.map((member) => (
						<li
							key={member.initials}
							className="flex h-[25px] shrink-0 items-center gap-2 border-b border-line last:border-b-0"
						>
							<span
								className={cn(
									"grid size-[18px] shrink-0 place-items-center rounded-full text-[8.5px] font-semibold",
									member.tone,
								)}
							>
								{member.initials}
							</span>
							<span className={cn(bar, "h-1.5", member.width)} />
							<span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
								{member.role}
							</span>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}

function EmailField({ phase, typed }: { phase: number; typed: number }) {
	return (
		<span
			aria-hidden="true"
			className="flex h-7 min-w-0 flex-1 items-center rounded-[8px] border border-line px-2 font-mono text-[11px] text-ink-soft"
		>
			{typed === 0 ? (
				<span className="truncate text-muted-foreground">name@example.com</span>
			) : (
				<span className="truncate">{EMAIL.slice(0, typed)}</span>
			)}
			{phase === IDLE || phase === TYPING ? (
				<span
					className="ws-caret ml-px h-3 w-px shrink-0 bg-primary-line"
					data-blink={phase === IDLE ? "" : undefined}
				/>
			) : null}
		</span>
	);
}

function InvitedRow({ inserted, done }: { inserted: boolean; done: boolean }) {
	const settled = done || !inserted;
	return (
		<li className="ws-newrow" data-on={inserted ? "" : undefined}>
			<span className="min-h-0 overflow-hidden">
				<span className="flex h-[25px] items-center gap-2 border-b border-line">
					<span className="grid size-[18px] shrink-0 place-items-center rounded-full bg-primary-soft text-[8.5px] font-semibold text-primary-text">
						M
					</span>
					<span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground">
						{EMAIL}
					</span>
					<span
						className={cn(
							"inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium",
							settled ? "bg-success/12 text-success" : "bg-primary-soft text-primary-text",
						)}
					>
						{settled ? "✓ Invited" : "Sending…"}
					</span>
				</span>
			</span>
		</li>
	);
}

function traceStatus({ refused, running, done }: ReturnType<typeof roleView>) {
	if (done && refused) return { text: "403 Forbidden", tone: "text-destructive" };
	if (done) return { text: "201 Created", tone: "text-success" };
	if (running) return { text: "running…", tone: "text-primary-text" };
	return { text: "waiting", tone: "text-muted-foreground" };
}

function requestState({ refused, running, done }: ReturnType<typeof roleView>): SpanState {
	if (done) return refused ? "refused" : "done";
	return running ? "now" : "idle";
}

function spanState(index: number, phase: number, refused: boolean): SpanState {
	if (refused && index > 0) return phase === DONE ? "skipped" : "idle";
	if (phase > index) return refused ? "refused" : "done";
	return phase === index ? "now" : "idle";
}

function TracePanel({ role, phase }: RunView) {
	const view = roleView(role, phase);
	const { refused, done } = view;
	const status = traceStatus(view);
	const totalRun = (refused ? 1 : LAST + 1) * SPAN_MS;
	return (
		<figure className="@container relative z-1 m-0 min-w-0 rounded-[14px] border border-line-strong bg-surface-solid/92 p-3 shadow-[0_28px_60px_-30px_color-mix(in_srgb,var(--theme-ink)_55%,transparent)] backdrop-blur-md sm:mt-12">
			<figcaption className="flex min-w-0 items-center justify-between gap-2 font-mono text-[11px]">
				<span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
					<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary-line" />
					<span className="truncate uppercase tracking-[0.08em]">Trace</span>
				</span>
				<span key={done ? role : "run"} className={cn("ws-pop shrink-0 tabular-nums", status.tone)}>
					{status.text}
				</span>
			</figcaption>
			<ol
				aria-label="What one invite does on the server, in order"
				className="m-0 mt-2.5 grid list-none gap-1.5 p-0 font-mono text-[11px]"
			>
				<SpanRow
					name="POST /invites"
					start={0}
					width={refused ? 15 : 81}
					depth={0}
					result=""
					state={requestState(view)}
					runMs={totalRun}
				/>
				{SPANS.map((span, index) => (
					<SpanRow
						key={span.id}
						name={span.name}
						start={span.start}
						width={span.width}
						depth={1}
						result={span.result}
						state={spanState(index, phase, refused)}
						runMs={SPAN_MS - 80}
					/>
				))}
			</ol>
		</figure>
	);
}

type SpanState = "idle" | "now" | "done" | "refused" | "skipped";

const SHOWN = "opacity-100 transition-opacity duration-(--motion-surface)";
const SPAN_LOOK: Record<SpanState, { name: string; result: string; outcome?: string }> = {
	idle: { name: "text-muted-foreground", result: "text-muted-foreground opacity-0" },
	now: { name: "text-primary-text", result: "text-muted-foreground opacity-0" },
	done: { name: "text-ink-soft", result: `text-muted-foreground ${SHOWN}` },
	refused: { name: "text-ink-soft", result: `text-destructive ${SHOWN}`, outcome: "refused ✕" },
	skipped: {
		name: "text-muted-foreground",
		result: `text-muted-foreground ${SHOWN}`,
		outcome: "not run",
	},
};

function SpanRow({
	name,
	start,
	width,
	depth,
	result,
	state,
	runMs,
}: {
	name: string;
	start: number;
	width: number;
	depth: 0 | 1;
	result: string;
	state: SpanState;
	runMs: number;
}) {
	const look = SPAN_LOOK[state];
	const outcome = look.outcome ?? result;
	return (
		<li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] @min-[19rem]:grid-cols-[minmax(max-content,1.35fr)_minmax(0,0.65fr)_4.6rem] items-center gap-2">
			<span
				className={cn(
					"min-w-0 wrap-anywhere transition-colors duration-(--motion-surface)",
					depth === 1 && "pl-2.5",
					look.name,
				)}
			>
				{name}
			</span>
			<span
				aria-hidden="true"
				className="relative hidden h-2 min-w-0 rounded-full bg-ink/5 @min-[19rem]:block"
			>
				<span
					data-state={state}
					className={cn(
						"ws-bar absolute inset-y-0 rounded-full",
						state === "refused"
							? "bg-destructive"
							: depth === 0
								? "bg-primary/35"
								: "bg-primary-line",
					)}
					style={
						{
							left: `${start}%`,
							width: `${width}%`,
							"--d": `${runMs}ms`,
						} as CSSProperties
					}
				/>
			</span>
			<span className={cn("text-right whitespace-nowrap", look.result)}>
				{depth === 0 ? null : outcome}
			</span>
		</li>
	);
}
