-- Database initialization script for ProjectFact
-- This script creates all necessary tables for the application

-- Users table for authentication and user management
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    role TEXT DEFAULT 'manager',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- Banks table for bank information
CREATE TABLE IF NOT EXISTS banks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    address TEXT,
    phone TEXT,
    email TEXT,
    contact_person TEXT,
    swift_code TEXT,
    iban_prefix TEXT,
    cheque_commission REAL DEFAULT 0,
    cheque_commission_vat REAL DEFAULT 0,
    unpaid_cheque_commission REAL DEFAULT 0,
    unpaid_cheque_commission_vat REAL DEFAULT 0,
    transfer_commission REAL DEFAULT 0,
    transfer_commission_vat REAL DEFAULT 0,
    user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Bordereaux table for bordereau management
CREATE TABLE IF NOT EXISTS bordereaux (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    number TEXT UNIQUE,
    address TEXT,
    user_id INTEGER,
    date_envoi TEXT,
    destination TEXT,
    company_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Payment Items table for payment items within bordereaux
CREATE TABLE IF NOT EXISTS payment_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bordereau_id INTEGER NOT NULL,
    nomTitre TEXT,
    montant REAL,
    numeroCheque TEXT,
    numeroFacture TEXT,
    client TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bordereau_id) REFERENCES bordereaux(id) ON DELETE CASCADE
);

-- Banking Transactions table for banking operations
CREATE TABLE IF NOT EXISTS banking_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_discount INTEGER,
    date TEXT NOT NULL,
    code_agenc TEXT,
    etablissement_paye TEXT,
    nom_titre TEXT,
    numero_cheque TEXT,
    montant REAL,
    bank TEXT,
    company TEXT,
    operation_type TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_discount) REFERENCES discounts(id) ON DELETE CASCADE
);

-- Historique table for audit trail
CREATE TABLE IF NOT EXISTS historique (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    table_name TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    old_values TEXT,
    new_values TEXT,
    user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Discounts table for discount management
CREATE TABLE IF NOT EXISTS discounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    date TEXT NOT NULL,
    user_id INTEGER,
    bank TEXT,
    company TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- TAX table for recording tax entries linked to transactions
CREATE TABLE IF NOT EXISTS TAX (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    ID_Transaction INTEGER,
    Date TEXT,
    DrawerName TEXT,
    ChequeNumber TEXT,
    Amount REAL,
    FOREIGN KEY (ID_Transaction) REFERENCES banking_transactions(id) ON DELETE CASCADE
);



-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

CREATE INDEX IF NOT EXISTS idx_bordereaux_number ON bordereaux(number);
CREATE INDEX IF NOT EXISTS idx_bordereaux_user_id ON bordereaux(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_items_bordereau_id ON payment_items(bordereau_id);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_bank ON banking_transactions(bank);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_company ON banking_transactions(company);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_date ON banking_transactions(date);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_id_discount ON banking_transactions(id_discount);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_status ON banking_transactions(status);
CREATE INDEX IF NOT EXISTS idx_historique_table_record ON historique(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_discounts_user_id ON discounts(user_id);
CREATE INDEX IF NOT EXISTS idx_discounts_date ON discounts(date);
CREATE INDEX IF NOT EXISTS idx_discounts_bank ON discounts(bank);

-- Indexes for TAX table
CREATE INDEX IF NOT EXISTS idx_tax_id_transaction ON TAX(ID_Transaction);
CREATE INDEX IF NOT EXISTS idx_tax_cheque_number ON TAX(ChequeNumber);
CREATE INDEX IF NOT EXISTS idx_tax_date ON TAX(Date);

-- Settings table for application configuration
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);

-- Insert default admin user if not exists
INSERT OR IGNORE INTO users (username, password, name, email, role) 
VALUES ('admin', 'admin123', 'Administrator', 'admin@projectfact.com', 'admin');
-- Insert default settings
INSERT OR IGNORE INTO settings (key, value, description) VALUES
('company_name', 'ProjectFact', 'Company name for reports'),
('company_address', '', 'Company address for reports'),
('company_phone', '', 'Company phone for reports'),
('company_email', '', 'Company email for reports'),
('default_currency', 'EUR', 'Default currency for transactions'),
('date_format', 'DD/MM/YYYY', 'Default date format'),
('items_per_page', '20', 'Number of items per page in lists'); 