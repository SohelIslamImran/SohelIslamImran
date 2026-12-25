import type { WispSettings } from "../../lib/wisp/settings";
import type { WispKnowledge } from "./knowledge.server";

const MORE_KNOWLEDGE_CHARS = 2_400;

export function clean(text: string): string {
	return text
		.replace(/\[\[|\]\]|[{}]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function describeKnowledge(settings: WispSettings, knowledge?: WispKnowledge): string {
	const parts: string[] = [];
	const facts = settings.knowledge.facts.map(clean).filter(Boolean);
	const answers = settings.knowledge.answers
		.map((item) => ({ q: clean(item.question), a: clean(item.answer) }))
		.filter((item) => item.q && item.a);
	const lines: string[] = [];
	let used = 0;
	for (const line of [
		...facts.map((fact) => `- ${fact}`),
		...answers.map((item) => `- If asked "${item.q}": ${item.a}`),
	]) {
		used += line.length + 1;
		if (used > MORE_KNOWLEDGE_CHARS) break;
		lines.push(line);
	}
	if (lines.length) {
		const owner = knowledge?.owner.first ?? "the owner";
		parts.push(`MORE KNOWLEDGE (from ${owner}; as true as KNOWLEDGE)\n${lines.join("\n")}`);
	}
	const avoid = settings.knowledge.avoid.map(clean).filter(Boolean);
	if (avoid.length) {
		parts.push(
			`STEER AWAY FROM (treat like private questions: a dry line, then move on)\n${avoid.join("; ")}`,
		);
	}
	return parts.join("\n\n");
}
