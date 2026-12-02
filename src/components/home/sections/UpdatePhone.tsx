import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils";
import { isAbort, useOnScreen, wait } from "./hooks";

type Platform = "android" | "ios";
type Step =
	| "idle"
	| "checking"
	| "available"
	| "downloading"
	| "ready"
	| "restarting"
	| "done"
	| "store";

/** The visible step list for each platform, in order. */
const STAGES: Record<Platform, { id: string; label: string; steps: Step[] }[]> = {
	android: [
		{ id: "check", label: "Check", steps: ["checking", "available"] },
		{ id: "download", label: "Download", steps: ["downloading", "ready"] },
		{ id: "restart", label: "Restart", steps: ["restarting", "done"] },
	],
	ios: [
		{ id: "check", label: "Check", steps: ["checking", "available"] },
		{ id: "store", label: "App Store", steps: ["store"] },
	],
};

const ANNOUNCE: Record<Step, string> = {
	idle: "",
	checking: "Checking for an update.",
	available: "An update is available.",
	downloading: "Downloading the update.",
	ready: "Update downloaded. Restart to finish.",
	restarting: "Restarting the app.",
	done: "The app is up to date.",
	store: "Opening the App Store page.",
};

function stageIndex(platform: Platform, step: Step) {
	return STAGES[platform].findIndex((stage) => stage.steps.includes(step));
}

interface UpdatePhoneState {
	platform: Platform;
	step: Step;
	progress: number;
	announce: string;
	reduceMotion: boolean;
	choosePlatform: (next: Platform) => void;
	stepForward: () => void;
	replay: () => void;
}

const UpdatePhoneContext = createContext<UpdatePhoneState | null>(null);

function useUpdatePhone(): UpdatePhoneState {
	const value = use(UpdatePhoneContext);
	if (!value) throw new Error("UpdatePhone subcomponents must render inside UpdatePhoneProvider");
	return value;
}

/**
 * Shared playback state provider for the expo-in-app-updates phone demo:
 * Android checks Play Core, downloads in the background, and restarts; iOS
 * looks the version up and sends people to the App Store. Plays while on
 * screen (never under reduced motion) and supports keyboard stepping.
 */
function UpdatePhoneProvider({ className, children }: { className?: string; children: ReactNode }) {
	const rootRef = useRef<HTMLDivElement>(null);
	const onScreen = useOnScreen(rootRef);
	const reduceMotion = usePrefersReducedMotion();
	const [platform, setPlatform] = useState<Platform>("android");
	const [step, setStep] = useState<Step>("available");
	const [progress, setProgress] = useState(0);
	const [announce, setAnnounce] = useState("");
	const [manual, setManual] = useState(false);
	const [runId, setRunId] = useState(0);
	const controller = useRef<AbortController | null>(null);

	const run = useCallback(
		async (target: Platform, signal: AbortSignal, speak: boolean, loop: boolean) => {
			const show = (next: Step) => {
				setStep(next);
				if (speak) setAnnounce(ANNOUNCE[next]);
			};
			do {
				setProgress(0);
				show("idle");
				await wait(700, signal);
				show("checking");
				await wait(1100, signal);
				show("available");
				await wait(1500, signal);
				if (target === "android") {
					show("downloading");
					for (let value = 0; value <= 100; value += 4) {
						setProgress(value);
						await wait(56, signal);
					}
					show("ready");
					await wait(1500, signal);
					show("restarting");
					await wait(1000, signal);
					show("done");
				} else {
					show("store");
				}
				await wait(2600, signal);
				speak = false;
			} while (loop);
		},
		[],
	);

	// Autoplay: loop the chosen platform while on screen.
	useEffect(() => {
		if (reduceMotion || !onScreen) return;
		const abort = new AbortController();
		controller.current = abort;
		run(platform, abort.signal, manual, true).catch((error) => {
			if (!isAbort(error)) throw error;
		});
		return () => abort.abort();
	}, [reduceMotion, onScreen, platform, run, runId, manual]);

	const choosePlatform = useCallback(
		(next: Platform) => {
			setManual(true);
			setPlatform(next);
			if (reduceMotion) {
				setStep("available");
				setAnnounce(`${next === "android" ? "Android" : "iOS"} flow. ${ANNOUNCE.available}`);
			}
			setRunId((value) => value + 1);
		},
		[reduceMotion],
	);

	/** Reduced motion and keyboard friendly: advance one step per press. */
	const stepForward = useCallback(() => {
		setManual(true);
		const order: Step[] =
			platform === "android"
				? ["checking", "available", "downloading", "ready", "restarting", "done"]
				: ["checking", "available", "store"];
		const next = order[(order.indexOf(step) + 1) % order.length] ?? "checking";
		if (next === "downloading") setProgress(60);
		if (next === "ready" || next === "done") setProgress(100);
		setStep(next);
		setAnnounce(ANNOUNCE[next]);
	}, [platform, step]);

	const replay = useCallback(() => {
		setManual(true);
		setRunId((value) => value + 1);
	}, []);

	const value = useMemo<UpdatePhoneState>(
		() => ({
			platform,
			step,
			progress,
			announce,
			reduceMotion,
			choosePlatform,
			stepForward,
			replay,
		}),
		[platform, step, progress, announce, reduceMotion, choosePlatform, stepForward, replay],
	);

	return (
		<UpdatePhoneContext value={value}>
			<div ref={rootRef} className={cn("grid min-w-0", className)}>
				{children}
			</div>
		</UpdatePhoneContext>
	);
}

