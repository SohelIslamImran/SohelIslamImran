export interface TraceLine {
	verb: string;
	detail: string;
}

export const REQUEST_TRACE: Readonly<Record<string, TraceLine>> = {
	interface: { verb: "click", detail: "Save changes" },
	api: { verb: "PATCH", detail: "/items/7 · editor ✓" },
	data: { verb: "write", detail: "1 row · own company" },
	access: { verb: "redact", detail: "PII out of logs ✓" },
	infrastructure: { verb: "serve", detail: "200 · 42 ms" },
	release: { verb: "run", detail: "v1.5 · rollback ✓" },
};

export function traceLineFor(id: string, name: string): TraceLine {
	return REQUEST_TRACE[id] ?? { verb: "pass", detail: name };
}
