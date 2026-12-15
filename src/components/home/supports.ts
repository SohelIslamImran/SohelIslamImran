import type { CapabilityContent } from "../../types/content";

export interface Support {
	id: string;
	label: string;
	without: string;
	capability: CapabilityContent;
}

const PLAIN: Readonly<Record<string, { label: string; without: string }>> = {
	product: {
		label: "Save",
		without: "The screen says saved. The server never got it.",
	},
	data: {
		label: "Saved data",
		without: "An update quietly breaks last year’s records.",
	},
	access: {
		label: "Security",
		without: "One customer can read another customer’s data.",
	},
	ai: {
		label: "Privacy",
		without: "A customer’s private details end up in an error report.",
	},
	mobile: {
		label: "Phone app",
		without: "Customers on their phones get a second-class product.",
	},
	delivery: {
		label: "Release",
		without: "A bad release can’t be taken back.",
	},
};

const FALLBACK_WITHOUT = "Something your users rely on stops working.";

function slug(value: string) {
	return (
		value
			.toLowerCase()
			.replace(/[^a-z0-9]+/gu, "-")
			.replace(/^-+|-+$/gu, "") || "part"
	);
}

export function supportsFor(capabilities: readonly CapabilityContent[]): Support[] {
	const used = new Set<string>();
	const unique = (base: string) => {
		let id = base;
		for (let suffix = 2; used.has(id); suffix += 1) id = `${base}-${suffix}`;
		used.add(id);
		return id;
	};
	return capabilities
		.map((capability) => ({
			...capability,
			title: capability.title.trim(),
			description: capability.description.trim(),
			tools: capability.tools.map((tool) => tool.trim()).filter(Boolean),
		}))
		.filter((capability) => capability.title || capability.description)
		.map((capability) => {
			const plain = PLAIN[capability.id];
			return {
				id: unique(slug(capability.id || capability.title)),
				label: plain?.label ?? (capability.title.split(/[,:]/u)[0]?.trim() || "This part"),
				without: plain?.without ?? FALLBACK_WITHOUT,
				capability,
			};
		});
}

export function plateSag(gone: number, count: number): { tilt: number; drop: number } {
	if (gone < 0 || gone >= count || count < 2) return { tilt: 0, drop: 0 };
	const mid = (count - 1) / 2;
	const side = (gone - mid) / mid;
	return {
		tilt: Number((side * 1.6).toFixed(2)),
		drop: Number((3 + (1 - Math.abs(side)) * 9).toFixed(1)),
	};
}
