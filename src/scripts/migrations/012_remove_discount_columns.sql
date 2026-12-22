-- Migration to remove total_amount and status columns from discounts table

-- Drop total_amount column if it exists
ALTER TABLE discounts DROP COLUMN IF EXISTS total_amount;

-- Drop status column if it exists
ALTER TABLE discounts DROP COLUMN IF EXISTS status;

-- Update the updated_at timestamp for all existing discounts
UPDATE discounts SET updated_at = CURRENT_TIMESTAMP;
