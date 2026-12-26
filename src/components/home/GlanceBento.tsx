import { withListKeys } from "../list-keys";
import type { CSSProperties, ReactNode } from "react";
import type { ExperienceContent, MetricContent, ProjectContent } from "../../types/content";
import { CopyButton, CountUp } from "@/components/motion";
import {
	DatedLabel,
	MonoLabel,
	Section,
	SectionHeading,
	StatusDot,
} from "@/components/ui/portfolio";
import { groupExperienceByCompany } from "@/lib/experience";
import { formatRange } from "@/lib/content-dates";
import { cn } from "@/lib/utils";
import { RemoteMap, type RemoteMapTeam } from "./RemoteMap";
import { REMOTE_TEAMS } from "./remote-map";
import { TiltTile } from "./sections/TiltTile";
import { CompactUpdatePhone } from "./sections/UpdatePhone";
import { WebStack } from "./sections/WebStack";

const INSTALL_COMMAND = "npx expo install expo-in-app-updates";
const OPEN_SOURCE_ID = "expo-in-app-updates";
const TILE_PAD = "p-[clamp(22px,2.8vw,34px)]";

function TileLabel({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<p className={cn("mono-label m-0 flex items-center gap-2 text-muted-foreground", className)}>
			{children}
		</p>
	);
}

const externalTileLinkClass =
	"inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-primary-text no-underline underline-offset-4 hover:underline";

function mentions(metric: MetricContent, project?: ProjectContent) {
	if (!project) return false;
	const label = metric.label.toLowerCase();
	return label.includes(project.id.toLowerCase()) || label.includes(project.title.toLowerCase());
}

function NowTile({
	experience,
	className,
}: {
	experience: ExperienceContent[];
	className?: string;
}) {
	const groups = groupExperienceByCompany(experience);
	const group = groups.find((item) => item.current) ?? groups[0];
	const lead = group?.roles.find((role) => role.current) ?? group?.roles[0];
	if (!group || !lead) return null;
	const role = lead.role.trim() || "Engineer";
	const company = lead.company.trim();
	return (
		<TiltTile
			max={2.5}
			frameClassName={className}
			className={cn("relative flex flex-col overflow-hidden", TILE_PAD)}
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -top-32 -right-32 -z-10 size-[460px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--theme-accent)_9%,transparent),transparent)]"
			/>
			<TileLabel>
				<StatusDot />
				<span>Now</span>
			</TileLabel>
			<h3 data-par="2" className="mt-5 mb-0 max-w-[22ch] text-headline text-balance">
				{role}
				{company ? (
					<>
						{" "}
						<span className="text-muted-foreground">at</span> {company}
					</>
				) : null}
			</h3>
			{lead.summary.trim() ? (
				<p className="mt-3 mb-0 max-w-[54ch] text-[1.0625rem] leading-[1.5] text-ink-soft">
					{lead.summary.trim()}
				</p>
			) : null}
			<WebStack role={lead} className="mt-7 flex-1 content-between" />
			<p className="mono-label mt-6 mb-0 text-muted-foreground">{formatRange(lead.period)}</p>
		</TiltTile>
	);
}

function fitFigure(value: string, size = "clamp(2rem, 3.6vw, 3rem)"): CSSProperties | undefined {
	if (value.length <= 5) return undefined;
	return { fontSize: `min(${size}, ${(100 / (0.6 * value.length)).toFixed(1)}cqi)` };
}

function withoutProjectName(label: string, project?: ProjectContent) {
	if (!project) return label;
	const names = [project.id, project.title]
		.map((name) => name.trim())
		.filter(Boolean)
		.map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
	if (names.length === 0) return label;
	return label.replace(
		new RegExp(`\\s+(?:of|on|for)\\s+(?:${names.join("|")})(?=\\s|$)`, "iu"),
		"",
	);
}

