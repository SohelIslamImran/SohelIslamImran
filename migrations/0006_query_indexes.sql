-- Indexes for the queries behind /api/collect, the analytics dashboard, the
-- CMS history and activity pages, and the media library. Each one replaces a
-- full scan or a sort of a whole table with an index search that stops at the
-- page size. Verify with EXPLAIN QUERY PLAN after changing any of these queries.

-- A day is finalized once its 'site' pageviews row exists. That sentinel is
-- looked up on every engagement event, by the daily rollup and by every
-- dashboard range. analytics_daily keys on day first, so without this the
-- lookup scanned every rolled-up row ever written. The partial index holds one
-- entry per finalized day.
CREATE INDEX IF NOT EXISTS analytics_daily_finalized_day
  ON analytics_daily (day)
  WHERE dimension = 'site' AND value = '*' AND metric = 'pageviews';

-- History pages list newest-first by id, optionally for one kind. The old
-- (document_id, revision) index could not give id order, so every page read
-- and sorted the whole revision log, sizing each JSON body on the way.
-- id is the rowid, so it is implicit at the end of each index.
CREATE INDEX IF NOT EXISTS portfolio_revisions_document_id
  ON portfolio_revisions (document_id, id DESC);
CREATE INDEX IF NOT EXISTS portfolio_revisions_document_kind_id
  ON portfolio_revisions (document_id, kind, id DESC);
DROP INDEX IF EXISTS portfolio_revisions_document_revision;

-- Activity pages order by (created_at, id) and may filter by event type.
-- The id tie-breaker lets the cursor walk the index without a sort, and the
-- event-type index removes the full scan when a filter is applied.
CREATE INDEX IF NOT EXISTS audit_events_created_at_id
  ON audit_events (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_events_type_created_at_id
  ON audit_events (event_type, created_at DESC, id DESC);
DROP INDEX IF EXISTS audit_events_created_at;

-- The media library lists newest first.
CREATE INDEX IF NOT EXISTS media_assets_created_at_id
  ON media_assets (created_at DESC, id DESC);
