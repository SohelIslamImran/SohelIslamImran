import type { Pose, ReelContent } from "../../lib/me/reel";

const DISSOLVE_MS = 240;
const LEAVE_BEFORE_END = 0.3;
const KEEP_LOADED = 14;
const POSES: readonly Pose[] = ["waiting", "listening", "thinking", "reading", "smiling"];

interface Showing {
	id: string;
	take: boolean;
	left: boolean;
	onLeave: () => void;
}

const firstFrame = (video: HTMLVideoElement) =>
	new Promise<void>((resolve) => {
		if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(() => resolve());
		else setTimeout(resolve, 60);
	});

export class Film {
	#reel: ReelContent;
	#layers: [HTMLVideoElement, HTMLVideoElement];
	#front = 0;
	#showing: Showing | undefined;
	#ticket = 0;
	#pose: Pose = "waiting";
	#rounds = 0;
	#holding = false;
	#muted: boolean;
	#allowed = false;
	#loaded = new Map<string, Promise<Blob>>();
	#release: (() => void)[] = [];
	#abort = new AbortController();
	#onBlocked: () => void;

	constructor(
		frame: HTMLElement,
		reel: ReelContent,
		options: { muted: boolean; onBlocked: () => void },
	) {
		this.#reel = reel;
		this.#muted = options.muted;
		this.#onBlocked = options.onBlocked;
		const layer = () => {
			const video = document.createElement("video");
			video.playsInline = true;
			video.muted = true;
			video.preload = "auto";
			video.disablePictureInPicture = true;
			video.tabIndex = -1;
			frame.appendChild(video);
			return video;
		};
		this.#layers = [layer(), layer()];
	}

	async open(): Promise<void> {
		await this.#cut("waiting", false, () => this.#poseAgain());
		for (const pose of POSES) if (this.#reel.clips[pose]) void this.#load(pose).catch(() => {});
	}

	get take(): string | undefined {
		return this.#showing?.take ? this.#showing.id : undefined;
	}

	get time(): number {
		return this.#layers[this.#front]?.currentTime ?? 0;
	}

	#load(id: string): Promise<Blob> {
		const known = this.#loaded.get(id);
		if (known) {
			this.#loaded.delete(id);
			this.#loaded.set(id, known);
			return known;
		}
		const { src } = this.#reel.clips[id]!;
		const loading = fetch(src, { signal: this.#abort.signal }).then(async (reply) => {
			if (!reply.ok) throw new Error(`The clip ${id} did not load`);
			return reply.blob();
		});
		this.#loaded.set(id, loading);
		loading.catch(() => this.#loaded.delete(id));
		this.#forget();
		return loading;
	}

	#forget() {
		for (const id of this.#loaded.keys()) {
			if (this.#loaded.size <= KEEP_LOADED) return;
			if ((POSES as readonly string[]).includes(id) || id === this.#showing?.id) continue;
			this.#loaded.delete(id);
		}
	}

	warm(ids: readonly string[]) {
		for (const id of ids) if (this.#reel.clips[id]) void this.#load(id).catch(() => {});
	}

	async #start(video: HTMLVideoElement, take: boolean): Promise<void> {
		video.muted = !take || this.#muted;
		try {
			await video.play();
		} catch (error) {
			if (video.muted || !(error instanceof DOMException) || error.name !== "NotAllowedError")
				throw error;
			video.muted = true;
			this.#onBlocked();
			await video.play();
		}
	}

	async #cut(id: string, take: boolean, onLeave: () => void): Promise<boolean> {
		const ticket = ++this.#ticket;
		const blob = await this.#load(id);
		if (ticket !== this.#ticket) return false;
		const next = 1 - this.#front;
		const video = this.#layers[next]!;
		const old = this.#layers[this.#front]!;
		video.getAnimations().forEach((animation) => animation.cancel());
		video.style.opacity = "0";
		video.loop = !take;
		// react-doctor-disable-next-line react-doctor/no-create-object-url-without-revoke
		const url = URL.createObjectURL(blob);
		const releaseLast = this.#release[next];
		this.#release[next] = () => URL.revokeObjectURL(url);
		video.src = url;
		releaseLast?.();
		await this.#start(video, take);
		await firstFrame(video);
		if (ticket !== this.#ticket) return false;
		this.#front = next;
		this.#showing = { id, take, left: false, onLeave };
		video.style.zIndex = "2";
		old.style.zIndex = "1";
		video.style.opacity = "1";
		video.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DISSOLVE_MS, easing: "linear" });
		setTimeout(() => {
			if (ticket === this.#ticket) old.pause();
		}, DISSOLVE_MS + 40);
		return true;
	}

	tick() {
		const showing = this.#showing;
		const video = this.#layers[this.#front]!;
		if (!showing || showing.left || !video.duration) return;
		if (!video.ended && video.duration - video.currentTime > LEAVE_BEFORE_END) return;
		showing.left = true;
		showing.onLeave();
	}

	#poseAgain() {
		if (this.#holding) return;
		this.#rounds++;
		const smile = this.#pose === "waiting" && this.#rounds % 4 === 0 && this.#reel.clips.smiling;
		this.#strike(smile ? "smiling" : this.#pose);
	}

	#strike(pose: Pose) {
		const id = this.#reel.clips[pose] ? pose : "waiting";
		void this.#cut(id, false, () => this.#poseAgain()).catch(() => {});
	}

	pose(pose: Pose) {
		if (pose === this.#pose) return;
		this.#pose = pose;
		if (!this.#holding) this.#strike(pose);
	}

	async play(take: string): Promise<{ over: Promise<void> } | undefined> {
		this.#holding = true;
		let leave = () => {};
		const over = new Promise<void>((resolve) => (leave = resolve));
		const shown = await this.#cut(take, true, leave).catch(() => false);
		return shown ? { over } : undefined;
	}

	rest() {
		this.#holding = false;
		this.#strike(this.#pose);
	}

	setMuted(muted: boolean) {
		this.#muted = muted;
		if (this.take) this.#layers[this.#front]!.muted = muted;
	}

	allowSound() {
		if (this.#allowed || this.#muted) return;
		this.#allowed = true;
		for (const video of this.#layers) {
			if (!video.src) continue;
			const { paused } = video;
			video.muted = false;
			void video.play().then(
				() => paused && video.pause(),
				() => {},
			);
		}
	}

	pause() {
		this.#layers[this.#front]!.pause();
	}

	resume() {
		void this.#layers[this.#front]!.play().catch(() => {});
	}

	dispose() {
		this.#ticket++;
		this.#abort.abort();
		for (const video of this.#layers) {
			video.pause();
			video.remove();
		}
		for (const release of this.#release) release?.();
		this.#loaded.clear();
	}
}
