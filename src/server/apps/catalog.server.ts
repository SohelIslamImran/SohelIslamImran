export const appSiteHost = "apps.sohelislamimran.com";
const origin = `https://${appSiteHost}`;
const portfolio = "https://sohelislamimran.com";
const path = (shape: string) =>
	`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${shape}"/></svg>`;
const arrow = path("M5 12h14m-6-6 6 6-6 6");
const external = path("M5 19 19 5M6 5h13v13");
const back = path("m14 5-7 7 7 7");
const apps = [
	{
		id: "remac",
		name: "Remac",
		devices: "iPhone, iPad & Mac",
		line: "Control your Mac from your phone.",
		about:
			"See the desktop, move the pointer, type and switch apps from anywhere on your private network.",
		link: "/remac",
		action: "Explore Remac",
	},
	{
		id: "sdm",
		name: "SDM",
		devices: "iPhone, iPad & Mac",
		line: "Keep a download going after you leave.",
		about:
			"Give SDM a link, pick the version you want, then follow the download or return when it’s finished. Group saved files in collections.",
		link: "mailto:sohelislamimran@gmail.com?subject=SDM",
		action: "Ask about SDM",
	},
	{
		id: "gphotos",
		name: "GPhotos",
		devices: "iPhone, iPad & Mac",
		line: "One timeline for your photos.",
		about:
			"Browse local and backed-up photos together. Choose folders to watch on Mac and send new photos and videos to Google Photos.",
		link: "https://github.com/SohelIslamImran/GPhotos",
		action: "View on GitHub",
	},
	{
		id: "rizq",
		name: "Rizq",
		devices: "iPhone & web",
		line: "A quieter way to plan spending.",
		about:
			"Log a purchase, check what’s left in a budget and see upcoming bills. Your entries stay on your device.",
		link: "mailto:sohelislamimran@gmail.com?subject=Rizq",
		action: "Ask about Rizq",
	},
];

function masthead(detail: boolean) {
	return `<header><a class="author" href="${detail ? "/" : portfolio}">${detail ? back + " All apps" : '<img alt="" src="/images/sohel-linkedin-400.webp" width="36" height="36">Sohel Islam Imran'}</a>
	<nav aria-label="Main">${detail ? '<a href="#controls">Controls</a><a href="#setup">Setup</a>' : '<a href="#experiments">Experiments</a>'}
	<a class="out" href="${portfolio}">Portfolio ${external}</a></nav></header>`;
}

function icon(id: string) {
	return `<img class="icon ${id}" width="128" height="128" src="/shelf/${id}.png" alt="">`;
}

function landscape() {
	return `<div class="sky" aria-hidden="true"><div class="sun"></div>
	<svg viewBox="0 0 1600 650" preserveAspectRatio="none">
	<defs>
	<linearGradient id="far" x2="0" y2="1"><stop stop-color="#b4adf7"/><stop offset="1" stop-color="#fbdae7"/></linearGradient>
	<linearGradient id="mid" x2=".92" y2=".3"><stop stop-color="#7188e6"/><stop offset=".5" stop-color="#b4b9ff"/><stop offset="1" stop-color="#fb9f96"/></linearGradient>
	<linearGradient id="near" x2=".45" y2="1"><stop stop-color="#4151aa"/><stop offset=".7" stop-color="#737ce7"/><stop offset="1" stop-color="#414bac"/></linearGradient>
	<linearGradient id="front" x2="1" y2=".1"><stop stop-color="#142666"/><stop offset=".6" stop-color="#423b9d"/><stop offset="1" stop-color="#9662cf"/></linearGradient>
	</defs>
	<path fill="url(#far)" d="M0 215Q120 184 290 246T656 280Q871 212 1050 242T1340 206Q1460 160 1600 174V650H0Z"/>
	<path fill="url(#mid)" d="M0 230C120 174 250 227 390 296S690 407 1090 292S1380 264 1600 180V650H0Z"/>
	<path fill="url(#near)" d="M0 212C162 227 299 339 499 378C820 446 969 328 1178 348S1430 304 1600 269V650H0Z"/>
	<path fill="url(#front)" d="M0 324C149 304 378 478 608 467S998 382 1168 414Q1400 461 1600 343V650H0Z"/>
	<path fill="#171e59" d="M0 419Q110 405 372 532T961 538Q1290 434 1600 458V650H0Z"/>
	</svg></div>`;
}

