import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { installWebAudio, type FakeWebAudio } from "../../test-support/web-audio";
import { CaptureError, WispAudio } from "./audio";

let web: FakeWebAudio;

beforeEach(() => {
	web = installWebAudio();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("WispAudio microphone", () => {
	it("lets go of the microphone when its capture can't start", async () => {
		const audio = new WispAudio();
		web.context.worklet = () => Promise.reject(new DOMException("offline", "AbortError"));
		await expect(audio.startMic()).rejects.toBeInstanceOf(CaptureError);
		// The recording indicator goes off, and nothing claims the microphone is open.
		expect(web.track.stopped).toBe(true);
		expect(audio.micActive).toBe(false);
		expect(web.session.type).toBe("playback");
		// The next tap tries again.
		web.context.worklet = async () => {};
		await audio.startMic();
		expect(audio.micActive).toBe(true);
	});

	it("passes a refusal on as it is, with nothing left open", async () => {
		const audio = new WispAudio();
		const refused = new DOMException("denied", "NotAllowedError");
		web.open = () => Promise.reject(refused);
		await expect(audio.startMic()).rejects.toBe(refused);
		expect(audio.micActive).toBe(false);
		expect(web.session.type).toBe("playback");
	});

	it("asks once when two taps open the microphone together", async () => {
		const audio = new WispAudio();
		await Promise.all([audio.startMic(), audio.startMic()]);
		expect(web.requests).toBe(1);
		expect(audio.micActive).toBe(true);
		expect(web.session.type).toBe("play-and-record");
		audio.stopMic();
		expect(web.track.stopped).toBe(true);
		expect(web.session.type).toBe("playback");
	});

	it("says so when the microphone goes away by itself", async () => {
		const audio = new WispAudio();
		const ended = vi.fn();
		audio.onMicEnded = ended;
		await audio.startMic();
		web.track.dispatchEvent(new Event("ended"));
		expect(ended).toHaveBeenCalledTimes(1);
		expect(audio.micActive).toBe(false);
	});
});

describe("WispAudio clock", () => {
	it("plays (heard with the ring switch off) until it records", () => {
		new WispAudio();
		expect(web.session.type).toBe("playback");
	});

	it("asks a stopped clock to run again at the next gesture, then stops asking", async () => {
		const audio = new WispAudio();
		const changes: boolean[] = [];
		audio.onRunningChange = (running) => changes.push(running);
		// Created inside the tap, it starts running at once.
		await audio.resume();
		expect(audio.running).toBe(true);
		// A phone call: the browser stops the clock, and nothing resumes it during the call.
		web.context.become("interrupted");
		expect(audio.running).toBe(false);
		const asked = web.context.resumes;
		document.dispatchEvent(new Event("pointerup"));
		expect(web.context.resumes).toBe(asked + 1);
		// The call ends and the browser leaves it suspended: the next tap anywhere starts it.
		web.context.become("suspended");
		document.dispatchEvent(new Event("touchend"));
		await Promise.resolve();
		expect(audio.running).toBe(true);
		expect(changes).toEqual([false, true]);
		const after = web.context.resumes;
		document.dispatchEvent(new Event("pointerup"));
		expect(web.context.resumes).toBe(after);
	});

	it("asks again when the page is shown", () => {
		const audio = new WispAudio();
		web.context.become("running");
		web.context.become("suspended");
		const asked = web.context.resumes;
		document.dispatchEvent(new Event("visibilitychange"));
		expect(web.context.resumes).toBe(asked + 1);
		expect(audio.running).toBe(true);
	});

	it("hands the audio session back and stops listening once disposed", () => {
		const audio = new WispAudio();
		web.context.become("running");
		web.context.become("suspended");
		audio.dispose();
		expect(web.session.type).toBe("auto");
		const asked = web.context.resumes;
		document.dispatchEvent(new Event("pointerdown"));
		expect(web.context.resumes).toBe(asked);
	});
});
