import "./update-flow.css";
import type { ProjectContent } from "../../types/content";
import { cn } from "../../lib/utils";
import { nonEmpty } from "./project-utils";
import type { UpdatePlatform } from "./UpdatePhone";

interface Branch {
	id: UpdatePlatform;
	language: string;
	platform: string;
	service: string;
	text: string;
}

export interface UpdateFlowModel {
	root: { title: string; detail: string; language: string };
	lead: string;
	branches: Branch[];
	shared: string[];
}

function sideOf(text: string): UpdatePlatform | "shared" {
	if (/\b(?:android|play core|kotlin)\b/i.test(text)) return "android";
	if (/\b(?:ios|app store|itunes|swift)\b/i.test(text)) return "ios";
	return "shared";
}

export function updateFlowModel(project: ProjectContent): UpdateFlowModel | null {
	const tags = nonEmpty(project.tags);
	const highlights = nonEmpty(project.highlights).map((text) => ({ text, side: sideOf(text) }));
	const android = highlights.find((item) => item.side === "android");
	const ios = highlights.find((item) => item.side === "ios");
	if (!android || !ios) return null;
	const has = (tag: string) => tags.some((item) => item.toLowerCase() === tag.toLowerCase());
	const typescriptApi = /typescript api/i.test(`${project.description} ${project.summary}`);
	return {
		root: {
			title: `One ${typescriptApi ? "TypeScript API" : "API"}`,
			detail: has("Expo") ? "called from an Expo app" : "called from the app",
			language: typescriptApi || has("TypeScript") ? "TypeScript" : "",
		},
		lead: "Pick a platform. The same call takes a different road on each.",
		branches: [
			{
				id: "android",
				language: has("Kotlin") ? "Kotlin" : "Native",
				platform: "Android",
				service: "Google Play",
				text: android.text,
			},
			{
				id: "ios",
				language: has("Swift") ? "Swift" : "Native",
				platform: "iOS",
				service: "the App Store",
				text: ios.text,
			},
		],
		shared: highlights.filter((item) => item !== android && item !== ios).map((item) => item.text),
	};
}

const WIRES = {
	android: "M280 0 C280 35 134 29 134 64",
	ios: "M280 0 C280 35 426 29 426 64",
} as const;

export function UpdateFlow({ model, side }: { model: UpdateFlowModel; side: UpdatePlatform }) {
	return (
		<div data-slot="update-flow" data-update-flow="" className="uf-figure min-w-0">
			<div className="mx-auto grid w-fit min-w-0 justify-items-center gap-1 rounded-inner border border-ink/20 bg-surface-solid px-6 py-3.5 text-center">
				<span className="text-[17px] leading-tight font-semibold tracking-[-0.01em]">
					{model.root.title}
				</span>
				<span className="text-caption text-muted-foreground">{model.root.detail}</span>
			</div>
			<svg
				aria-hidden="true"
				viewBox="0 0 560 64"
				preserveAspectRatio="none"
				className="block h-12 w-full sm:h-16"
			>
				{model.branches.map((branch) => (
					<path
						key={branch.id}
						d={WIRES[branch.id]}
						className="uf-wire"
						data-lit={branch.id === side || undefined}
					/>
				))}
				<path key={side} d={WIRES[side]} pathLength={100} className="uf-pulse" />
			</svg>
			<div className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-5">
				{model.branches.map((branch) => (
					<div
						key={branch.id}
						className={cn(
							"grid min-w-0 content-start gap-2 rounded-inner border bg-surface-solid p-5 transition-[border-color,opacity] duration-(--motion-surface) ease-trace",
							branch.id === side ? "border-foreground" : "border-line opacity-80",
						)}
					>
						<p className="m-0 text-[18px] leading-tight font-semibold tracking-[-0.015em]">
							{branch.platform}{" "}
							<span className="font-normal text-muted-foreground">
								in {branch.language}, on {branch.service}
							</span>
						</p>
						<p className="m-0 text-[16px] leading-[1.55] text-ink-soft">{branch.text}</p>
					</div>
				))}
			</div>
			{model.shared.map((text) => (
				<p key={text} className="m-0 mt-5 max-w-prose text-[16px] leading-[1.55] text-ink-soft">
					<span className="font-semibold text-foreground">Both.</span> {text}
				</p>
			))}
		</div>
	);
}