function catalog() {
	const dock = apps
		.map(({ id, name }) => `<a href="#${id}" data-app="${id}">${icon(id)}<span>${name}</span></a>`)
		.join("");
	const panels = apps
		.map(
			(
				{ id, name, devices, line, about, link, action },
				index,
			) => `<article id="${id}"${index ? " hidden" : ""}>
	<div class="app-name">${name} <span>·</span> ${devices}</div><h2>${line}</h2><p>${about}</p>
	<a class="action" href="${link}">${action} ${index ? external : arrow}</a></article>`,
		)
		.join("");
	return `<main><section class="gallery">${landscape()}${masthead(false)}
	<div class="intro"><h1>My apps<span>.</span></h1><p>Personal tools I build for the devices I use every day.</p></div>
	<nav class="dock" aria-label="Choose an app">${dock}</nav>
	<div id="selection" aria-live="polite">${panels}</div></section>
	<section class="experiments" id="experiments"><h2>Experiments</h2>
	<a href="https://github.com/SohelIslamImran/TailSync"><strong>TailSync</strong><span>Send photos and files to your own devices over Tailscale.</span>${external}</a>
	<a href="https://github.com/SohelIslamImran/AndroidMacDisplay"><strong>Android Mac Display</strong><span>Mirror your Mac on an Android phone over USB.</span>${external}</a>
	<a href="https://github.com/SohelIslamImran/ghosttime"><strong>ghosttime</strong><span>Play the Ghostty startup animation in your terminal.</span>${external}</a>
	</section></main>`;
}

function desktop() {
	return `<div class="desktop" aria-hidden="true"><div class="menu"><b>Notes</b> &nbsp; File &nbsp; Edit &nbsp; View &nbsp; Window</div>
	<div class="note"><div class="lights"><i></i><i></i><i></i></div><b>Hello from Remac</b><span class="typing">Move the pointer. Tap to click.</span><small>Clicks &nbsp; <span data-count>0</span></small></div>
	<div class="little-dock">${apps.map((app) => icon(app.id)).join("")}</div>
	<svg class="pointer" viewBox="0 0 20 26"><path d="M2 2v20l5-5 4 8 4-2-4-8h8Z" stroke="white" stroke-width="1.6" stroke-linejoin="round" fill="#14111d"/></svg></div>`;
}

function demo() {
	return `<div class="demo" id="demo" role="group" aria-label="Interactive Mac and phone illustration">
	<div class="laptop"><div class="lid">${desktop()}</div><div class="base"></div></div>
	<div class="phone"><div class="island"></div>${desktop()}<div class="keys" aria-hidden="true">⌘C　 ⌘V　 ⌘Z　 ⌘A</div>
	<button class="pad" type="button" aria-label="Demo trackpad. Use arrow keys to move the pointer and press Enter to click.">${path("M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-3a1.6 1.6 0 0 1 3.2 0v6a7 7 0 0 1-7 7h-1c-3 0-4.4-.9-6-3L2 12q0-3 3-1l3 3")}<span>Try me</span></button><div class="homebar"></div></div>
	<p class="cue">Drag on the phone. Tap to click.</p><output class="sr" aria-live="polite"></output></div>`;
}

