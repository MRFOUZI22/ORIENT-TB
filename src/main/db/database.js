const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();
const PDFDocument = require("pdfkit");
const { app } = require("electron");

const isDev = !app.isPackaged;

// Helper functions for amount to French words conversion
const toTitleCase = (s) => s.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
const frenchUnits = [
  "zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf",
  "dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"
]; 
const frenchTens = ["","dix","vingt","trente","quarante","cinquante","soixante","soixante","quatre-vingt","quatre-vingt"];

function twoDigitsToFr(n) {
  if (n < 20) return frenchUnits[n];
  const tens = Math.floor(n / 10);
  const unit = n % 10;
  if (tens === 7) {
    return `soixante ${twoDigitsToFr(10 + unit)}`.trim();
  }
  if (tens === 9) {
    return `quatre-vingt ${twoDigitsToFr(10 + unit)}`.trim();
  }
  if (tens === 8) {
    if (unit === 0) return "quatre-vingt";
    return `quatre-vingt ${frenchUnits[unit]}`;
  }
  if (tens === 1) {
    return unit === 0 ? "dix" : frenchUnits[10 + unit];
  }
  if (unit === 1 && (tens === 2 || tens === 3 || tens === 4 || tens === 5 || tens === 6)) {
    return `${frenchTens[tens]} et un`;
  }
  return unit === 0 ? frenchTens[tens] : `${frenchTens[tens]} ${frenchUnits[unit]}`;
}

function threeDigitsToFr(n) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  let parts = [];
  if (hundreds > 0) {
    if (hundreds === 1) parts.push("cent");
    else parts.push(`${frenchUnits[hundreds]} cent`);
  }
  if (rest > 0) parts.push(twoDigitsToFr(rest));
  return parts.join(" ").trim();
}

function intToFr(n) {
  if (n === 0) return frenchUnits[0];
  const scales = ["", "mille", "million", "milliard", "billion"];
  let i = 0;
  let parts = [];
  while (n > 0 && i < scales.length) {
    const chunk = n % 1000;
    if (chunk) {
      let chunkText = threeDigitsToFr(chunk);
      const scale = scales[i];
      if (i === 1) {
        chunkText = chunk === 1 ? "mille" : `${chunkText} ${scale}`.trim();
      } else if (i > 1 && scale) {
        chunkText = `${chunkText} ${scale}`.trim();
      }
      parts.unshift(chunkText);
    }
    n = Math.floor(n / 1000);
    i++;
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function amountToFrenchDZDWords(amount) {
  if (amount === null || amount === undefined || amount === '') return '';
  const num = Number(amount);
  if (!isFinite(num)) return '';
  const abs = Math.abs(num);
  const dinars = Math.floor(abs + 1e-9);
  const centimes = Math.round((abs - dinars) * 100);
  const dinarsText = intToFr(dinars);
  const centimesText = centimes > 0 ? twoDigitsToFr(centimes) : null;
  const phrase = centimesText
    ? `${toTitleCase(dinarsText)} Dinar et ${toTitleCase(centimesText)} Centimes.`
    : `${toTitleCase(dinarsText)} Dinar.`;
  return phrase.replace(/\s+/g, ' ').trim();
}

// Database paths
let dbPath, dbDir, baseScriptPath;

if (isDev) {
  // In development: Use project's src/database directory
  dbDir = path.resolve(__dirname, "../../database");
  dbPath = path.join(dbDir, "app.db");
  baseScriptPath = path.resolve(__dirname, "../../scripts");
  
} else {
  // In production: Use user's app data directory
  const userDataPath = app.getPath("userData");
  dbDir = path.join(userDataPath, "data");
  dbPath = path.join(dbDir, "app.db");
  baseScriptPath = path.join(process.resourcesPath, "scripts");
  
 }

// Make sure directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlInitPath = path.join(baseScriptPath, "init-database.sql");
const migrationSqlPath = path.join(baseScriptPath, "migration.sql");
const companiesMigrationSqlPath = path.join(baseScriptPath, "migrations/007_add_companies_table.sql");
const addressesMigrationSqlPath = path.join(baseScriptPath, "migrations/012_add_addresses_table.sql");
const bordereauxAddressFieldsMigrationPath = path.join(baseScriptPath, "migrations/013_add_bordereaux_address_fields.sql");
const updateTransactionTypeConstraintPath = path.join(baseScriptPath, "migrations/009_update_transaction_type_constraint.sql");
const addVersementOtherTransactionTypesPath = path.join(baseScriptPath, "migrations/011_add_versement_other_transaction_types.sql");
const restoreDescriptionMigrationPath = path.join(baseScriptPath, "migrations/014_restore_description_to_payment_items.sql");
const removeEtatColumnPath = path.join(baseScriptPath, "migrations/015_remove_etat_column.sql");
const normalizeBankingTxStatusPath = path.join(
  baseScriptPath,
  "migrations/016_normalize_banking_transaction_status.sql"
);

/** Normalize status strings from API/UI to canonical DB values */
function normalizeInboundBankingStatus(status) {
  if (status === undefined || status === null) return undefined;
  const raw = String(status).trim();
  const lower = raw.toLowerCase();
  if (lower === "confirmed") return "confirmed";
  if (lower === "pending") return "pending";
  if (lower === "unconfirmed") return "unconfirmed";
  if (lower === "impaye" || lower === "impayé") return "impayé";
  return raw;
}

// Database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("[DB] Could not connect to database:", err);
  } else {
    console.log("[DB] Successfully connected to SQLite database");
    initializeDatabase();
  }
});

db.on("open", () => console.log("Database connection opened"));

function initializeDatabase() {

  try {
    const initSql = fs.readFileSync(sqlInitPath, "utf8");
    const migrationSql = fs.readFileSync(migrationSqlPath, "utf8");
    const companiesMigrationSql = fs.readFileSync(companiesMigrationSqlPath, "utf8");
    const addressesMigrationSql = fs.readFileSync(addressesMigrationSqlPath, "utf8");
    const bordereauxAddressFieldsMigrationSql = fs.readFileSync(bordereauxAddressFieldsMigrationPath, "utf8");
    const restoreDescriptionMigrationSql = fs.readFileSync(restoreDescriptionMigrationPath, "utf8");


    // Helper to check if a column exists
    const columnExists = (table, column) =>
      new Promise((resolve) => {
        db.all(`PRAGMA table_info('${table}')`, (err, rows) => {
          if (err || !Array.isArray(rows)) return resolve(false);
          resolve(rows.some((r) => r.name === column));
        });
      });

    db.serialize(() => {
      db.run("BEGIN TRANSACTION");
      db.exec(initSql);
      db.exec(migrationSql);

      
      // banking_transactions.transaction_type
      columnExists("banking_transactions", "transaction_type").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE banking_transactions ADD COLUMN transaction_type TEXT DEFAULT 'cheque'",
            (e) => e && console.warn("[DB] Failed to add transaction_type:", e.message)
          );
          db.run(
            "UPDATE banking_transactions SET transaction_type = 'cheque' WHERE transaction_type IS NULL",
            (e) => e && console.warn("[DB] Failed to backfill transaction_type:", e.message)
          );
        }
      });

      // discounts.bank
      columnExists("discounts", "bank").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE discounts ADD COLUMN bank TEXT",
            (e) => e && console.warn("[DB] Failed to add discounts.bank:", e.message)
          );
        }
      });
      // discounts.company
      columnExists("discounts", "company").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE discounts ADD COLUMN company TEXT",
            (e) => e && console.warn("[DB] Failed to add discounts.company:", e.message)
          );
        }
      });

      // banking_transactions.company
      columnExists("banking_transactions", "company").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE banking_transactions ADD COLUMN company TEXT",
            (e) => e && console.warn("[DB] Failed to add banking_transactions.company:", e.message)
          );
        }
      });

      // payment_items.description
      columnExists("payment_items", "description").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE payment_items ADD COLUMN description TEXT",
            (e) => e && console.warn("[DB] Failed to add payment_items.description:", e.message)
          );
        }
      });

      // bordereaux.date_creation
      columnExists("bordereaux", "date_creation").then((exists) => {
        if (!exists) {
          db.run(
            "ALTER TABLE bordereaux ADD COLUMN date_creation TEXT",
            (e) => e && console.warn("[DB] Failed to add bordereaux.date_creation:", e.message)
          );
        }
      });

      // banks commission columns
      const bankCols = [
        { name: "cheque_commission", ddl: "ALTER TABLE banks ADD COLUMN cheque_commission REAL DEFAULT 0" },
        { name: "cheque_commission_vat", ddl: "ALTER TABLE banks ADD COLUMN cheque_commission_vat REAL DEFAULT 0" },
        { name: "unpaid_cheque_commission", ddl: "ALTER TABLE banks ADD COLUMN unpaid_cheque_commission REAL DEFAULT 0" },
        { name: "unpaid_cheque_commission_vat", ddl: "ALTER TABLE banks ADD COLUMN unpaid_cheque_commission_vat REAL DEFAULT 0" },
        { name: "transfer_commission", ddl: "ALTER TABLE banks ADD COLUMN transfer_commission REAL DEFAULT 0" },
        { name: "transfer_commission_vat", ddl: "ALTER TABLE banks ADD COLUMN transfer_commission_vat REAL DEFAULT 0" },
        { name: "tva_rate_id", ddl: "ALTER TABLE banks ADD COLUMN tva_rate_id INTEGER" },
      ];
      bankCols.forEach((c) => {
        columnExists("banks", c.name).then((exists) => {
          if (!exists) {
            db.run(c.ddl, (e) => e && console.warn(`[DB] Failed to add banks.${c.name}:`, e.message));
          }
        });
      });

      // Create companies table (idempotent)
      db.exec(companiesMigrationSql, (err) => {
        if (err) {
          console.error("[DB] Failed to create companies table:", err.message);
        } else {
          console.log("✅ Companies table created/verified successfully");
        }
      });

      // Create addresses table (idempotent)
      db.exec(addressesMigrationSql, (err) => {
        if (err) {
          console.error("[DB] Failed to create addresses table:", err.message);
        } else {
          console.log("✅ Addresses table created/verified successfully");
        }
      });

      // Add address fields to bordereaux table (idempotent)
      db.exec(bordereauxAddressFieldsMigrationSql, (err) => {
        if (err) {
          console.error("[DB] Failed to add address fields to bordereaux table:", err.message);
        } else {
          console.log("✅ Bordereaux address fields added successfully");
        }
      });

      // Restore description column to payment_items table (idempotent)
      db.exec(restoreDescriptionMigrationSql, (err) => {
        if (err) {
          console.warn("[DB] Description column may already exist:", err.message);
        } else {
          console.log("✅ Payment items description column restored/verified");
        }
      });

  

      db.run("COMMIT", (err) => {
        if (err) {
          console.error("[DB] Commit failed:", err.message);
          db.run("ROLLBACK");
        } else {
          console.log("✅ Database initialized and migrated successfully.");
          
          // Ensure admin user exists
          db.get("SELECT id FROM users WHERE username = 'admin' LIMIT 1", [], (err, row) => {
            if (err) {
              console.error("[DB] Error checking for admin user:", err.message);
            } else if (!row) {
              console.log("[DB] Admin user not found, creating default admin user...");
              db.run(
                "INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)",
                ['admin', 'admin123', 'Administrator', 'admin'],
                function (insertErr) {
                  if (insertErr) {
                    console.error("[DB] Failed to create admin user:", insertErr.message);
                  } else {
                    console.log("✅ Default admin user created successfully");
                  }
                }
              );
            } else {
              console.log("[DB] Admin user already exists");
            }
          });
          // Update transaction_type constraint to allow commission and tva (run after commit)
          if (fs.existsSync(updateTransactionTypeConstraintPath)) {
            const updateTransactionTypeConstraintSql = fs.readFileSync(updateTransactionTypeConstraintPath, "utf8");
            db.exec(updateTransactionTypeConstraintSql, (err) => {
              if (err) {
                console.warn("[DB] Failed to update transaction_type constraint:", err.message);
              } else {
                console.log("✅ Updated transaction_type constraint to allow commission and tva");
              }
            });
          }
          
          // Update transaction_type constraint to allow versement and other (run after commit)
          if (fs.existsSync(addVersementOtherTransactionTypesPath)) {
            const addVersementOtherTransactionTypesSql = fs.readFileSync(addVersementOtherTransactionTypesPath, "utf8");
            db.exec(addVersementOtherTransactionTypesSql, (err) => {
              if (err) {
                console.warn("[DB] Failed to update transaction_type constraint for versement and other:", err.message);
              } else {
                console.log("✅ Updated transaction_type constraint to allow versement and other");
              }
            });
          }

          if (fs.existsSync(normalizeBankingTxStatusPath)) {
            const normalizeBankingTxStatusSql = fs.readFileSync(normalizeBankingTxStatusPath, "utf8");
            db.exec(normalizeBankingTxStatusSql, (err) => {
              if (err) {
                console.warn("[DB] Failed to normalize banking transaction statuses:", err.message);
              } else {
                console.log("✅ Normalized banking_transactions status values");
              }
            });
          }

        }
      });
    });
  } catch (e) {
    console.error("[DB] Failed to load SQL scripts:", e);
  }
}


// Database operations
class DatabaseOperations {
  // Cache for TAX drawer column name detection
  static _taxDrawerColumnName = null;
  // Cache for transaction_type column presence
  static _hasTransactionType = null;

  static getTaxDrawerColumnName() {
    return new Promise((resolve) => {
      if (DatabaseOperations._taxDrawerColumnName) {
        return resolve(DatabaseOperations._taxDrawerColumnName);
      }
      db.all("PRAGMA table_info('TAX')", (err, rows) => {
        if (err || !Array.isArray(rows)) {
          // Default to DrawerName per current schema
          DatabaseOperations._taxDrawerColumnName = "DrawerName";
          return resolve(DatabaseOperations._taxDrawerColumnName);
        }
        const hasDrawerName = rows.some((r) => r.name === "DrawerName");
        const hasDrawer = rows.some((r) => r.name === "Drawer");
        DatabaseOperations._taxDrawerColumnName = hasDrawerName
          ? "DrawerName"
          : hasDrawer
          ? "Drawer"
          : "DrawerName";
        resolve(DatabaseOperations._taxDrawerColumnName);
      });
    });
  }

