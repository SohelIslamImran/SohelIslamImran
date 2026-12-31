export interface TraceLine {
	verb: string;
	detail: string;
}

export const REQUEST_TRACE: Readonly<Record<string, TraceLine>> = {
	interface: { verb: "click", detail: "Save changes" },
	api: { verb: "PATCH", detail: "/settings · editor ✓" },
	data: { verb: "write", detail: "own company only ✓" },
	access: { verb: "redact", detail: "PII out of logs ✓" },
	infrastructure: { verb: "serve", detail: "200 OK" },
	release: { verb: "run", detail: "tests · rollback ready ✓" },
};

export function traceLineFor(id: string, name: string): TraceLine {
	return REQUEST_TRACE[id] ?? { verb: "pass", detail: name };
}
