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
				data-status={status}
				className={cn(
					buttonVariants({ variant: "outline", size: "lg" }),
					"w-full whitespace-nowrap px-4",
				)}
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
			className={cn(buttonVariants({ variant: "ghost" }), "mt-2 w-full")}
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

export function ProfileCard({
	content,
	onCopied,
}: {
	content: PortfolioContent;
	onCopied: (value: string) => void;
}) {
	const tilt = usePointerTilt<HTMLDivElement>();
	const name = content.identity.name.trim() || "Sohel Islam Imran";
	const role = content.identity.role.trim();
	const handle = content.identity.handle.trim();
	const email = content.identity.email.trim();
	const availability = content.identity.availability.trim();
	const siteUrl = content.site.url?.trim().replace(/\/$/u, "");
	const pageUrl = siteUrl ? `${siteUrl}/links` : "";

	return (
		<section
			aria-labelledby="links-title"
			data-slot="links-profile"
			className="relative isolate pb-[18px] perspective-distant"
			{...tilt}
		>
			<span aria-hidden="true" data-card-back="2" />
			<span aria-hidden="true" data-card-back="1" />
			<div
				data-slot="links-card"
				className="relative isolate rounded-tile border border-line bg-surface-solid p-[clamp(20px,5vw,28px)] shadow-card-lg"
			>
				<span aria-hidden="true" data-card-light="" />
				<div className="flex flex-wrap items-center gap-4">
					<div data-depth="" className="shrink-0">
						<PortfolioImage
							src={mediaHref(content.identity.avatar) ?? "/images/sohel-linkedin-400.webp"}
							alt={content.identity.avatar?.alt ?? "Portrait of Sohel Islam Imran"}
							width={160}
							height={160}
							loading="eager"
							fetchPriority="high"
							className="block size-[76px] rounded-[20px] border border-line object-cover object-[center_16%] sm:size-[88px] sm:rounded-[22px]"
						/>
					</div>
					<div className="min-w-0 grow basis-48">
						<p className="quiet-label m-0 text-muted-foreground wrap-anywhere">
							Links{handle ? ` · @${handle}` : ""}
						</p>
						<h1
							id="links-title"
							className="m-0 mt-1.5 text-[clamp(1.6rem,4.6vw,2rem)] font-[640] leading-[1.05] tracking-[-0.035em] text-balance wrap-break-word"
						>
							{name}
						</h1>
						{role ? <p className="m-0 mt-1 text-small text-ink-soft">{role}</p> : null}
					</div>
				</div>
				<p className="m-0 mt-5 text-[16px] leading-relaxed text-ink-soft">
					Where my code lives, where I write, and how to reach me.
				</p>
				<ul className="m-0 mt-4 grid list-none gap-1.5 p-0 text-caption text-muted-foreground">
					{availability ? (
						<li className="flex items-start gap-2">
							<StatusDot className="mt-[calc((1lh-0.5rem)/2)]" />
							{availability}
						</li>
					) : null}
				</ul>
				<div className="mt-6 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
					{email ? (
						<CopyButton
							value={email}
							variant="default"
							size="lg"
							label="Copy email"
							announcement="Email copied. Talk soon."
							onCopied={() => onCopied(email)}
							className="w-full whitespace-nowrap px-4"
						/>
					) : null}
					<ShareButton url={pageUrl} title={`${name} · Links`} onCopied={onCopied} />
				</div>
				<SaveContactButton name={name} role={role} email={email} url={siteUrl} />
			</div>
		</section>
	);
}
