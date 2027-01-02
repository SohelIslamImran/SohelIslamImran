export interface Shot {
	src: string;
	width: number;
	height: number;
}

export interface Screen extends Shot {
	id: string;
	tab: string;
	text: string;
	alt: string;
}

export interface ScreenSet {
	title: string;
	lead: string;
	device: "phone" | "window";
	note: string;
	screens: readonly Screen[];
	onPhone?: Omit<ScreenSet, "title" | "lead" | "onPhone">;
}

export interface PosterDevice extends Shot {
	device: "phone" | "window";
	plane: "back" | "mid" | "front";
	x: number;
	y: number;
	w: number;
	bob?: number;
}

function shot(name: string, width: number, height: number): Shot {
	return { src: `/images/work/${name}.webp`, width, height };
}

const rizq = (name: string) => shot(`rizq-${name}`, 640, 1391);
const sdm = (name: string, height = 886) => shot(`sdm-${name}`, 408, height);
const ios = (name: string) => shot(`gphotos-ios-${name}`, 440, 956);
const mac = (name: string) => shot(`gphotos-mac-${name}`, 1600, 1088);

const SCREENS: Readonly<Record<string, ScreenSet>> = {
	rizq: {
		title: "One number, and its reasons",
		lead: "Pick a question to see the screen that answers it.",
		device: "phone",
		note: "Screens from the app. The household is made up.",
		screens: [
			{
				id: "now",
				tab: "What's mine to spend?",
				text: "£640, after every promise until the next income. Each knot in the cord is something coming up.",
				alt: "Rizq's Now screen: £640 is yours after every promise, with a golden cord tying the next bills and repayments together.",
				...rizq("now"),
			},
			{
				id: "why",
				tab: "Why that much?",
				text: "Tap the number to see every line behind it, down to the tightest day of the next five weeks.",
				alt: "How it's worked out: £2,789.20 in bank and cash, less bills, plans and people, leaves £640.23.",
				...rizq("why"),
			},
			{
				id: "could",
				tab: "Could I buy a bike?",
				text: "Ask before buying. The cord stays tied if every promise still holds.",
				alt: "Could I get a new bike for £320? Yes, easily. Every promise is still kept, with £320 left over.",
				...rizq("could"),
			},
			{
				id: "tight",
				tab: "And when it's short?",
				text: "It says by how much, and offers to show what can bend.",
				alt: "Now when bills don't fit: short by £895, with a button to see what can bend.",
				...rizq("tight"),
			},
			{
				id: "zakat",
				tab: "What about zakat?",
				text: "Worked out from the same records. Points that scholars differ on are left as a choice.",
				alt: "Zakat: an estimate of £302, its due date, the threshold, and how it's worked out.",
				...rizq("zakat"),
			},
		],
	},
	sdm: {
		title: "A download, start to finish",
		lead: "From a page with a video on it to a checked file on the phone.",
		device: "phone",
		note: "Screens from the app. The film is Big Buck Bunny, © Blender Foundation, CC BY 3.0.",
		screens: [
			{
				id: "browser",
				tab: "Find it",
				text: "The built-in browser spots the video on the page and offers to download it.",
				alt: "SDM's browser on a Wikimedia Commons page, with a Download Video button for the film found there.",
				...sdm("browser"),
			},
			{
				id: "quick",
				tab: "Grab it from anywhere",
				text: "Copy a link in any app, then press the Action button or tap the back of the phone.",
				alt: "Quick Ways to Add Links: steps for the Action button, Back Tap, pasting and Control Center.",
				...sdm("quick"),
			},
			{
				id: "finished",
				tab: "Know it's whole",
				text: "A finished file shows its size, speed and SHA-256 checksum.",
				alt: "A finished download in SDM, with Play, its size, average speed and SHA-256 checksum.",
				...sdm("finished"),
			},
		],
	},
	gphotos: {
		title: "Inside the app",
		lead: "A library that mixes what's on the Mac with what's in Google Photos, and a backup you can watch.",
		device: "window",
		note: "Screens from the app. The library is generated, so its photos are plain colours.",
		screens: [
			{
				id: "library",
				tab: "One library",
				text: "A cloud marks what Google already has. Only the thumbnails on screen are loaded.",
				alt: "GPhotos on a Mac: a grid of photos with a cloud on each one that is backed up.",
				...mac("library"),
			},
			{
				id: "folders",
				tab: "Folders to watch",
				text: "Each watched folder has its own switch, and names on the skip list are never backed up.",
				alt: "The Folders page: one watched folder, Pictures, paused with its switch, and a field for names to skip.",
				...mac("folders"),
			},
			{
				id: "settings",
				tab: "Careful by default",
				text: "Deleting after a backup is set to Never until someone changes it.",
				alt: "Settings, with Delete After Backup set to Never.",
				...mac("settings"),
			},
			{
				id: "viewer",
				tab: "One photo",
				text: "Its date, camera and place, and whether it counts toward storage.",
				alt: "A photo open in GPhotos, with its date, name, camera and a map of where it was taken.",
				...mac("viewer"),
			},
		],
		onPhone: {
			device: "phone",
			note: "Screens from the iPhone app. The library is generated, so its photos are plain colours.",
			screens: [
				{
					id: "phone-library",
					tab: "One library",
					text: "A cloud marks what Google already has. Only the thumbnails on screen are loaded.",
					alt: "GPhotos on an iPhone: a grid of photos with a cloud on each one that is backed up.",
					...ios("library"),
				},
				{
					id: "phone-collections",
					tab: "What counts",
					text: "How much is in Google Photos, and how much of it counts toward storage.",
					alt: "Collections: Google Photos lists 585 items, 26 of them using storage.",
					...ios("collections"),
				},
				{
					id: "phone-places",
					tab: "By place",
					text: "Photos on a map, where they were taken.",
					alt: "Places: a map of Paris with one pile of 569 photos.",
					...ios("places"),
				},
				{
					id: "phone-info",
					tab: "One photo",
					text: "Its date, name, camera and size, a swipe away.",
					alt: "A photo's details: its date, time, name, camera and size.",
					...ios("info"),
				},
			],
		},
	},
};

const POSTERS: Readonly<Record<string, readonly PosterDevice[]>> = {
	rizq: [
		{ device: "phone", plane: "back", x: -182, y: 74, w: 122, bob: 0, ...rizq("could") },
		{ device: "phone", plane: "mid", x: 60, y: 58, w: 122, bob: 1, ...rizq("zakat") },
		{ device: "phone", plane: "front", x: -70, y: 26, w: 140, ...rizq("now") },
	],
	sdm: [
		{ device: "phone", plane: "back", x: -194, y: 74, w: 122, bob: 0, ...sdm("browser") },
		{ device: "phone", plane: "mid", x: 72, y: 58, w: 122, bob: 1, ...sdm("finished") },
		{ device: "phone", plane: "front", x: -82, y: 46, w: 164, ...sdm("downloads", 640) },
	],
	gphotos: [
		{ device: "window", plane: "mid", x: -200, y: 30, w: 340, ...mac("library") },
		{
			device: "phone",
			plane: "front",
			x: 92,
			y: 76,
			w: 108,
			bob: 0,
			...ios("library"),
		},
	],
};

export function projectScreens(id: string): ScreenSet | undefined {
	return Object.hasOwn(SCREENS, id) ? SCREENS[id] : undefined;
}

export function posterDevices(id: string): readonly PosterDevice[] | undefined {
	return Object.hasOwn(POSTERS, id) ? POSTERS[id] : undefined;
}
