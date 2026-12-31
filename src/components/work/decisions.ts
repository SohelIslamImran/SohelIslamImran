export interface Decision {
	problem: string;
	others: readonly string[];
	choice: string;
	result: string;
	sample?: true;
}

const DECISIONS: Readonly<Record<string, Decision>> = {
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
	portfolio: {
		problem: "I edit this site while people read it, so an unfinished sentence could go live.",
		others: ["Edit the live text directly.", "Rebuild and redeploy for every change of wording."],
		choice: "Every edit is a revision, and public pages can only read the published one.",
		result:
			"Drafts stay behind the editor until I publish them, and the live page never waits on a build.",
	},
};

export const SHOW_STAND_INS = import.meta.env?.VITE_STAND_INS === "1";

const STAND_INS: Readonly<Record<string, Decision>> = {
	kuno: {
		sample: true,
		problem:
			"A company admin could open a page they had lost access to, because each screen checked permissions its own way.",
		others: [
			"Fix each screen as reports came in.",
			"Hide the buttons and leave the server as it was.",
		],
		choice: "Move the rule into one server-side check that every screen and service has to call.",
		result: "Changing who can do what became one edit with one set of tests.",
	},
};

export function projectDecision(id: string): Decision | undefined {
	if (Object.hasOwn(DECISIONS, id)) return DECISIONS[id];
	return SHOW_STAND_INS && Object.hasOwn(STAND_INS, id) ? STAND_INS[id] : undefined;
}
