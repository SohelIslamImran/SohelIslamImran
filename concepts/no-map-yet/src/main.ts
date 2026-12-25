import "./style.css";
import { setPage, ui } from "./shell";
import { el } from "./ui";

function hasWebGL() {
	try {
		return !!document.createElement("canvas").getContext("webgl2");
	} catch {
		return false;
	}
}

function fallback() {
	setPage(true);
	ui.page.querySelector("[data-world]")?.remove();
	ui.page.prepend(el("p", { class: "note" }, "This browser can\u2019t draw the 3D world, so here is the whole map as a page."));
}

if (!hasWebGL()) fallback();
else
	requestAnimationFrame(() =>
		setTimeout(() => {
			import("./world").then((world) => world.start()).catch(fallback);
		}),
	);

