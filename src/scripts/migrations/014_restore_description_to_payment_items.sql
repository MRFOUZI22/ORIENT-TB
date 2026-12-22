-- Restore description column to payment_items table if it was removed
ALTER TABLE payment_items ADD COLUMN description TEXT DEFAULT '';
