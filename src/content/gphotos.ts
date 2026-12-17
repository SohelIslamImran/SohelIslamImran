export const releases = "https://github.com/SohelIslamImran/GPhotos/releases";
export const source = "https://github.com/SohelIslamImran/GPhotos";

export const photos = [
	["#ffb38a", "#ffe3c4", "#5d4b8a", 70],
	["#8ec9ff", "#e0f1ff", "#3c8d5a", 25],
	["#2b2d6e", "#c05f9d", "#141436", 60],
	["#ffd36e", "#fff4d6", "#d98a3d", 40],
	["#5fb4e8", "#c6ecff", "#1f6f8b", 80],
	["#f88fa4", "#ffd9de", "#7a3b62", 30],
	["#a4e3c4", "#effff6", "#2f7d59", 55],
	["#1e3a5f", "#5c8dc9", "#0d1b2e", 20],
	["#ff9966", "#ffcf99", "#8c3b2f", 65],
	["#b9a6ff", "#efe9ff", "#4b3c99", 45],
	["#7fd3d8", "#e3fbfc", "#2c6e74", 75],
	["#ffc2a8", "#fff0e8", "#a0524a", 35],
	["#354a7a", "#9fb3e0", "#1a2340", 50],
	["#96e07a", "#eaffdf", "#3d7a2b", 28],
	["#ff7eb3", "#ffd0e4", "#6a2c70", 62],
	["#ffe08a", "#fffbe6", "#a37b2c", 72],
	["#6aa9ff", "#d6e8ff", "#24508f", 38],
	["#d88cff", "#f5e3ff", "#5a2a7a", 58],
] as const;
export const months = [
	["April", 7],
	["May", 4],
	["June", 7],
] as const;
export const onMac = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const inCloud = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

export const exports = ["IMG_2041.HEIC", "DSC_0193.ARW", "IMG_2042.MOV", "IMG_2043.HEIC"];
export const skipped = ["render.tmp", "CapCut draft"];
export const rules = ["*.tmp", "CapCut"];

export const features = [
	[
		"One Library",
		"Device photos, backed-up folders and Google Photos in Years, Months or All. A photo in both places appears once.",
	],
	[
		"Search on device",
		"Find text, places, dates and people across the whole library. The index stays on your Mac or iPhone.",
	],
	[
		"Originals, not copies",
		"Photos, videos and RAW files upload at full resolution, with Live Photos and every frame of a burst.",
	],
	[
		"Free up space safely",
		"Remove local copies only after the upload is verified with Google Photos. Favorites and protected albums are never removed.",
	],
	[
		"Always in view",
		"A Live Activity on iPhone, a menu bar popover on Mac and widgets for memories, people and backup status.",
	],
	[
		"Ask Siri",
		"Every item is in the Spotlight index, so Siri and Shortcuts can find, open and share photos from either library.",
	],
] as const;

export const steps = [
	[
		"Download for Mac",
		"Get the signed and notarized disk image from GitHub Releases and drag GPhotos to Applications. It needs an Apple silicon Mac.",
	],
	[
		"Sign in and choose folders",
		"Sign in to your Google account, then add the folders you want to watch. Add skip rules for files you never want uploaded.",
	],
	[
		"Add your iPhone or iPad",
		"Sign the iOS build from the release with your own Apple identity, or build it from source in Xcode.",
	],
] as const;

export const questions = [
	[
		"Is GPhotos made by Google?",
		"No. GPhotos is an independent app and isn’t affiliated with Google. It uses Google Photos’ unofficial mobile interface for sign-in, uploads and library sync.",
	],
	[
		"Does it use my storage?",
		"Yes. Uploads are original quality and count toward your Google Account storage.",
	],
	["What do I need?", "macOS 27 on an Apple silicon Mac, or iOS 27 on iPhone and iPad."],
	[
		"Does the demo touch my photos?",
		"No. The photos and files are drawn in this page and nothing is uploaded.",
	],
] as const;