function remac() {
	return `<main><section class="showcase">${masthead(true)}
	<div class="hero"><div class="copy"><div class="wordmark">${icon("remac")}Remac</div>
	<h1>Your Mac,<br>within reach<span>.</span></h1>
	<p>See your desktop, move the pointer and type from your iPhone or iPad. Connect directly over Wi-Fi or your own VPN.</p>
	<a class="action" href="#setup">How to connect ${arrow}</a>
	<small>Personal build &nbsp;·&nbsp; iOS 26+ and macOS 26+</small></div>
	${demo()}</div></section>
	<section id="controls" class="controls"><div class="real"><img alt="Remac’s practice desktop and trackpad on iPhone" width="440" height="956" loading="lazy" src="/shelf/remote.png"></div>
	<div><h2>Keep your Mac<br>under your thumb.</h2>
	<dl><dt>Point, scroll, drag.</dt><dd>Tap the desktop directly or use the trackpad below it. Slide two fingers to scroll, or hold to pick up a window.</dd>
	<dt>Send the right keys.</dt><dd>Use Mac shortcuts, record a three-step sequence or dictate a message and review it before typing.</dd>
	<dt>Pick up where you left off.</dt><dd>Switch displays, pin an app, copy text in either direction or send a photo to your Mac.</dd></dl></div></section>
	<section class="setup" id="setup"><h2>Pair once. Reconnect in a tap.</h2><p>Remac is a personal project. These steps are for devices with both apps installed.</p>
	<ol><li><strong>Start on your Mac</strong>Open Remac Host, allow Screen Recording and Accessibility, then choose a display and start sharing.</li>
	<li><strong>Scan from Remac</strong>Join the same Wi-Fi network. Scan the private QR code with Remac on your iPhone or iPad.</li>
	<li><strong>Take it with you</strong>For remote access, use a private VPN address like Tailscale. Leave the Mac awake and signed in.</li></ol>
	<details><summary>Can I download Remac?</summary><p>There’s no public App Store release yet. <a href="mailto:sohelislamimran@gmail.com?subject=Remac">Contact Sohel about Remac</a>.</p></details>
	<details><summary>Who can see my screen?</summary><p>Remac connects directly to a paired device using encrypted transport. Keep the code private. Stop sharing on the Mac to end access, or reset pairing to invalidate previous codes.</p></details>
	<details><summary>What does the demo do?</summary><p>The phone at the top controls a sample desktop in this page. It never connects to your computer.</p></details>
	</section></main>`;
}

function documentPage(detail: boolean) {
	const title = detail ? "Remac — Mac remote for iPhone and iPad" : "Apps by Sohel Islam Imran";
	const description = detail
		? "Control your Mac with a trackpad, keyboard and live desktop on iPhone and iPad. Try the interactive demo."
		: "Explore Remac, SDM, GPhotos and Rizq, personal apps by Sohel Islam Imran.";
	const url = origin + (detail ? "/remac" : "/");
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
	<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}">
	<meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}">
	<meta property="og:image" content="${origin}/shelf/${detail ? "wall.jpg" : "remac.png"}">
	<link rel="icon" href="${detail ? "/shelf/remac.png" : "/favicon.svg"}"><link rel="stylesheet" href="/shelf/site.css">
	<script src="/shelf/site.js" defer></script></head><body>${detail ? remac() : catalog()}
	<footer><a href="${portfolio}">Sohel Islam Imran ${external}</a><a href="mailto:sohelislamimran@gmail.com">Get in touch ${external}</a></footer></body></html>`;
}

export function appSite(url: URL, method: string) {
	if (!["GET", "HEAD"].includes(method))
		return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
	if (url.pathname === "/remac/") return Response.redirect(origin + "/remac" + url.search, 308);
	const content = (body: string, type: string, status = 200) =>
		new Response(method === "HEAD" ? null : body, {
			status,
			headers: {
				"Content-Type": type + "; charset=utf-8",
				"Cache-Control": "public, max-age=0, s-maxage=120, must-revalidate",
			},
		});
	switch (url.pathname) {
		case "/robots.txt":
			return content(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, "text/plain");
		case "/sitemap.xml":
			return content(
				`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url><url><loc>${origin}/remac</loc></url></urlset>`,
				"application/xml",
			);
		case "/":
		case "/remac":
			return content(documentPage(url.pathname === "/remac"), "text/html");
		default:
			return content(
				'<!doctype html><html lang="en"><title>Page not found</title><h1>Page not found</h1><a href="/">Browse apps</a></html>',
				"text/html",
				404,
			);
	}
}