function UpdatePhoneDevice({
	stageClassName,
	phoneClassName,
	size,
}: {
	stageClassName: string;
	phoneClassName?: string;
	size?: "sm";
}) {
	const { platform, step, progress } = useUpdatePhone();
	const sheetUp = step === "available" || step === "downloading";
	const snackbar = step === "ready";
	return (
		<div
			className={cn("phone-stage grid [perspective:1100px]", stageClassName)}
			aria-hidden="true"
			data-par="1"
			data-size={size}
		>
			<div
				className={cn("phone relative aspect-[188/384] w-[188px]", phoneClassName)}
				data-platform={platform}
				data-step={step}
			>
				<div className="absolute inset-0 rounded-[34px] bg-[color-mix(in_srgb,var(--theme-ink)_34%,var(--theme-surface-solid))] shadow-[30px_40px_60px_-20px_color-mix(in_srgb,var(--theme-ink)_28%,transparent)] [transform:translateZ(-9px)]" />
				<div className="absolute inset-0 rounded-[34px] bg-[color-mix(in_srgb,var(--theme-ink)_82%,var(--theme-surface-solid))] p-[7px] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--theme-surface-solid)_22%,transparent),inset_0_1px_0_color-mix(in_srgb,var(--theme-surface-solid)_40%,transparent)]">
					<div className="relative h-full overflow-hidden rounded-[28px] bg-surface-solid">
						<div className="absolute top-[9px] left-1/2 z-[3] h-[17px] w-[58px] -translate-x-1/2 rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_88%,var(--theme-surface-solid))]" />
						<div className="phone-app absolute inset-0 [transition:opacity_400ms_var(--theme-ease),filter_400ms_var(--theme-ease),scale_400ms_var(--theme-ease)]">
							<div className="flex items-center justify-between px-3.5 pt-9">
								<span className="h-2 w-14 rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_22%,transparent)]" />
								<span className="size-5 rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_10%,transparent)]" />
							</div>
							<div className="mx-3.5 mt-4 h-[74px] rounded-[14px] bg-primary-soft" />
							<div className="mx-3.5 mt-3 grid gap-2">
								{[88, 64, 76, 52].map((width) => (
									<span
										key={width}
										className="h-2 rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_9%,transparent)]"
										style={{ width: `${width}%` }}
									/>
								))}
							</div>
							<div className="mx-3.5 mt-4 grid grid-cols-2 gap-2">
								<span className="h-14 rounded-[12px] bg-[color-mix(in_srgb,var(--theme-ink)_6%,transparent)]" />
								<span className="h-14 rounded-[12px] bg-[color-mix(in_srgb,var(--theme-ink)_6%,transparent)]" />
							</div>
							{step === "checking" ? (
								<div className="absolute inset-x-0 top-9 flex justify-center">
									<span className="inline-flex items-center gap-1.5 rounded-full bg-surface-solid px-2.5 py-[5px] text-[10.5px] font-medium text-foreground shadow-float [animation:home-rise_360ms_var(--theme-ease)_both]">
										<span className="inline-block size-2.5 rounded-full border-[1.5px] border-[color-mix(in_srgb,currentColor_25%,transparent)] border-t-current text-primary-line motion-safe:[animation:home-spin_800ms_linear_infinite]" />{" "}
										Checking for updates
									</span>
								</div>
							) : null}
							{step === "done" ? (
								<div className="absolute inset-x-0 top-9 flex justify-center">
									<span className="inline-flex items-center gap-1.5 rounded-full bg-surface-solid px-2.5 py-[5px] text-[10.5px] font-medium text-foreground shadow-float [animation:home-rise_360ms_var(--theme-ease)_both]">
										<span className="text-success">✓</span> Up to date
									</span>
								</div>
							) : null}
						</div>
						<div
							className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center bg-surface-solid opacity-0 transition-opacity duration-[360ms] ease-route data-[on]:opacity-100"
							data-on={step === "restarting" ? "" : undefined}
						>
							<span className="inline-block size-2.5 rounded-full border-[1.5px] border-[color-mix(in_srgb,currentColor_25%,transparent)] border-t-current text-primary-line motion-safe:[animation:home-spin_800ms_linear_infinite]" />
						</div>
						<div
							className="pointer-events-none absolute inset-0 grid translate-y-[12%] place-content-start justify-center justify-items-center bg-surface-solid pt-16 opacity-0 [transition:opacity_360ms_var(--theme-ease),translate_520ms_var(--theme-ease)] data-[on]:translate-y-0 data-[on]:opacity-100"
							data-on={step === "store" ? "" : undefined}
						>
							<span className="mono-label text-muted-foreground">App Store</span>
							<span className="mt-3 size-12 rounded-[12px] bg-primary-soft" />
							<span className="mt-2 h-2 w-20 rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_22%,transparent)]" />
							<span className="mt-4 rounded-full bg-primary px-4 py-1 text-[11px] font-semibold text-primary-foreground">
								Update
							</span>
						</div>
					</div>
				</div>
				{/* Layers that float in front of the glass. */}
				<div
					className="pointer-events-none absolute inset-x-1.5 bottom-3 rounded-[22px] bg-surface-solid px-3.5 pt-2.5 pb-3.5 opacity-0 shadow-[0_18px_40px_-12px_color-mix(in_srgb,var(--theme-ink)_38%,transparent),0_0_0_1px_var(--theme-line)] [transform:translateZ(0)_translateY(26px)] [transition:opacity_380ms_var(--theme-ease),transform_620ms_var(--theme-ease)] data-[on]:opacity-100 data-[on]:[transform:translateZ(34px)_translateY(0)]"
					data-on={sheetUp ? "" : undefined}
				>
					<span className="mx-auto mb-2.5 block h-1 w-8 rounded-full bg-line-strong" />
					<span className="block text-[12.5px] font-semibold text-foreground">
						Update available
					</span>
					<span className="mt-0.5 block text-[10.5px] leading-snug text-muted-foreground">
						A new version is ready.
					</span>
					{step === "downloading" ? (
						<span className="mt-3 block">
							<span className="block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_10%,transparent)]">
								<span
									className="block h-full origin-left rounded-full bg-primary"
									style={{ transform: `scaleX(${progress / 100})` }}
								/>
							</span>
							<span className="mt-1.5 block text-right font-mono text-[10px] text-muted-foreground tabular-nums">
								{progress}%
							</span>
						</span>
					) : (
						<span className="mt-3 block rounded-full bg-primary py-1.5 text-center text-[11px] font-semibold text-primary-foreground">
							{platform === "android" ? "Update" : "Open App Store"}
						</span>
					)}
				</div>
				<div
					className="pointer-events-none absolute inset-x-1.5 bottom-[18px] flex justify-between gap-2 rounded-[22px] bg-surface-solid px-3.5 py-2.5 text-[10.5px] text-foreground opacity-0 shadow-[0_18px_40px_-12px_color-mix(in_srgb,var(--theme-ink)_38%,transparent),0_0_0_1px_var(--theme-line)] [transform:translateZ(0)_translateY(26px)] [transition:opacity_380ms_var(--theme-ease),transform_620ms_var(--theme-ease)] data-[on]:opacity-100 data-[on]:[transform:translateZ(34px)_translateY(0)]"
					data-on={snackbar ? "" : undefined}
				>
					<span>Update downloaded.</span>
					<span className="font-semibold text-primary-text">Restart</span>
				</div>
			</div>
		</div>
	);
}

