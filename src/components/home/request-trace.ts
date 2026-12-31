export interface TraceLine {
	verb: string;
	detail: string;
	step: string;
}

export const REQUEST_TRACE: Readonly<Record<string, TraceLine>> = {
	interface: { verb: "click", detail: "Save changes", step: "Someone saves a change." },
	api: { verb: "PATCH", detail: "/settings · editor ✓", step: "The server checks their role." },
	data: {
		verb: "write",
		detail: "own company only ✓",
		step: "It writes to their company's records only.",
	},
	access: {
		verb: "redact",
		detail: "PII out of logs ✓",
		step: "Private details stay out of the logs.",
	},
	infrastructure: { verb: "serve", detail: "200 OK", step: "The answer comes back." },
	release: {
		verb: "run",
		detail: "tests · rollback ready ✓",
		step: "Tests ran first, and there is a way back.",
	},
};

export function traceLineFor(id: string, name: string): TraceLine {
	return REQUEST_TRACE[id] ?? { verb: "pass", detail: name, step: `The request passes ${name}.` };
}
