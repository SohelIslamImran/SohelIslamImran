import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useEffectEvent,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { XrayEasterEgg } from "./xray";

type PaletteComponent = typeof import("./CommandPalette").default;
const loadPalette = () => import("./CommandPalette");

interface CommandPaletteContextValue {
	open: () => void;
	close: () => void;
	toggle: () => void;
	isOpen: boolean;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null);

/** Open the palette from anywhere (null outside the provider, e.g. isolated tests). */
export function useCommandPalette(): CommandPaletteContextValue | null {
	return useContext(CommandPaletteContext);
}

function isEditableTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;
	const tag = target.tagName;
	if (tag === "TEXTAREA" || tag === "SELECT") return true;
	if (tag !== "INPUT") return false;
	const type = (target as HTMLInputElement).type;
	return !["button", "checkbox", "radio", "range", "reset", "submit", "color", "file"].includes(
		type,
	);
}

/**
 * Owns palette state and the global shortcuts: ⌘K / Ctrl+K toggles anywhere,
 * "/" opens when focus is not in a text field.
 */
export function CommandPaletteProvider({ children }: { children: ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);
	const [Palette, setPalette] = useState<PaletteComponent | null>(null);
	const loading = useRef(false);
	const returnFocusRef = useRef<HTMLElement | null>(null);

	const open = useCallback(() => {
		const active = document.activeElement;
		returnFocusRef.current =
			active instanceof HTMLElement && active !== document.body ? active : null;
		setIsOpen(true);
		if (Palette || loading.current) return;
		loading.current = true;
		void loadPalette().then(
			({ default: component }) => {
				loading.current = false;
				setPalette(() => component);
			},
			() => {
				loading.current = false;
				setIsOpen(false);
				returnFocusRef.current?.focus({ preventScroll: true });
			},
		);
	}, [Palette]);
	const close = useCallback(() => setIsOpen(false), []);
	const toggle = useCallback(() => {
		if (isOpen) setIsOpen(false);
		else open();
	}, [isOpen, open]);

	const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
		if (event.defaultPrevented || event.isComposing) return;
		const key = event.key.toLowerCase();
		if (key === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
			event.preventDefault();
			toggle();
			return;
		}
		if (
			event.key === "/" &&
			!isOpen &&
			!event.metaKey &&
			!event.ctrlKey &&
			!event.altKey &&
			!isEditableTarget(event.target)
		) {
			event.preventDefault();
			open();
		}
	});
	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => onKeyDown(event);
		window.addEventListener("keydown", handleKeyDown);
		const root = document.documentElement;
		root.dataset.portfolioSearchReady = "";
		return () => {
			delete root.dataset.portfolioSearchReady;
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, []);

	const value = useMemo(() => ({ open, close, toggle, isOpen }), [open, close, toggle, isOpen]);

	return (
		<CommandPaletteContext.Provider value={value}>
			{children}
			{Palette && (
				<Palette open={isOpen} onOpenChange={setIsOpen} returnFocusRef={returnFocusRef} />
			)}
			<XrayEasterEgg />
		</CommandPaletteContext.Provider>
	);
}