  // Insert a banking transaction directly with Confirmed status (no matching update)
  static insertConfirmedTransactionDirect(data) {
    return new Promise((resolve, reject) => {
      DatabaseOperations.hasTransactionTypeColumn().then((hasType) => {
        const cols = [
          "id_discount",
          "date",
          "code_agenc",
          "etablissement_paye",
          "nom_titre",
          "numero_cheque",
          "montant",
          "bank",
          "company",
          "operation_type",
        ];
        const vals = [
          data.id_discount,
          data.date,
          data.code_agenc,
          data.etablissement_paye,
          data.nom_titre,
          data.numero_cheque,
          data.montant,
          data.bank,
          data.company,
          data.operation_type,
        ];
        if (hasType) {
          cols.push("transaction_type");
          const inferred =
            (data.transaction_type || "").toString().toLowerCase() ||
            (data.numero_cheque && data.numero_cheque !== "-"
              ? "cheque"
              : "virement");
          vals.push(inferred);
        }
        cols.push("status");
        {
          const raw = data.status;
          const hasExplicit =
            raw !== undefined &&
            raw !== null &&
            String(raw).trim() !== "";
          vals.push(
            hasExplicit ? normalizeInboundBankingStatus(raw) : "confirmed"
          );
        }

        const placeholders = cols.map(() => "?").join(", ");
        const sql = `INSERT INTO banking_transactions (${cols.join(
          ", "
        )}) VALUES (${placeholders})`;
        const stmt = db.prepare(sql);
        stmt.run(...vals, function (err) {
          if (err) {
            reject(err);
          } else {
            if (data && data.skip_tax_creation === true) {
              return resolve({ success: true, id: this.lastID });
            }
            DatabaseOperations.createTaxEntriesForTransaction(this.lastID, data)
              .then(() => resolve({ success: true, id: this.lastID }))
              .catch((taxErr) => {
                console.error("Failed to create TAX entries (confirmed direct):", taxErr);
                resolve({ success: true, id: this.lastID });
              });
          }
        });
      });
    });
  }

  // Detect if banking_transactions has a transaction_type column (cached)
  static hasTransactionTypeColumn() {
    return new Promise((resolve) => {
      if (DatabaseOperations._hasTransactionType !== null) {
        return resolve(DatabaseOperations._hasTransactionType);
      }
      db.all("PRAGMA table_info('banking_transactions')", (err, rows) => {
        if (err || !Array.isArray(rows)) {
          DatabaseOperations._hasTransactionType = false;
          return resolve(false);
        }
        const exists = rows.some((r) => r.name === "transaction_type");
        DatabaseOperations._hasTransactionType = exists;
        resolve(exists);
      });
    });
  }
  // Banking Transactions operations
  static createBankTransaction(data) {
    return new Promise((resolve, reject) => {

      // Check if this is a commission/tva transaction during finalization
      const isFinalization = data.is_finalization === true;
      const isCommission =
        (typeof data.transaction_type === "string" &&
          data.transaction_type.toLowerCase() === "commission") ||
        (typeof data.operation_nature === "string" &&
          data.operation_nature.toLowerCase() === "commission");
      const isTVA =
        (typeof data.transaction_type === "string" &&
          data.transaction_type.toLowerCase() === "tva") ||
        (typeof data.operation_nature === "string" &&
          data.operation_nature.toLowerCase() === "tva");

      // Commission special rule: only from bank side, insert as Confirmed and mirror to entreprise
      if (isFinalization && isCommission) {
        data.source = 'discount_finalization';
        if (data.operation_type !== 'banque') {
          return reject(new Error('La commission ne peut être ajoutée que du côté Banque'));
        }
        // Force skip TAX creation for commission banking transactions
        data.skip_tax_creation = true;

        // Insert Confirmed commission on bank side, then mirror a Confirmed entreprise commission
        return DatabaseOperations.insertConfirmedTransactionDirect(data)
          .then((bankInsertRes) => {
            const mirror = {
              ...data,
              operation_type: 'entreprise',
              // Ensure explicit confirmed status
              status: 'confirmed',
            };
            return DatabaseOperations.insertConfirmedTransactionDirect(mirror)
              .then((entRes) => resolve({ success: true, id: bankInsertRes.id, mirroredId: entRes.id }))
              .catch((mirrorErr) => {
                console.error('Failed to insert mirrored entreprise commission:', mirrorErr);
                // Still resolve bank insert to not block UI, but report mirrored error via console
                resolve({ success: true, id: bankInsertRes.id });
              });
          })
          .catch((err) => reject(err));
      }
      // TVA special rule during commission finalization: only from bank side, insert as Confirmed and mirror to entreprise
      else if (isFinalization && isTVA) {
        data.source = 'discount_finalization';
        if (data.operation_type !== 'banque') {
          return reject(new Error('La TVA ne peut être ajoutée que du côté Banque'));
        }
        // Force skip TAX creation for TVA banking transactions
        data.skip_tax_creation = true;

        return DatabaseOperations.insertConfirmedTransactionDirect(data)
          .then((bankInsertRes) => {
            const mirror = {
              ...data,
              operation_type: 'entreprise',
              status: 'confirmed',
            };
            return DatabaseOperations.insertConfirmedTransactionDirect(mirror)
              .then((entRes) => resolve({ success: true, id: bankInsertRes.id, mirroredId: entRes.id }))
              .catch((mirrorErr) => {
                console.error('Failed to insert mirrored entreprise TVA:', mirrorErr);
                resolve({ success: true, id: bankInsertRes.id });
              });
          })
          .catch((err) => reject(err));
      }
      // If commission/tva WITHOUT finalization flag, only create TAX entries
      else if (isCommission || isTVA) {
        // Link to parent operation if provided; createTaxEntriesForTransaction will handle linking via parent_operation_id
        DatabaseOperations.createTaxEntriesForTransaction(null, data)
          .then(() => resolve({ success: true, taxOnly: true }))
          .catch((taxErr) => {
            console.error(
              "Failed to create TAX entries for Commission/TVA:",
              taxErr
            );
            // Still resolve to avoid blocking UI, since request is to only save in TAX
            resolve({ success: true, taxOnly: true });
          });
        return;
      }

      // Business rule validation: Cheques in a Remise should only be added through DiscountDetailPage
      if (data.id_discount && data.source !== 'discount_detail_page' && data.source !== 'discount_finalization' && data.transaction_type === 'cheque') {
        console.warn("Attempted to link cheque transaction to discount from unauthorized source:", data.source || 'unknown');
        return reject(new Error("Les chèques dans une remise doivent être ajoutés uniquement via la page de détail de remise"));
      }

      // For banque operations, check for matching entreprise transactions
      if (data.operation_type === "banque") {
        // Virement is always confirmed (no matching required)
        const isVirement = typeof data.transaction_type === "string" &&
          data.transaction_type.toLowerCase() === "virement";
        if (isVirement) {
          return this.insertConfirmedTransactionDirect(data)
            .then((result) => {
              return DatabaseOperations.addHistoriqueEntry({
                action: "create",
                table_name: "banking_transactions",
                record_id: result.id,
                new_values: JSON.stringify(data),
                user_id: data.user_id,
              }).then(() => resolve(result));
            })
            .catch((err) => reject(err));
        }

        this.findMatchingEnterpriseTransaction(data)
          .then((match) => {
            if (match) {
              // Match found - insert as Confirmed and update the matched entreprise transaction
              this.insertConfirmedTransaction(data, match.id)
                .then((result) => {
                  // Add changelog entry
                  return DatabaseOperations.addHistoriqueEntry({
                    action: "create",
                    table_name: "banking_transactions",
                    record_id: result.id,
                    new_values: JSON.stringify(data),
                    user_id: data.user_id,
                  }).then(() => resolve(result));
                })
                .catch((err) => reject(err));
            } else {
              // No match found - insert as Unconfirmed
              this.insertUnconfirmedTransaction(data)
                .then((result) => {
                  // Add changelog entry
                  return DatabaseOperations.addHistoriqueEntry({
                    action: "create",
                    table_name: "banking_transactions",
                    record_id: result.id,
                    new_values: JSON.stringify(data),
                    user_id: data.user_id,
                  }).then(() => resolve(result));
                })
                .catch((err) => reject(err));
            }
          })
          .catch((err) => reject(err));
      } else {
        // For entreprise operations, insert as Unconfirmed
        this.insertUnconfirmedTransaction(data)
          .then((result) => {
            // Add changelog entry
            return DatabaseOperations.addHistoriqueEntry({
              action: "create",
              table_name: "banking_transactions",
              record_id: result.id,
              new_values: JSON.stringify(data),
              user_id: data.user_id,
            }).then(() => resolve(result));
          })
          .catch((err) => reject(err));
      }
    });
  }

  static findMatchingEnterpriseTransaction(data) {
    return new Promise((resolve, reject) => {
      DatabaseOperations.hasTransactionTypeColumn().then((hasType) => {
        const query = `SELECT id, status, bank, date, montant, nom_titre${hasType ? ", transaction_type, numero_cheque" : ", numero_cheque"}
                       FROM banking_transactions
                       WHERE operation_type = 'entreprise'
                         AND (status IS NULL OR LOWER(status) != 'confirmed')
                         AND bank = ?
                         AND montant = ?
                         ${hasType ? "AND transaction_type = ?" : ""}
                         AND TRIM(nom_titre) = ?
                         AND TRIM(numero_cheque) = ?`;
        const params = hasType ? 
          [data.bank, data.montant, data.transaction_type, (data.nom_titre || '').trim(), (data.numero_cheque || '').trim()] :
          [data.bank, data.montant, (data.nom_titre || '').trim(), (data.numero_cheque || '').trim()];

        db.all(query, params, (err, rows) => {
          if (err) {
            console.error("Error searching for matching transaction:", err);
            return reject(err);
          }
          if (!rows || rows.length === 0) return resolve(null);

          // If company is provided on the data, prefer same company
          if (data.company && rows.length > 1) {
            const companyMatch = rows.find(
              (r) => (r.company || "").toString() === data.company
            );
            if (companyMatch) {
              resolve(companyMatch);
            } else {
              resolve(rows[0]);
            }
          } else {
            resolve(rows[0]);
          }
        });
      }).catch(reject);
    });
  }

  static insertConfirmedTransaction(data, matchedId) {
    return new Promise((resolve, reject) => {
      // First, update the matched entreprise transaction to Confirmed
      db.run(
        "UPDATE banking_transactions SET status = 'confirmed' WHERE id = ?",
        [matchedId],
        function (err) {
          if (err) {
            reject(err);
          } else {
            // Then insert the new banque transaction as Confirmed
            DatabaseOperations.hasTransactionTypeColumn().then((hasType) => {
      const cols = [
                "id_discount",
                "date",
                "code_agenc",
                "etablissement_paye",
                "nom_titre",
                "numero_cheque",
                "montant",
                "bank",
                "company",
                "operation_type",
              ];
              const vals = [
                data.id_discount,
                data.date,
                data.code_agenc,
                data.etablissement_paye,
                data.nom_titre,
                data.numero_cheque,
                data.montant,
                data.bank,
                data.company,
                data.operation_type,
              ];
              if (hasType) {
                cols.push("transaction_type");
                const inferred =
                  (data.transaction_type || "").toString().toLowerCase() ||
                  (data.numero_cheque && data.numero_cheque !== "-"
                    ? "cheque"
                    : "virement");
                vals.push(inferred);
              }
              cols.push("status");
              {
                const raw = data.status;
                const hasExplicit =
                  raw !== undefined &&
                  raw !== null &&
                  String(raw).trim() !== "";
                vals.push(
                  hasExplicit
                    ? normalizeInboundBankingStatus(raw)
                    : data.id_discount
                      ? "pending"
                      : "confirmed"
                );
              }

              const placeholders = cols.map(() => "?").join(", ");
              const sql = `INSERT INTO banking_transactions (${cols.join(
                ", "
              )}) VALUES (${placeholders})`;
              const stmt = db.prepare(sql);
              stmt.run(...vals, function (err) {
                if (err) {
                  reject(err);
                } else {
                  if (data && data.skip_tax_creation === true) {
                    return resolve({
                      success: true,
                      id: this.lastID,
                      matchedId: matchedId,
                    });
                  }
                  DatabaseOperations.createTaxEntriesForTransaction(this.lastID, data)
                    .then(() =>
                      resolve({ success: true, id: this.lastID, matchedId: matchedId })
                    )
                    .catch((taxErr) => {
                      console.error("Failed to create TAX entries (confirmed):", taxErr);
                      resolve({ success: true, id: this.lastID, matchedId: matchedId });
                    });
                }
              });
            });
          }
        }
      );
    });
  }

  static insertUnconfirmedTransaction(data) {
    return new Promise((resolve, reject) => {
      DatabaseOperations.hasTransactionTypeColumn().then((hasType) => {
        const cols = [
          "id_discount",
          "date",
          "code_agenc",
          "etablissement_paye",
          "nom_titre",
          "numero_cheque",
          "montant",
          "bank",
          "company",
          "operation_type",
        ];
        const vals = [
          data.id_discount,
          data.date,
          data.code_agenc,
          data.etablissement_paye,
          data.nom_titre,
          data.numero_cheque,
          data.montant,
          data.bank,
          data.company,
          data.operation_type,
        ];
        if (hasType) {
          cols.push("transaction_type");
          const inferred =
            (data.transaction_type || "").toString().toLowerCase() ||
            (data.numero_cheque && data.numero_cheque !== "-"
              ? "cheque"
              : "virement");
          vals.push(inferred);
        }
        cols.push("status");
        {
          const defaultStatus =
            String(data.operation_type || "").toLowerCase() === "entreprise"
              ? "pending"
              : "unconfirmed";
          const raw = data.status;
          const hasExplicit =
            raw !== undefined &&
            raw !== null &&
            String(raw).trim() !== "";
          vals.push(
            hasExplicit ? normalizeInboundBankingStatus(raw) : defaultStatus
          );
        }

        const placeholders = cols.map(() => "?").join(", ");
        const sql = `INSERT INTO banking_transactions (${cols.join(
          ", "
        )}) VALUES (${placeholders})`;
        const stmt = db.prepare(sql);
        stmt.run(...vals, function (err) {
          if (err) {
            reject(err);
          } else {
            if (data && data.skip_tax_creation === true) {
              return resolve({ success: true, id: this.lastID });
            }
            DatabaseOperations.createTaxEntriesForTransaction(this.lastID, data)
              .then(() => resolve({ success: true, id: this.lastID }))
              .catch((taxErr) => {
                console.error("Failed to create TAX entries (unconfirmed):", taxErr);
                resolve({ success: true, id: this.lastID });
              });
          }
        });
      });
    });
  }

