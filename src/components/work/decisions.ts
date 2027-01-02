export interface Decision {
	problem: string;
	others: readonly string[];
	choice: string;
	result: string;
}

const DECISIONS: Readonly<Record<string, Decision>> = {
	kuno: {
		problem:
			"One invite touches the interface, the API, the database, and an email job. A permission rule has to hold in all four.",
		others: ["Hide the button and trust the browser.", "Repeat the rule in every app."],
		choice:
			"The server decides who may do what, and the apps and services share the same typed contracts.",
		result:
			"A hidden button is never the protection. A request that isn't allowed is refused, whichever screen it came from.",
	},
	"expo-in-app-updates": {
		problem:
			"Android can update from inside the app. iOS only lets an app send people to the App Store.",
		others: [
			"Pretend both platforms work the same, and hide the gap.",
			"Ship two separate APIs, and let every app deal with it.",
		],
		choice:
			"One set of methods for both, with each platform's real behaviour left visible: flexible or immediate on Android, a store page on iOS.",
		result:
			"A team writes the prompt once. Download progress shows up on Android, the only platform that has it.",
	},
	sdm: {
		problem:
			"A phone can suspend the app mid-download, and a crash can land halfway through a write.",
		others: ["Start the file again from zero.", "Trust that the last write finished."],
		choice: "Record progress in a crash-safe journal, and resume only from what it says was saved.",
		result:
			"A download picks up from the last saved byte when the server allows it. A local server that injects faults keeps testing that.",
	},
	gphotos: {
		problem: "A backup app that also frees up space can delete the only copy of a photo.",
		others: ["Delete each photo once its upload is sent.", "Never free up any space."],
		choice:
			"Delete nothing until Google Photos confirms the upload for the account in use, then check the file again before removing it.",
		result: "If an upload isn't confirmed, the photo stays where it is.",
	},
	rizq: {
		problem:
			"A bank balance looks like money to spend, even with rent due on Thursday and a friend to pay back.",
		others: [
			"A dashboard of net worth, budgets and scores. That was my first version.",
			"Show the balance, and leave the sums to the person.",
		],
		choice:
			"Lead with one number: the lowest point of the next 35 days, less what's already set aside.",
		result:
			"Tap the number to see every line behind it. When money runs short, the app says by how much and what can bend.",
	},
	portfolio: {
		problem: "I edit this site while people read it, so an unfinished sentence could go live.",
		others: ["Edit the live text directly.", "Rebuild and redeploy for every change of wording."],
		choice: "Every edit is a revision, and public pages can only read the published one.",
		result:
			"Drafts stay behind the editor until I publish them, and the live page never waits on a build.",
	},
};

export const SHOW_STAND_INS = import.meta.env?.VITE_STAND_INS === "1";

export interface StandInQuote {
	quote: string;
	author: string;
}

const STAND_IN_QUOTES: Readonly<Record<string, StandInQuote>> = {
	kuno: {
		quote:
			"When a release worries me, I ask Sohel what can go wrong. The answer comes with a test and a way back.",
		author: "Name, role at Kuno",
	},
};

export function projectDecision(id: string): Decision | undefined {
	return Object.hasOwn(DECISIONS, id) ? DECISIONS[id] : undefined;
}

export function standInQuote(id: string): StandInQuote | undefined {
	return SHOW_STAND_INS && Object.hasOwn(STAND_IN_QUOTES, id) ? STAND_IN_QUOTES[id] : undefined;
}
