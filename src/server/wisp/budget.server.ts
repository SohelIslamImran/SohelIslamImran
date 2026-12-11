import { NEURON_RATES, WISP_BUDGET } from "./config.server";

/**
 * Wisp's daily spending, kept in D1 so every Worker instance sees the same
 * totals. A turn is charged a reserve and reads the day's totals in one batch
 * (`chargeTurn`), then settles what it really used (`recordUsage`): two round
 * trips, the first in parallel with loading the published content.
 */

export interface Usage {
	turns: number;
	neurons: number;
	studioChars: number;
	studioNeurons: number;
	/** The site only: Workers AI said the account's allocation is gone today (`markExhausted`). */
	spent?: boolean;
}

export interface Spend {
	neurons: number;
	studioChars: number;
	studioNeurons: number;
}

export type TurnPlan =
	| {
			ok: true;
			/** Studio-voice characters this turn may use (0 = device voice or captions). */
			studioChars: number;
	  }
	| { ok: false; code: "budget" | "visitor_limit" };

const EMPTY: Usage = { turns: 0, neurons: 0, studioChars: 0, studioNeurons: 0 };
const SITE = "all";
/**
 * The day Workers AI refused for lack of allocation gets its own row, never
 * touched by refunds: a turn settling after the mark can't make the site's
 * total dip under the limit and quietly un-spend the day.
 */
const SPENT = "spent";

export function utcDay(now: number): string {
	return new Date(now).toISOString().slice(0, 10);
}

type UsageRow = {
	scope: string;
	turns: number;
	neurons: number;
	studio_chars: number;
	studio_neurons: number;
};

const SELECT_USAGE = `SELECT scope, turns, neurons, studio_chars, studio_neurons
	 FROM wisp_usage WHERE day = ?1 AND scope IN (?2, ?3, ?4)`;

function usageOf(rows: readonly UsageRow[], visitor: string): { site: Usage; visitor: Usage } {
	const toUsage = (scope: string): Usage => {
		const row = rows.find((r) => r.scope === scope);
		return row
			? {
					turns: row.turns,
					neurons: row.neurons,
					studioChars: row.studio_chars,
					studioNeurons: row.studio_neurons,
				}
			: EMPTY;
	};
	const site = rows.some((r) => r.scope === SPENT)
		? { ...toUsage(SITE), spent: true }
		: toUsage(SITE);
	return { site, visitor: toUsage(visitor) };
}

export async function readUsage(
	db: D1Database,
	day: string,
	visitor: string,
): Promise<{ site: Usage; visitor: Usage }> {
	const { results } = await db
		.prepare(SELECT_USAGE)
		.bind(day, SITE, visitor, SPENT)
		.all<UsageRow>();
	return usageOf(results, visitor);
}

/**
 * Charges a turn before it runs (one turn and `neurons` for the site and the
 * visitor) and reads the day's totals, in one batch. D1 runs a batch as one
 * transaction, in order, so the totals include this charge and every charge
 * made before it: parallel turns can't all slip under the limit at once.
 * The caller gives the charge back (`recordUsage` with -1 turns) if the turn
 * doesn't run.
 */
export async function chargeTurn(
	db: D1Database,
	day: string,
	visitor: string,
	neurons: number,
): Promise<{ site: Usage; visitor: Usage }> {
	const spend = { neurons, studioChars: 0, studioNeurons: 0 };
	const [, , read] = await db.batch<UsageRow>([
		...upserts(db, day, visitor, spend, 1),
		db.prepare(SELECT_USAGE).bind(day, SITE, visitor, SPENT),
	]);
	return usageOf(read?.results ?? [], visitor);
}

/**
 * Holds the studio voice a turn plans to use before it speaks, and reads the
 * day's totals with the hold, in one batch: like `chargeTurn`, so parallel
 * turns can't all take the same share. Returns the totals as they were just
 * before this hold (every earlier turn's hold included); the turn plans
 * again from them and gives back what it may not use.
 */
export async function holdStudio(
	db: D1Database,
	day: string,
	visitor: string,
	chars: number,
): Promise<{ site: Usage; visitor: Usage }> {
	const neurons = speechNeurons(chars);
	const spend = { neurons, studioChars: chars, studioNeurons: neurons };
	const [, , read] = await db.batch<UsageRow>([
		...upserts(db, day, visitor, spend, 0),
		db.prepare(SELECT_USAGE).bind(day, SITE, visitor, SPENT),
	]);
	const totals = usageOf(read?.results ?? [], visitor);
	const before = (usage: Usage): Usage => ({
		...usage,
		neurons: Math.max(0, usage.neurons - neurons),
		studioChars: Math.max(0, usage.studioChars - chars),
		studioNeurons: Math.max(0, usage.studioNeurons - neurons),
	});
	return { site: before(totals.site), visitor: before(totals.visitor) };
}

