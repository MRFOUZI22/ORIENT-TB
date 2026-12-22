import React from "react";
import { X } from "lucide-react";
import Modal from "./Modal";

const ExportModal = ({
  isOpen,
  onClose,
  exportDates,
  setExportDates,
  handleExportXLS,
  handleExportPDF,
  exportLoading,
  bankOptions,
  selectedBank,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            Exporter les opérations (Entreprise)
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date début
              </label>
              <input
                type="date"
                value={exportDates.startDate}
                onChange={(e) =>
                  setExportDates((prev) => ({
                    ...prev,
                    startDate: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date fin
              </label>
              <input
                type="date"
                value={exportDates.endDate}
                onChange={(e) =>
                  setExportDates((prev) => ({
                    ...prev,
                    endDate: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="bg-gray-50 p-4 rounded-md text-sm text-gray-700">
            <p>
              <span className="font-medium">Banque:</span>{" "}
              {bankOptions.find((b) => b.value === selectedBank)?.label}
            </p>
            {exportDates.startDate && exportDates.endDate && (
              <p>
                <span className="font-medium">Période:</span> Du{" "}
                {new Date(exportDates.startDate).toLocaleDateString("fr-FR")} au{" "}
                {new Date(exportDates.endDate).toLocaleDateString("fr-FR")}
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleExportXLS}
              disabled={exportLoading}
              className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportLoading ? "Export..." : "Exporter en XLS"}
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={exportLoading}
              className="flex-1 px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportLoading ? "Export..." : "Exporter en PDF"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ExportModal;
