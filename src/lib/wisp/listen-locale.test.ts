import { describe, expect, it } from "bun:test";
import { listenLocale } from "./listen-locale";

describe("listenLocale", () => {
	it("keeps an English the visitor named", () => {
		expect(listenLocale(["en-GB", "en"])).toBe("en-GB");
		expect(listenLocale(["fr-FR", "en-AU"])).toBe("en-AU");
		expect(listenLocale(["en-IN"])).toBe("en-IN");
	});

	it("hears South Asian visitors with Indian English", () => {
		expect(listenLocale(["bn-BD", "bn", "en"])).toBe("en-IN");
		expect(listenLocale(["en-BD"])).toBe("en-IN");
		expect(listenLocale(["en-PK", "ur"])).toBe("en-IN");
		expect(listenLocale(["en", "bn"])).toBe("en-IN");
		expect(listenLocale(["ne-NP"])).toBe("en-IN");
	});

	it("falls back to the page's English otherwise", () => {
		expect(listenLocale(["en"])).toBe("en-US");
		expect(listenLocale(["de-DE", "en"], "en-GB")).toBe("en-GB");
		expect(listenLocale([])).toBe("en-US");
		// A variety some browsers don't know is never sent.
		expect(listenLocale(["en-JM"])).toBe("en-US");
	});
});
