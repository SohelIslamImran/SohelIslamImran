/**
 * Wisp's bot check: a small proof of work, shared by the browser (which
 * solves it in a worker) and the Worker (which checks it). No third party,
 * no iframe, no account to configure, nothing to pay for.
 *
 * The server hands out a signed challenge; the browser finds a nonce so that
 * SHA-256(`challenge:nonce`) starts with `bits` zero bits. At 18 bits that is
 * ~260k hashes on average: a blink on a laptop, well under a second on a
 * phone, and a real cost to anyone trying to mint thousands of passes. The
 * daily AI budget in D1 stays the hard cap behind it.
 *
 * The SHA-256 here is synchronous and allocation-free per hash, because
 * `crypto.subtle.digest` is async and an order of magnitude slower for many
 * tiny messages.
 */

const K = new Uint32Array([
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
	0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
	0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
	0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
	0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
	0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
	0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const W = new Uint32Array(64);
const H = new Uint32Array(8);

/** SHA-256 of `bytes`; returns the 8 state words (big-endian digest order). */
export function sha256Words(bytes: Uint8Array): Uint32Array {
	H.set([
		0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
	]);
	const length = bytes.length;
	const blocks = Math.ceil((length + 9) / 64);
	const padded = new Uint8Array(blocks * 64);
	padded.set(bytes);
	padded[length] = 0x80;
	const bits = length * 8;
	const view = new DataView(padded.buffer);
	view.setUint32(padded.length - 4, bits >>> 0);
	view.setUint32(padded.length - 8, Math.floor(bits / 0x1_0000_0000));
	for (let block = 0; block < blocks; block++) {
		for (let i = 0; i < 16; i++) W[i] = view.getUint32(block * 64 + i * 4);
		for (let i = 16; i < 64; i++) {
			const a = W[i - 15]!;
			const b = W[i - 2]!;
			const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
			const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
			W[i] = (W[i - 16]! + s0 + W[i - 7]! + s1) >>> 0;
		}
		let a = H[0]!;
		let b = H[1]!;
		let c = H[2]!;
		let d = H[3]!;
		let e = H[4]!;
		let f = H[5]!;
		let g = H[6]!;
		let h = H[7]!;
		for (let i = 0; i < 64; i++) {
			const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
			const ch = (e & f) ^ (~e & g);
			const t1 = (h + S1 + ch + K[i]! + W[i]!) >>> 0;
			const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const t2 = (S0 + maj) >>> 0;
			h = g;
			g = f;
			f = e;
			e = (d + t1) >>> 0;
			d = c;
			c = b;
			b = a;
			a = (t1 + t2) >>> 0;
		}
		H[0] = (H[0]! + a) >>> 0;
		H[1] = (H[1]! + b) >>> 0;
		H[2] = (H[2]! + c) >>> 0;
		H[3] = (H[3]! + d) >>> 0;
		H[4] = (H[4]! + e) >>> 0;
		H[5] = (H[5]! + f) >>> 0;
		H[6] = (H[6]! + g) >>> 0;
		H[7] = (H[7]! + h) >>> 0;
	}
	return H;
}

/** Hex digest, for tests against known vectors. */
export function sha256Hex(text: string): string {
	return Array.from(sha256Words(new TextEncoder().encode(text)), (w) =>
		w.toString(16).padStart(8, "0"),
	).join("");
}

/** Leading zero bits of a digest given as state words. */
export function leadingZeroBits(words: Uint32Array): number {
	let count = 0;
	for (const word of words) {
		if (word === 0) {
			count += 32;
			continue;
		}
		return count + Math.clz32(word);
	}
	return count;
}

/** Whether `nonce` solves `challenge` at `bits`. */
export function checkProof(challenge: string, nonce: string, bits: number): boolean {
	if (!/^[0-9a-z]{1,16}$/u.test(nonce)) return false;
	return leadingZeroBits(sha256Words(new TextEncoder().encode(`${challenge}:${nonce}`))) >= bits;
}

/**
 * Searches nonces from `start` for at most `budget` tries. Returns the nonce,
 * or undefined so the caller can yield and continue from `start + budget`.
 */
export function searchProof(
	challenge: string,
	bits: number,
	start: number,
	budget: number,
): string | undefined {
	const encoder = new TextEncoder();
	for (let n = start; n < start + budget; n++) {
		const nonce = n.toString(36);
		if (leadingZeroBits(sha256Words(encoder.encode(`${challenge}:${nonce}`))) >= bits) return nonce;
	}
	return undefined;
}
