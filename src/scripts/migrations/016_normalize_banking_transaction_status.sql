-- Canonical banking_transactions.status: unconfirmed | pending | confirmed | impayé

UPDATE banking_transactions SET status = 'unconfirmed' WHERE status = 'Unconfirmed';

UPDATE banking_transactions
SET status = 'unconfirmed'
WHERE LOWER(IFNULL(operation_type, '')) = 'banque'
  AND LOWER(TRIM(IFNULL(status, ''))) = 'pending';

UPDATE banking_transactions
SET status = 'pending'
WHERE LOWER(IFNULL(operation_type, '')) = 'entreprise'
  AND LOWER(TRIM(IFNULL(status, ''))) = 'unconfirmed';

UPDATE banking_transactions
SET status = 'unconfirmed'
WHERE LOWER(IFNULL(operation_type, '')) = 'banque'
  AND (status IS NULL OR TRIM(IFNULL(status, '')) = '');

UPDATE banking_transactions
SET status = 'pending'
WHERE LOWER(IFNULL(operation_type, '')) = 'entreprise'
  AND (status IS NULL OR TRIM(IFNULL(status, '')) = '');