  // Create TAX entries (Commission, TVA) for a given banking transaction
  static async createTaxEntriesForTransaction(transactionId, data) {
    // Helper to resolve context (cheque number and method type), possibly from parent operation
    const resolveContext = (cb) => {
      const sanitizeCheque = (v) => {
        if (v === undefined || v === null) return "";
        const s = String(v).trim();
        if (s === "" || s === "-" || s.toLowerCase() === "n/a") return "";
        return s;
      };
      let chequeNum = sanitizeCheque(data.numero_cheque);
      let methodType = (data.transaction_type || data.transactionType || "")
        .toString()
        .toLowerCase(); // 'cheque' | 'virement' | others

      if (
        (chequeNum === "" ||
          (methodType !== "cheque" && methodType !== "virement")) &&
        data.parent_operation_id
      ) {
        db.get(
          "SELECT numero_cheque FROM banking_transactions WHERE id = ?",
          [data.parent_operation_id],
          (err, row) => {
            if (!err && row) {
              chequeNum = chequeNum || sanitizeCheque(row.numero_cheque);
              // If methodType is unknown, infer from presence of cheque number
              if (methodType !== "cheque" && methodType !== "virement") {
                methodType = chequeNum ? "cheque" : "virement";
              }
            }
            cb({ chequeNum, methodType });
          }
        );
      } else {
        // If methodType is unknown, infer from presence of cheque number
        if (methodType !== "cheque" && methodType !== "virement") {
          methodType = chequeNum ? "cheque" : "virement";
        }
        cb({ chequeNum, methodType });
      }
    };

    const buildDrawerText = (kind, methodType, chequeNum) => {
      const isCheque =
        methodType === "cheque" || (!!chequeNum && chequeNum !== "");
      if (kind === "Commission") {
        return isCheque && chequeNum
          ? `COMMISSION SUR PAIEMENT CHEQUE N°${chequeNum}`
          : "COMMISSION SUR VIREMENT";
      }
      // kind === 'TVA'
      return isCheque && chequeNum
        ? `TVA COMMISSION SUR PAIEMENT CHEQUE N°${chequeNum}`
        : "TVA COMMISSION SUR VIREMENT";
    };

    // Case 1: Commission/TVA child operation created with a parent_operation_id
    const isCommission =
      (typeof data.transaction_type === "string" &&
        data.transaction_type.toLowerCase() === "commission") ||
      (typeof data.operation_nature === "string" &&
        data.operation_nature.toLowerCase() === "commission");
    const isTVA =
      (typeof data.transaction_type === "string" &&
        data.transaction_type.toLowerCase() === "tva") ||
      (typeof data.operation_nature === "string" &&
        data.operation_nature.toLowerCase() === "tva");

    // Skip creating TAX entries for commission and TVA - they are now handled as separate banking transactions
    if (data.parent_operation_id && (isCommission || isTVA)) {
      return; // Don't create TAX entries for commission/TVA
    }

    // Case 2: Main operation passes commission/tva directly (fallback)
    const commissionAmount = Number(data.commission || data.Commission || 0);
    let tvaAmount = Number(data.tva || data.TVA || data.vat || 0);

    // Skip creating TAX entries for commission and TVA from main operations
    if (commissionAmount > 0 || tvaAmount > 0) {
      return; // Don't create TAX entries for commission/TVA
    }

    // If TVA is not provided but commission is, calculate TVA based on bank's TVA rate
    if (tvaAmount === 0 && commissionAmount > 0 && data.bank) {
      // Fetch bank's TVA rate
      const bankRow = await new Promise((resolve) => {
        db.get(
          `SELECT tva_rate_id FROM banks WHERE code = ?`,
          [data.bank],
          (err, row) => resolve(row)
        );
      });

      if (bankRow && bankRow.tva_rate_id) {
        // Get the actual TVA rate percentage
        const tvaRow = await new Promise((resolve) => {
          db.get(
            `SELECT rate FROM tva_rates WHERE id = ?`,
            [bankRow.tva_rate_id],
            (err, row) => resolve(row)
          );
        });

        if (tvaRow && tvaRow.rate) {
          tvaAmount = commissionAmount * (tvaRow.rate / 100);
        }
      }
    }

    const insertTax = (drawerKind, amount) => {
      return new Promise((res, rej) => {
        if (!amount || isNaN(amount) || amount <= 0) return res();
        resolveContext(({ chequeNum, methodType }) => {
          const drawerText = buildDrawerText(
            drawerKind,
            methodType,
            chequeNum
          );
          const isCheque =
            methodType === "cheque" || (!!chequeNum && chequeNum !== "");
          const chequeField = isCheque ? chequeNum : null;
          DatabaseOperations.getTaxDrawerColumnName().then((drawerCol) => {
            const sql = `INSERT INTO TAX (ID_Transaction, Date, ${drawerCol}, ChequeNumber, Amount)
                         VALUES (?, ?, ?, ?, ?)`;
            const stmt = db.prepare(sql);
            stmt.run(
              transactionId,
              data.date || null,
              drawerText,
              chequeField,
              amount,
              function (err) {
                if (err) return rej(err);
                res();
              }
            );
          });
        });
      });
    };

    // Create tasks for commission and TVA
    const tasks = [];
    tasks.push(insertTax("Commission", commissionAmount));
    tasks.push(insertTax("TVA", tvaAmount));

    await Promise.allSettled(tasks);
  }

