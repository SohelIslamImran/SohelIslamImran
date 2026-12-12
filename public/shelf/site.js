const dock = document.querySelector(".dock");
if (dock) {
	const apps = [...dock.querySelectorAll("[data-app]")];
	function show(id) {
		const selected = apps.find((item) => item.dataset.app === id) ?? apps[0];
		for (const item of apps) {
			if (selected === item) item.setAttribute("aria-current", "true");
			else item.removeAttribute("aria-current");
			document.getElementById(item.dataset.app).hidden = selected !== item;
		}
	}
	for (const item of apps) {
		item.addEventListener("click", (event) => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			history.replaceState(null, "", item.hash);
			show(item.dataset.app);
		});
	}
	dock.addEventListener("keydown", (event) => {
		const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const next = apps[(apps.indexOf(document.activeElement) + step + apps.length) % apps.length];
		next.focus();
		next.click();
	});
	show(location.hash.slice(1));
	window.addEventListener("hashchange", () => show(location.hash.slice(1)));
}

const pad = document.querySelector(".pad");
if (pad) {
	let x = 32;
	let y = 64;
	let clicks = 0;
	let start;
	const screens = document.querySelectorAll(".desktop");
	function move(a, b) {
		x = Math.min(96, Math.max(0, a));
		y = Math.min(92, Math.max(0, b));
		for (const screen of screens) {
			screen.style.setProperty("--x", x + "%");
			screen.style.setProperty("--y", y + "%");
		}
	}
	pad.addEventListener("pointerdown", (event) => {
		if (!event.isPrimary) return;
		pad.setPointerCapture(event.pointerId);
		start = { left: event.clientX, top: event.clientY, x, y, moved: false };
	});
	pad.addEventListener("pointermove", (event) => {
		if (!start || !pad.hasPointerCapture(event.pointerId)) return;
		const dx = event.clientX - start.left;
		const dy = event.clientY - start.top;
		if (Math.hypot(dx, dy) > 3) start.moved = true;
		move(start.x + (dx * 145) / pad.clientWidth, start.y + (dy * 145) / pad.clientHeight);
	});
	pad.addEventListener("pointercancel", () => {
		start = undefined;
	});
	pad.addEventListener("keydown", (event) => {
		const step = { ArrowUp: [0, -6], ArrowDown: [0, 6], ArrowRight: [6, 0], ArrowLeft: [-6, 0] }[
			event.key
		];
		if (!step) return;
		event.preventDefault();
		move(x + step[0], y + step[1]);
	});
	pad.addEventListener("click", (event) => {
		if (start?.moved && event.detail) return;
		clicks++;
		for (const count of document.querySelectorAll("[data-count]"))
			count.textContent = String(clicks);
		document.querySelector(".demo output").textContent = "Clicks " + clicks;
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		for (const pointer of document.querySelectorAll(".pointer")) {
			pointer.animate([{ scale: 1 }, { scale: 0.65 }, { scale: 1 }], { duration: 230 });
		}
	});
}
