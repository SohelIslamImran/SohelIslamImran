export const contact = "mailto:sohelislamimran@gmail.com";

export const apps = [
	{
		id: "remac",
		name: "Remac",
		devices: "iPhone, iPad & Mac",
		line: "Control your Mac from your phone.",
		about:
			"See the desktop, move the pointer, type and switch apps from anywhere on your private network.",
		link: "/apps/remac",
		action: "Explore Remac",
		theme: "#fffaf7",
		title: "Remac — Mac remote for iPhone and iPad",
		description:
			"Move the pointer, type and present from your iPhone or iPad. Try four interactive demos of Remac.",
	},
	{
		id: "sdm",
		name: "SDM",
		devices: "iPhone, iPad & Mac",
		line: "Keep a download going after you leave.",
		about:
			"Give SDM a link, pick the version you want, then follow the download or return when it’s finished. Group saved files in collections.",
		link: "/apps/sdm",
		action: "Explore SDM",
		theme: "#03181b",
		title: "SDM — a download manager for iPhone, iPad and Mac",
		description:
			"Copy a link and walk away. Watch SDM split a download across parallel connections and keep going after you leave.",
	},
	{
		id: "gphotos",
		name: "GPhotos",
		devices: "iPhone, iPad & Mac",
		line: "One timeline for your photos.",
		about:
			"Browse local and backed-up photos together. Choose folders to watch on Mac and send new photos and videos to Google Photos.",
		link: "/apps/gphotos",
		action: "Explore GPhotos",
		theme: "#eef5ff",
		title: "GPhotos — one library for your Mac and Google Photos",
		description:
			"Merge the photos on your Mac with Google Photos in one timeline, and back up watched folders at original quality.",
	},
	{
		id: "rizq",
		name: "Rizq",
		devices: "iPhone & web",
		line: "A quieter way to plan spending.",
		about:
			"Log a purchase, check what’s left in a budget and see upcoming bills. Your entries stay on your device.",
		link: "/apps/rizq",
		action: "Explore Rizq",
		theme: "#07382d",
		title: "Rizq — a quieter way to plan spending",
		description:
			"Log a purchase in a tap and watch the month’s budget wane like the moon. Your entries stay on your device.",
	},
] as const;

export type App = (typeof apps)[number];
export type AppId = App["id"];
export const appById = (id: AppId) => apps.find((app) => app.id === id)!;

export const experiments = [
	{
		name: "TailSync",
		slug: "TailSync",
		description: "Send photos and files to your own devices over Tailscale.",
	},
	{
		name: "Android Mac Display",
		slug: "AndroidMacDisplay",
		description: "Mirror your Mac on an Android phone over USB.",
	},
	{
		name: "ghosttime",
		slug: "ghosttime",
		description: "Play the Ghostty startup animation in your terminal.",
	},
];
