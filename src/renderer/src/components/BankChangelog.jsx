import React, { useState, useEffect } from 'react';
import { Book, Clock, User, Edit, Plus, Trash2, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { formatDA } from '../utils/format';

const BankChangelogEntry = ({ entry }) => {
  const [isOpen, setIsOpen] = useState(false);

  const getActionIcon = (action) => {
    switch (action) {
      case 'create':
        return <Plus className="w-4 h-4 text-green-500" />;
      case 'update':
        return <Edit className="w-4 h-4 text-blue-500" />;
      case 'delete':
        return <Trash2 className="w-4 h-4 text-red-500" />;
      default:
        return <Book className="w-4 h-4 text-gray-500" />;
    }
  };

  const renderValues = (values) => {
    if (!values) return null;
    try {
      const parsed = typeof values === 'string' ? JSON.parse(values) : values;
      // Skip these fields as they're already shown in the main view
      const skipFields = ['id', 'created_at', 'updated_at', 'user_id', 'status'];
      
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2 text-xs mt-2">
          {Object.entries(parsed)
            .filter(([key]) => !skipFields.includes(key))
            .map(([key, value]) => (
              <div key={key} className="flex">
                <span className="font-semibold text-gray-600 w-36 truncate">{key}:</span>
                <span className="text-gray-800 truncate">
                  {key === 'date' && value ? new Date(value).toLocaleDateString() : String(value || '-')}
                </span>
              </div>
            ))}
        </div>
      );
    } catch (e) {
      return <p className="text-xs text-red-500 mt-2">Error parsing data: {e.message}</p>;
    }
  };

  const getTitle = (entry) => {
    if (entry.record_name) return entry.record_name;
    if (entry.table_name === 'banking_transactions') {
      try {
        const data = entry.new_values ? 
          (typeof entry.new_values === 'string' ? JSON.parse(entry.new_values) : entry.new_values) : 
          (entry.old_values ? (typeof entry.old_values === 'string' ? JSON.parse(entry.old_values) : entry.old_values) : null);
        
        if (data) {
          const type = data.operation_type === 'banque' ? 'Banque' : 'Entreprise';
          const amount = data.montant ? ` - ${formatDA(data.montant)}` : '';
          const checkNum = data.numero_cheque ? ` (Chèque #${data.numero_cheque})` : '';
          return `${type}${amount}${checkNum}`;
        }
      } catch (e) {
        console.error('Error parsing transaction data:', e);
      }
    }
    return `ID: ${entry.record_id}`;
  };

  return (
    <div className="p-4 border rounded-lg bg-gray-50 mb-2">
      <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
        <div className="flex items-center space-x-2 flex-1 min-w-0">
          {getActionIcon(entry.action)}
          <span className="font-semibold capitalize">{entry.action}</span>
          <span className="text-gray-600 truncate">
            {entry.table_name === 'banking_transactions' ? 'Transaction' : entry.table_name}: {getTitle(entry)}
          </span>
        </div>
        <div className="flex items-center space-x-4 flex-shrink-0 ml-2">
          <div className="text-sm text-gray-500 flex items-center space-x-2">
            <User className="w-4 h-4 flex-shrink-0" />
            <span className="whitespace-nowrap">{entry.user_name || 'System'}</span>
          </div>
          <div className="text-sm text-gray-500 flex items-center space-x-2">
            <Clock className="w-4 h-4 flex-shrink-0" />
            <span className="whitespace-nowrap">
              {new Date(entry.created_at).toLocaleString()}
            </span>
          </div>
          {isOpen ? 
            <ChevronUp className="w-5 h-5 text-gray-500 flex-shrink-0" /> : 
            <ChevronDown className="w-5 h-5 text-gray-500 flex-shrink-0" />
          }
        </div>
      </div>
      {isOpen && (
        <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
          {entry.action === 'update' && entry.old_values && (
            <div>
              <h4 className="font-semibold text-sm mb-1 text-gray-700">Anciennes valeurs:</h4>
              {renderValues(entry.old_values)}
            </div>
          )}
          {(entry.action === 'create' || entry.action === 'update') && entry.new_values && (
            <div>
              <h4 className="font-semibold text-sm mb-1 text-gray-700">
                {entry.action === 'create' ? 'Détails' : 'Nouvelles valeurs'}:
              </h4>
              {renderValues(entry.new_values)}
            </div>
          )}
          {entry.action === 'delete' && entry.old_values && (
            <div>
              <h4 className="font-semibold text-sm mb-1 text-gray-700">Données supprimées:</h4>
              {renderValues(entry.old_values)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const BankChangelog = ({ bankCode, operationType, showAll = false }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  const fetchHistory = async (search = '', pageNum = 1) => {
    try {
      setLoading(true);
      setHistory([]);
      
      // Get bank-specific history if bankCode is provided
      let result;
      if (bankCode) {
        result = await window.api.getBankHistorique(bankCode, operationType, search, limit, (pageNum - 1) * limit);
      } else {
        result = await window.api.getAllHistorique(search, limit, (pageNum - 1) * limit);
      }
      
      if (result.success) {
        setHistory(result.data);
        setTotalPages(Math.ceil((result.total || result.data.length) / limit));
      } else {
        setError('Failed to load changelog.');
      }
    } catch (err) {
      console.error('Error fetching changelog:', err);
      setError('An error occurred while fetching the changelog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [bankCode, operationType]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchHistory(searchTerm, 1);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
    fetchHistory(searchTerm, newPage);
  };

  if (loading && history.length === 0) {
    return (
      <div className="text-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
        <p className="mt-2 text-gray-600">Chargement de l'historique...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border-l-4 border-red-400 p-4 my-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-lg font-medium text-gray-900">Historique des opérations</h2>
        <p className="mt-1 text-sm text-gray-500">
          Toutes les modifications apportées aux transactions {bankCode ? `de la banque ${bankCode}` : ''}
        </p>
        
        <form onSubmit={handleSearch} className="mt-4 flex space-x-2">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Rechercher dans l'historique..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Rechercher
          </button>
        </form>
      </div>
      
      <div className="divide-y divide-gray-200">
        {history.length > 0 ? (
          <>
            <div className="overflow-y-auto" style={{ maxHeight: 'calc(100vh - 250px)' }}>
              {history.map((entry) => (
                <BankChangelogEntry key={`${entry.id}-${entry.updated_at}`} entry={entry} />
              ))}
            </div>
            
            {totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page === 1}
                    className={`relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md ${
                      page === 1 ? 'bg-gray-100 text-gray-400' : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Précédent
                  </button>
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page === totalPages}
                    className={`ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md ${
                      page === totalPages ? 'bg-gray-100 text-gray-400' : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Suivant
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Affichage de <span className="font-medium">{(page - 1) * limit + 1}</span> à{' '}
                      <span className="font-medium">
                        {Math.min(page * limit, (history[0]?.total || 0) + (page - 1) * limit)}
                      </span>{' '}
                      sur <span className="font-medium">{history[0]?.total || history.length}</span> résultats
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => handlePageChange(page - 1)}
                        disabled={page === 1}
                        className={`relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium ${
                          page === 1 ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Précédent</span>
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                      </button>
                      
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        // Show pages around current page
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (page <= 3) {
                          pageNum = i + 1;
                        } else if (page >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = page - 2 + i;
                        }
                        
                        return (
                          <button
                            key={pageNum}
                            onClick={() => handlePageChange(pageNum)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              page === pageNum
                                ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                      
                      <button
                        onClick={() => handlePageChange(page + 1)}
                        disabled={page === totalPages}
                        className={`relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium ${
                          page === totalPages ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Suivant</span>
                        <ChevronRight className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12">
            <Book className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun historique trouvé</h3>
            <p className="mt-1 text-sm text-gray-500">
              Aucune modification n'a encore été enregistrée.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BankChangelog;
