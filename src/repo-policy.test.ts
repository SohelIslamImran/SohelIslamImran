import { parse } from "@babel/parser";
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const scan = (pattern: string, dir = "src") =>
	[...new Bun.Glob(pattern).scanSync(join(root, dir))].map((file) => `${dir}/${file}`).sort();
const sources = scan("**/*.{ts,tsx}").filter((file) => !/\.test\.tsx?$/u.test(file));
const text = new Map(sources.map((file) => [file, read(file)]));
const matching = (pattern: RegExp) =>
	sources.filter((file) => pattern.test(text.get(file)!)).sort();

describe("dependencies and data", () => {
	it("pins every dependency to an exact version", () => {
		const pkg = JSON.parse(read("package.json"));
		const ranged = Object.entries<string>({ ...pkg.dependencies, ...pkg.devDependencies })
			.filter(([, version]) => !/^\d+\.\d+\.\d+(?:-[\w.]+)?$/u.test(version))
			.map(([name, version]) => `${name}@${version}`);
		expect(ranged).toEqual([]);
	});

	it("numbers D1 migrations consecutively and never edits their names", () => {
		const files = readdirSync(join(root, "migrations")).filter((file) => file.endsWith(".sql"));
		files.sort();
		files.forEach((file, index) => {
			expect(file).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/u);
			expect(Number(file.slice(0, 4))).toBe(index + 1);
		});
	});

	it("never commits the generated on-device voice", () => {
		expect(read(".gitignore")).toContain("/public/wisp-voice/");
	});
});

