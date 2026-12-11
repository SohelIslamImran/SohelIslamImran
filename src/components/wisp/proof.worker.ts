import { searchProof } from "../../lib/wisp/proof";

self.onmessage = ({ data }: MessageEvent<{ challenge: string; bits: number }>) => {
	const { challenge, bits } = data;
	const step = 50_000;
	for (let start = 0; start < 1 << 30; start += step) {
		const nonce = searchProof(challenge, bits, start, step);
		if (nonce !== undefined) {
			self.postMessage(nonce);
			return;
		}
	}
	self.postMessage(null);
};
