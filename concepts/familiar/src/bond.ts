const KEY = "familiar:bond:v1";

interface Saved {
	visits: number;
	last: number;
	seen: string[];
	trust: number;
	name?: string;
	lastMemory?: string;
	voice?: boolean;
}

export class Bond {
	visits: number;
	last: number;
	readonly seen: Set<string>;
	trust: number;
	name: string | undefined;
	lastMemory: string | undefined;
	voice: boolean;
	readonly returning: boolean;
	readonly away: number;

	constructor() {
		const saved = Bond.#load();
		this.returning = !!saved;
		this.away = saved ? Date.now() - saved.last : 0;
		this.visits = (saved?.visits ?? 0) + 1;
		this.last = Date.now();
		this.seen = new Set(saved?.seen ?? []);
		const days = this.away / 86_400_000;
		this.trust = Math.max(0, (saved?.trust ?? 0) * Math.exp(-days / 30));
		this.name = saved?.name;
		this.lastMemory = saved?.lastMemory;
		this.voice = saved?.voice ?? false;
		this.save();
	}

	static #load(): Saved | undefined {
		try {
			const raw = localStorage.getItem(KEY);
			return raw ? (JSON.parse(raw) as Saved) : undefined;
		} catch {
			return undefined;
		}
	}

	warm(amount: number) {
		this.trust = Math.max(0, Math.min(1, this.trust + amount));
	}

	remember(id: string) {
		this.seen.add(id);
		this.lastMemory = id;
		this.warm(0.05);
		this.save();
	}

	save(): boolean {
		try {
			const data: Saved = {
				visits: this.visits,
				last: Date.now(),
				seen: [...this.seen],
				trust: this.trust,
				name: this.name,
				lastMemory: this.lastMemory,
				voice: this.voice,
			};
			localStorage.setItem(KEY, JSON.stringify(data));
			return true;
		} catch {
			return false;
		}
	}

	forget(): boolean {
		try {
			localStorage.removeItem(KEY);
			return true;
		} catch {
			return false;
		}
	}
}
