import React from "react";
import { X } from "lucide-react";
import Modal from "./Modal";

const DeleteConfirmationModal = ({
  isOpen,
  onClose,
  operationToDelete,
  confirmDeleteOperation,
  loading,
  formatDate,
  formatCurrency,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            Confirmer la suppression
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="mb-6">
          <p className="text-gray-600">
            Êtes-vous sûr de vouloir supprimer cette opération ?
          </p>
          {operationToDelete && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium">Date:</span>{" "}
                  {formatDate(operationToDelete.date)}
                </p>
                <p>
                  <span className="font-medium">Nom de Titre:</span>{" "}
                  {operationToDelete.nom_titre}
                </p>
                <p>
                  <span className="font-medium">N° Chèque:</span>{" "}
                  {operationToDelete.numero_cheque}
                </p>
                <p>
                  <span className="font-medium">Montant:</span>
                  <span
                    className={`font-semibold ml-1 ${
                      operationToDelete.montant >= 0
                        ? "text-green-600"
                        : "text-red-600"
                    }`}
                  >
                    {formatCurrency(operationToDelete.montant)}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 font-medium"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={confirmDeleteOperation}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Suppression..." : "Supprimer"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default DeleteConfirmationModal;
