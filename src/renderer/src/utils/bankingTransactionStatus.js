/** Canonical banking_transactions.status values stored in SQLite */
export const BANKING_TX_STATUS = {
  UNCONFIRMED: "unconfirmed",
  PENDING: "pending",
  CONFIRMED: "confirmed",
  IMPAYE: "impayé",
};

/**
 * Map a raw DB/UI string to a canonical status, or null if unknown / empty.
 */
export function canonicalStatusFromStored(raw) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const lower = s.toLowerCase();
  if (lower === "confirmed") return BANKING_TX_STATUS.CONFIRMED;
  if (lower === "pending") return BANKING_TX_STATUS.PENDING;
  if (lower === "unconfirmed") return BANKING_TX_STATUS.UNCONFIRMED;
  if (lower === "impaye" || lower === "impayé") return BANKING_TX_STATUS.IMPAYE;
  return null;
}

/**
 * Effective status for UI/filtering: uses stored value when canonical, else infers from operation_type.
 */
export function effectiveBankingStatus(operation) {
  const canon = canonicalStatusFromStored(operation?.status);
  if (canon) return canon;
  const opType = String(operation?.operation_type || "").toLowerCase();
  return opType === "banque"
    ? BANKING_TX_STATUS.UNCONFIRMED
    : BANKING_TX_STATUS.PENDING;
}

export function statusLabelFr(canon) {
  switch (canon) {
    case BANKING_TX_STATUS.CONFIRMED:
      return "Confirmé";
    case BANKING_TX_STATUS.IMPAYE:
      return "Impayé";
    case BANKING_TX_STATUS.UNCONFIRMED:
      return "Non confirmé";
    case BANKING_TX_STATUS.PENDING:
      return "En attente";
    default:
      return canon ? String(canon) : "N/A";
  }
}

export function isImpayeStored(status) {
  return canonicalStatusFromStored(status) === BANKING_TX_STATUS.IMPAYE;
}
