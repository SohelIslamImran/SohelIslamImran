import { config } from "zod/v4/core";

// Run before route schemas are constructed so Zod skips its CSP-blocked eval probe.
config({ jitless: true });