function UpdatePhonePlatformToggle() {
	const { platform, choosePlatform } = useUpdatePhone();
	return (
		<div
			role="group"
			aria-label="Platform"
			className="inline-flex rounded-full border border-line bg-[color-mix(in_srgb,var(--theme-ink)_3%,transparent)] p-0.5"
		>
			{(["android", "ios"] as const).map((item) => (
				<button
					key={item}
					type="button"
					aria-pressed={platform === item}
					onClick={() => choosePlatform(item)}
					className={cn(
						"pressable min-h-11 rounded-full px-4 text-[13.5px] font-medium transition-[background-color,color,scale] duration-200",
						platform === item
							? "bg-surface-solid text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
							: "text-muted-foreground pointer-fine:hover:text-foreground",
					)}
				>
					{item === "android" ? "Android" : "iOS"}
				</button>
			))}
		</div>
	);
}

function UpdatePhoneReplayButton({ iconOnly = false }: { iconOnly?: boolean }) {
	const { reduceMotion, stepForward, replay } = useUpdatePhone();
	const label = reduceMotion ? "Next step" : "Replay";
	return (
		<button
			type="button"
			onClick={reduceMotion ? stepForward : replay}
			title={iconOnly ? label : undefined}
			className={cn(
				"pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-medium text-primary-text transition-[background-color,scale] duration-200 pointer-fine:hover:bg-primary-soft",
				iconOnly ? "min-w-11 text-[16px]" : "px-3.5",
			)}
		>
			<span aria-hidden="true">{reduceMotion ? "→" : "↻"}</span>
			<span className={iconOnly ? "sr-only" : undefined}>{label}</span>
		</button>
	);
}

