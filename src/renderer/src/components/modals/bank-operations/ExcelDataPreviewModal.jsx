import React from "react";
import { X, CheckCircle } from "lucide-react";
import Modal from "./Modal";
import { formatDA } from '../../../utils/format';

const ExcelDataPreviewModal = ({
  isOpen,
  onClose,
  excelData,
  handleImportExcelData,
  loading,
}) => {
  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("fr-FR");
    } catch (e) {
      return dateString;
    }
  };

  const formatDisplayDate = (dateString) => {
    if (!dateString) return "";
    try {
      // Try to parse the date if it's in Excel serial number format
      if (typeof dateString === "number" && dateString > 0) {
        const excelEpoch = new Date(1899, 11, 30);
        const date = new Date(
          excelEpoch.getTime() + (dateString - 1) * 24 * 60 * 60 * 1000
        );
        return date.toLocaleDateString("fr-FR");
      }
      // If it's already a date string
      const date = new Date(dateString);
      return isNaN(date.getTime())
        ? dateString
        : date.toLocaleDateString("fr-FR");
    } catch (e) {
      return dateString;
    }
  };

  // Format amount for display
  const formatAmount = (amount) => {
    try {
      return formatDA(amount);
    } catch (e) {
      return amount;
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-5xl">
      <div className="p-6 w-full max-w-5xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Aperçu des données Excel</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-1 hover:bg-gray-100 rounded-full"
            disabled={loading}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-yellow-400"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700">
                Veuillez vérifier les données avant l'importation. Seules les
                lignes correctement formatées seront importées.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto mb-6" style={{ maxHeight: "60vh" }}>
          <table className="min-w-full bg-white border border-gray-200 rounded-lg overflow-hidden">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">
                  Nom du Titre
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">
                  N° Chèque
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">
                  Montant (DA)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {excelData.length === 0 ? (
                <tr>
                  <td
                    colSpan="4"
                    className="px-4 py-4 text-center text-sm text-gray-500"
                  >
                    Aucune donnée à afficher
                  </td>
                </tr>
              ) : (
                excelData.map((row, index) => (
                  <tr
                    key={index}
                    className={`${
                      index % 2 === 0 ? "bg-white" : "bg-gray-50"
                    } ${
                      !row.date || !row.nom_titre || !row.montant
                        ? "bg-red-50"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 border-b">
                      {formatDisplayDate(row.date)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 border-b">
                      {row.nom_titre || (
                        <span className="text-red-500">Champ requis</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 border-b">
                      {row.numero_cheque || "-"}
                    </td>
                    <td
                      className={`px-4 py-3 whitespace-nowrap text-sm text-right font-medium border-b ${
                        parseFloat(row.montant) >= 0
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {formatAmount(row.montant)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-200">
          <div className="text-sm text-gray-500">
            {excelData.length} opération(s) chargée(s)
            {excelData.some((r) => !r.date || !r.nom_titre || !r.montant) && (
              <span className="ml-2 text-red-500">
                - Les lignes en rouge ne seront pas importées (champs manquants)
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              disabled={loading}
            >
              Annuler
            </button>
            <button
              onClick={handleImportExcelData}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading || excelData.length === 0}
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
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
                  Importation...
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  Confirmer l'importation
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ExcelDataPreviewModal;
