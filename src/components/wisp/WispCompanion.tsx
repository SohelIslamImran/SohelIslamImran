import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
	INTRO_LINES,
	RETURNING_INTRO_LINES,
	TYPING_INTRO_LINES,
	offerKeyFor,
	offersFor,
	type Offer,
} from "../../lib/wisp/persona";
import type { WispContext } from "../../lib/wisp/protocol";
import type { WispClientSettings } from "../../lib/wisp/settings";
import { WispBubble } from "./WispBubble";
import { WispDirector } from "./director";
import { WispLife } from "./life";
import { WispSession } from "./session";
import "../../styles/wisp.css";

const OFFER_GAP_S = 45;
const IDLE_CLOSE_MS = 22_000;
const TARGET_NAME = /^[a-z0-9:-]{1,80}$/i;

function read(key: string, store: "local" | "session" = "local"): string | null {
	try {
		return (store === "local" ? localStorage : sessionStorage).getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string | null, store: "local" | "session" = "local") {
	try {
		const target = store === "local" ? localStorage : sessionStorage;
		if (value === null) target.removeItem(key);
		else target.setItem(key, value);
	} catch {
		// Preferences are conveniences; private modes may refuse storage.
	}
}

const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

/** What Wisp can point at on this page, so the model only offers real things. */
function pageTargets(): string[] {
	const names = new Set<string>();
	for (const element of document.querySelectorAll<HTMLElement>("[data-wisp-target]")) {
		const name = element.dataset.wispTarget;
		if (name && TARGET_NAME.test(name)) names.add(name);
	}
	for (const element of document.querySelectorAll<HTMLElement>("main section[id]")) {
		if (TARGET_NAME.test(element.id)) names.add(element.id);
	}
	return [...names].slice(0, 40);
}

interface Thought {
	line: string;
	/** Asked out loud on the visitor's behalf when they tap it; otherwise a tap starts listening. */
	question?: string;
	intro?: boolean;
}

export default function WispCompanion({ settings }: { settings: WispClientSettings }) {
	const [hidden, setHidden] = useState(() => read("wisp:hidden") === "1");
	if (hidden) {
		return (
			<button
				type="button"
				className="wisp-tab"
				onClick={() => {
					write("wisp:hidden", null);
					setHidden(false);
				}}
				aria-label="Bring Wisp back"
			>
				<span aria-hidden="true" className="wisp-tab__light" />
			</button>
		);
	}
	return (
		<Companion
			settings={settings}
			onHide={() => {
				write("wisp:hidden", "1");
				setHidden(true);
			}}
		/>
	);
}

function Companion({ settings, onHide }: { settings: WispClientSettings; onHide: () => void }) {
	const settingsRef = useRef(settings);
	settingsRef.current = settings;
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const pathRef = useRef(pathname);
	pathRef.current = pathname;

	const rootRef = useRef<HTMLDivElement>(null);
	const glassRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const zzzRef = useRef<HTMLDivElement>(null);
	const lifeRef = useRef<WispLife | null>(null);
	const thoughtRef = useRef<HTMLButtonElement>(null);
	const bubbleRef = useRef<HTMLDivElement>(null);
	const offers = useRef({ shown: 0, lastAt: -Infinity });
	const hideAfterReply = useRef(false);
	const onHideRef = useRef(onHide);
	onHideRef.current = onHide;
	const [thought, setThought] = useState<Thought | null>(null);
	const [prefill, setPrefill] = useState("");

	const director = useMemo(
		() =>
			new WispDirector({
				life: () => lifeRef.current,
				origin: () => buttonRef.current,
				path: () => pathRef.current,
				navigate: (href) => navigate({ to: href as never }).then(() => {}),
				onHide: () => {
					hideAfterReply.current = true;
				},
				effects: () => settingsRef.current.motion.celebrations,
			}),
		[navigate],
	);

	const session = useMemo(
		() =>
			new WispSession({
				context: (): WispContext => {
					const section = lifeRef.current?.section;
					return {
						path: pathRef.current.slice(0, 200) || "/",
						...(section && /^[a-z0-9-]{1,80}$/i.test(section) ? { section } : {}),
						title: document.title.slice(0, 160),
						targets: pageTargets(),
					};
				},
				onActions: (actions) => director.run(actions),
				onHeard: () => director.cancel(),
			}),
		[director],
	);
	useEffect(() => session.configure(settings), [session, settings]);
	const snapshot = useSyncExternalStore(
		session.subscribe,
		session.getSnapshot,
		session.getSnapshot,
	);
	const open = snapshot.phase !== "closed";

	const hide = () => {
		session.close();
		director.cancel();
		onHideRef.current();
	};
	const hideRef = useRef(hide);
	hideRef.current = hide;

	// Life engine: created once the DOM exists.
	useEffect(() => {
		const root = rootRef.current;
		if (!root || !glassRef.current || !canvasRef.current || !buttonRef.current || !zzzRef.current)
			return;
		const life = new WispLife(
			{
				root,
				glass: glassRef.current,
				canvas: canvasRef.current,
				button: buttonRef.current,
				zzz: zzzRef.current,
			},
			{
				phase: () => session.getSnapshot().phase,
				mood: () => session.getSnapshot().mood,
				outputLevel: () => session.outputLevel,
				inputLevel: () => session.inputLevel,
				onReact: (reaction) => session.react(reaction),
				onLongPress: () => hideRef.current(),
				onOfferMoment: (section) => {
					if (session.getSnapshot().phase !== "closed") return false;
					const { offers: offersOn, maxOffers } = settingsRef.current.proactive;
					const now = performance.now() / 1000;
					if (
						!offersOn ||
						offers.current.shown >= maxOffers ||
						now - offers.current.lastAt < OFFER_GAP_S
					)
						return false;
					const key = offerKeyFor(pathRef.current, section);
					const seen = new Set((read("wisp:offers", "session") ?? "").split("|").filter(Boolean));
					const memo = key === "project" ? `project:${pathRef.current}` : key;
					if (seen.has(memo)) return false;
					seen.add(memo);
					write("wisp:offers", [...seen].join("|"), "session");
					offers.current = { shown: offers.current.shown + 1, lastAt: now };
					const offer: Offer = pick(offersFor(key));
					setThought({ line: offer.line, question: offer.question });
					return true;
				},
			},
			settingsRef.current,
		);
		lifeRef.current = life;
		root.dataset.ready = "true";
		return () => {
			life.dispose();
			lifeRef.current = null;
		};
	}, [session]);

	useEffect(
		() => () => {
			session.dispose();
			director.dispose();
		},
		[session, director],
	);

	// Keep the microphone state honest: denied means typing from the start.
	useEffect(() => {
		let status: PermissionStatus | undefined;
		void navigator.permissions
			?.query({ name: "microphone" as PermissionName })
			.then((result) => {
				status = result;
				session.setMicPermission(result.state);
				result.onchange = () => session.setMicPermission(result.state);
			})
			.catch(() => {});
		return () => {
			if (status) status.onchange = null;
		};
	}, [session]);

	// First visit: after a moment, Wisp says hello silently so people know it's there.
	useEffect(() => {
		const { intro, introDelay, introLines } = settingsRef.current.proactive;
		if (!intro || read("wisp:intro", "session") === "1") return;
		const returning = read("wisp:met") === "1";
		if (returning && Math.random() < 0.5) return;
		const timer = window.setTimeout(() => {
			if (session.getSnapshot().phase !== "closed") return;
			write("wisp:intro", "1", "session");
			write("wisp:met", "1");
			offers.current.lastAt = performance.now() / 1000;
			// No talking today (the allowance is spent, or no microphone): don't invite speech.
			const typingOnly = !!settingsRef.current.resting || !session.getSnapshot().canUseMic;
			const lines = introLines.length
				? introLines
				: returning
					? RETURNING_INTRO_LINES
					: typingOnly
						? TYPING_INTRO_LINES
						: INTRO_LINES;
			setThought({ line: pick(lines), intro: true });
			lifeRef.current?.greet();
			director.sparkle();
		}, introDelay * 1000);
		return () => window.clearTimeout(timer);
	}, [session, director]);

	// New page: rescan sections, tell Wisp where the visitor is, drop stale thoughts.
	useEffect(() => {
		setThought((current) => (current?.intro ? current : null));
		const id = window.setTimeout(() => {
			lifeRef.current?.observeSections();
			session.updateContext();
		}, 350);
		return () => window.clearTimeout(id);
	}, [pathname, session]);

	// Stage and caption anchoring follow the conversation.
	useEffect(() => {
		const life = lifeRef.current;
		if (!life) return;
		life.refreshStage();
		life.setBubble(open ? bubbleRef.current : thought ? thoughtRef.current : null);
	}, [open, thought]);

	// Thoughts fade on their own, and whenever the visitor scrolls on.
	useEffect(() => {
		if (!thought) return;
		const timer = window.setTimeout(() => setThought(null), thought.intro ? 11_000 : 9000);
		let scrolled = 0;
		const onScroll = () => {
			scrolled++;
			if (scrolled > 8) setThought(null);
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("scroll", onScroll);
		};
	}, [thought]);

	// "Bye!" hides Wisp once it has finished saying goodbye.
	const busy = snapshot.phase === "thinking" || snapshot.phase === "speaking";
	useEffect(() => {
		if (!busy && hideAfterReply.current) {
			hideAfterReply.current = false;
			hideRef.current();
		}
	}, [busy]);

	// A quiet conversation closes by itself and Wisp goes back to wandering.
	useEffect(() => {
		if (snapshot.phase !== "idle" || snapshot.typing) return;
		const timer = window.setTimeout(() => session.close(), IDLE_CLOSE_MS);
		return () => window.clearTimeout(timer);
	}, [snapshot.phase, snapshot.typing, snapshot.captionId, session]);

	// Hidden tab: stop sound and microphone immediately.
	useEffect(() => {
		const onVisibility = () => {
			if (document.hidden) {
				session.pause();
				director.cancel();
			}
		};
		document.addEventListener("visibilitychange", onVisibility);
		return () => document.removeEventListener("visibilitychange", onVisibility);
	}, [session, director]);

	// Escape: first stop Wisp talking, then close the conversation.
	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			if (session.interrupt()) {
				director.cancel();
				return;
			}
			const hadFocus =
				rootRef.current?.contains(document.activeElement) ||
				bubbleRef.current?.contains(document.activeElement);
			session.close();
			director.cancel();
			if (hadFocus) buttonRef.current?.focus();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, session, director]);

	// Clicking elsewhere closes a resting conversation (not while Wisp is listening or talking).
	useEffect(() => {
		if (snapshot.phase !== "idle") return;
		const onPointer = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (!target) return;
			if (rootRef.current?.contains(target) || bubbleRef.current?.contains(target)) return;
			if (session.getSnapshot().typing && bubbleRef.current?.querySelector("input")?.value) return;
			session.close();
		};
		document.addEventListener("pointerdown", onPointer);
		return () => document.removeEventListener("pointerdown", onPointer);
	}, [snapshot.phase, session]);

	const onWispClick = () => {
		if (lifeRef.current?.consumeClickSuppression()) return;
		setThought(null);
		const phase = session.getSnapshot().phase;
		if (phase === "speaking" || phase === "thinking") {
			session.interrupt();
			director.cancel();
			return;
		}
		if (phase === "listening" || phase === "hearing") {
			session.stopListening();
			return;
		}
		if (phase === "waking") return;
		if (phase === "idle" && !session.getSnapshot().canUseMic) {
			bubbleRef.current?.querySelector<HTMLInputElement>("input")?.focus();
			return;
		}
		write("wisp:met", "1");
		lifeRef.current?.react("happy", 1.2);
		void session.talk().then(() => {
			// On a day without AI the tap opens (or returns to) the text box. On touch screens it
			// stays a tap away, so the keyboard doesn't jump up over the page unasked.
			if (session.getSnapshot().typing && !window.matchMedia?.("(pointer: coarse)").matches) {
				bubbleRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
			}
		});
	};

	// Typing on Wisp opens the text box, so keyboard visitors can just start typing.
	const onWispKey = (event: ReactKeyboardEvent) => {
		if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === " ") return; // Space presses the button
		event.preventDefault();
		setThought(null);
		setPrefill((value) => value + event.key);
		session.showTyping();
	};

	const acceptThought = (current: Thought) => {
		const hadSound = session.getSnapshot().voiceOn;
		setThought(null);
		write("wisp:met", "1");
		lifeRef.current?.react("happy", 1);
		if (current.question) void session.ask(current.question, { voice: true });
		else void session.talk();
		// The thought bubble pops (the first tap gets Wisp's hello instead).
		if (hadSound) session.chirp("pop");
	};

	const label = open
		? busy
			? "Wisp is talking. Press to interrupt."
			: snapshot.phase === "listening" || snapshot.phase === "hearing"
				? "Wisp is listening. Press to stop listening."
				: snapshot.canUseMic
					? "Wisp. Press and talk."
					: "Wisp. Type a question below."
		: "Wisp, Sohel's AI sidekick. Press and ask anything about Sohel, out loud.";

	return (
		<>
			<div ref={rootRef} className="wisp" data-phase={snapshot.phase}>
				<div ref={glassRef} className="wisp__glass" aria-hidden="true" />
				<canvas ref={canvasRef} className="wisp__canvas" aria-hidden="true" />
				<div className="wisp__fallback" aria-hidden="true">
					<span className="wisp__eye" />
					<span className="wisp__eye" />
				</div>
				<div ref={zzzRef} className="wisp__zzz" aria-hidden="true" data-on="false">
					<span>z</span>
					<span>z</span>
					<span>z</span>
				</div>
				<button
					ref={buttonRef}
					type="button"
					className="wisp__body"
					aria-label={label}
					aria-controls={open ? "wisp-bubble" : undefined}
					aria-keyshortcuts="Escape"
					onClick={onWispClick}
					onKeyDown={onWispKey}
					onPointerEnter={() => session.prepare()}
					onFocus={() => session.prepare()}
				/>
			</div>
			{open ? (
				<WispBubble
					ref={bubbleRef}
					snapshot={snapshot}
					prefill={prefill}
					onPrefillUsed={() => setPrefill("")}
					onAsk={(text) => {
						director.cancel();
						void session.ask(text);
					}}
				/>
			) : thought ? (
				<button
					ref={thoughtRef}
					type="button"
					className="wisp-thought"
					data-side="left"
					data-intro={thought.intro ? "true" : undefined}
					onClick={() => acceptThought(thought)}
					onPointerEnter={() => session.prepare()}
					onFocus={() => session.prepare()}
				>
					{thought.line}
				</button>
			) : null}
		</>
	);
}
