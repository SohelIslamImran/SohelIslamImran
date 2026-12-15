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
	},
	{
		id: "sdm",
		name: "SDM",
		devices: "iPhone, iPad & Mac",
		line: "Keep a download going after you leave.",
		about:
			"Give SDM a link, pick the version you want, then follow the download or return when it’s finished. Group saved files in collections.",
		link: "mailto:sohelislamimran@gmail.com?subject=SDM",
		action: "Ask about SDM",
	},
	{
		id: "gphotos",
		name: "GPhotos",
		devices: "iPhone, iPad & Mac",
		line: "One timeline for your photos.",
		about:
			"Browse local and backed-up photos together. Choose folders to watch on Mac and send new photos and videos to Google Photos.",
		link: "https://github.com/SohelIslamImran/GPhotos",
		action: "View on GitHub",
	},
	{
		id: "rizq",
		name: "Rizq",
		devices: "iPhone & web",
		line: "A quieter way to plan spending.",
		about:
			"Log a purchase, check what’s left in a budget and see upcoming bills. Your entries stay on your device.",
		link: "mailto:sohelislamimran@gmail.com?subject=Rizq",
		action: "Ask about Rizq",
	},
] as const;

export type AppId = (typeof apps)[number]["id"];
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
