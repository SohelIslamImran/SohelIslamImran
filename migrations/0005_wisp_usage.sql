-- Wisp's daily AI spending, so it stays inside the Workers AI free allocation.
-- One row per UTC day for the whole site (scope 'all') and one per visitor
-- (scope = a hash of the IP with the day, unlinkable across days).
-- Rows older than two days are deleted by the daily cron.
CREATE TABLE wisp_usage (
	day TEXT NOT NULL,
	scope TEXT NOT NULL,
	turns INTEGER NOT NULL DEFAULT 0,
	neurons REAL NOT NULL DEFAULT 0,
	studio_chars INTEGER NOT NULL DEFAULT 0,
	studio_neurons REAL NOT NULL DEFAULT 0,
	PRIMARY KEY (day, scope)
);
