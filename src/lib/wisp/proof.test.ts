import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { checkProof, leadingZeroBits, searchProof, sha256Hex } from "./proof";

describe("proof of work", () => {
	it("hashes like SHA-256", () => {
		for (const text of ["", "abc", "x".repeat(55), "y".repeat(56), "z".repeat(200)]) {
			expect(sha256Hex(text)).toBe(createHash("sha256").update(text).digest("hex"));
		}
	});

	it("counts leading zero bits across words", () => {
		expect(leadingZeroBits(new Uint32Array([0x0000ffff, 0]))).toBe(16);
		expect(leadingZeroBits(new Uint32Array([0, 0x40000000]))).toBe(33);
	});

	it("finds a nonce that the checker accepts, and rejects others", () => {
		let nonce: string | undefined;
		for (let start = 0; !nonce; start += 10_000)
			nonce = searchProof("challenge", 12, start, 10_000);
		expect(checkProof("challenge", nonce, 12)).toBe(true);
		expect(checkProof("challenge", nonce, 40)).toBe(false);
		expect(checkProof("challenge", "not a nonce!", 0)).toBe(false);
	});
});
