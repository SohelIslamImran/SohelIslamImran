import { HeadlineStop } from "@/components/ui/headline-stop";
import "@/styles/resume-links.css";
import type { PortfolioContent } from "@/types/content";
import { mediaHref } from "@/lib/media";
import { cn } from "@/lib/utils";
import { PortfolioImage } from "@/components/PortfolioImage";
import { CopyButton, useCopyToClipboard } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/portfolio";
import { usePointerTilt } from "./usePointerTilt";

function ShareGlyph() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 16 16"
			className="size-4 fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]"
		>
			<path d="M8 10V2.5M5 5.25 8 2.25l3 3M3.5 8.5v4a1.25 1.25 0 0 0 1.25 1.25h6.5a1.25 1.25 0 0 0 1.25-1.25v-4" />
		</svg>
	);
}

function ShareButton({
	url,
	title,
	onCopied,
}: {
	url: string;
	title: string;
	onCopied: (value: string) => void;
}) {
	const { status, copy } = useCopyToClipboard();
	return (
		<>
			<button
				type="button"
				data-needs-script=""
				data-status={status}
				className={cn(buttonVariants({ variant: "outline" }), "whitespace-nowrap")}
				onClick={async () => {
					const target = url || window.location.href;
					if (typeof navigator.share === "function") {
						try {
							await navigator.share({ title, url: target });
							return;
						} catch (error) {
							if (error instanceof DOMException && error.name === "AbortError") return;
						}
					}
					if (await copy(target)) onCopied(target);
				}}
			>
				<ShareGlyph />
				{status === "copied" ? "Link copied" : "Share"}
			</button>
			<span role="status" aria-live="polite" className="sr-only">
				{status === "copied" ? "Page link copied." : ""}
			</span>
		</>
	);
}

async function saveContact(name: string, role: string, email: string, url?: string) {
	const { contactCard } = await import("./contact-card");
	const href = URL.createObjectURL(
		new Blob([contactCard(name, role, email, url)], { type: "text/vcard" }),
	);
	const link = document.createElement("a");
	link.href = href;
	link.download = `${name}.vcf`;
	link.click();
	window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function SaveContactButton({
	name,
	role,
	email,
	url,
}: {
	name: string;
	role: string;
	email: string;
	url?: string;
}) {
	return (
		<button
			type="button"
			data-needs-script=""
			className={cn(buttonVariants({ variant: "ghost" }), "whitespace-nowrap")}
			onClick={() => void saveContact(name, role, email, url)}
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 16 16"
				className="size-4 fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]"
			>
				<path d="M8 2v8m-3-3 3 3 3-3M2 10v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2" />
			</svg>
			Save contact <span className="sr-only">as a vCard</span>
		</button>
	);
}

export function LinksHeader({
	content,
	onCopied,
}: {
	content: PortfolioContent;
	onCopied: (value: string) => void;
}) {
	const tilt = usePointerTilt<HTMLDivElement>();
	const name = content.identity.name.trim() || "Sohel Islam Imran";
	const role = content.identity.role.trim();
	const email = content.identity.email.trim();
	const availability = content.identity.availability.trim();
	const siteUrl = content.site.url?.trim().replace(/\/$/u, "");
	const pageUrl = siteUrl ? `${siteUrl}/links` : "";

	return (
		<header
			data-slot="links-header"
			className="grid min-w-0 items-end gap-x-[clamp(32px,6vw,96px)] gap-y-10 md:grid-cols-[minmax(0,1fr)_clamp(190px,17vw,230px)]"
		>
			<div className="min-w-0">
				<div className="mb-6 flex items-center gap-3 md:hidden">
					<PortfolioImage
						src={mediaHref(content.identity.avatar) ?? "/images/sohel-linkedin-400.webp"}
						alt=""
						width={112}
						height={112}
						className="size-14 rounded-full object-cover object-[center_16%] [&]:aspect-square"
					/>
					<div className="min-w-0">
						<p className="m-0 text-[17px] font-semibold tracking-[-0.015em]">{name}</p>
						{role ? <p className="m-0 text-[15px] text-ink-soft">{role}</p> : null}
					</div>
				</div>
				<h1 id="links-title" className="m-0 max-w-[10ch] text-display text-balance wrap-anywhere">
					<HeadlineStop>Where to find me.</HeadlineStop>
				</h1>
				<p className="m-0 mt-6 max-w-[40ch] text-lead text-ink-soft">
					Where my code lives, where I write, and how to reach me.
				</p>
				<div className="mt-8 flex flex-wrap gap-2.5">
					{email ? (
						<CopyButton
							value={email}
							variant="default"
							label="Copy email"
							announcement="Email copied. Talk soon."
							onCopied={() => onCopied(email)}
							className="whitespace-nowrap"
						/>
					) : null}
					<ShareButton url={pageUrl} title={`${name} · Links`} onCopied={onCopied} />
					<SaveContactButton name={name} role={role} email={email} url={siteUrl} />
				</div>
			</div>
			<div
				data-slot="links-profile"
				className="relative isolate mb-[18px] max-md:hidden rounded-tile perspective-distant md:w-full"
				{...tilt}
			>
				<span aria-hidden="true" data-card-back="2" />
				<span aria-hidden="true" data-card-back="1" />
				<div
					data-slot="links-card"
					className="relative isolate rounded-tile border border-line bg-surface-solid p-3 shadow-card-lg"
				>
					<span aria-hidden="true" data-card-light="" />
					<PortfolioImage
						src={mediaHref(content.identity.avatar) ?? "/images/sohel-linkedin-800.webp"}
						alt={content.identity.avatar?.alt ?? "Portrait of Sohel Islam Imran"}
						width={800}
						height={800}
						loading="eager"
						fetchPriority="high"
						className="block aspect-square w-full rounded-[calc(var(--radius-tile)-12px)] object-cover object-[center_16%]"
					/>
					<div className="px-2 pt-4 pb-2">
						<p className="m-0 text-[17px] font-semibold tracking-[-0.015em]">{name}</p>
						{role ? <p className="m-0 mt-0.5 text-[14px] text-ink-soft">{role}</p> : null}
						{availability ? (
							<p className="m-0 mt-3 flex items-center gap-2 text-[14px] text-muted-foreground">
								<StatusDot />
								{availability}
							</p>
						) : null}
					</div>
				</div>
			</div>
		</header>
	);
}
