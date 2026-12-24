-- Chunked-commit progress for bulk imports. Lets large imports resume across
-- multiple HTTP requests without re-processing already-applied rows.
ALTER TABLE bulk_imports ADD COLUMN committed_offset INTEGER NOT NULL DEFAULT 0;
