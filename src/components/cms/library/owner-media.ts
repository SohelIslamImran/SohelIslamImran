const ASSET_ID = /^[A-Za-z0-9_-]{8,160}$/u;

export function ownerMediaPreviewSrc(assetId: string | null | undefined): string | null {
	if (!assetId || !ASSET_ID.test(assetId)) return null;
	return `/draft-media/${encodeURIComponent(assetId)}`;
}
