-- Add address_id and destination_id columns to bordereaux table
ALTER TABLE bordereaux ADD COLUMN address_id INTEGER;
ALTER TABLE bordereaux ADD COLUMN destination_id INTEGER;
ALTER TABLE bordereaux ADD COLUMN company_id INTEGER;

-- Add foreign key constraints
-- Note: SQLite doesn't support adding foreign key constraints to existing tables
-- The constraints will be enforced at the application level
