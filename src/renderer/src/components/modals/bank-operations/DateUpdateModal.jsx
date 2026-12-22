import React from "react";
import { X } from "lucide-react";
import Modal from "./Modal";

const DateUpdateModal = ({
  isOpen,
  onClose,
  operationToUpdateDate,
  newDate,
  setNewDate,
  handleUpdateOperationDate,
  loading,
  formatDate,
  formatCurrency,
  bankDetails,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="w-full max-w-2xl p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Marquer comme Chèque Impayé
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Créer une nouvelle opération impayée à la date choisie avec le
              même chèque et un montant négatif. Aucune commission ni TVA ne
              sera ajoutée automatiquement.
            </p>
          </div>
          <button
            onClick={() => !loading && onClose()}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
            disabled={loading}
            aria-label="Fermer"
            title="Fermer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Operation summary */}
          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">
              Opération sélectionnée
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">Date</dt>
              <dd className="text-gray-900">
                {operationToUpdateDate
                  ? formatDate(operationToUpdateDate.date)
                  : "-"}
              </dd>
              <dt className="text-gray-500">Nom de titre</dt>
              <dd
                className="text-gray-900 truncate"
                title={operationToUpdateDate?.nom_titre || ""}
              >
                {operationToUpdateDate?.nom_titre || "-"}
              </dd>
              <dt className="text-gray-500">N° Chèque</dt>
              <dd className="text-gray-900">
                {operationToUpdateDate?.numero_cheque || "-"}
              </dd>
              <dt className="text-gray-500">Montant</dt>
              <dd
                className={`font-medium ${
                  operationToUpdateDate && operationToUpdateDate.montant >= 0
                    ? "text-green-600"
                    : "text-red-600"
                }`}
              >
                {operationToUpdateDate
                  ? formatCurrency(operationToUpdateDate.montant)
                  : "-"}
              </dd>
            </dl>
          </div>

          {/* Form + fees */}
          <div className="space-y-4">
            {/* New date */}
            <div>
              <label
                htmlFor="new-impaye-date"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Nouvelle date
              </label>
              <input
                id="new-impaye-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                disabled={loading}
              />
              <p className="mt-1 text-xs text-gray-500">
                La nouvelle opération sera enregistrée à cette date, marquée
                comme Non Payé, et utilisera le même montant en négatif.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={() => !loading && onClose()}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={loading}
          >
            Annuler
          </button>
          <button
            onClick={handleUpdateOperationDate}
            disabled={!newDate || loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading && (
              <svg
                className="animate-spin -ml-1 h-4 w-4 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
            )}
            Enregistrer
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default DateUpdateModal;
