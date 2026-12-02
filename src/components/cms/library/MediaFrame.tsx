/**
 * Owner-only media preview frame for CMS fields, pickers, and library cards.
 * Always loads images through `/draft-media/:id` (via `ownerMediaPreviewSrc`),
 * reserves space from intrinsic dimensions, shows a skeleton until load, fades
 * and settles the image in, and falls back cleanly for PDFs or broken assets.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../../../lib/utils";
import { CheckIcon } from "../fields/field-icons";
import { MediaLibraryIcon } from "../shell/cms-icons";
import { ownerMediaPreviewSrc } from "./owner-media";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const NON_IMAGE_LABELS: Record<string, string> = {
	"application/pdf": "PDF",
};

function nonImageTypeLabel(mimeType: string): string {
	const known = NON_IMAGE_LABELS[mimeType.toLowerCase()];
	if (known) return known;
	const subtype = mimeType.split("/")[1]?.trim();
	return subtype ? subtype.toUpperCase() : "File";
}

export interface MediaFrameProps {
	assetId: string | null | undefined;
	mimeType?: string | null;
	width?: number | null;
	height?: number | null;
	alt?: string;
	chip?: "draft" | "published";
	className?: string;
}

export function MediaFrame({
	assetId,
	mimeType,
	width,
	height,
	alt = "",
	chip,
	className,
}: MediaFrameProps) {
	const isKnownNonImage = Boolean(mimeType && !mimeType.startsWith("image/"));
	const src = isKnownNonImage ? null : ownerMediaPreviewSrc(assetId);
	const imgRef = useRef<HTMLImageElement>(null);
	const [loadState, setLoadState] = useState<{
		src: string | null;
		status: "loading" | "loaded" | "error";
	}>({ src, status: "loading" });

	const status =
		isKnownNonImage || !assetId
			? "fallback"
			: !src
				? "error"
				: loadState.src === src
					? loadState.status
					: "loading";

	useIsomorphicLayoutEffect(() => {
		const img = imgRef.current;
		if (src && img && img.complete && img.naturalWidth > 0) {
			setLoadState({ src, status: "loaded" });
		}
	}, [src]);

	const hasDimensions =
		typeof width === "number" &&
		typeof height === "number" &&
		Number.isFinite(width) &&
		Number.isFinite(height) &&
		width > 0 &&
		height > 0;

	return (
		<span
			data-slot="cms-media-frame"
			data-state={status}
			style={hasDimensions ? { aspectRatio: `${width} / ${height}` } : undefined}
			className={cn(
				"cms-media-frame group/frame @container relative grid place-items-center overflow-hidden bg-[color-mix(in_srgb,var(--theme-ink)_4%,var(--theme-surface-solid))] text-muted-foreground",
				className,
			)}
		>
			{status === "loading" ? (
				<span aria-hidden="true" className="cms-skeleton absolute inset-0 rounded-none" />
			) : null}

			{src && status !== "error" ? (
				<img
					ref={imgRef}
					src={src}
					alt={alt}
					width={hasDimensions ? width : undefined}
					height={hasDimensions ? height : undefined}
					loading="lazy"
					decoding="async"
					onLoad={() => setLoadState({ src, status: "loaded" })}
					onError={() => setLoadState({ src, status: "error" })}
					className="cms-media-frame-img relative block size-full scale-[1.015] object-cover opacity-0 [transition:opacity_var(--cms-dur-base)_var(--cms-ease-out),scale_var(--cms-dur-base)_var(--cms-ease-out)] group-data-[state=loaded]/frame:scale-100 group-data-[state=loaded]/frame:opacity-100 motion-reduce:scale-100 motion-reduce:transition-opacity motion-reduce:duration-[120ms]! motion-reduce:ease-linear"
				/>
			) : (
				<span className="grid place-items-center gap-1 p-2 text-center text-muted-foreground @max-[110px]:gap-[1px] @max-[110px]:p-[2px]">
					<MediaLibraryIcon className="size-6 @max-[110px]:size-4" />
					{isKnownNonImage && mimeType ? (
						<span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-soft @max-[110px]:text-[9px] @max-[110px]:leading-none">
							{nonImageTypeLabel(mimeType)}
						</span>
					) : assetId ? (
						<span className="text-[12px] leading-[1.3] text-muted-foreground @max-[110px]:sr-only">
							Preview unavailable
						</span>
					) : null}
				</span>
			)}

			{chip ? (
				<span
					className="pointer-events-none absolute top-2.5 left-2.5 z-[2] inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-solid px-[9px] py-[3px] text-[11.5px] leading-[1.2] font-semibold text-foreground shadow-[0_1px_3px_var(--theme-shadow-soft)] data-[status=draft]:border-primary-line data-[status=draft]:text-primary-text data-[status=published]:text-success"
					data-status={chip}
				>
					{chip === "draft" ? (
						<>
							<span aria-hidden="true">Δ</span>
							<span>Draft</span>
						</>
					) : (
						<>
							<CheckIcon aria-hidden="true" className="size-3 stroke-[2.2]" />
							<span>Published</span>
						</>
					)}
				</span>
			) : null}
		</span>
	);
}
