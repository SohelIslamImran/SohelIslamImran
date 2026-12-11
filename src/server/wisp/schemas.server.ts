import { z } from "zod";
import {
	ACCENTS,
	MAX_AUDIO_BASE64,
	WISP_DEED_TAG,
	WISP_LIMITS,
	WISP_TRAIL_PATH,
	type WispContext,
	type WispHistoryItem,
	type WispPassRequest,
	type WispTurnRequest,
} from "../../lib/wisp/protocol";

/**
 * The Worker's validation of what the browser sends. Server-only, so zod stays
 * out of Wisp's browser chunk; the types live in `lib/wisp/protocol.ts`, and
 * the checks at the bottom fail the build if the two ever drift apart.
 */

const historyItem = z.strictObject({
	role: z.enum(["visitor", "wisp"]),
	text: z.string().max(WISP_LIMITS.historyChars),
});

const wispContext = z.strictObject({
	path: z.string().max(200).regex(/^\//),
	section: z
		.string()
		.max(80)
		.regex(/^[a-z0-9-]*$/i)
		.optional(),
	title: z.string().max(160).optional(),
	targets: z
		.array(
			z
				.string()
				.max(80)
				.regex(/^[a-z0-9:-]+$/i),
		)
		.max(40)
		.optional(),
	visitor: z
		.strictObject({
			name: z
				.string()
				.max(24)
				.regex(/^[\p{L}][\p{L}' -]*$/u)
				.optional(),
			visits: z.number().int().min(1).max(100_000).optional(),
			hour: z.number().int().min(0).max(23).optional(),
		})
		.optional(),
	theme: z.enum(["light", "dark"]).optional(),
	accent: z.enum(ACCENTS).optional(),
	headings: z.array(z.string().max(WISP_LIMITS.headingChars)).max(WISP_LIMITS.headings).optional(),
	recentPaths: z
		.array(z.string().max(200).regex(WISP_TRAIL_PATH))
		.max(WISP_LIMITS.recentPaths)
		.optional(),
	// Cue tags only (`[[show:work]]`), so they carry no other words into the prompt.
	actionsDone: z
		.array(z.string().max(80).regex(WISP_DEED_TAG))
		.max(WISP_LIMITS.actionsDone)
		.optional(),
});

export const wispTurnRequest = z
	.strictObject({
		text: z.string().trim().min(1).max(WISP_LIMITS.textChars).optional(),
		audio: z
			.string()
			.min(64)
			.max(MAX_AUDIO_BASE64)
			.regex(/^[A-Za-z0-9+/]+={0,2}$/)
			.optional(),
		history: z.array(historyItem).max(WISP_LIMITS.historyItems),
		context: wispContext,
		voice: z.boolean(),
		local: z.boolean().optional(),
		heard: z.boolean().optional(),
		speculative: z.boolean().optional(),
		thinks: z.boolean().optional(),
	})
	.refine((body) => (body.text === undefined) !== (body.audio === undefined), {
		message: "Send text or audio",
	})
	.refine((body) => !body.heard || body.text !== undefined, {
		message: "Only text can be heard",
	});

export const wispPassRequest = z.strictObject({
	challenge: z.string().min(1).max(256).optional(),
	nonce: z.string().min(1).max(16).optional(),
});

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const matches: [
	Same<z.infer<typeof historyItem>, WispHistoryItem>,
	Same<z.infer<typeof wispContext>, WispContext>,
	Same<z.infer<typeof wispTurnRequest>, WispTurnRequest>,
	Same<z.infer<typeof wispPassRequest>, WispPassRequest>,
] = [true, true, true, true];
void matches;
