/**
 * What Wisp needs only while its ears are open: the voice detector and the
 * WAV encoder. A separate chunk, fetched when the pointer reaches Wisp (or at
 * the latest with the tap that opens the microphone), so visitors who never
 * talk never download it.
 */
export { FRAME_MS, VoiceActivityDetector, frameDb } from "../../lib/wisp/vad";
export { encodeWav, toBase64 } from "../../lib/wisp/wav";
