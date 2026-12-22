import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import ContextMenuInput from '../ContextMenuInput';
import AddressSelect from '../AddressSelect';

const BordereauFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  title,
  bordereauForm,
  setBordereauForm,
  loading,
  submitButtonText,
  isEdit = false,
  selectedBordereau
}) => {
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);

  useEffect(() => {
    const fetchCompanies = async () => {
      if (!isOpen) return;
      
      setLoadingCompanies(true);
      try {
        const result = await window.api.getAllCompanies();
        if (result && result.success) {
          setCompanies(result.data || []);
        } else {
          console.error('Failed to fetch companies:', result?.error);
        }
      } catch (error) {
        console.error('Error fetching companies:', error);
      } finally {
        setLoadingCompanies(false);
      }
    };

    fetchCompanies();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-2xl border border-white/20">
        <div className="px-8 py-6 border-b border-gray-200/50 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 backdrop-blur-sm rounded-t-3xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600 mt-1 font-medium">
                {isEdit ? "Modifiez les informations du bordereau" : "Créez un nouveau bordereau"}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white/80 transition-all duration-200 hover:scale-105"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <form onSubmit={onSubmit} className="px-8 py-6">
          <div className="space-y-6">
            {/* First Row: Address (2 cols) + Creation Date (1 col) */}
            <div className="grid grid-cols-3 gap-6">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Adresse *</label>
                <AddressSelect
                  value={bordereauForm.address_id || null}
                  onChange={(addressId) => setBordereauForm(prev => ({ ...prev, address_id: addressId }))}
                  placeholder="Sélectionnez ou recherchez une adresse"
                  isRequired={true}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date de création *</label>
                <ContextMenuInput
                  value={bordereauForm.date_creation || ''}
                  onChange={(e) => setBordereauForm(prev => ({ ...prev, date_creation: e.target.value }))}
                >
                  <input
                    type="date"
                    name="date_creation"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                    required
                  />
                </ContextMenuInput>
              </div>
            </div>

            {/* Second Row: Destination (2 cols) + Send Date (1 col) */}
            <div className="grid grid-cols-3 gap-6">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Destination *</label>
                <AddressSelect
                  value={bordereauForm.destination_id || null}
                  onChange={(destinationId) => setBordereauForm(prev => ({ ...prev, destination_id: destinationId }))}
                  placeholder="Sélectionnez ou recherchez une destination"
                  isRequired={true}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date d'envoi *</label>
                <ContextMenuInput
                  value={bordereauForm.date_envoi}
                  onChange={(e) => setBordereauForm(prev => ({ ...prev, date_envoi: e.target.value }))}
                >
                  <input
                    type="date"
                    name="date_envoi"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                    required
                  />
                </ContextMenuInput>
              </div>
            </div>

            {/* Third Row: Société (full-width, centered) */}
            <div className="flex justify-center">
              <div className="w-full max-w-md">
                <label className="block text-sm font-medium text-gray-700 mb-2 text-center">Société *</label>
                {loadingCompanies ? (
                  <div className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                    Chargement des sociétés...
                  </div>
                ) : (
                  <select
                    name="company_id"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors bg-white text-center"
                    value={bordereauForm.company_id || ''}
                    onChange={(e) => setBordereauForm(prev => ({
                      ...prev, 
                      company_id: e.target.value,
                      company_name: e.target.options[e.target.selectedIndex]?.text || ''
                    }))}
                    required
                  >
                    <option value="">Sélectionnez une société</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* User field for edit mode */}
            {isEdit && (
              <div className="flex justify-center">
                <div className="w-full max-w-md">
                  <label className="block text-sm font-medium text-gray-700 mb-2 text-center">Utilisateur</label>
                  <input
                    type="text"
                    name="user"
                    value={bordereauForm.user}
                    readOnly
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed text-gray-500 text-center"
                  />
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200/50">
            <button 
              type="button" 
              onClick={onClose}
              className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white/80 transition-all duration-200 hover:scale-105"
            >
              Annuler
            </button>
            <button 
              type="submit" 
              className={`px-6 py-2.5 bg-gradient-to-r ${isEdit ? 'from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700' : 'from-green-600 to-green-700 hover:from-green-700 hover:to-green-800'} text-white rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl`} 
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>{isEdit ? "Modification..." : "Création..."}</span>
                </>
              ) : (
                submitButtonText
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BordereauFormModal;
