import React, { useEffect, useState } from "react";
import { X, HelpCircle } from "lucide-react";
import Modal from "./Modal";
import ContextMenuInput from "../../ContextMenuInput";

const AddEditOperationModal = ({
  isOpen,
  onClose,
  editingOperation,
  operationForm,
  handleFormChange,
  handleAddOperation,
  loading,
  activeTab,
  bankOptions,
  selectedBank,
  formatCurrency,
  bankDetails,
  companies,
  selectedCompany,
}) => {
  const [tvaRates, setTvaRates] = useState([]);
  const [tvaLoading, setTvaLoading] = useState(false);

  // Load TVA rates when modal opens
  useEffect(() => {
    const loadTva = async () => {
      try {
        setTvaLoading(true);
        const res = await window.api.getAllTvaRates();
        if (res && res.success && Array.isArray(res.data)) {
          setTvaRates(res.data);
        } else {
          setTvaRates([]);
        }
      } catch (_) {
        setTvaRates([]);
      } finally {
        setTvaLoading(false);
      }
    };
    if (isOpen) loadTva();
  }, [isOpen]);

  // Set default TVA rate when transaction type changes to 'commission' or 'other'
  useEffect(() => {
    if ((operationForm.transactionType === 'commission' || operationForm.transactionType === 'other') && tvaRates.length > 0 && !operationForm.tva_rate_id) {
      // Find 19% TVA rate
      const nineteenPercentRate = tvaRates.find(rate => rate.rate === 19);
      if (nineteenPercentRate) {
        handleFormChange({
          target: {
            name: 'tva_rate_id',
            value: nineteenPercentRate.id.toString()
          }
        });
      }
    }
  }, [operationForm.transactionType, tvaRates, operationForm.tva_rate_id, handleFormChange]);

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {editingOperation ? "Modifier" : "Ajouter"} une opération -{" "}
            {activeTab === "entreprise" ? "Entreprise" : "Banque"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form className="space-y-4">
          {/* Uniform form grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Type (1-col) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type de transaction *</label>
              <ContextMenuInput value={operationForm.transactionType} onChange={handleFormChange}>
                <select
                  name="transactionType"
                  value={operationForm.transactionType}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="versement">Versement</option>
                  <option value="cheque">Chèque</option>
                  {activeTab === 'banque' && <option value="virement">Virement</option>}
                  {activeTab === 'banque' && <option value="commission">Commission</option>}
                  <option value="other">Autre</option>
                </select>
              </ContextMenuInput>
            </div>

            {/* Date (1-col) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <ContextMenuInput value={operationForm.date} onChange={handleFormChange}>
                <input
                  type="date"
                  name="date"
                  value={operationForm.date}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </ContextMenuInput>
            </div>

            {/* Libellé (2-col) */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Libellé *</label>
              <ContextMenuInput value={operationForm.nomTitre} onChange={handleFormChange}>
                <input
                  type="text"
                  name="nomTitre"
                  value={operationForm.nomTitre}
                  onChange={handleFormChange}
                  placeholder="Ex: Salaire, Frais bancaires, Virement..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </ContextMenuInput>
            </div>

            {/* Référence (1-col) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Référence{(operationForm.transactionType === "cheque" || operationForm.transactionType === "commission") ? " *" : ""}
              </label>
              <ContextMenuInput value={operationForm.reference || ""} onChange={handleFormChange}>
                <input
                  type="text"
                  name="reference"
                  value={operationForm.reference || ""}
                  onChange={handleFormChange}
                  placeholder="Ex: REF-2025-001"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required={operationForm.transactionType === "cheque" || operationForm.transactionType === "commission"}
                />
              </ContextMenuInput>
            </div>

            {/* Montant (1-col) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Montant (DZD) *</label>
              <ContextMenuInput value={operationForm.montant} onChange={handleFormChange}>
                <input
                  type="number"
                  inputMode="decimal"
                  name="montant"
                  value={operationForm.montant}
                  onChange={handleFormChange}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="Montant positif pour crédit, négatif pour débit"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                  step="0.01"
                  required
                />
              </ContextMenuInput>
              <p className="text-sm text-gray-500 mt-1">Utilisez un montant négatif pour les débits (ex: -2500)</p>
            </div>
          </div>

          {(operationForm.transactionType === 'commission' || operationForm.transactionType === 'other') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                TVA %
              </label>
              <ContextMenuInput value={operationForm.tva_rate_id || ""} onChange={handleFormChange}>
                <select
                  name="tva_rate_id"
                  value={operationForm.tva_rate_id || ""}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="">Sans TVA</option>
                  {tvaLoading ? (
                    <option value="" disabled>Chargement...</option>
                  ) : (
                    tvaRates.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label ? `${r.label} (${r.rate}%)` : `${r.rate}%`}
                      </option>
                    ))
                  )}
                </select>
              </ContextMenuInput>
            </div>
          )}

          

          <div className="bg-gray-50 p-4 rounded-md">
            <h4 className="font-medium text-gray-700 mb-2">Aperçu</h4>
            <div className="text-sm text-gray-600 space-y-1">
              <p>
                <span className="font-medium">Banque:</span>{" "}
                {bankOptions.find((b) => b.value === selectedBank)?.label}
              </p>
              <p>
                <span className="font-medium">Type:</span>{" "}
                {activeTab === "entreprise"
                  ? "Opération Entreprise"
                  : "Opération Banque"}
              </p>
              {operationForm.montant && (
                <>
                  <p>
                    <span className="font-medium">Montant:</span>
                    <span
                      className={`font-semibold ml-1 ${
                        parseFloat(operationForm.montant) >= 0
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {formatCurrency(parseFloat(operationForm.montant) || 0)}
                    </span>
                  </p>
                  
                </>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 font-medium"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleAddOperation}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading
                ? editingOperation
                  ? "Modification..."
                  : "Ajout..."
                : editingOperation
                ? "Modifier"
                : "Ajouter"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default AddEditOperationModal;
