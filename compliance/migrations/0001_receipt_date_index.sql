-- Idempotent, additive migration. Run against the existing compliance D1 before deploying the Worker.
CREATE INDEX IF NOT EXISTS deletion_receipts_completed_at ON deletion_receipts(completed_at);
