export const modes = [
	{ id: "pad", title: "Trackpad", hint: "Drag on the phone to move the pointer. Tap to click." },
	{ id: "type", title: "Keyboard", hint: "Type below and watch both screens." },
	{ id: "slides", title: "Slides", hint: "Use the arrows to move through a sample presentation." },
	{ id: "spaces", title: "Spaces", hint: "Pick a desktop to bring a different app into focus." },
] as const;
export type Mode = (typeof modes)[number]["id"];
export const spaces = ["Notes", "Terminal", "Photos"] as const;
export const slides = ["A change of scene", "The last light", "After dark"] as const;
export const features = [
	[
		"Point with precision",
		"Tap directly on the picture or turn the whole phone into a trackpad. Pinch to zoom and let the picture follow your pointer.",
	],
	[
		"Keep the keys close",
		"Show the keyboard beside the trackpad. Pin a shortcut, combine three key commands, or dictate a draft before sending it.",
	],
	[
		"Make room for work",
		"Pick a single window or an entire display. Turn on Observe only to watch without sending accidental clicks or keystrokes.",
	],
	[
		"Drop a file on your Mac",
		"Send a photo or file, choose where it lands on the Mac and paste it into the front app. Clipboard and file access are separate switches.",
	],
	[
		"Present without a monitor",
		"Pause the video stream and keep the controls. The presentation remote puts big slide buttons and a countdown under your thumb.",
	],
	[
		"Check the connection",
		"See received frames, bitrate and a minute of network round trips. Choose Motion for smoother scrolling, Retina for detail or Saver for slower networks.",
	],
] as const;
export const steps = [
	[
		"Start on your Mac",
		"In Remac Host, allow Screen Recording for viewing and Accessibility for control. Choose a display and start sharing.",
	],
	[
		"Scan from Remac",
		"Join the same Wi-Fi network. Scan the private pairing code from your iPhone or iPad, or enter the details manually.",
	],
	[
		"Take it with you",
		"Turn on built-in Tailscale on both devices and sign in with the same account. Scan the updated code to save Wi-Fi and remote access together.",
	],
] as const;
export const questions = [
	[
		"Can I download Remac?",
		"This is a personal build for iOS, iPadOS and macOS 26 or later. There’s no public App Store release yet.",
	],
	[
		"How does the demo work?",
		"The tour runs in this page. It uses sample content and never connects to your computer. Text you type in the example stays in this tab.",
	],
	[
		"Who can see my screen?",
		"While sharing is on, a device with your pairing key can connect directly over an encrypted connection. Stop sharing to end access. Reset pairing on the Mac to revoke previous codes.",
	],
	[
		"Can I use it away from home?",
		"Yes. Remac can use its own Tailscale connection without a separate VPN app. You can also enter an address from an existing VPN. Keep the Mac connected and awake. Waking its display is different from starting a sleeping computer.",
	],
	[
		"What about audio?",
		"Listen in mono or stereo on your phone, with optional muting on compatible Mac outputs. Switch to controls only to pause both audio and video.",
	],
] as const;
export const recordings = [
	{
		id: "pad",
		label: "Point",
		description: "Slide one finger to move the pointer. Tap to click or scroll with two fingers.",
	},
	{
		id: "drag",
		label: "Drag",
		description: "Hold to grab the window. Move it with one finger and tap to let go.",
	},
	{
		id: "modes",
		label: "Keys",
		description: "Switch to the keyboard for shortcuts, then keep the trackpad alongside it.",
	},
	{
		id: "zoom",
		label: "Zoom",
		description: "Pinch on the desktop to zoom in. Slide to pan and pinch back to fit.",
	},
] as const;