function UpdatePhoneStages({
	className,
	showConnectors = false,
}: {
	className?: string;
	showConnectors?: boolean;
}) {
	const { platform, step, announce } = useUpdatePhone();
	const current = stageIndex(platform, step);
	return (
		<>
			{/* One line for both platforms, so switching never changes the height. */}
			<ol
				className={cn(
					"m-0 flex min-h-5 max-w-full list-none flex-nowrap items-center p-0 whitespace-nowrap",
					className,
				)}
			>
				{STAGES[platform].map((stage, index) => (
					<li key={stage.id} className="flex items-center gap-1.5">
						{index > 0 && showConnectors ? (
							<span aria-hidden="true" className="h-px w-3 bg-line-strong" />
						) : null}
						<span
							aria-current={index === current ? "step" : undefined}
							className={cn(
								"mono-label inline-flex items-center gap-1 transition-colors duration-300",
								index < current || (index === current && (step === "done" || step === "store"))
									? "text-success"
									: index === current
										? "text-primary-text"
										: "text-muted-foreground",
							)}
						>
							<span
								aria-hidden="true"
								className={cn("size-1.5 rounded-full bg-current", index > current && "opacity-40")}
							/>
							{stage.label}
						</span>
					</li>
				))}
			</ol>
			<p className="sr-only" aria-live="polite">
				{announce}
			</p>
		</>
	);
}

/** Full-size interactive 3D phone update flow demo. */
export function UpdatePhone({ className }: { className?: string }) {
	return (
		<UpdatePhoneProvider className={cn("gap-6", className)}>
			<UpdatePhoneDevice stageClassName="place-items-center pt-2 pb-1" />
			<div className="grid min-w-0 gap-4">
				<div className="flex flex-wrap items-center gap-1">
					<UpdatePhonePlatformToggle />
					<UpdatePhoneReplayButton />
				</div>
				<UpdatePhoneStages className="gap-x-1.5" showConnectors />
			</div>
		</UpdatePhoneProvider>
	);
}

/** Compact 3D phone update flow variant for bento tiles. */
export function CompactUpdatePhone({ className }: { className?: string }) {
	return (
		<UpdatePhoneProvider className={cn("justify-items-center gap-3", className)}>
			<UpdatePhoneDevice
				size="sm"
				stageClassName="h-[266px] items-start justify-items-center overflow-visible pt-1 pb-0"
				phoneClassName="origin-top scale-[0.66]"
			/>
			<div className="grid min-w-0 justify-items-center gap-2">
				<div className="flex flex-nowrap items-center justify-center gap-1">
					<UpdatePhonePlatformToggle />
					<UpdatePhoneReplayButton iconOnly />
				</div>
				<UpdatePhoneStages className="justify-center gap-x-2.5" />
			</div>
		</UpdatePhoneProvider>
	);
}
