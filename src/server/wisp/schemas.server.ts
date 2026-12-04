import { z } from "zod";
import {
	MAX_AUDIO_BASE64,
	WISP_LIMITS,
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
	})
	.refine((body) => (body.text === undefined) !== (body.audio === undefined), {
		message: "Send text or audio",
	});

export const wispPassRequest = z.strictObject({
	token: z.string().min(1).max(2048).optional(),
});

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const matches: [
	Same<z.infer<typeof historyItem>, WispHistoryItem>,
	Same<z.infer<typeof wispContext>, WispContext>,
	Same<z.infer<typeof wispTurnRequest>, WispTurnRequest>,
	Same<z.infer<typeof wispPassRequest>, WispPassRequest>,
] = [true, true, true, true];
void matches;
