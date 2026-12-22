import React from 'react';
import { X, Building2, MapPin, Phone, Mail, User, CreditCard, Calculator } from 'lucide-react';
import { formatDA } from '../utils/format';

const BankDetailModal = ({ isOpen, bank, onClose }) => {
  if (!isOpen || !bank) return null;

  const formatCurrency = (amount) => formatDA(amount);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            Détails de la banque
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-700">Nom:</span>
              <span>{bank.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-700">Code:</span>
              <span>{bank.code}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-700">Adresse:</span>
              <span>{bank.address}</span>
            </div>
            {bank.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-green-600" />
                <span>{bank.phone}</span>
              </div>
            )}
            {bank.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" />
                <span>{bank.email}</span>
              </div>
            )}
            {bank.contact_person && (
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gray-600" />
                <span>{bank.contact_person}</span>
              </div>
            )}
          </div>
          
          <div className="flex justify-end pt-6 border-t">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BankDetailModal;