describe("public copy", () => {
	const framing =
		/\b(?:based (?:in|out of) (?:dhaka|bangladesh)|dhaka[- ]based|(?:engineer|developer|designer) (?:in|from) (?:dhaka|bangladesh)|bangladeshi (?:software )?(?:engineer|developer)|from bangladesh)\b/iu;

	it("does not frame Sohel by location", () => {
		const files = [
			...sources,
			"README.md",
			...scan("**/*.{html,webmanifest,json,txt,xml}", "public"),
		];
		const hits = files.filter((file) => framing.test(read(file)));
		expect(hits).toEqual([]);
	});

	it("shows a live local clock only in the home contact section", () => {
		expect(matching(/<LocalTime\b/u)).toEqual(["src/components/home/ContactSection.tsx"]);
		expect(matching(/\buseLocalTime\(/u)).toEqual(["src/components/motion/LocalTime.tsx"]);
	});

	it("draws only remote teams whose location the profile confirms", async () => {
		const { REMOTE_TEAMS } = await import("./components/home/remote-map");
		const profile = scan("**/*.md", "docs/sohel-profile").map(read).join("\n").toLowerCase();
		const unconfirmed = REMOTE_TEAMS.filter(
			(team) =>
				!profile.includes(team.company.toLowerCase()) || !profile.includes(team.city.toLowerCase()),
		).map((team) => `${team.company} (${team.city})`);
		expect(unconfirmed).toEqual([]);
	});
});

describe("documents", () => {
	it("points only at documents that exist", () => {
		const { existsSync } = require("node:fs") as typeof import("node:fs");
		const files = [
			...sources,
			...scan("**/*.{ts,mjs}", "scripts"),
			...scan("**/*.css"),
			"cloudflare.config.ts",
			...[...new Bun.Glob("*.md").scanSync(root)],
			...scan("**/*.md", "docs"),
		];
		const dangling = files.flatMap((file) =>
			[
				...read(file).matchAll(
					/\]\(([\w./-]+\.md)(?:#[\w-]*)?\)|(?<![\w/.-])((?:docs\/[\w./-]+|[A-Z][A-Z_-]*)\.md)\b/gu,
				),
			]
				.map((match) => (match[1] ?? match[2])!)
				.filter(
					(target) =>
						!existsSync(join(root, target)) && !existsSync(join(root, dirname(file), target)),
				)
				.map((target) => `${file} -> ${target}`),
		);
		expect(dangling).toEqual([]);
	});
});

describe("styling and motion", () => {
	it("lists the translate, scale, and rotate longhands wherever a transition lists transform", () => {
		const lists = sources.flatMap((file) =>
			[...text.get(file)!.matchAll(/transition-\[([^\]\s"']+)\]/gu)]
				.map((match) => match[1]!.split(","))
				.filter((props) => props.includes("transform"))
				.filter((props) => !["translate", "scale", "rotate"].every((p) => props.includes(p)))
				.map((props) => `${file}: transition-[${props.join(",")}]`),
		);
		expect(lists).toEqual([]);
	});

	it("never sets translate, scale, or rotate before transform in one rule, because the build drops them", () => {
		const dropped = scan("**/*.css").flatMap((file) =>
			[...read(file).matchAll(/([^{};]+)\{([^{}]*)\}/gu)]
				.filter(([, , body]) =>
					/(?:^|[;\s])(?:translate|scale|rotate):(?!\s*none)[^;]*;[^{}]*(?:^|[;\s])transform:/u.test(
						body!,
					),
				)
				.map(([, selector]) => `${file} ${selector!.trim()}`),
		);
		expect(dropped).toEqual([]);
	});
});

describe("server boundary", () => {
	it("imports Worker bindings only from server modules and server routes", () => {
		const outside = matching(/from "cloudflare:workers"/u).filter(
			(file) => !file.endsWith(".server.ts") && !file.startsWith("src/routes/"),
		);
		expect(outside).toEqual([]);
	});

	it("logs nothing new on the server without review", () => {
		const server = matching(/console\.(?:log|info|warn|error|debug)\(/u).filter(
			(file) =>
				file.startsWith("src/server/") ||
				file.startsWith("src/routes/api/") ||
				file.endsWith(".server.ts"),
		);
		expect(server).toEqual([
			"src/server/analytics-collector.server.ts",
			"src/server/cloudflare.functions.ts",
		]);
	});
});

describe("Wisp", () => {
	const wispDir = "src/components/wisp/";

	it("stays lazy: only Wisp.tsx is imported statically from outside the companion", () => {
		const leaks = sources
			.filter((file) => !file.startsWith(wispDir))
			.flatMap((file) =>
				[...text.get(file)!.matchAll(/^import\s+(type\s+)?[^;]*?from\s+"([^"]+)"/gmu)]
					.filter((match) => !match[1])
					.map((match) => match[2]!)
					.filter((spec) => spec.startsWith("."))
					.map((spec) => relative(root, join(root, dirname(file), spec)))
					.filter((target) => `${target}/`.startsWith(wispDir) || target.startsWith(wispDir))
					.filter((target) => basename(target) !== "Wisp")
					.map((target) => `${file} -> ${target}`),
			);
		expect(leaks).toEqual([]);
	});

	it("keeps settings.ts free of the protocol module and zod", () => {
		const imports = [...read("src/lib/wisp/settings.ts").matchAll(/from\s+"([^"]+)"/gu)].map(
			(match) => match[1],
		);
		expect(imports.filter((spec) => /protocol|zod/u.test(spec!))).toEqual([]);
	});

	it("gives every setting a CMS label, an editor field, and a range where numeric", async () => {
		const { DEFAULT_WISP_SETTINGS, WISP_SETTING_RANGES } = await import("./lib/wisp/settings");
		const labels = read("src/components/cms/release/field-labels.ts");
		const editor = read("src/components/cms/sections/wisp-editor.tsx");
		const leaves: [string, unknown][] = [];
		const walk = (value: unknown, path: string) => {
			if (value && typeof value === "object" && !Array.isArray(value)) {
				for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
			} else leaves.push([path, value]);
		};
		walk(DEFAULT_WISP_SETTINGS, "wisp");
		const problems = leaves.flatMap(([path, value]) => {
			const key = path.split(".").at(-1)!;
			const out: string[] = [];
			if (!labels.includes(`"${path}"`)) out.push(`${path}: no label in field-labels.ts`);
			const field = new RegExp(
				`path=\\{?["\`]${path.replaceAll(".", "\\.")}["\`]\\}?([^>]*)`,
				"u",
			).exec(editor);
			if (!field) out.push(`${path}: no field in wisp-editor.tsx`);
			else if (value === true && !/optional=\{false\}/u.test(field[1]!)) {
				out.push(`${path}: default-on switch needs optional={false}`);
			}
			if (typeof value === "number" && !(key in WISP_SETTING_RANGES)) {
				out.push(`${path}: no range in WISP_SETTING_RANGES`);
			}
			return out;
		});
		expect(problems).toEqual([]);
	});

	it("plays sounds only through the session or the CMS sound board", () => {
		expect(matching(/new\s+(?:\w+\.)?WispSounds\(/u)).toEqual([
			"src/components/cms/sections/wisp-preview-audio.ts",
			"src/components/wisp/audio.ts",
		]);
		expect(matching(/preview:\s*true/u)).toEqual([
			"src/components/cms/sections/wisp-preview-audio.ts",
		]);
	});

	it("vibrates only through haptics.ts", () => {
		expect(matching(/\.vibrate\(/u)).toEqual(["src/components/wisp/haptics.ts"]);
	});

	it("calls a model only from the budgeted turn pipeline", () => {
		expect(matching(/\bai\.run\(|\.AI\.run\(/u)).toEqual([
			"src/server/wisp/brains.server.ts",
			"src/server/wisp/turn.server.ts",
		]);
	});
});

const commentDirective =
	/@(?:vite-ignore|ts-nocheck|ts-expect-error|ts-ignore|ts-check)\b|\breact-doctor-disable(?:-next-line)?\b|#__PURE__|@__PURE__/u;

const commentLine = (text: string, index: number) => text.slice(0, index).split("\n").length;

const scriptPlugins = (file: string) => {
	if (file.endsWith(".tsx") || file.endsWith(".jsx")) return ["typescript", "jsx"] as const;
	if (file.endsWith(".ts") || file.endsWith(".mts") || file.endsWith(".cts"))
		return ["typescript"] as const;
	return [] as const;
};

const walkAst = (
	node: unknown,
	visit: (node: { type: string; start: number; end: number }) => void,
) => {
	if (!node || typeof node !== "object") return;
	const record = node as Record<string, unknown>;
	if (typeof record.type === "string" && typeof record.start === "number") {
		visit(record as { type: string; start: number; end: number });
	}
	for (const value of Object.values(record)) {
		if (Array.isArray(value)) {
			for (const entry of value) walkAst(entry, visit);
		} else if (
			value &&
			typeof value === "object" &&
			typeof (value as { type?: unknown }).type === "string"
		) {
			walkAst(value, visit);
		}
	}
};

const shaderFindings = (file: string, text: string, ast: { program?: unknown }) => {
	const findings: string[] = [];
	walkAst(ast, (node) => {
		if (node.type !== "TemplateLiteral" || !text.slice(node.start, node.end).includes("#version"))
			return;
		let index = node.start + 1;
		const stop = node.end - 1;
		while (index < stop) {
			if (text[index] === "\\") {
				index += 2;
				continue;
			}
			if (text[index] === "$" && text[index + 1] === "{") {
				index += 2;
				let depth = 1;
				while (index < stop && depth > 0) {
					if (text[index] === "{") depth++;
					else if (text[index] === "}") depth--;
					index++;
				}
				continue;
			}
			if (text[index] === "/" && (text[index + 1] === "/" || text[index + 1] === "*")) {
				findings.push(`${file}:${commentLine(text, index)}`);
				return;
			}
			index++;
		}
	});
	return findings;
};

const scriptFindings = (file: string, text: string) => {
	const ast = parse(text, {
		sourceType: "module",
		plugins: [...scriptPlugins(file)],
		sourceFilename: file,
	});
	const comments = (ast.comments ?? []).flatMap((comment) => {
		if (commentDirective.test(comment.value)) return [];
		if (comment.start == null) return [`${file}: ${comment.value.slice(0, 60)}`];
		return [`${file}:${commentLine(text, comment.start)}`];
	});
	const sql = text
		.split("\n")
		.flatMap((line, index) => (/^\s*--(?:\s|$)/u.test(line) ? [`${file}:${index + 1}`] : []));
	return [...comments, ...sql, ...shaderFindings(file, text, ast)];
};

const cssFindings = (file: string, text: string) => {
	const findings: string[] = [];
	let index = 0;
	while (index < text.length) {
		const char = text[index];
		if (char === '"' || char === "'") {
			const quote = char;
			index++;
			while (index < text.length) {
				if (text[index] === "\\") {
					index += 2;
					continue;
				}
				if (text[index] === quote) {
					index++;
					break;
				}
				index++;
			}
			continue;
		}
		if (char === "/" && text[index + 1] === "*") {
			findings.push(`${file}:${commentLine(text, index)}`);
			const end = text.indexOf("*/", index + 2);
			index = end === -1 ? text.length : end + 2;
			continue;
		}
		index++;
	}
	return findings;
};

const hashFindings = (file: string, text: string) =>
	text.split("\n").flatMap((line, index) => {
		if (index === 0 && line.startsWith("#!")) return [];
		return /^\s*#/u.test(line) ? [`${file}:${index + 1}`] : [];
	});

describe("comments", () => {
	it("keeps source free of comments except toolchain directives", () => {
		const scripts = scan("**/*.{ts,mjs,js}", "scripts");
		const files = [
			...scan("**/*.{ts,tsx}").filter((file) => file !== "src/routeTree.gen.ts"),
			...scripts,
			...scan("**/*.css"),
			...scan("**/*.js", "public"),
			"vite.config.ts",
			"cloudflare.config.ts",
			"bunfig.toml",
			"scripts/ci/production.sh",
			...scan("**/*.{yml,yaml}", ".github"),
		];
		const findings = files.flatMap((file) => {
			const text = read(file);
			if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/u.test(file)) return scriptFindings(file, text);
			if (file.endsWith(".css")) return cssFindings(file, text);
			return hashFindings(file, text);
		});
		expect(findings).toEqual([]);
	});
});