  static getBankTransactionsByDiscountId(discountId) {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT bt.*
        FROM banking_transactions bt
        WHERE bt.id_discount = ?
        ORDER BY bt.date DESC
      `,
        [discountId],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve({ success: true, data: rows });
          }
        }
      );
    });
  }

  static deleteBankTransactionsByDiscountId(discountId) {
    return new Promise((resolve, reject) => {
      db.run(
        "DELETE FROM banking_transactions WHERE id_discount = ?",
        [discountId],
        function (err) {
          if (err) {
            reject(err);
          } else {
            resolve({ success: true, deletedCount: this.changes });
          }
        }
      );
    });
  }

  static updateBankTransactionsByDiscountId(discountId, updateData) {
    return new Promise((resolve, reject) => {
      const { bank, company, date } = updateData;
      
      // Build the SET clause dynamically based on what's being updated
      const sets = [];
      const params = [];
      
      if (bank !== undefined) {
        sets.push("bank = ?");
        params.push(bank);
      }
      
      if (company !== undefined) {
        sets.push("company = ?");
        params.push(company);
      }
      
      if (date !== undefined) {
        sets.push("date = ?");
        params.push(date);
      }
      
      if (sets.length === 0) {
        // Nothing to update
        resolve({ success: true, updatedCount: 0 });
        return;
      }
      
      // Add updated_at timestamp and discountId to params
      sets.push("updated_at = datetime('now')");
      params.push(discountId);
      
      const sql = `UPDATE banking_transactions SET ${sets.join(', ')} WHERE id_discount = ?`;
      
      db.run(sql, params, function (err) {
        if (err) {
          console.error("Error updating banking transactions for discount:", err);
          reject(err);
        } else {
          console.log(`Updated ${this.changes} banking transactions for discount ${discountId}`);
          resolve({ 
            success: true, 
            updatedCount: this.changes,
            updatedFields: { bank, company, date }
          });
        }
      });
    });
  }

  // TAX queries
  static getTaxByTransactionId(transactionId) {
    return new Promise((resolve, reject) => {
      if (!transactionId) return resolve({ success: true, data: [] });
      DatabaseOperations.getTaxDrawerColumnName().then((drawerCol) => {
        const sql = `
          SELECT ID, ID_Transaction, Date, ${drawerCol} as DrawerName, ChequeNumber, Amount
          FROM TAX
          WHERE ID_Transaction = ?
          ORDER BY Date ASC, ID ASC
        `;
        db.all(sql, [transactionId], (err, rows) => {
          if (err) return reject(err);
          resolve({ success: true, data: rows || [] });
        });
      });
    });
  }

  // TVA rates operations
  static getAllTvaRates() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT id, rate, label, is_default, created_at, updated_at FROM tva_rates ORDER BY rate ASC`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  static getDefaultTvaRate() {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT id, rate, label, is_default FROM tva_rates WHERE is_default = 1 LIMIT 1`,
        [],
        (err, row) => {
          if (err) reject(err);
          else resolve(row || null);
        }
      );
    });
  }

  static createTvaRate({ rate, label, is_default }) {
    return new Promise((resolve, reject) => {
      const r = Number(rate);
      if (isNaN(r) || r <= 0) return reject(new Error("Invalid TVA rate"));

      const insert = () => {
        db.run(
          `INSERT INTO tva_rates (rate, label, is_default, created_at, updated_at) VALUES (?, ?, COALESCE(?, 0), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [r, label || null, is_default ? 1 : 0],
          function (err) {
            if (err) reject(err);
            else resolve({ id: this.lastID, rate: r, label: label || null, is_default: is_default ? 1 : 0 });
          }
        );
      };

      if (is_default) {
        db.run(`UPDATE tva_rates SET is_default = 0`, [], (err) => {
          if (err) reject(err);
          else insert();
        });
      } else {
        insert();
      }
    });
  }

  static deleteTvaRate(id) {
    return new Promise((resolve, reject) => {
      db.run(`DELETE FROM tva_rates WHERE id = ?`, [id], function (err) {
        if (err) reject(err);
        else resolve({ deletedRows: this.changes });
      });
    });
  }

  static setDefaultTvaRate(id) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run(`UPDATE tva_rates SET is_default = 0`, [], (err1) => {
          if (err1) return reject(err1);
          db.run(
            `UPDATE tva_rates SET is_default = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [id],
            function (err2) {
              if (err2) reject(err2);
              else resolve({ success: true });
            }
          );
        });
      });
    });
  }

  static getAllBankTransactions(bankCode, operationType) {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT * FROM banking_transactions 
        WHERE bank = ? AND operation_type = ?
        ORDER BY date DESC
      `,
        [bankCode, operationType],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  }

  static getBankTransactionsByDateAndType(
    bankCode,
    operationType,
    startDate,
    endDate
  ) {
    return new Promise((resolve, reject) => {
      const finalType = operationType || "entreprise";
      const sql = `
        SELECT id, date, nom_titre, numero_cheque, montant, bank, operation_type
        FROM banking_transactions
        WHERE bank = ? AND operation_type = ?
          AND (
            (instr(date, '-') > 0 AND date BETWEEN ? AND ?)
            OR
            (instr(date, '/') > 0 AND (
              (substr(date, 7, 4) || '-' || substr(date, 4, 2) || '-' || substr(date, 1, 2)) BETWEEN ? AND ?
            ))
          )
        ORDER BY 
          CASE WHEN instr(date, '-') > 0 THEN date ELSE (substr(date, 7, 4) || '-' || substr(date, 4, 2) || '-' || substr(date, 1, 2)) END ASC,
          id ASC
      `;
      const params = [
        bankCode,
        finalType,
        startDate,
        endDate,
        startDate,
        endDate,
      ];
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  static getBankOpeningBalance(bankCode, operationType, startDate) {
    return new Promise((resolve, reject) => {
      const finalType = operationType || "entreprise";
      const sql = `
        SELECT COALESCE(SUM(montant), 0) AS balance
        FROM banking_transactions
        WHERE bank = ? AND operation_type = ?
          AND (
            (instr(date, '-') > 0 AND date < ?)
            OR
            (instr(date, '/') > 0 AND (
              (substr(date, 7, 4) || '-' || substr(date, 4, 2) || '-' || substr(date, 1, 2)) < ?
            ))
          )
      `;
      const params = [bankCode, finalType, startDate, startDate];
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row && typeof row.balance === 'number' ? row.balance : 0);
      });
    });
  }

  // Get banking transactions by transaction type (cheque/virement) with optional date filter
  static getBankTransactionsByType(types = ['cheque', 'virement'], bordereauCreationDate = null) {
    return new Promise((resolve, reject) => {
      const placeholders = types.map(() => '?').join(',');
      
      let dateFilter = '';
      let params = ['cheque', 'virement', ...types, ...types];
      
      // Add date filter if bordereau creation date is provided
      if (bordereauCreationDate) {
        dateFilter = `AND (
          (instr(bt.date, '-') > 0 AND bt.date = ?)
          OR
          (instr(bt.date, '/') > 0 AND (substr(bt.date, 7, 4) || '-' || substr(bt.date, 4, 2) || '-' || substr(bt.date, 1, 2)) = ?)
          OR
          (instr(bt.date, '-') = 0 AND instr(bt.date, '/') = 0 AND bt.date = ?)
        )`;
        // Add the date parameter three times for the three date format conditions
        params.push(bordereauCreationDate, bordereauCreationDate, bordereauCreationDate);
      }
      
      const sql = `
        SELECT bt.*, 
               CASE 
                 WHEN bt.numero_cheque IS NOT NULL AND bt.numero_cheque != '' AND bt.numero_cheque != '-' 
                 THEN 'cheque' 
                 ELSE 'virement' 
               END as transaction_type
        FROM banking_transactions bt
        WHERE (
          (bt.numero_cheque IS NOT NULL AND bt.numero_cheque != '' AND bt.numero_cheque != '-' AND ? IN (${placeholders}))
          OR 
          (bt.numero_cheque IS NULL OR bt.numero_cheque = '' OR bt.numero_cheque = '-') AND ? IN (${placeholders})
        )
        ${dateFilter}
        ORDER BY bt.date DESC, bt.created_at DESC
      `;
      
      db.all(sql, params, (err, rows) => {
        if (err) {
          console.error("Error in getBankTransactionsByType:", err);
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  static async updateBankTransaction(id, data) {
    // Get the current transaction data for changelog
    const currentData = await new Promise((resolve, reject) => {
      db.get(
        "SELECT * FROM banking_transactions WHERE id = ?",
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
    const shouldSetStatus =
      Object.prototype.hasOwnProperty.call(data, "status") &&
      data.status !== null &&
      String(data.status).trim() !== "";
    const resolvedStatus = shouldSetStatus
      ? normalizeInboundBankingStatus(data.status)
      : undefined;

    return new Promise((resolve, reject) => {
      DatabaseOperations.hasTransactionTypeColumn()
        .then((hasType) => {
          const sets = [];
          const params = [];
          
          // Only update fields that are provided in the data
          if (data.date !== undefined) {
            sets.push("date = ?");
            params.push(data.date);
          }
          if (data.code_agenc !== undefined) {
            sets.push("code_agenc = ?");
            params.push(data.code_agenc);
          }
          if (data.etablissement_paye !== undefined) {
            sets.push("etablissement_paye = ?");
            params.push(data.etablissement_paye);
          }
          if (data.nom_titre !== undefined) {
            sets.push("nom_titre = ?");
            params.push(data.nom_titre);
          }
          if (data.numero_cheque !== undefined) {
            sets.push("numero_cheque = ?");
            params.push(data.numero_cheque);
          }
          if (data.montant !== undefined) {
            sets.push("montant = ?");
            params.push(data.montant);
          }
          if (data.bank !== undefined) {
            sets.push("bank = ?");
            params.push(data.bank);
          }
          if (data.operation_type !== undefined) {
            sets.push("operation_type = ?");
            params.push(data.operation_type);
          }
          if (data.company !== undefined) {
            sets.push("company = ?");
            params.push(data.company);
          }
          if (hasType && typeof data.transaction_type === "string") {
            sets.push("transaction_type = ?");
            const inferred =
              (data.transaction_type || "").toString().toLowerCase() ||
              (data.numero_cheque && data.numero_cheque !== "-"
                ? "cheque"
                : "virement");
            params.push(inferred);
          }
          if (resolvedStatus !== undefined) {
            sets.push("status = ?");
            params.push(resolvedStatus);
          }
          sets.push("updated_at = CURRENT_TIMESTAMP");
          params.push(id);

          const sql = `UPDATE banking_transactions SET ${sets.join(
            ", "
          )} WHERE id = ?`;
          const logPayload = { ...data };
          if (!shouldSetStatus) {
            delete logPayload.status;
          }
          if (shouldSetStatus) {
            logPayload.status = resolvedStatus;
          }
          db.run(sql, params, async function (err) {
            if (err) return reject(err);
            try {
              await DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "banking_transactions",
                record_id: id,
                old_values: JSON.stringify(currentData),
                new_values: JSON.stringify(logPayload),
                user_id: data.user_id,
              });
            } catch (e) {}
            resolve({ success: true, id });
          });
        })
        .catch(reject);
    });
  }

  static async validateBankOperation(bankTransactionData, allowConfirmed = false) {
    return new Promise((resolve, reject) => {
      // First, find any entreprise operation with same transaction type that hasn't been confirmed
      const initialQuery = `
        SELECT * FROM banking_transactions 
        WHERE operation_type = 'entreprise' 
        AND transaction_type = ?
        ${allowConfirmed ? '' : 'AND (status != \'confirmed\' OR status IS NULL)'}
        AND (
          transaction_type != 'cheque' OR
          status != 'impayé'
        )
      `;
      
      const initialParams = [
        bankTransactionData.transaction_type
      ];


      db.get(initialQuery, initialParams, (err, row) => {
        if (err) {
          console.error('Initial validation query error:', err); // Debug log
          reject(err);
          return;
        }

        if (!row) {
          console.log('No entreprise operation found with matching transaction type'); // Debug log
          resolve(null); // No match found
          return;
        }

        // Now verify the exact match on the three key fields (with whitespace trimming)
        const exactMatchQuery = `
          SELECT * FROM banking_transactions 
          WHERE operation_type = 'entreprise' 
          AND transaction_type = ?
          AND TRIM(nom_titre) = ?
          AND TRIM(numero_cheque) = ?
          AND montant = ?
          ${allowConfirmed ? '' : 'AND (status != \'confirmed\' OR status IS NULL)'}
          AND (
            transaction_type != 'cheque' OR
            status != 'impayé'
          )
        `;
        
        const exactMatchParams = [
          bankTransactionData.transaction_type,
          (bankTransactionData.nom_titre || '').trim(),
          (bankTransactionData.numero_cheque || '').trim(),
          parseFloat(bankTransactionData.montant)
        ];

        console.log('Exact match validation query:', exactMatchQuery, exactMatchParams); // Debug log

        db.get(exactMatchQuery, exactMatchParams, (err2, exactRow) => {
          if (err2) {
            console.error('Exact match validation query error:', err2); // Debug log
            reject(err2);
            return;
          }

          console.log('Exact match validation result:', exactRow); // Debug log
          resolve(exactRow);
        });
      });
    });
  }

  static async validateBankOperationReverse(entrepriseTransactionData) {
    return new Promise((resolve, reject) => {
      // First, find any bank operation with same transaction type that hasn't been confirmed
      const initialQuery = `
        SELECT * FROM banking_transactions 
        WHERE operation_type = 'banque' 
        AND transaction_type = ?
        AND (status != 'confirmed' OR status IS NULL)
        AND (
          transaction_type != 'cheque' OR
          status != 'impayé'
        )
      `;
      
      const initialParams = [
        entrepriseTransactionData.transaction_type
      ];


      db.get(initialQuery, initialParams, (err, row) => {
        if (err) {
          console.error('Reverse initial validation query error:', err); // Debug log
          reject(err);
          return;
        }

        if (!row) {
          console.log('No bank operation found with matching transaction type'); // Debug log
          resolve(null); // No match found
          return;
        }

        // Now verify the exact match on the three key fields (with whitespace trimming)
        const exactMatchQuery = `
          SELECT * FROM banking_transactions 
          WHERE operation_type = 'banque' 
          AND transaction_type = ?
          AND TRIM(nom_titre) = ?
          AND TRIM(numero_cheque) = ?
          AND montant = ?
          AND (status != 'confirmed' OR status IS NULL)
          AND (
            transaction_type != 'cheque' OR
            status != 'impayé'
          )
        `;
        
        const exactMatchParams = [
          entrepriseTransactionData.transaction_type,
          (entrepriseTransactionData.nom_titre || '').trim(),
          (entrepriseTransactionData.numero_cheque || '').trim(),
          parseFloat(entrepriseTransactionData.montant)
        ];

        console.log('Reverse exact match validation query:', exactMatchQuery, exactMatchParams); // Debug log

        db.get(exactMatchQuery, exactMatchParams, (err2, exactRow) => {
          if (err2) {
            console.error('Reverse exact match validation query error:', err2); // Debug log
            reject(err2);
            return;
          }

          resolve(exactRow);
        });
      });
    });
  }

    // Delete a single banking transaction and any related TAX (Commission/TVA) records
    static deleteBankTransaction(id) {
      return new Promise((resolve, reject) => {
        if (!id && id !== 0) return resolve({ success: false, error: 'Missing id' });

        db.serialize(() => {
          db.run('BEGIN TRANSACTION');

          // Fetch current transaction for historique entry
          db.get("SELECT * FROM banking_transactions WHERE id = ?", [id], (err, currentRow) => {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }

            // Delete TAX rows that reference this transaction (Commission / TVA entries)
            db.run("DELETE FROM TAX WHERE ID_Transaction = ?", [id], function (taxErr) {
              if (taxErr) {
                db.run('ROLLBACK');
                return reject(taxErr);
              }

              // Finally delete the banking transaction itself
              db.run("DELETE FROM banking_transactions WHERE id = ?", [id], function (btErr) {
                if (btErr) {
                  db.run('ROLLBACK');
                  return reject(btErr);
                }

                const deletedCount = this.changes;

                db.run('COMMIT', async (commitErr) => {
                  if (commitErr) {
                    db.run('ROLLBACK');
                    return reject(commitErr);
                  }

                  // Record historique entry for deletion if we had the original row
                  try {
                    if (currentRow) {
                      await DatabaseOperations.addHistoriqueEntry({
                        action: 'delete',
                        table_name: 'banking_transactions',
                        record_id: id,
                        old_values: JSON.stringify(currentRow),
                        user_id: currentRow.user_id || null,
                      });
                    }
                  } catch (histErr) {
                    // Non-fatal: log and continue
                    console.error('Failed to add historique entry for deleteBankTransaction:', histErr);
                  }

                  resolve({ success: true, deletedRows: deletedCount });
                });
              });
            });
          });
        });
      });
    }
  // Bank operations
  static getAllBanks() {
    return new Promise((resolve, reject) => {
      db.all("SELECT * FROM banks ORDER BY name ASC", (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  static getBankById(id) {
    return new Promise((resolve, reject) => {
      db.get("SELECT * FROM banks WHERE id = ?", [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  static getBankByCode(code) {
    return new Promise((resolve, reject) => {
      db.get("SELECT * FROM banks WHERE code = ?", [code], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve({ success: true, data: row });
        }
      });
    });
  }

  static createBank(bankData) {
    return new Promise((resolve, reject) => {
      const {
        name,
        code,
        address,
        phone,
        email,
        contact_person,
        swift_code,
        iban_prefix,
        cheque_commission,
        cheque_commission_vat,
        unpaid_cheque_commission,
        unpaid_cheque_commission_vat,
        transfer_commission,
        transfer_commission_vat,
        tva_rate_id,
        user_id,
      } = bankData;

      db.run(
        `INSERT INTO banks (
          name, code, address, phone, email, contact_person, swift_code, iban_prefix,
          cheque_commission, cheque_commission_vat, unpaid_cheque_commission, unpaid_cheque_commission_vat,
          transfer_commission, transfer_commission_vat, tva_rate_id, user_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [
          name,
          code,
          address,
          phone,
          email,
          contact_person,
          swift_code,
          iban_prefix,
          cheque_commission || 0,
          cheque_commission_vat || 0,
          unpaid_cheque_commission || 0,
          unpaid_cheque_commission_vat || 0,
          transfer_commission || 0,
          transfer_commission_vat || 0,
          tva_rate_id || null,
          user_id,
        ],
        function (err) {
          if (err) {
            reject(err);
          } else {
            // Add changelog entry
            DatabaseOperations.addHistoriqueEntry({
              action: "create",
              table_name: "banks",
              record_id: this.lastID,
              new_values: JSON.stringify(bankData),
              user_id: user_id,
            }).catch(console.error);

            resolve({ id: this.lastID, ...bankData });
          }
        }
      );
    });
  }

  static updateBank(id, userId, bankData) {
    return new Promise((resolve, reject) => {
      const {
        name,
        code,
        address,
        phone,
        email,
        contact_person,
        swift_code,
        iban_prefix,
        cheque_commission,
        cheque_commission_vat,
        unpaid_cheque_commission,
        unpaid_cheque_commission_vat,
        transfer_commission,
        transfer_commission_vat,
        tva_rate_id,
      } = bankData;

      // First, get the current bank data
      db.get("SELECT * FROM banks WHERE id = ?", [id], (err, currentBank) => {
        if (err) {
          reject(err);
          return;
        }

        if (!currentBank) {
          reject(new Error("Aucune banque trouvée avec cet ID"));
          return;
        }
        
        // Use COALESCE to prevent NULL values for name and code
        db.run(
          `UPDATE banks SET 
            name = COALESCE(?, name), 
            code = COALESCE(?, code), 
            address = ?, 
            phone = ?, 
            email = ?, 
            contact_person = ?, 
            swift_code = ?, 
            iban_prefix = ?, 
            cheque_commission = ?, 
            cheque_commission_vat = ?,
            unpaid_cheque_commission = ?, 
            unpaid_cheque_commission_vat = ?, 
            transfer_commission = ?, 
            transfer_commission_vat = ?, 
            tva_rate_id = ?, 
            updated_at = datetime('now')
          WHERE id = ?`,
          [
            name || null,
            code || null,
            address,
            phone,
            email,
            contact_person,
            swift_code,
            iban_prefix,
            cheque_commission,
            cheque_commission_vat,
            unpaid_cheque_commission,
            unpaid_cheque_commission_vat,
            transfer_commission,
            transfer_commission_vat,
            tva_rate_id,
            id,
          ],
          function (err) {
            if (err) {
              reject(err);
              return;
            }
            if (this.changes === 0) {
              reject(new Error("Échec de la mise à jour de la banque"));
              return;
            }
            
            // Get the updated bank data
            db.get("SELECT * FROM banks WHERE id = ?", [id], (err, updatedBank) => {
              if (err) {
                console.error("Error fetching updated bank:", err);
                resolve({ id, ...bankData });
                return;
              }
              
              // Add changelog entry
              DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "banks",
                record_id: id,
                old_values: JSON.stringify(currentBank),
                new_values: JSON.stringify(updatedBank),
                user_id: userId,
              }).catch(console.error);
              
              resolve(updatedBank);
            });
          }
        );
      });
    });
  }

  static deleteBank(id, userId) {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM banks WHERE id = ?", [id], function (err) {
        if (err) {
          reject(err);
        } else {
          // Add changelog entry
          DatabaseOperations.addHistoriqueEntry({
            action: "delete",
            table_name: "banks",
            record_id: id,
            user_id: userId,
          }).catch(console.error);

          resolve({ deletedRows: this.changes });
        }
      });
    });
  }

  // User operations
  static getUserByCredentials(username, password) {
    return new Promise((resolve, reject) => {
      db.get(
        "SELECT id, username, name, role FROM users WHERE username = ? AND password = ?",
        [username, password],
        (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row);
          }
        }
      );
    });
  }

  static async getAllUsers() {
    try {
      const rows = await new Promise((resolve, reject) => {
        db.all(
          `SELECT id, username, name, role, 
                  strftime('%Y-%m-%d %H:%M:%S', created_at) as created_at,
                  strftime('%Y-%m-%d %H:%M:%S', updated_at) as updated_at 
           FROM users 
           ORDER BY username`,
          (err, rows) => {
            if (err) {
              console.error('Database error in getAllUsers:', err);
              reject(err);
            } else {
              console.log(`Found ${rows?.length || 0} users`);
              resolve(rows || []);
            }
          }
        );
      });
      return rows;
    } catch (error) {
      console.error('Error in getAllUsers:', error);
      throw error;
    }
  }

  static createUser(userData) {
    return new Promise((resolve, reject) => {
      const { username, password, name, role } = userData;
      db.run(
        "INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)",
        [username, password, name, role],
        function (err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, ...userData });
          }
        }
      );
    });
  }

  static updateUser(userId, userData) {
    return new Promise((resolve, reject) => {
      const { username, name, role, password } = userData;
      
      // Build the query dynamically based on whether password is being updated
      let query, params;
      if (password) {
        query = "UPDATE users SET username = ?, name = ?, role = ?, password = ? WHERE id = ?";
        params = [username, name, role, password, userId];
      } else {
        query = "UPDATE users SET username = ?, name = ?, role = ? WHERE id = ?";
        params = [username, name, role, userId];
      }

      db.run(query, params, function (err) {
        if (err) {
          reject(err);
        } else {
          // Return the updated user data
          resolve({ id: userId, ...userData });
        }
      });
    });
  }

  static deleteUser(userId) {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM users WHERE id = ?", [userId], function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ success: true, deletedId: userId, changes: this.changes });
        }
      });
    });
  }

  // Bordereaux operations (updated)
  static getAllBordereaux() {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT b.*, u.name as user_name,
               (SELECT COUNT(*) FROM payment_items WHERE bordereau_id = b.id) as items_count
        FROM bordereaux b 
        LEFT JOIN users u ON b.user_id = u.id 
        ORDER BY b.created_at DESC
      `,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  static getBordereauById(id) {
    return new Promise((resolve, reject) => {
      db.get(
        `
        SELECT b.*, u.name as user_name
        FROM bordereaux b 
        LEFT JOIN users u ON b.user_id = u.id 
        WHERE b.id = ?
      `,
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  static createBordereau(bordereauData) {
    return new Promise((resolve, reject) => {
      const { address_id, destination_id, company_id, user_id, date_envoi, company_name, date_creation } =
        bordereauData;
      const number = `BDR-${Date.now()}`; // Generate a unique number
      
      // Get address and destination descriptions from IDs
      const getAddressInfo = (id) => {
        if (!id) return Promise.resolve(null);
        return new Promise((resolve, reject) => {
          db.get("SELECT description FROM addresses WHERE id = ?", [id], (err, row) => {
            if (err) reject(err);
            else resolve(row ? row.description : null);
          });
        });
      };

      // Resolve address and destination descriptions
      Promise.all([
        getAddressInfo(address_id),
        getAddressInfo(destination_id)
      ]).then(([addressDesc, destinationDesc]) => {
        // Step 1: insert with temporary name, then update with id/year format
        db.run(
          `INSERT INTO bordereaux (name, number, address, address_id, user_id, date_envoi, destination, destination_id, company_id, company_name, date_creation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
          [
            "temp",
            number,
            addressDesc,
            address_id,
            user_id,
            date_envoi,
            destinationDesc,
            destination_id,
            company_id,
            company_name || null,
            (date_creation || new Date().toISOString().slice(0, 10)),
          ],
          function (err) {
            if (err) {
              reject(err);
              return;
            }

            const insertedId = this.lastID;
            const year = new Date().getFullYear();
            const computedName = `${insertedId}/${year}`;
            db.run(
              `UPDATE bordereaux SET name = ? WHERE id = ?`,
              [computedName, insertedId],
              (updErr) => {
                if (updErr) {
                  reject(updErr);
                  return;
                }

                // Add changelog entry after successful creation
                DatabaseOperations.addHistoriqueEntry({
                  action: "create",
                  table_name: "bordereaux",
                  record_id: insertedId,
                  new_values: JSON.stringify(bordereauData),
                  user_id: user_id
                }).then(() => {
                  resolve({ success: true, data: { id: insertedId, name: computedName, number } });
                }).catch((changelogErr) => {
                  console.warn("Failed to add changelog entry:", changelogErr);
                  resolve({ success: true, data: { id: insertedId, name: computedName, number } });
                });
              }
            );
          }
        );
      }).catch((err) => {
        reject(err);
      });
    });
  }

  static updateBordereau(id, userId, bordereauData) {
    return new Promise((resolve, reject) => {
      const { address_id, destination_id, company_id, date_envoi, company_name, date_creation } = bordereauData;
      
      // Get address and destination descriptions from IDs
      const getAddressInfo = (id) => {
        if (!id) return Promise.resolve(null);
        return new Promise((resolve, reject) => {
          db.get("SELECT description FROM addresses WHERE id = ?", [id], (err, row) => {
            if (err) reject(err);
            else resolve(row ? row.description : null);
          });
        });
      };

      // Resolve address and destination descriptions
      Promise.all([
        getAddressInfo(address_id),
        getAddressInfo(destination_id)
      ]).then(([addressDesc, destinationDesc]) => {
        db.run(
          `UPDATE bordereaux SET 
            address = ?, address_id = ?, date_envoi = ?, 
            destination = ?, destination_id = ?, company_id = ?,
            company_name = ?, date_creation = COALESCE(?, date_creation), 
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [
            addressDesc,
            address_id,
            date_envoi,
            destinationDesc,
            destination_id,
            company_id,
            company_name || null,
            date_creation || null,
            id
          ],
          function (err) {
            if (err) reject(err);
            else {
              DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "bordereaux",
                record_id: id,
                new_values: JSON.stringify({ ...bordereauData }),
                user_id: userId,
              });

              // Fetch the updated row with user name
              db.get(
                `
                SELECT b.*, u.name as user_name, datetime(b.created_at) as created_at
                FROM bordereaux b
                LEFT JOIN users u ON b.user_id = u.id
                WHERE b.id = ?
              `,
                [id],
                (err2, row) => {
                  if (err2) reject(err2);
                  else resolve({ ...row });
                }
              );
            }
          }
        );
      }).catch((err) => {
        reject(err);
      });
    });
  }

  static deleteBordereau(id, userId) {
    return new Promise((resolve, reject) => {
      // Get current data for history before deleting
      this.getBordereauById(id).then((bordereau) => {
        if (!bordereau) {
          reject(new Error("Bordereau non trouvé"));
          return;
        }

        // Note: Due to ON DELETE CASCADE constraints, this will automatically delete:
        // - All payment_items with bordereau_id = id
        // - All discount_items with bordereau_id = id
        db.run("DELETE FROM bordereaux WHERE id = ?", [id], function (err) {
          if (err) reject(err);
          else {
            DatabaseOperations.addHistoriqueEntry({
              action: "delete",
              table_name: "bordereaux",
              record_id: id,
              old_values: JSON.stringify(bordereau),
              user_id: userId,
            }).catch(console.error);
            resolve({ deletedRows: this.changes });
          }
        });
      });
    });
  }

  // Payment Items operations
  static getAllPaymentItems() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT 
          pi.*,
          b.name as bordereau_name,
          b.number as bordereau_number,
          b.date_creation as bordereau_date_creation
         FROM payment_items pi
         INNER JOIN bordereaux b ON pi.bordereau_id = b.id
         ORDER BY pi.created_at DESC`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  static getPaymentItemsByBordereauId(bordereauId) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT * FROM payment_items WHERE bordereau_id = ? ORDER BY created_at ASC`,
        [bordereauId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }


  static createPaymentItem(paymentItemData, user_id) {
    return new Promise((resolve, reject) => {
      const {
        bordereau_id,
        nomTitre,
        montant,
        numeroCheque,
        numeroFacture,
        client,
        description = "",
      } = paymentItemData;
      db.run(
        `INSERT INTO payment_items (bordereau_id, nomTitre, montant, numeroCheque, numeroFacture, client, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          bordereau_id,
          nomTitre,
          montant || 0, // Default to 0 if montant is null/undefined
          numeroCheque,
          numeroFacture,
          client,
          description,
        ],
        function (err) {
          if (err) reject(err);
          else {
            db.get(
              "SELECT * FROM payment_items WHERE id = ?",
              [this.lastID],
              (err2, row) => {
                if (err2) reject(err2);
                else {
                  // Add changelog entry
                  DatabaseOperations.addHistoriqueEntry({
                    action: "create",
                    table_name: "payment_items",
                    record_id: row.id,
                    new_values: JSON.stringify(row),
                    user_id: user_id,
                  }).catch(console.error);
                  
                  resolve({ ...row });
                }
              }
            );
          }
        }
      );
    });
  }

  static updatePaymentItem(id, paymentItemData, user_id) {
    return new Promise((resolve, reject) => {
      // First get the current data for historique
      db.get("SELECT * FROM payment_items WHERE id = ?", [id], (err, currentRow) => {
        if (err) return reject(err);
        if (!currentRow) return reject(new Error("Payment item not found"));

        const {
          bordereau_id,
          nomTitre,
          montant,
          numeroCheque,
          numeroFacture,
          client,
          description = "",
        } = paymentItemData;

        db.run(
          `UPDATE payment_items SET 
            bordereau_id = ?, nomTitre = ?, montant = ?,
            numeroCheque = ?,
            numeroFacture = ?, client = ?, description = ?, updated_at = CURRENT_TIMESTAMP 
          WHERE id = ?`,
          [
            bordereau_id,
            nomTitre,
            montant,
            numeroCheque,
            numeroFacture,
            client,
            description,
            id,
          ],
          function (err) {
            if (err) reject(err);
            else {
              // Add changelog entry
              DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "payment_items",
                record_id: id,
                old_values: JSON.stringify(currentRow),
                new_values: JSON.stringify({ ...paymentItemData, id }),
                user_id: user_id,
              }).catch(console.error);
              
              resolve({ id, ...paymentItemData });
            }
          }
        );
      });
    });
  }

  static deletePaymentItem(id, user_id) {
    return new Promise((resolve, reject) => {
      // First get the current data for historique
      db.get("SELECT * FROM payment_items WHERE id = ?", [id], (err, currentRow) => {
        if (err) return reject(err);
        if (!currentRow) return reject(new Error("Payment item not found"));

        db.serialize(() => {
          db.run("BEGIN TRANSACTION");
          
          // Delete the payment item
          db.run("DELETE FROM payment_items WHERE id = ?", [id], function (err) {
            if (err) {
              db.run("ROLLBACK");
              return reject(err);
            }
            
            // Add changelog entry
            DatabaseOperations.addHistoriqueEntry({
              action: "delete",
              table_name: "payment_items",
              record_id: id,
              old_values: JSON.stringify(currentRow),
              user_id: user_id,
            }).catch(console.error);
            
            db.run("COMMIT", (err) => {
              if (err) {
                db.run("ROLLBACK");
                return reject(err);
              }
              resolve({ deletedRows: this.changes });
            });
          });
        });
      });
    });
  }

  // Clean up orphaned payment items (those without valid bordereaux)
  static cleanupOrphanedPaymentItems() {
    return new Promise((resolve, reject) => {
      db.run(
        `
        DELETE FROM payment_items 
        WHERE bordereau_id NOT IN (SELECT id FROM bordereaux)
      `,
        [],
        function (err) {
          if (err) reject(err);
          else resolve({ deletedRows: this.changes });
        }
      );
    });
  }

  // Historique operations
  static getAllHistorique(search = "", limit = 20, offset = 0) {
    return new Promise((resolve, reject) => {
      const searchTerm = `%${search}%`;

      // First get the total count for pagination
      db.get(
        `SELECT COUNT(*) as total FROM historique 
         WHERE (old_values LIKE ? OR new_values LIKE ?)
         OR record_id IN (
           SELECT id FROM banking_transactions 
           WHERE nom_titre LIKE ? OR numero_cheque LIKE ? OR bank LIKE ?
         )
         OR record_id IN (
           SELECT id FROM bordereaux 
           WHERE name LIKE ? OR number LIKE ? OR company_name LIKE ?
         )
         OR record_id IN (
           SELECT id FROM discounts
           WHERE name LIKE ? OR company LIKE ? OR bank LIKE ?
         )
         OR record_id IN (
           SELECT id FROM payment_items
           WHERE nomTitre LIKE ? OR numeroCheque LIKE ? OR client LIKE ?
         )`,
        [
          searchTerm,
          searchTerm, // For old_values and new_values
          searchTerm,
          searchTerm,
          searchTerm, // For banking_transactions
          searchTerm,
          searchTerm,
          searchTerm, // For bordereaux
          searchTerm,
          searchTerm,
          searchTerm, // For discounts
          searchTerm,
          searchTerm,
          searchTerm, // For payment_items
        ],
        (countErr, countResult) => {
          if (countErr) {
            reject(countErr);
            return;
          }

          // Then get the paginated results with all history records
          db.all(
            `
            SELECT 
              h.*, 
              u.name as user_name,
              bt.nom_titre,
              bt.numero_cheque,
              bt.montant,
              bt.bank,
              bt.operation_type,
              bt.date as transaction_date,
              b.name as bordereau_name,
              b.number as bordereau_number,
              d.name as discount_name,
              d.company as discount_company,
              d.bank as discount_bank,
              pi.nomTitre,
              pi.numeroCheque as pi_numeroCheque,
              pi.montant as pi_montant,
              pi.client
            FROM historique h
            LEFT JOIN users u ON h.user_id = u.id
            LEFT JOIN banking_transactions bt ON h.record_id = bt.id AND h.table_name = 'banking_transactions'
            LEFT JOIN bordereaux b ON h.record_id = b.id AND h.table_name = 'bordereaux'
            LEFT JOIN discounts d ON h.record_id = d.id AND h.table_name = 'discounts'
            LEFT JOIN payment_items pi ON h.record_id = pi.id AND h.table_name = 'payment_items'
            WHERE (h.old_values LIKE ? OR h.new_values LIKE ?)
               OR h.record_id IN (
                 SELECT id FROM banking_transactions 
                 WHERE nom_titre LIKE ? OR numero_cheque LIKE ? OR bank LIKE ?
               )
               OR h.record_id IN (
                 SELECT id FROM bordereaux 
                 WHERE name LIKE ? OR number LIKE ? OR company_name LIKE ?
               )
               OR h.record_id IN (
                 SELECT id FROM discounts
                 WHERE name LIKE ? OR company LIKE ? OR bank LIKE ?
               )
               OR h.record_id IN (
                 SELECT id FROM payment_items
                 WHERE nomTitre LIKE ? OR numeroCheque LIKE ? OR client LIKE ?
               )
            ORDER BY h.created_at DESC
            LIMIT ? OFFSET ?
          `,
            [
              searchTerm,
              searchTerm, // For old_values and new_values
              searchTerm,
              searchTerm,
              searchTerm, // For banking_transactions
              searchTerm,
              searchTerm,
              searchTerm, // For bordereaux
              searchTerm,
              searchTerm,
              searchTerm, // For discounts
              searchTerm,
              searchTerm,
              searchTerm, // For payment_items
              limit,
              offset,
            ],
            (err, rows) => {
              if (err) {
                console.error("Error fetching history:", err);
                reject(err);
              } else {
                // Add total count to the first row for pagination
                const result = rows.map((row) => ({
                  ...row,
                  total: countResult.total,
                }));
                resolve({
                  success: true,
                  data: result,
                  total: countResult.total,
                });
              }
            }
          );
        }
      );
    });
  }

  static getBankHistorique(
    bankCode,
    operationType,
    search = "",
    limit = 20,
    offset = 0
  ) {
    return new Promise((resolve, reject) => {
      const searchTerm = `%${search}%`;

      // First get the total count for pagination
      db.get(
        `SELECT COUNT(*) as total FROM historique h
         JOIN banking_transactions bt ON h.record_id = bt.id
         WHERE h.table_name = 'banking_transactions' 
         AND bt.bank = ? 
         ${operationType ? "AND bt.operation_type = ?" : ""}
         AND (h.old_values LIKE ? OR h.new_values LIKE ? OR 
              bt.nom_titre LIKE ? OR bt.numero_cheque LIKE ?)`,
        [
          bankCode,
          ...(operationType ? [operationType] : []),
          searchTerm,
          searchTerm,
          searchTerm,
          searchTerm,
        ],
        (countErr, countResult) => {
          if (countErr) {
            reject(countErr);
            return;
          }

          // Then get the paginated results
          db.all(
            `
            SELECT 
              h.*, 
              u.name as user_name,
              bt.nom_titre,
              bt.numero_cheque,
              bt.montant,
              bt.bank,
              bt.operation_type,
              bt.date as transaction_date,
              bt.status
            FROM historique h
            LEFT JOIN users u ON h.user_id = u.id
            JOIN banking_transactions bt ON h.record_id = bt.id
            WHERE h.table_name = 'banking_transactions'
            AND bt.bank = ?
            ${operationType ? "AND bt.operation_type = ?" : ""}
            AND (h.old_values LIKE ? OR h.new_values LIKE ? OR 
                 bt.nom_titre LIKE ? OR bt.numero_cheque LIKE ?)
            ORDER BY h.created_at DESC
            LIMIT ? OFFSET ?
          `,
            [
              bankCode,
              ...(operationType ? [operationType] : []),
              searchTerm,
              searchTerm,
              searchTerm,
              searchTerm,
              limit,
              offset,
            ],
            (err, rows) => {
              if (err) {
                reject(err);
              } else {
                // Add total count to each row for pagination
                const result = rows.map((row) => ({
                  ...row,
                  total: countResult.total,
                }));
                resolve({
                  success: true,
                  data: result,
                  total: countResult.total,
                });
              }
            }
          );
        }
      );
    });
  }

  static getHistoriqueByTable(tableName, recordId) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT h.*, u.name as user_name FROM historique h 
         LEFT JOIN users u ON h.user_id = u.id 
         WHERE h.table_name = ? AND h.record_id = ? 
         ORDER BY h.created_at DESC`,
        [tableName, recordId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  static addHistoriqueEntry(entryData) {
    return new Promise((resolve, reject) => {
      // Validate required fields
      if (!entryData) {
        const error = new Error("Entry data is required");
        console.error("Error adding historique entry: No data provided");
        reject(error);
        return;
      }

      const { action, table_name, record_id, old_values, new_values, user_id } =
        entryData;

      // Check for required fields
      if (
        !action ||
        !table_name ||
        record_id === null ||
        record_id === undefined
      ) {
        const error = new Error("Missing required fields for historique entry");
        console.error(
          "Error adding historique entry: Missing required fields",
          {
            action,
            table_name,
            record_id,
            hasUserId: user_id !== undefined,
          }
        );
        reject(error);
        return;
      }

      // Convert objects/arrays to JSON strings if they're not already strings
      const formatValue = (value) => {
        if (value === null || value === undefined) return null;
        if (typeof value === "string") return value;
        try {
          return JSON.stringify(value);
        } catch (e) {
          console.error("Error stringifying value for historique:", e);
          return String(value);
        }
      };
      const oldValuesStr = formatValue(old_values);
      const newValuesStr = formatValue(new_values);

      db.run(
        `INSERT INTO historique (action, table_name, record_id, old_values, new_values, user_id) VALUES (?, ?, ?, ?, ?, ?)`,
        [action, table_name, record_id, oldValuesStr, newValuesStr, user_id],
        function (err) {
          if (err) {
            console.error("Error adding historique entry:", {
              error: err,
              entry: { action, table_name, record_id, user_id },
            });
            reject(err);
          } else {
            resolve({ id: this.lastID, ...entryData });
          }
        }
      );
    });
  }
 
  static downloadBordereau(bordereauId, format = 'pdf') {
    return new Promise((resolve, reject) => {
      // First get the bordereau details
      DatabaseOperations.getBordereauById(bordereauId)
        .then((bordereau) => {
          if (!bordereau) {
            return reject(new Error("Bordereau non trouvé"));
          }

          // Get payment items for this bordereau
          return DatabaseOperations.getPaymentItemsByBordereauId(bordereauId)
            .then((paymentItems) => {
              if (format === 'pdf') {
                return this.generateBordereauPDF(bordereau, paymentItems);
              } else if (format === 'excel') {
                return this.generateBordereauExcel(bordereau, paymentItems);
              } else {
                return reject(new Error("Format non supporté. Utilisez 'pdf' ou 'excel'"));
              }
            });
        })
        .then(resolve)
        .catch(reject);
    });
  }

  static generateBordereauPDF(bordereau, paymentItems) {
  return new Promise((resolve, reject) => {
    try {
      const tempPath = path.join(dbDir, `bordereau_${bordereau.id}_${Date.now()}.pdf`);
      const doc = new PDFDocument({
        margin: 30,
        size: 'A4',
        layout: 'landscape',
        bufferPages: true // ✅ REQUIRED for page numbering
      });

      const stream = fs.createWriteStream(tempPath);
      doc.pipe(stream);

      const pageWidth = doc.page.width - 60;
      const pageHeight = doc.page.height - 100; // Reserve space for footer (30 top + 70 bottom)

      /* =========================
          FORMAT AMOUNT (THOUSAND SEPARATOR)
      ========================== */
      const formatAmount = (value) => {
        const num = Number(value);
        if (isNaN(num)) return '0.00';
        return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
      };

      /* =========================
          HEADER CARD FUNCTION (FINAL)
      ========================== */
      const drawHeaderCard = (yPosition = 30) => {

        const cardX = 30;
        const cardWidth = pageWidth;
        const colWidth = 260;

        /* ===== Card Background ===== */
        doc.roundedRect(cardX, yPosition, cardWidth, 100, 10)
          .fillColor('#f8fafc')
          .fill()
          .strokeColor('#cbd5e1')
          .lineWidth(1.2)
          .stroke();

        /* ===== TITLE ROW ===== */
        doc.fillColor('#000')
          .font('Helvetica-Bold')
          .fontSize(18)
          .text(
            `BORDEREAU : ${bordereau.name || 'N/A'}`,
            cardX + 10,
            yPosition + 18,
            { width: colWidth, ellipsis: true }
          );

        doc.font('Helvetica')
          .fontSize(12)
          .text(
            `Créé par : ${bordereau.user_name || 'N/A'}`,
            cardX + 280,
            yPosition + 22,
            { width: colWidth, ellipsis: true }
          );

        doc.text(
          `Société : ${bordereau.company_name || 'N/A'}`,
          cardX + 560,
          yPosition + 22,
          { width: colWidth, ellipsis: true }
        );

        /* ===== ROW 2 ===== */
        doc.text(
          `Adresse : ${bordereau.address || 'N/A'}`,
          cardX + 10,
          yPosition + 45,
          { width: colWidth * 2 + 10, ellipsis: true }
        );

        doc.text(
          `Date création : ${
            bordereau.created_at
              ? new Date(bordereau.created_at).toLocaleDateString()
              : 'N/A'
          }`,
          cardX + 560,
          yPosition + 45,
          { width: colWidth, ellipsis: true }
        );

        /* ===== ROW 3 ===== */
        doc.text(
          `Destination : ${bordereau.destination || 'N/A'}`,
          cardX + 10,
          yPosition + 65,
          { width: colWidth * 2 + 10, ellipsis: true }
        );

        doc.text(
          `Date envoi : ${
            bordereau.date_envoi
              ? new Date(bordereau.date_envoi).toLocaleDateString()
              : 'N/A'
          }`,
          cardX + 560,
          yPosition + 65,
          { width: colWidth, ellipsis: true }
        );

        return yPosition + 115;
      };


      /* =========================
         TABLE HEADER FUNCTION (Reusable for each page)
      ========================== */
      const colWidths = [
        pageWidth * 0.26,
        pageWidth * 0.14,
        pageWidth * 0.16, // Montant
        pageWidth * 0.14,
        pageWidth * 0.16,
        pageWidth * 0.14
      ];

      const headers = ['Libellé', 'Références', 'Montant', 'N° Facture', 'Client', 'Description'];

      const drawTableHeader = (yPosition) => {
        // Header background
        doc.roundedRect(30, yPosition, pageWidth, 32, 6)
          .fillColor('#f8fafc')
          .fill()
          .strokeColor('#475569')
          .lineWidth(1)
          .stroke();

        doc.fillColor('#000000').font('Helvetica-Bold').fontSize(12);

        headers.forEach((h, i) => {
          const x = 30 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
          doc.text(h, x + 15, yPosition + 12, {
            width: colWidths[i] - 30,
            align: i === 2 ? 'right' : 'left',
            lineBreak: false
          });
        });

        doc.moveTo(30, yPosition + 32).lineTo(30 + pageWidth, yPosition + 32).stroke();

        return yPosition + 32; // Return Y position after table header
      };

      /* =========================
         DRAW FIRST PAGE HEADER AND TABLE HEADER
      ========================== */
      let currentY = drawHeaderCard(30);
      
      if (paymentItems.length > 0) {
        currentY = drawTableHeader(currentY);

        /* =========================
           ROWS
        ========================== */
        doc.font('Helvetica').fontSize(9).fillColor('#000000');

        paymentItems.forEach((item, index) => {
          const values = [
            item.nomTitre || '',
            item.numeroCheque || '',
            formatAmount(item.montant),
            item.numeroFacture || '',
            item.client || '',
            item.description || ''
          ];

          // Calculate required height for each column
          let maxRowHeight = 26; // Minimum row height
          const padding = 14; // Top and bottom padding

          values.forEach((val, i) => {
            const x = 30 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
            const availableWidth = colWidths[i] - 30;
            
            // Calculate text height
            const textHeight = doc.heightOfString(String(val), {
              width: availableWidth,
              align: i === 2 ? 'right' : 'left'
            });
            
            // Calculate required row height for this column
            const requiredHeight = textHeight + padding;
            maxRowHeight = Math.max(maxRowHeight, requiredHeight);
          });

          // Check if we need a new page (leave space for footer)
          if (currentY + maxRowHeight > pageHeight) {
            doc.addPage();
            currentY = drawHeaderCard(30);
            currentY = drawTableHeader(currentY);
          }

          doc.moveTo(30, currentY).lineTo(30 + pageWidth, currentY)
            .strokeColor('#000000')
            .lineWidth(0.6)
            .stroke();

          values.forEach((val, i) => {
            const x = 30 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);

            doc.font(i === 2 ? 'Helvetica-Bold' : 'Helvetica')
              .fontSize(9)
              .fillColor('#000000')
              .text(String(val), x + 15, currentY + 7, {
                width: colWidths[i] - 30,
                align: i === 2 ? 'right' : 'left',
                lineBreak: false
              });
          });

          currentY += maxRowHeight;
        });

        doc.moveTo(30, currentY)
          .lineTo(30 + pageWidth, currentY)
          .strokeColor('#000000')
          .lineWidth(1)
          .stroke();

      } else {
        doc.fillColor('#000000').fontSize(12)
          .text('Aucun élément de paiement trouvé.', { align: 'center' });
      }

      /* =========================
         ADD PAGE NUMBERS IN FOOTER
      ========================== */
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(i);
        
        // Calculate footer position (50px from bottom of page)
        const footerY = doc.page.height - 50;
        
        // Draw footer line
        doc.moveTo(30, footerY)
          .lineTo(doc.page.width - 30, footerY)
          .strokeColor('#cbd5e1')
          .lineWidth(0.5)
          .stroke();
        
        // Add page number
        doc.fillColor('#374151')
          .font('Helvetica')
          .fontSize(10)
          .text(
            `Page ${i + 1} / ${range.count}`,
            30,
            footerY + 8,
            {
              align: 'center',
              width: doc.page.width - 60,
              lineBreak: false
            }
          );
      }

      doc.end();

      stream.on('finish', () => {
        const buffer = fs.readFileSync(tempPath);
        fs.unlinkSync(tempPath);
        resolve({
          success: true,
          pdfUrl: `data:application/pdf;base64,${buffer.toString('base64')}`,
          format: 'pdf'
        });
      });

      stream.on('error', reject);

    } catch (err) {
      reject(err);
    }
  });
}

  static generateBordereauExcel(bordereau, paymentItems) {
    return new Promise((resolve, reject) => {
      try {
        const XLSX = require('xlsx');
        
        // Create a new workbook
        const workbook = XLSX.utils.book_new();
        
        // Prepare header information
        const headerInfo = [
          ['BORDEREAU N°' + (bordereau.name || bordereau.id)],
          [],
          ['Créé par:', bordereau.user_name || 'N/A'],
          ['Date création:', bordereau.created_at ? new Date(bordereau.created_at).toLocaleDateString() : 'N/A'],
          ['Adresse:', bordereau.address || 'N/A'],
          ['Société:', bordereau.company_name || 'N/A'],
          ['Destination:', bordereau.destination || 'N/A'],
          ['Date d\'envoi:', bordereau.date_envoi ? new Date(bordereau.date_envoi).toLocaleDateString() : 'N/A'],
          []
        ];
        
        // Prepare table headers
        const tableHeaders = [['Nom de Titre', 'N° Chèque', 'Montant', 'N° Facture', 'Client', 'Description']];
        
        // Prepare table data
        const tableData = paymentItems.map(item => [
          item.nomTitre || '',
          item.numeroCheque || '',
          item.montant ? Number(item.montant).toFixed(2) + ' DA' : '',
          item.numeroFacture || '',
          item.client || '',
          item.description || ''
        ]);
        
        // Combine all data
        const allData = [
          ...headerInfo,
          ...tableHeaders,
          ...tableData
        ];
        
        // Create worksheet
        const worksheet = XLSX.utils.aoa_to_sheet(allData);
        
        // Set column widths
        worksheet['!cols'] = [
          { width: 25 }, // Nom de Titre
          { width: 12 }, // N° Chèque
          { width: 12 }, // Montant
          { width: 15 }, // N° Facture
          { width: 15 }, // Client
          { width: 25 }  // Description
        ];
        
        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Bordereau');
        
        // Generate buffer
        const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xls' });
        
        // Create data URL
        const dataUrl = `data:application/vnd.ms-excel;base64,${excelBuffer.toString('base64')}`;
        
        resolve({ success: true, excelUrl: dataUrl, format: 'excel' });
        
      } catch (error) {
        console.error('Error generating Excel file:', error);
        reject(error);
      }
    });
  }

  // Discount operations
  static getAllDiscounts() {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT d.*, u.name as user_name,
               d.bank as bank_type,
               d.company as company_name
        FROM discounts d 
        LEFT JOIN users u ON d.user_id = u.id 
        ORDER BY d.created_at DESC
      `,
        [],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            // Ensure backward compatibility
            const formattedRows = rows.map((row) => ({
              ...row,
              bank: row.bank || row.bank_type,
              company: row.company || row.company_name,
            }));
            resolve(formattedRows);
          }
        }
      );
    });
  }

  static getDiscountById(id) {
    return new Promise((resolve, reject) => {
      db.get(
        `
        SELECT d.*, u.name as user_name,
               d.bank as bank_type,
               d.company as company_name
        FROM discounts d 
        LEFT JOIN users u ON d.user_id = u.id 
        WHERE d.id = ?
      `,
        [id],
        (err, row) => {
          if (err) reject(err);
          else {
            // For backward compatibility, ensure both old and new field names are available
            if (row) {
              row.bank = row.bank || row.bank_type;
              row.company = row.company || row.company_name;
            }
            resolve(row);
          }
        }
      );
    });
  }

  static createDiscount(discountData) {
    return new Promise((resolve, reject) => {
      // Handle both bank/bank_type and company/company_name for backward compatibility
      const bank = discountData.bank || discountData.bank_type || null;
      const company = discountData.company || discountData.company_name || null;
      const { name, date, user_id } = discountData;

      db.run(
        `INSERT INTO discounts (name, date, user_id, bank, company, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [name, date, user_id, bank, company],
        function (err) {
          if (err) {
            console.error("Error creating discount:", err);
            reject(err);
          } else {
            const newId = this.lastID;
            DatabaseOperations.addHistoriqueEntry({
              action: "create",
              table_name: "discounts",
              record_id: newId,
              new_values: JSON.stringify(discountData),
              user_id: user_id,
            });
            resolve({
              id: newId,
              ...discountData,
              bank_type: bank,
              company_name: company,
            });
          }
        }
      );
    });
  }

  static updateDiscount(id, userId, discountData) {
    return new Promise(async (resolve, reject) => {
      // Handle both bank/bank_type and company/company_name for backward compatibility
      const newBank = discountData.bank || discountData.bank_type || null;
      const newCompany = discountData.company || discountData.company_name || null;
      const { name, date } = discountData;

      try {
        // Get current discount data to detect changes
        const currentDiscount = await new Promise((resolveCurrent, rejectCurrent) => {
          db.get("SELECT * FROM discounts WHERE id = ?", [id], (err, row) => {
            if (err) rejectCurrent(err);
            else resolveCurrent(row);
          });
        });

        if (!currentDiscount) {
          reject(new Error("Discount not found"));
          return;
        }

        // Check if bank, company or date fields are being updated
        const bankChanged = newBank !== null && newBank !== currentDiscount.bank;
        const companyChanged = newCompany !== null && newCompany !== currentDiscount.company;
        const dateChanged = date !== undefined && date !== null && date !== currentDiscount.date;

        // Begin transaction for atomic updates
        db.run('BEGIN TRANSACTION');

        // Update the discount
        db.run(
          `UPDATE discounts SET 
            name = COALESCE(?, name),
            date = COALESCE(?, date),
            bank = COALESCE(?, bank),
            company = COALESCE(?, company),
            updated_at = datetime('now')
          WHERE id = ?`,
          [name, date, newBank, newCompany, id],
          async function (err) {
            if (err) {
              db.run('ROLLBACK');
              console.error("Error updating discount:", err);
              reject(err);
              return;
            }

            try {
              // If bank, company or date changed, update related banking transactions
              if (bankChanged || companyChanged || dateChanged) {
                await DatabaseOperations.updateBankTransactionsByDiscountId(id, {
                  bank: bankChanged ? newBank : undefined,
                  company: companyChanged ? newCompany : undefined,
                  date: dateChanged ? date : undefined
                });
              }

              // Add changelog entry
              await DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "discounts",
                record_id: id,
                new_values: JSON.stringify(discountData),
                user_id: userId,
              });

              // Commit transaction
              db.run('COMMIT', (commitErr) => {
                if (commitErr) {
                  db.run('ROLLBACK');
                  reject(commitErr);
                } else {
                  resolve({
                    id,
                    ...discountData,
                    bank_type: newBank,
                    company_name: newCompany,
                  });
                }
              });
            } catch (transactionErr) {
              db.run('ROLLBACK');
              console.error("Error updating related banking transactions:", transactionErr);
              reject(transactionErr);
            }
          }
        );
      } catch (err) {
        console.error("Error in updateDiscount:", err);
        reject(err);
      }
    });
  }

  static deleteDiscount(id, userId) {
    return new Promise((resolve, reject) => {
      db.run("DELETE FROM discounts WHERE id = ?", [id], function (err) {
        if (err) reject(err);
        else {
          DatabaseOperations.addHistoriqueEntry({
            action: "delete",
            table_name: "discounts",
            record_id: id,
            user_id: userId,
          });
          resolve({ deletedRows: this.changes });
        }
      });
    });
  }

  static getAllDiscountsWithItems(filterDate = null) {
    return new Promise((resolve, reject) => {
      console.log('[DB] getAllDiscountsWithItems - Starting query with date filter:', filterDate);
      
      // Build query with optional date filter
      let query = `SELECT d.*, u.name as user_name
                   FROM discounts d 
                   LEFT JOIN users u ON d.user_id = u.id`;
      let params = [];
      
      if (filterDate) {
        query += ` WHERE DATE(d.date) = DATE(?)`;
        params.push(filterDate);
      }
      
      query += ` ORDER BY d.created_at DESC`;
      
      // First get all discounts
      db.all(query, params, (err, discounts) => {
        if (err) {
          console.error('[DB] getAllDiscountsWithItems - Error fetching discounts:', err);
          reject(err);
          return;
        }

        console.log('[DB] getAllDiscountsWithItems - Found', discounts?.length || 0, 'discounts');

        if (!discounts || discounts.length === 0) {
          console.log('[DB] getAllDiscountsWithItems - No discounts found, returning empty array');
          resolve([]);
          return;
        }

        // For each discount, get its items (bank transactions - cheques only)
        const promises = discounts.map(discount => {
          return new Promise((resolveItems, rejectItems) => {
            console.log('[DB] getAllDiscountsWithItems - Fetching cheque items for discount', discount.id);
            db.all(
              `SELECT * FROM banking_transactions 
               WHERE id_discount = ? 
               AND (transaction_type = 'cheque' OR transaction_type IS NULL)
               ORDER BY created_at DESC`,
              [discount.id],
              (err, items) => {
                if (err) {
                  console.error('[DB] getAllDiscountsWithItems - Error fetching items for discount', discount.id, ':', err);
                  rejectItems(err);
                } else {
                  console.log('[DB] getAllDiscountsWithItems - Found', items?.length || 0, 'cheque items for discount', discount.id);
                  resolveItems({
                    ...discount,
                    items: items || []
                  });
                }
              }
            );
          });
        });

        Promise.all(promises)
          .then(discountsWithItems => {
            // Filter out discounts with no cheque items
            const discountsWithCheques = discountsWithItems.filter(d => d.items && d.items.length > 0);
            console.log('[DB] getAllDiscountsWithItems - Returning', discountsWithCheques.length, 'discounts with cheque items');
            resolve(discountsWithCheques);
          })
          .catch(err => {
            console.error('[DB] getAllDiscountsWithItems - Error in Promise.all:', err);
            reject(err);
          });
      });
    });
  }

  // Companies operations
  static createCompany(companyData) {
    return new Promise((resolve, reject) => {
      const { name, address, phone, email, rc, nif, nis, ai, created_by } =
        companyData;

      // Validation minimale
      if (!name || !name.trim()) {
        reject({ success: false, error: "Le nom de la société est requis" });
        return;
      }

      db.run(
        `INSERT INTO companies (
          name, address, phone, email, rc, nif, nis, ai, 
          created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [name, address, phone, email, rc, nif, nis, ai, created_by],
        function (err) {
          if (err) {
            reject({ success: false, error: err.message });
          } else {
            const newId = this.lastID;
            // Ajouter l'entrée dans l'historique
            DatabaseOperations.addHistoriqueEntry({
              action: "create",
              table_name: "companies",
              record_id: newId,
              new_values: JSON.stringify(companyData),
              user_id: created_by,
            })
              .then(() => {
                // Récupérer la société créée
                db.get(
                  `SELECT c.*, 
                          u1.name as created_by_name,
                          u2.name as updated_by_name
                   FROM companies c
                   LEFT JOIN users u1 ON c.created_by = u1.id
                   LEFT JOIN users u2 ON c.updated_by = u2.id
                   WHERE c.id = ?`,
                  [newId],
                  (err2, row) => {
                    if (err2) reject({ success: false, error: err2.message });
                    else resolve({ success: true, data: row });
                  }
                );
              })
              .catch((error) =>
                reject({ success: false, error: error.message })
              );
          }
        }
      );
    });
  }

  static getAllCompanies() {
    return new Promise((resolve, reject) => {

      // First check if the table exists
      db.get(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='companies'",
        (tableErr, tableResult) => {

          if (tableErr) {
            console.error("Error checking companies table:", tableErr);
            resolve({
              success: false,
              error: "Error checking companies table: " + tableErr.message,
            });
            return;
          }

          if (!tableResult) {
            console.error("Companies table does not exist");
            resolve({
              success: false,
              error: "Companies table does not exist",
            });
            return;
          }

          // If table exists, fetch the data
          db.all(
            `SELECT c.*, 
                  u1.name as created_by_name,
                  u2.name as updated_by_name,
                  datetime(c.created_at) as created_at,
                  datetime(c.updated_at) as updated_at
           FROM companies c
           LEFT JOIN users u1 ON c.created_by = u1.id
           LEFT JOIN users u2 ON c.updated_by = u2.id
           ORDER BY c.created_at DESC`,
            [],
            (err, rows) => {
              if (err) {
                resolve({
                  success: false,
                  error: "Database error: " + err.message,
                });
              } else {
                resolve({
                  success: true,
                  data: Array.isArray(rows) ? rows : [],
                });
              }
            }
          );
        }
      );
    });
  }

  static getCompanyById(id) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT c.*, 
                u1.name as created_by_name,
                u2.name as updated_by_name
         FROM companies c
         LEFT JOIN users u1 ON c.created_by = u1.id
         LEFT JOIN users u2 ON c.updated_by = u2.id
         WHERE c.id = ?`,
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  static updateCompany(id, userId, companyData) {
    return new Promise((resolve, reject) => {
      const { name, address, phone, email, rc, nif, nis, ai } = companyData;

      // Validation minimale
      if (!name || !name.trim()) {
        reject(new Error("Le nom de la société est requis"));
        return;
      }

      // Get current data for history
      this.getCompanyById(id).then((currentCompany) => {
        db.run(
          `UPDATE companies SET 
            name = ?, address = ?, phone = ?, email = ?, rc = ?, nif = ?, nis = ?, ai = ?,
            updated_by = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [name, address, phone, email, rc, nif, nis, ai, userId, id],
          function (err) {
            if (err) {
              reject(err);
            } else {
              // Add history entry
              DatabaseOperations.addHistoriqueEntry({
                action: "update",
                table_name: "companies",
                record_id: id,
                old_values: JSON.stringify(currentCompany),
                new_values: JSON.stringify(companyData),
                user_id: userId,
              })
                .then(() => {
                  // Return updated company
                  db.get(
                    `SELECT c.*, 
                          u1.name as created_by_name,
                          u2.name as updated_by_name
                   FROM companies c
                   LEFT JOIN users u1 ON c.created_by = u1.id
                   LEFT JOIN users u2 ON c.updated_by = u2.id
                   WHERE c.id = ?`,
                    [id],
                    (err2, row) => {
                      if (err2) reject(err2);
                      else resolve(row);
                    }
                  );
                })
                .catch(console.error);
            }
          }
        );
      });
    });
  }

  static deleteCompany(id, userId) {
    return new Promise((resolve, reject) => {
      // Get current data for history before deleting
      this.getCompanyById(id).then((company) => {
        if (!company) {
          reject(new Error("Société non trouvée"));
          return;
        }

        db.run("DELETE FROM companies WHERE id = ?", [id], function (err) {
          if (err) {
            reject(err);
          } else {
            DatabaseOperations.addHistoriqueEntry({
              action: "delete",
              table_name: "companies",
              record_id: id,
              old_values: JSON.stringify(company),
              user_id: userId,
            })
              .then(() => {
                resolve({ success: true, deletedRows: this.changes });
              })
              .catch(console.error);
          }
        });
      });
    });
  }

  static getAllDiscountItems(discountId) {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT bt.*
        FROM banking_transactions bt
        WHERE bt.id_discount = ?
        ORDER BY bt.date DESC
      `,
        [discountId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  static getAllPaymentItemsForDiscount() {
    return new Promise((resolve, reject) => {
      db.all(
        `
        SELECT pi.*, b.name as bordereau_name, b.number as bordereau_number
        FROM payment_items pi
        INNER JOIN bordereaux b ON pi.bordereau_id = b.id
        ORDER BY pi.created_at DESC
      `,
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  static async generatePaymentItemsReportPDF() {
    // Feature removed due to dropped fields (date/type). Keep method for IPC compatibility.
    return { success: false, error: "Rapport indisponible: champs supprimés." };
  }

  static async generateBankTransactionsReportPDF({
    bankLabel,
    bankCode,
    startDate,
    endDate,
  }) {
    return new Promise(async (resolve, reject) => {
      try {
        const tempPath = path.join(
          dbDir,
          `rapport-banque-${Date.now()}.pdf`
        );
        const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
        const stream = fs.createWriteStream(tempPath);
        doc.pipe(stream);

        // Table headers and config - use Credit/Debit layout
        const columnTitles = [
          "Date",
          "Nom de Titre",
          "N° Chèque",
          "Type",
          "Crédit (DA)",
          "Débit (DA)",
          "Solde (DA)",
        ];
        const columnWidths = [70, 200, 80, 80, 90, 90, 90];
        const totalTableWidth = columnWidths.reduce((a, b) => a + b, 0);
        let startX = doc.x;
        const rowHeight = 17;
        const formatAmount = (n) => {
          const fixed = (Number(n) || 0).toFixed(2);
          return fixed.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        };

        function drawRow(values, isHeader, customStartX = null) {
          const x = customStartX !== null ? customStartX : startX;
          const y = doc.y;
          let currentX = x;
          doc.fontSize(9).font(isHeader ? "Helvetica-Bold" : "Helvetica");
          values.forEach((val, idx) => {
            const w = columnWidths[idx];
            const text = val == null ? "" : String(val);
            const align = idx >= values.length - 2 ? "right" : "left";
            doc.text(text, currentX, y, { width: w, ellipsis: true, align });
            currentX += w;
          });
          doc.y = y + rowHeight;
        }

        function drawSectionHeader(title) {
          doc.moveDown();
          doc.fontSize(14).font("Helvetica-Bold").text(title, { underline: true });
          doc.moveDown(0.5);
          doc.fontSize(12).font("Helvetica");
        }

        function drawTableHeader() {
          drawRow(columnTitles, true);
          doc
            .moveTo(startX, doc.y)
            .lineTo(startX + totalTableWidth, doc.y)
            .strokeColor("#cccccc")
            .stroke();
          doc.y += 6;
        }

        function drawTotalsRow(totalCredit, totalDebit) {
          doc.moveDown(0.5);
          drawRow([
            "",
            "TOTAL",
            "",
            "",
            formatAmount(totalCredit),
            formatAmount(totalDebit),
            "",
          ], false);
        }

        // Main Header
        doc
          .fontSize(18)
          .font("Helvetica-Bold")
          .text("Rapport des Opérations Bancaires", { align: "center" });
        doc.moveDown(0.5);
        doc.fontSize(12).font("Helvetica").text(`Banque: ${bankLabel || bankCode || "-"}`);
        doc.text(`Période: Du ${startDate} au ${endDate}`);

        // Fetch both entreprise and banque data
        const [resultEnt, resultBanque] = await Promise.all([
          DatabaseOperations.getBankTransactionsByDateAndType(bankCode, "entreprise", startDate, endDate),
          DatabaseOperations.getBankTransactionsByDateAndType(bankCode, "banque", startDate, endDate),
        ]);

        const itemsEnt = resultEnt || [];
        const itemsBanque = resultBanque || [];

        if (itemsEnt.length === 0 && itemsBanque.length === 0) {
          doc.moveDown();
          doc.text("Aucune donnée pour la période sélectionnée.", { align: "center" });
          doc.end();
          await new Promise((res) => stream.on("finish", res));
          const pdfBuffer = fs.readFileSync(tempPath);
          const dataUrl = `data:application/pdf;base64,${pdfBuffer.toString("base64")}`;
          fs.unlinkSync(tempPath);
          resolve({ success: true, pdfUrl: dataUrl });
          return;
        }

        // ===== SECTION: ENTREPRISE =====
        if (itemsEnt.length > 0) {
          drawSectionHeader("Operations Entreprise");

          // Get opening balance for entreprise
          const openingBalanceEnt = await DatabaseOperations.getBankOpeningBalance(
            bankCode,
            "entreprise",
            startDate
          );

          drawTableHeader();

          let runningEnt = Number(openingBalanceEnt) || 0;
          let totalCreditEnt = 0;
          let totalDebitEnt = 0;

          drawOpeningBalance(runningEnt);

          const sortedEnt = itemsEnt
            .slice()
            .sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);

          sortedEnt.forEach((item) => {
            const montant = Number(item.montant) || 0;
            runningEnt += montant;

            const credit = montant > 0 ? formatAmount(montant) : "";
            const debit = montant < 0 ? formatAmount(Math.abs(montant)) : "";

            if (montant > 0) totalCreditEnt += montant;
            else if (montant < 0) totalDebitEnt += Math.abs(montant);

            const values = [
              item.date || "",
              item.nom_titre || "",
              item.numero_cheque || "",
              item.transaction_type || "",
              credit,
              debit,
              formatAmount(runningEnt),
            ];
            drawRow(values, false);
            if (doc.y > doc.page.height - 80) {
              doc.addPage();
              drawTableHeader();
            }
          });

          drawTotalsRow(totalCreditEnt, totalDebitEnt);
        }

        // ===== SECTION: BANQUE =====
        if (itemsBanque.length > 0) {
          drawSectionHeader("Operations Banque");

          // Get opening balance for banque
          const openingBalanceBanque = await DatabaseOperations.getBankOpeningBalance(
            bankCode,
            "banque",
            startDate
          );

          drawTableHeader();

          let runningBanque = Number(openingBalanceBanque) || 0;
          let totalCreditBanque = 0;
          let totalDebitBanque = 0;

          drawOpeningBalance(runningBanque);

          const sortedBanque = itemsBanque
            .slice()
            .sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);

          sortedBanque.forEach((item) => {
            const montant = Number(item.montant) || 0;
            runningBanque += montant;

            const credit = montant > 0 ? formatAmount(montant) : "";
            const debit = montant < 0 ? formatAmount(Math.abs(montant)) : "";

            if (montant > 0) totalCreditBanque += montant;
            else if (montant < 0) totalDebitBanque += Math.abs(montant);

            const values = [
              item.date || "",
              item.nom_titre || "",
              item.numero_cheque || "",
              item.transaction_type || "",
              credit,
              debit,
              formatAmount(runningBanque),
            ];
            drawRow(values, false);
            if (doc.y > doc.page.height - 80) {
              doc.addPage();
              drawTableHeader();
            }
          });

          drawTotalsRow(totalCreditBanque, totalDebitBanque);
        }

        doc.end();
        await new Promise((res) => stream.on("finish", res));
        const pdfBuffer = fs.readFileSync(tempPath);
        const dataUrl = `data:application/pdf;base64,${pdfBuffer.toString("base64")}`;
        fs.unlinkSync(tempPath);
        resolve({ success: true, pdfUrl: dataUrl });
      } catch (e) {
        reject(e);
      }
    });
  }

  static async generateDiscountReportPDF({ discount, items, user }) {
    return new Promise(async (resolve, reject) => {
      try {
        const tempPath = path.join(
          dbDir,
          `remise_${discount.name}_${Date.now()}.pdf`
        );
        const doc = new PDFDocument({ 
          margin: 50, 
          size: 'A4', 
          layout: 'landscape' 
        });
        const stream = fs.createWriteStream(tempPath);
        doc.pipe(stream);

        // Page dimensions for landscape
        const pageWidth = doc.page.width - 100; // Subtract margins
        const pageHeight = doc.page.height - 100;

        // Header
        doc.fontSize(18).font('Helvetica-Bold').text(`REMISE N°${discount.name || 'N/A'}`, { align: 'center' });
        doc.moveDown(1.5);

        // Discount information
        doc.fontSize(9).font('Helvetica');
        
        // Calculate totals for header
        let totalAmount = 0;
        if (items.length > 0) {
          items.forEach((item) => {
            const amount = Number(item.montant) || 0;
            totalAmount += amount;
          });
        }
        
        doc.text(`Date: ${discount.date || 'N/A'}  |  Banque: ${discount.bank_type || 'N/A'}  |  Société: ${discount.company_name || 'N/A'}  |   Nombre de chèques: ${items.length} | Total: ${totalAmount.toFixed(2)} `);
        doc.moveDown(1.5);
        
        // Add total amount in letters
        if (totalAmount > 0) {
          const amountInLetters = amountToFrenchDZDWords(totalAmount);
          doc.fontSize(14).font('Helvetica').text(`${amountInLetters}`, { align: 'left' });
          doc.moveDown(1.5);
        }

        // Payment items table
        if (items.length > 0) {
          // Column width percentages for landscape layout
          const colWidths = [
            pageWidth * 0.18,  // Code Agence - 18%
            pageWidth * 0.24,  // Établissement - 24%
            pageWidth * 0.30,  // Nom de Titre - 30%
            pageWidth * 0.18,  // N° Chèque - 18%
            pageWidth * 0.10   // Montant - 10%
          ];

          const headers = ['Code Agence', 'Établissement', 'Nom de Titre', 'N° Chèque', 'Montant'];
          
          // Table header background
          const tableTop = doc.y;
          doc.rect(50, tableTop, pageWidth, 25).fill('#f3f4f6');
          
          // Draw headers with styling
          doc.fillColor('#000000').font('Helvetica-Bold').fontSize(10);
          headers.forEach((header, i) => {
            const x = 50 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
            doc.text(header, x + 5, tableTop + 8);
          });

          // Draw table borders
          doc.strokeColor('#d1d5db').lineWidth(0.5);
          
          // Vertical lines for columns
          let currentX = 50;
          colWidths.forEach((width, i) => {
            doc.moveTo(currentX, tableTop).lineTo(currentX, tableTop + 25).stroke();
            currentX += width;
          });
          doc.moveTo(50, tableTop + 25).lineTo(50 + pageWidth, tableTop + 25).stroke();

          // Draw items with proper row height and text wrapping
          doc.font('Helvetica').fontSize(9).fillColor('#000000');
          let currentY = tableTop + 25;
          
          items.forEach((item, index) => {
            // Check if we need a new page
            if (currentY > pageHeight - 80) {
              doc.addPage();
              currentY = 50;
              // Redraw table headers on new page
              const newTableTop = 50;
              doc.rect(50, newTableTop, pageWidth, 25).fill('#f3f4f6');
              doc.fillColor('#000000').font('Helvetica-Bold').fontSize(10);
              headers.forEach((header, i) => {
                const x = 50 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
                doc.text(header, x + 5, newTableTop + 8);
              });
              doc.strokeColor('#d1d5db').lineWidth(0.5);
              let currentX = 50;
              colWidths.forEach((width, i) => {
                doc.moveTo(currentX, newTableTop).lineTo(currentX, newTableTop + 25).stroke();
                currentX += width;
              });
              doc.moveTo(50, newTableTop + 25).lineTo(50 + pageWidth, newTableTop + 25).stroke();
              doc.font('Helvetica').fontSize(9).fillColor('#000000');
              currentY = newTableTop + 25;
            }

            const amount = Number(item.montant) || 0;

            const values = [
              item.code_agenc || item.codeAgence || '',
              item.etablissement_paye || item.etablissementPayeur || '',
              item.nom_titre || '',
              item.numero_cheque || item.numeroCheque || '',
              `${amount.toFixed(2)}`
            ];

            // Calculate required row height based on text content
            let maxLines = 1;
            const lineHeight = 12; // Line height in points
            
            values.forEach((value, i) => {
              const cellWidth = colWidths[i] - 10; // Account for padding
              if (value && value.length > 0) {
                // Estimate lines needed (rough calculation)
                const avgCharWidth = 6; // Average character width for Helvetica 9pt
                const charsPerLine = Math.floor(cellWidth / avgCharWidth);
                const estimatedLines = Math.ceil(value.length / charsPerLine);
                maxLines = Math.max(maxLines, Math.min(estimatedLines, 2)); // Max 2 lines as specified
              }
            });

            // Row height: smaller dimensions for compact layout
            const rowHeight = maxLines === 1 ? 18 : 32; // Reduced heights for compact display
            
            // Draw top border for this row
            doc.strokeColor('#e5e7eb').lineWidth(0.5);
            doc.moveTo(50, currentY).lineTo(50 + pageWidth, currentY).stroke();
            
            // Draw cell content with proper alignment and wrapping
            values.forEach((value, i) => {
              const x = 50 + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
              const cellWidth = colWidths[i];
              
              // Add padding and handle text wrapping with proper vertical alignment
              const textY = currentY + (rowHeight / 2) - (lineHeight / 2); // Center text vertically
              
              doc.text(value, x + 5, textY, {
                width: cellWidth - 10,
                align: i === 4 ? 'right' : 'left', // Right align amount column (now index 4)
                ellipsis: true,
                lineGap: 2
              });
            });
            
            // Draw vertical lines for this row
            let currentX = 50;
            colWidths.forEach((width, i) => {
              doc.strokeColor('#e5e7eb').lineWidth(0.5);
              doc.moveTo(currentX, currentY).lineTo(currentX, currentY + rowHeight).stroke();
              currentX += width;
            });
            
            // Move to next row position
            currentY += rowHeight;
          });

          // Draw bottom border of table
          doc.strokeColor('#d1d5db').lineWidth(0.5);
          doc.moveTo(50, currentY).lineTo(50 + pageWidth, currentY).stroke();
          
          // Draw right border
          doc.moveTo(50 + pageWidth, tableTop).lineTo(50 + pageWidth, currentY).stroke();

        } else {
          doc.fontSize(12).text('Aucun chèque trouvé dans cette remise.', { align: 'center' });
        }

        doc.end();
        await new Promise((res) => stream.on("finish", res));
        const pdfBuffer = fs.readFileSync(tempPath);
        const dataUrl = `data:application/pdf;base64,${pdfBuffer.toString(
          "base64"
        )}`;
        
        // Clean up temp file
        fs.unlinkSync(tempPath);
        
        resolve({ success: true, pdfUrl: dataUrl });
      } catch (error) {
        reject(error);
      }
    });
  }

  static async generateDiscountReportXLS({ discount, items, user }) {
    return new Promise(async (resolve, reject) => {
      try {
        const XLSX = require('xlsx');
        
        // Create a new workbook
        const workbook = XLSX.utils.book_new();
        
        // Calculate total amount
        const totalAmount = items.reduce((sum, item) => sum + (Number(item.montant) || 0), 0);
        
        // Prepare header information
        const headerInfo = [
          ['REMISE N°' + (discount.name || 'N/A')],
          [],
          ['Date:', discount.date || 'N/A'],
          ['Banque:', discount.bank_type || 'N/A'],
          ['Société:', discount.company_name || 'N/A'],
          ['Nombre de chèques:', items.length.toString()],
          ['Total:', totalAmount.toFixed(2)],
          []
        ];
        
        // Add amount in letters if total > 0
        if (totalAmount > 0) {
          const amountInLetters = amountToFrenchDZDWords(totalAmount);
          headerInfo.push(['Arrêté la présente remise à la somme de:', amountInLetters]);
          headerInfo.push([]); // Add empty row for spacing
        }
        
        // Prepare table headers
        const tableHeaders = [['Code Agence', 'Établissement', 'Nom de Titre', 'N° Chèque', 'Montant']];
        
        // Prepare table data with proper number types
        const tableData = items.map(item => [
          item.code_agenc || item.codeAgence || '',
          item.etablissement_paye || item.etablissementPayeur || '',
          item.nom_titre || '',
          item.numero_cheque || item.numeroCheque || '',
          item.montant ? Number(item.montant) : null
        ]);
        
        // Add summary row with number type for total
        tableData.push(['', '', 'TOTAL', items.length + ' chèques', totalAmount]);
        
        // Combine all data
        const allData = [
          ...headerInfo,
          ...tableHeaders,
          ...tableData
        ];
        
        // Create worksheet
        const worksheet = XLSX.utils.aoa_to_sheet(allData);
        
        // Set column widths for better compatibility
        worksheet['!cols'] = [
          { width: 15 }, // Code Agence
          { width: 25 }, // Établissement
          { width: 35 }, // Nom de Titre
          { width: 20 }, // N° Chèque
          { width: 18 }  // Montant
        ];
        
        // Apply number formatting to montant column (column E, index 4)
        const range = XLSX.utils.decode_range(worksheet['!ref']);
        for (let row = range.s.r + tableHeaders.length + headerInfo.length; row <= range.e.r; row++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: 4 }); // Column E (index 4)
          if (worksheet[cellAddress] && worksheet[cellAddress].v !== null && worksheet[cellAddress].v !== '') {
            worksheet[cellAddress].t = 'n'; // Set cell type to number
            worksheet[cellAddress].z = '#,##0.00'; // Set number format with thousand separators
          }
        }
        
        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Remise');
        
        // Generate buffer using XLSX format for maximum compatibility
        const excelBuffer = XLSX.write(workbook, { 
          type: 'buffer', 
          bookType: 'xlsx',
          cellStyles: true
        });
        
        // Create data URL with XLSX MIME type
        const dataUrl = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${excelBuffer.toString('base64')}`;
        
        resolve({ success: true, excelUrl: dataUrl, format: 'xlsx' });
        
      } catch (error) {
        console.error('Error generating Excel file:', error);
        reject(error);
      }
    });
  }

  // Addresses operations
  static getAllAddresses() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT a.*, u.name as created_by_name 
         FROM addresses a 
         LEFT JOIN users u ON a.created_by = u.id 
         ORDER BY a.code ASC`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve({ success: true, data: rows });
        }
      );
    });
  }

  static getAddressById(id) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT a.*, u.name as created_by_name 
         FROM addresses a 
         LEFT JOIN users u ON a.created_by = u.id 
         WHERE a.id = ?`,
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve({ success: true, data: row });
        }
      );
    });
  }

  static createAddress(addressData) {
    return new Promise((resolve, reject) => {
      const { code, description, created_by } = addressData;

      // Validation
      if (!code || !code.trim()) {
        return reject({ success: false, error: "Le code est obligatoire" });
      }
      if (!description || !description.trim()) {
        return reject({ success: false, error: "La description est obligatoire" });
      }

      db.run(
        `INSERT INTO addresses (code, description, created_by, created_at, updated_at) 
         VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [code.trim(), description.trim(), created_by],
        function (err) {
          if (err) {
            if (err.code === 'SQLITE_CONSTRAINT') {
              reject({ success: false, error: "Ce code d'adresse existe déjà" });
            } else {
              reject({ success: false, error: err.message });
            }
          } else {
            resolve({ success: true, data: { id: this.lastID, code, description, created_by } });
          }
        }
      );
    });
  }

  static updateAddress(id, userId, addressData) {
    return new Promise((resolve, reject) => {
      const { code, description } = addressData;

      // Validation
      if (!code || !code.trim()) {
        return reject({ success: false, error: "Le code est obligatoire" });
      }
      if (!description || !description.trim()) {
        return reject({ success: false, error: "La description est obligatoire" });
      }

      // Check for duplicate code (exclude current record)
      db.get(
        "SELECT id FROM addresses WHERE code = ? AND id != ?",
        [code.trim(), id],
        (err, existing) => {
          if (err) {
            return reject({ success: false, error: err.message });
          }
          if (existing) {
            return reject({ success: false, error: "Ce code d'adresse existe déjà" });
          }

          db.run(
            `UPDATE addresses SET 
              code = ?, 
              description = ?, 
              updated_by = ?, 
              updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
            [code.trim(), description.trim(), userId, id],
            function (err) {
              if (err) {
                reject({ success: false, error: err.message });
              } else {
                resolve({ success: true, data: { id, code, description, updated_by: userId } });
              }
            }
          );
        }
      );
    });
  }

  static deleteAddress(id, userId) {
    return new Promise((resolve, reject) => {
      db.run(
        "DELETE FROM addresses WHERE id = ?",
        [id],
        function (err) {
          if (err) {
            reject({ success: false, error: err.message });
          } else {
            resolve({ success: true, deletedRows: this.changes });
          }
        }
      );
    });
  }
}

module.exports = { db, DatabaseOperations };
