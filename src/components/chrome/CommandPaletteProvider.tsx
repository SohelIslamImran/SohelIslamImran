import {
	createContext,
	type ReactNode,
	use,
	useCallback,
	useEffect,
	useEffectEvent,
	useMemo,
	useRef,
	useState,
} from "react";
import { XrayEasterEgg } from "./xray";

import CommandPalette from "./CommandPalette";

interface CommandPaletteContextValue {
	open: () => void;
	close: () => void;
	toggle: () => void;
	isOpen: boolean;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null);

export function useCommandPalette(): CommandPaletteContextValue | null {
	return use(CommandPaletteContext);
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);
	const returnFocusRef = useRef<HTMLElement | null>(null);

	const open = useCallback(() => {
		const active = document.activeElement;
		returnFocusRef.current =
			active instanceof HTMLElement && active !== document.body ? active : null;
		setIsOpen(true);
	}, []);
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
		<CommandPaletteContext value={value}>
			{children}
			<CommandPalette open={isOpen} onOpenChange={setIsOpen} returnFocusRef={returnFocusRef} />
			<XrayEasterEgg />
		</CommandPaletteContext>
	);
}