/** Totals as they were before this turn's own charge. */
export function withoutCharge(usage: Usage, neurons: number): Usage {
	return {
		...usage,
		turns: Math.max(0, usage.turns - 1),
		neurons: Math.max(0, usage.neurons - neurons),
	};
}

/** Whether today's site-wide allowance is spent (Wisp's budget, or marked spent after a 4006). */
export async function siteResting(
	db: D1Database,
	day: string,
	budget: typeof WISP_BUDGET = WISP_BUDGET,
): Promise<boolean> {
	const { site } = await readUsage(db, day, SITE);
	return !!site.spent || site.neurons + budget.turnReserve > budget.dailyNeurons;
}

/** Decides whether a turn may run and how much studio voice it may use. */
export function planTurn(
	site: Usage,
	visitor: Usage,
	wantsVoice: boolean,
	budget: typeof WISP_BUDGET = WISP_BUDGET,
): TurnPlan {
	// The visitor's share comes first: it still holds once the day is spent and the backup brains answer.
	if (
		visitor.turns >= budget.visitorTurns ||
		visitor.neurons + budget.turnReserve > budget.visitorNeurons
	) {
		return { ok: false, code: "visitor_limit" };
	}
	if (site.spent || site.neurons + budget.turnReserve > budget.dailyNeurons) {
		return { ok: false, code: "budget" };
	}
	if (!wantsVoice) return { ok: true, studioChars: 0 };
	const bySite = (budget.studioNeurons - site.studioNeurons) / NEURON_RATES.speechPerChar;
	const byDaily =
		(budget.dailyNeurons - site.neurons - budget.turnReserve) / NEURON_RATES.speechPerChar;
	const byVisitorNeurons =
		(budget.visitorNeurons - visitor.neurons - budget.turnReserve) / NEURON_RATES.speechPerChar;
	const byVisitor = budget.visitorStudioChars - visitor.studioChars;
	const studioChars = Math.floor(
		Math.max(0, Math.min(bySite, byDaily, byVisitorNeurons, byVisitor)),
	);
	return { ok: true, studioChars };
}

/** Pessimistic token estimate from characters (English averages ~4 chars per token). */
export function estimateTokens(chars: number): number {
	return Math.ceil(chars / 3.2);
}

export function chatNeurons(inputTokens: number, outputTokens: number): number {
	return (
		inputTokens * NEURON_RATES.chatInputPerToken + outputTokens * NEURON_RATES.chatOutputPerToken
	);
}

export function listenNeurons(seconds: number): number {
	return seconds * NEURON_RATES.listenPerSecond;
}

export function speechNeurons(chars: number): number {
	return chars * NEURON_RATES.speechPerChar;
}

function upserts(db: D1Database, day: string, visitor: string, spend: Spend, turns: number) {
	const upsert = db.prepare(
		`INSERT INTO wisp_usage (day, scope, turns, neurons, studio_chars, studio_neurons)
		 VALUES (?1, ?2, MAX(?3, 0), MAX(?4, 0), ?5, ?6)
		 ON CONFLICT (day, scope) DO UPDATE SET
		   turns = MAX(turns + ?3, 0),
		   neurons = MAX(neurons + ?4, 0),
		   studio_chars = studio_chars + excluded.studio_chars,
		   studio_neurons = studio_neurons + excluded.studio_neurons`,
	);
	const values = [
		turns,
		Math.round(spend.neurons * 100) / 100,
		spend.studioChars,
		Math.round(spend.studioNeurons * 100) / 100,
	];
	return [upsert.bind(day, SITE, ...values), upsert.bind(day, visitor, ...values)];
}

/**
 * Adds spend (negative to give some back) and `turns` (1 to count a turn, -1
 * to give one back) to the site's and the visitor's totals for the day.
 * A turn is charged up front (`chargeTurn`), so parallel or abandoned turns
 * still count, then corrected here once it knows what it actually used.
 */
export async function recordUsage(
	db: D1Database,
	day: string,
	visitor: string,
	spend: Spend,
	turns = 0,
): Promise<void> {
	await db.batch(upserts(db, day, visitor, spend, turns));
}

/**
 * Workers AI said the account's daily allocation is gone (something else may
 * share the account). Mark the day spent so later turns skip the AI entirely,
 * whatever limit the CMS set and whatever refunds land afterwards.
 */
export async function markExhausted(db: D1Database, day: string): Promise<void> {
	await db
		.prepare(
			`INSERT INTO wisp_usage (day, scope, neurons) VALUES (?1, ?2, ?3)
			 ON CONFLICT (day, scope) DO UPDATE SET neurons = MAX(neurons, excluded.neurons)`,
		)
		.bind(day, SPENT, 1)
		.run();
}

/** Keeps only today and yesterday. Run from the daily cron. */
export async function pruneUsage(db: D1Database, now: number): Promise<void> {
	await db
		.prepare("DELETE FROM wisp_usage WHERE day < ?1")
		.bind(utcDay(now - 86_400_000))
		.run();
}
