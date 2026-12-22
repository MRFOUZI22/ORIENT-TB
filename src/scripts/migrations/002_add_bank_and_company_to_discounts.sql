-- Migration to add bank and company columns to discounts table

-- Add bank column
ALTER TABLE discounts ADD COLUMN bank TEXT;

-- Add company column
ALTER TABLE discounts ADD COLUMN company TEXT;

-- Update existing records with default values if needed
-- UPDATE discounts SET bank = 'default_bank' WHERE bank IS NULL;
-- UPDATE discounts SET company = 'default_company' WHERE company IS NULL;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_discounts_bank ON discounts(bank);
CREATE INDEX IF NOT EXISTS idx_discounts_company ON discounts(company);

-- Update the updated_at timestamp for all existing discounts
UPDATE discounts SET updated_at = CURRENT_TIMESTAMP;
