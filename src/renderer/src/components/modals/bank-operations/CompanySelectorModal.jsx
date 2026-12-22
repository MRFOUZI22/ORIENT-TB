import React from 'react';
import { Building2 } from 'lucide-react';

const CompanySelectorModal = ({ isOpen, onClose, companies, selectedCompany, onSelectCompany }) => {
  if (!isOpen) return null;

  const handleSelect = (company) => {
    onSelectCompany(company);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Building2 className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">Sélectionner une société</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="max-h-96 overflow-y-auto">
          <div className="p-2">
            {companies.map((company) => (
              <button
                key={company.id}
                onClick={() => handleSelect(company)}
                className={`w-full text-left px-4 py-3 rounded-lg transition-all duration-200 ${
                  selectedCompany === company.name
                    ? "bg-blue-50 border-2 border-blue-500 text-blue-700"
                    : "hover:bg-gray-50 border-2 border-transparent text-gray-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{company.name}</span>
                  {selectedCompany === company.name && (
                    <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompanySelectorModal;
