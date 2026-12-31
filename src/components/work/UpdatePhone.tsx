import "./update-phone.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEnterViewportOnce, usePrefersReducedMotion } from "@/components/motion/hooks";
import { cn } from "@/lib/utils";
import { isAbort, wait } from "./demo-hooks";

export type UpdatePlatform = "android" | "ios";
type Step = "checking" | "available" | "downloading" | "ready" | "restarting" | "done" | "store";

const PLATFORMS = { android: "Android", ios: "iOS" } as const;
const ORDER: Record<UpdatePlatform, readonly Step[]> = {
	android: ["checking", "available", "downloading", "ready", "restarting", "done"],
	ios: ["checking", "available", "store"],
};
const STAGES: Record<
	UpdatePlatform,
	readonly { label: string; note: string; steps: readonly Step[] }[]
> = {
	android: [
		{
			label: "Check",
			note: "Ask Google Play what is available.",
			steps: ["checking", "available"],
		},
		{
			label: "Download",
			note: "The app stays usable meanwhile.",
			steps: ["downloading", "ready"],
		},
		{ label: "Restart", note: "Open on the new version.", steps: ["restarting", "done"] },
	],
	ios: [
		{
			label: "Check",
			note: "Compare with the App Store version.",
			steps: ["checking", "available"],
		},
		{ label: "Open the App Store", note: "iOS installs from there.", steps: ["store"] },
	],
};
const HOLD_MS: Record<Step, number> = {
	checking: 1100,
	available: 1500,
	downloading: 1700,
	ready: 1400,
	restarting: 900,
	done: 0,
	store: 0,
};
const SAY: Record<Step, string> = {
	checking: "Checking for an update.",
	available: "An update is available.",
	downloading: "Downloading the update.",
	ready: "Update downloaded. Restart to finish.",
	restarting: "Restarting the app.",
	done: "The app is up to date.",
	store: "The App Store page is open.",
};

export function UpdatePhone({
	platform,
	onPlatformChange,
}: {
	platform: UpdatePlatform;
	onPlatformChange: (platform: UpdatePlatform) => void;
}) {
	const rootRef = useRef<HTMLDivElement>(null);
	const reduceMotion = usePrefersReducedMotion();
	const [step, setStep] = useState<Step>("available");
	const [spoken, setSpoken] = useState("");
	const running = useRef<AbortController | null>(null);
	useEffect(() => () => running.current?.abort(), []);

	const play = useCallback((target: UpdatePlatform) => {
		running.current?.abort();
		const abort = new AbortController();
		running.current = abort;
		const run = async () => {
			for (const next of ORDER[target]) {
				setStep(next);
				await wait(HOLD_MS[next], abort.signal);
			}
		};
		run().catch((error) => {
			if (!isAbort(error)) throw error;
		});
	}, []);

	useEnterViewportOnce(
		rootRef,
		() => {
			if (!reduceMotion) play("android");
		},
		{ rootMargin: "-160px 0px" },
	);

	const choose = (next: UpdatePlatform) => {
		onPlatformChange(next);
		setSpoken(ORDER[next].map((item) => SAY[item]).join(" "));
		if (reduceMotion) setStep("available");
		else play(next);
	};
	const again = () => {
		if (!reduceMotion) {
			play(platform);
			return;
		}
		const order = ORDER[platform];
		const next = order[(order.indexOf(step) + 1) % order.length] ?? "checking";
		setStep(next);
		setSpoken(SAY[next]);
	};
	const current = STAGES[platform].findIndex((stage) => stage.steps.includes(step));
	const finished = step === "done" || step === "store";

	return (
		<div
			ref={rootRef}
			data-slot="update-phone"
			data-wisp-clear=""
			className="grid min-w-0 items-center gap-x-[clamp(32px,7vw,96px)] gap-y-10 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
		>
			<Device platform={platform} step={step} />
			<div className="grid min-w-0 content-center gap-7">
				<div data-needs-script="" className="flex flex-wrap items-center gap-3">
					<div
						role="group"
						aria-label="Platform"
						className="inline-flex rounded-full border border-line-strong bg-surface-solid p-[3px]"
					>
						{(["android", "ios"] as const).map((item) => (
							<button
								key={item}
								type="button"
								aria-pressed={platform === item}
								onClick={() => choose(item)}
								className="pressable min-h-11 rounded-full px-5 text-[15px] font-medium text-ink-soft hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background"
							>
								{PLATFORMS[item]}
							</button>
						))}
					</div>
					<button
						type="button"
						onClick={again}
						className="pressable inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-foreground hover:bg-ink/6"
					>
						<span aria-hidden="true">{reduceMotion ? "→" : "↻"}</span>
						{reduceMotion ? "Next step" : "Replay"}
					</button>
				</div>
				<ol
					aria-label={`Update steps on ${PLATFORMS[platform]}`}
					className="m-0 grid min-h-[13.5rem] list-none content-start gap-0 p-0"
				>
					{STAGES[platform].map((stage, index) => {
						const now = index === current && !finished;
						const passed = index < current || (index === current && finished);
						return (
							<li
								key={stage.label}
								aria-current={index === current ? "step" : undefined}
								className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 border-t border-ink/15 py-3.5"
							>
								<span
									aria-hidden="true"
									className="grid h-7 place-items-center justify-items-start"
								>
									<span
										className={cn(
											"size-2.5 rounded-full border border-ink/40 transition-[background-color,box-shadow] duration-(--motion-surface)",
											(now || passed) && "border-transparent bg-foreground",
											now &&
												"shadow-[0_0_0_5px_color-mix(in_srgb,var(--theme-ink)_12%,transparent)]",
										)}
									/>
								</span>
								<span>
									<span className="block text-[19px] leading-7 font-semibold tracking-[-0.015em]">
										{stage.label}
									</span>
									<span className="block text-[16px] text-ink-soft">{stage.note}</span>
								</span>
							</li>
						);
					})}
				</ol>
			</div>
			<p className="sr-only" aria-live="polite">
				{spoken}
			</p>
		</div>
	);
}

