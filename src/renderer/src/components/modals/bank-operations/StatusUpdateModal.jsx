import React from 'react';
import { X, CheckCircle } from "lucide-react";
import { effectiveBankingStatus, statusLabelFr } from '../../../utils/bankingTransactionStatus';

function StatusUpdateModal({ 
  isOpen, 
  onClose, 
  operation, 
  newStatus, 
  setNewStatus, 
  onUpdate, 
  loading,
  formatCurrency 
}) {
  if (!isOpen) return null;

  const statusOptions = [
    { value: 'unconfirmed', label: 'Non confirmé' },
    { value: 'pending', label: 'En attente' },
    { value: 'confirmed', label: 'Confirmé' },
    { value: 'impayé', label: 'Impayé' }
  ];

  const eff = operation ? effectiveBankingStatus(operation) : null;
  const currentStatusLabel = eff ? statusLabelFr(eff) : 'N/A';
  const badgeClass =
    eff === 'confirmed' ? 'bg-green-100 text-green-800' :
    eff === 'impayé' ? 'bg-red-100 text-red-800' :
    eff === 'unconfirmed' ? 'bg-red-50 text-red-800' :
    eff === 'pending' ? 'bg-yellow-100 text-yellow-800' :
    'bg-gray-100 text-gray-800';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black opacity-50" onClick={onClose}></div>
      <div className="relative bg-white rounded-lg shadow-xl p-6 m-4 max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-blue-500" />
            Mettre à jour le statut
          </h3>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Détails de l'opération</h4>
            <div className="text-sm space-y-1">
              <div><span className="text-gray-500">Date:</span> {operation?.date?.split('T')[0]}</div>
              <div><span className="text-gray-500">Titre:</span> {operation?.nom_titre}</div>
              <div><span className="text-gray-500">Montant:</span> {formatCurrency(operation?.montant)}</div>
              <div><span className="text-gray-500">Statut actuel:</span> 
                <span className={`ml-1 px-2 py-0.5 rounded text-xs font-medium ${badgeClass}`}>
                  {currentStatusLabel}
                </span>
              </div>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Nouveau statut</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              disabled={loading}
            >
              <option value="">Sélectionner un statut...</option>
              {statusOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-gray-200">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={onUpdate}
            disabled={loading || !newStatus}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Mise à jour...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                Mettre à jour
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default StatusUpdateModal;