function OpenSourceTile({
	project,
	metrics,
	className,
}: {
	project?: ProjectContent;
	metrics: MetricContent[];
	className?: string;
}) {
	const repository = project?.repository?.trim();
	const packageHref = project?.href?.trim();
	const version = project?.status.match(/v\d+(?:\.\d+)*/u)?.[0];
	return (
		<TiltTile
			max={3}
			frameClassName={className}
			className={cn(
				"relative grid min-w-0 gap-6 overflow-hidden sm:grid-cols-[minmax(0,1fr)_208px] sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12",
				TILE_PAD,
			)}
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -right-24 -bottom-24 -z-10 size-[420px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--theme-accent)_10%,transparent),transparent)]"
			/>
			<div className="flex min-w-0 flex-col">
				<div className="flex items-center gap-3">
					<TileLabel>Open source</TileLabel>
					{version ? <MonoLabel tone="accent">{version}</MonoLabel> : null}
				</div>
				<h3 data-par="2" className="mt-5 mb-0 text-headline text-balance">
					App updates, one API.
				</h3>
				<p className="mt-3 mb-0 max-w-[44ch] text-[1rem] leading-[1.5] text-ink-soft">
					Android updates inside the app; iOS sends people to the App Store. One API handles both,
					with no native code to write.
				</p>
				{metrics.length > 0 ? (
					<dl className="m-0 mt-6 grid grid-cols-2 gap-x-5 gap-y-5">
						{withListKeys(metrics, (metric) => metric.label).map(({ item: metric, key }) => (
							<div key={key} className="@container min-w-0">
								<dd
									className="m-0 text-[clamp(1.5rem,2.4vw,2rem)] leading-none font-[620] tracking-[-0.03em] whitespace-nowrap text-foreground"
									style={fitFigure(metric.value.trim(), "clamp(1.5rem, 2.4vw, 2rem)")}
								>
									<CountUp value={metric.value.trim() || "–"} />
								</dd>
								<dt className="mt-2 text-[13px] leading-[1.4] text-muted-foreground">
									<DatedLabel
										label={withoutProjectName(metric.label.trim(), project)}
										href={metric.href}
									/>
								</dt>
							</div>
						))}
					</dl>
				) : null}
				<div className="mt-6 flex min-w-0 items-center gap-2 rounded-[18px] border border-line bg-ink/3 py-1 pr-1 pl-4">
					<code className="min-w-0 flex-1 py-2 font-mono text-[13px] leading-[1.45] text-foreground wrap-anywhere">
						{INSTALL_COMMAND}
					</code>
					<CopyButton
						value={INSTALL_COMMAND}
						label={null}
						aria-label="Copy install command"
						announcement="Install command copied."
						variant="ghost"
						size="icon"
						className="shrink-0"
					/>
				</div>
				{repository || packageHref ? (
					<div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-4">
						{repository ? (
							<a
								href={repository}
								target="_blank"
								rel="noopener noreferrer"
								className={externalTileLinkClass}
							>
								Source on GitHub <span aria-hidden="true">↗</span>
								<span className="sr-only">, opens in a new tab</span>
							</a>
						) : null}
						{packageHref ? (
							<a
								href={packageHref}
								target="_blank"
								rel="noopener noreferrer"
								className={externalTileLinkClass}
							>
								Package on npm <span aria-hidden="true">↗</span>
								<span className="sr-only">, opens in a new tab</span>
							</a>
						) : null}
					</div>
				) : null}
			</div>
			<figure className="m-0 flex min-w-0 flex-col items-center justify-center">
				<CompactUpdatePhone />
				<figcaption className="sr-only">
					A demo of the update flow expo-in-app-updates gives an app.
				</figcaption>
			</figure>
		</TiltTile>
	);
}

function RemoteTile({
	experience,
	className,
}: {
	experience: ExperienceContent[];
	className?: string;
}) {
	const groups = groupExperienceByCompany(experience);
	const teams: RemoteMapTeam[] = REMOTE_TEAMS.flatMap((team) => {
		const group = groups.find((item) => item.company.trim() === team.company);
		if (!group) return [];
		return [{ ...team, period: formatRange(group.period).replace(/\bpresent\b/u, "now") }];
	});
	if (teams.length === 0) return null;
	return (
		<TiltTile
			frameClassName={className}
			className={cn("relative flex flex-col overflow-hidden", TILE_PAD)}
		>
			<TileLabel>Remote work</TileLabel>
			<h3 data-par="2" className="mt-5 mb-0 text-headline">
				Teams in New Jersey, then Paris.
			</h3>
			<div className="mt-6 flex flex-1 flex-col justify-center">
				<RemoteMap teams={teams} />
			</div>
		</TiltTile>
	);
}

interface GlanceBentoProps {
	metrics: MetricContent[];
	experience: ExperienceContent[];
	projects: ProjectContent[];
}

export function GlanceBento({ metrics, experience, projects }: GlanceBentoProps) {
	const visibleMetrics = metrics.filter((metric) => metric.value.trim() || metric.label.trim());
	const project = projects.find((item) => item.id === OPEN_SOURCE_ID);
	const projectMetrics = visibleMetrics.filter((metric) => mentions(metric, project));
	const hasNow = experience.length > 0;

	return (
		<Section aria-labelledby="glance-title" id="at-a-glance">
			<SectionHeading
				id="glance-title"
				eyebrow="At a glance"
				title="Where things stand."
				description="What I do now, the module other developers install, and where my teams have been."
			/>
			<div className="depth-bento grid min-w-0 grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-12">
				{hasNow ? (
					<NowTile experience={experience} className="md:col-span-2 lg:col-span-7" />
				) : null}
				<RemoteTile experience={experience} className="md:col-span-2 lg:col-span-5" />
				<OpenSourceTile
					project={project}
					metrics={projectMetrics}
					className="md:col-span-2 lg:col-span-12"
				/>
			</div>
		</Section>
	);
}