function Device({ platform, step }: { platform: UpdatePlatform; step: Step }) {
	const offered = step === "available" || step === "downloading";
	return (
		<div aria-hidden="true" className="grid justify-items-center py-4 perspective-[1100px]">
			<div
				data-step={step}
				className="up-phone relative aspect-[188/384] w-[clamp(188px,22vw,236px)]"
			>
				<div className="up-back absolute inset-0 rounded-[38px]" />
				<div className="up-bezel absolute inset-0 rounded-[38px] p-[7px]">
					<div className="relative h-full overflow-hidden rounded-[31px] bg-surface-solid">
						<div className="absolute top-[9px] left-1/2 z-3 h-[17px] w-[58px] -translate-x-1/2 rounded-full bg-[#111114]" />
						<AppScreen step={step} />
						<div
							data-on={step === "store" ? "" : undefined}
							className="up-store absolute inset-0 grid translate-y-[12%] place-content-start justify-center justify-items-center gap-1 bg-surface-solid pt-16 text-foreground opacity-0 data-[on]:translate-y-0 data-[on]:opacity-100"
						>
							<span className="text-[11px] text-muted-foreground">App Store</span>
							<span className="mt-3 size-14 rounded-[14px] bg-(--hue-ground)" />
							<span className="mt-2 text-[13px] font-semibold">Your app</span>
							<span className="mt-3 rounded-full bg-foreground px-4 py-1 text-[12px] font-semibold text-background">
								Update
							</span>
						</div>
					</div>
				</div>
				<div
					data-on={offered ? "" : undefined}
					className="up-sheet absolute inset-x-1.5 bottom-3 rounded-[24px] bg-surface-solid px-4 pt-2.5 pb-4 text-foreground"
				>
					<span className="mx-auto mb-2.5 block h-1 w-8 rounded-full bg-line-strong" />
					<span className="block text-[14px] font-semibold">Update available</span>
					<span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">
						A new version is ready.
					</span>
					{step === "downloading" ? (
						<span className="mt-4 mb-2.5 block h-1.5 overflow-hidden rounded-full bg-ink/10">
							<span
								className="up-fill block h-full origin-left rounded-full bg-foreground"
								style={{ animationDuration: `${HOLD_MS.downloading}ms` }}
							/>
						</span>
					) : (
						<span className="mt-3 block rounded-full bg-foreground py-1.5 text-center text-[12px] font-semibold text-background">
							{platform === "android" ? "Update" : "Open App Store"}
						</span>
					)}
				</div>
				<div
					data-on={step === "ready" ? "" : undefined}
					className="up-sheet absolute inset-x-1.5 bottom-[18px] flex justify-between gap-2 rounded-[18px] bg-surface-solid px-4 py-3 text-[12px] text-foreground"
				>
					<span>Update downloaded.</span>
					<span className="font-semibold">Restart</span>
				</div>
			</div>
		</div>
	);
}

function AppScreen({ step }: { step: Step }) {
	const toast =
		step === "checking" ? "Checking for updates" : step === "done" ? "✓ Up to date" : null;
	return (
		<div className="up-app absolute inset-0 px-4 pt-10">
			<div className="h-[34%] rounded-[16px] bg-(--hue-ground)" />
			<div className="mt-4 grid gap-2">
				{[88, 64, 76].map((width) => (
					<span key={width} className="h-2 rounded-full bg-ink/10" style={{ width: `${width}%` }} />
				))}
			</div>
			<div className="mt-4 grid grid-cols-2 gap-2">
				<span className="h-16 rounded-[12px] bg-ink/6" />
				<span className="h-16 rounded-[12px] bg-ink/6" />
			</div>
			{toast ? (
				<div className="absolute inset-x-0 top-10 flex justify-center">
					<span className="rounded-full bg-surface-solid px-3 py-1.5 text-[12px] font-medium text-foreground shadow-float">
						{toast}
					</span>
				</div>
			) : null}
		</div>
	);
}
