-- The key that signs Wisp's bot-check challenges and passes, created by the
-- Worker on first use (src/server/wisp/pass.server.ts) so production needs no
-- secret to be configured. A single row, which `WISP_PASS_SECRET` overrides.
CREATE TABLE wisp_secret (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	value TEXT NOT NULL
);
