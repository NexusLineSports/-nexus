CREATE TABLE IF NOT EXISTS ebay_records (
 record_id TEXT PRIMARY KEY,
 username TEXT,
 user_id TEXT,
 eias_token TEXT,
 payload TEXT NOT NULL,
 CHECK(username IS NOT NULL OR user_id IS NOT NULL OR eias_token IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ebay_records_username ON ebay_records(username);
CREATE INDEX IF NOT EXISTS ebay_records_user_id ON ebay_records(user_id);
CREATE INDEX IF NOT EXISTS ebay_records_eias_token ON ebay_records(eias_token);
CREATE TABLE IF NOT EXISTS deletion_receipts (
 event_hash TEXT PRIMARY KEY,
 completed_at TEXT NOT NULL
);
-- Idempotent, additive migration. Run against the existing compliance D1 before deploying the Worker.
CREATE INDEX IF NOT EXISTS deletion_receipts_completed_at ON deletion_receipts(completed_at);
