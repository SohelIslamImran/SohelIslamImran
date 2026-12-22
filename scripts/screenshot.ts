import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const [target, directory] = process.argv.slice(2);
if (!target || !directory) {
	console.error("Usage: bun scripts/screenshot.ts <url> <output-directory>");
	process.exit(1);
}

const SETTLE_MS = 2_500;
const sizes = {
	desktop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
	phone: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
};
const themes = ["light", "dark"] as const;
const webgl = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

async function capture(name: keyof typeof sizes, theme: (typeof themes)[number]) {
	const size = sizes[name];
	const errors: string[] = [];
	await using view = new Bun.WebView({
		width: size.width,
		height: size.height,
		backend: { type: "chrome", url: false, argv: webgl },
		console: (type, ...args) => {
			if (type === "error") errors.push(args.map(String).join(" "));
		},
	});
	await view.navigate("about:blank");
	await view.cdp("Emulation.setDeviceMetricsOverride", size);
	await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: size.mobile });
	await view.cdp("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-color-scheme", value: theme }],
	});
	await view.navigate(target!);
	await Bun.sleep(SETTLE_MS);
	const page = await view.evaluate<{ status: number; overflow: number; webgl: boolean }>(`({
		status: performance.getEntriesByType("navigation")[0].responseStatus,
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		webgl: Boolean(document.createElement("canvas").getContext("webgl2")),
	})`);
	const file = join(directory!, `${name}-${theme}.png`);
	await Bun.write(file, await view.screenshot());
	console.log(
		`${file}: status ${page.status}, overflow ${page.overflow}px, webgl ${page.webgl ? "on" : "off"}, console errors ${errors.length}`,
	);
	for (const error of errors) console.log(`  ${error}`);
}

await mkdir(directory, { recursive: true });
await Promise.all(
	(["desktop", "phone"] as const).flatMap((name) => themes.map((theme) => capture(name, theme))),
);
