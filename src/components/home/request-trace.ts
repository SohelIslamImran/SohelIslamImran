export interface TraceLine {
	verb: string;
	detail: string;
}

export const REQUEST_TRACE: Readonly<Record<string, TraceLine>> = {
	interface: { verb: "click", detail: "Save changes" },
	api: { verb: "POST", detail: "/api/items" },
	access: { verb: "check", detail: "role: editor ✓" },
	data: { verb: "write", detail: "1 row → 200" },
	infrastructure: { verb: "serve", detail: "healthy · 42 ms" },
	release: { verb: "on", detail: "release v1.5" },
};

export function traceLineFor(id: string, name: string): TraceLine {
	return REQUEST_TRACE[id] ?? { verb: "pass", detail: name };
}
