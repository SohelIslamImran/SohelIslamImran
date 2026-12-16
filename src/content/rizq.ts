export const budget = 600;
export const days = 30;

export const purchases = [
	{ label: "Coffee", amount: 4.5 },
	{ label: "Groceries", amount: 36.2 },
	{ label: "Bus pass", amount: 12 },
	{ label: "Dinner out", amount: 28 },
	{ label: "A book", amount: 15 },
] as const;

export const bills = [
	{ label: "Rent share", day: 1, amount: 180 },
	{ label: "Phone", day: 9, amount: 15 },
	{ label: "Internet", day: 16, amount: 25 },
	{ label: "Gym", day: 23, amount: 30 },
] as const;

export const features = [
	["Log in a tap", "Note a purchase in a few seconds and get back to your day."],
	["See what’s left", "Every budget shows what you can still spend this month, at a glance."],
	["Bills ahead", "Upcoming bills sit on the calendar, so the next one is never a surprise."],
	["Yours alone", "Your entries stay on your device."],
] as const;

export const questions = [
	[
		"Can I use Rizq?",
		"Rizq is a personal build for iPhone and the web. There’s no public release yet. Get in touch if you’d like to try it.",
	],
	["Where is my data kept?", "On your device. Rizq doesn’t send your entries anywhere."],
	[
		"What does the name mean?",
		"Rizq is an Arabic word for provision: what you’re given to live on, and so what’s worth spending with care.",
	],
	[
		"Does the demo save anything?",
		"No. The budget and purchases on this page are samples and disappear when you leave.",
	],
] as const;
