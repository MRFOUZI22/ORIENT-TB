import React, { useState, useEffect } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { Box } from '@mui/material';
import { Book, Clock, User, Edit, Plus, Trash2 } from 'lucide-react';
import { formatDA } from '../utils/format';

const Changelog = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        const result = await window.api.getAllHistorique();
        if (result.success) {
          setHistory(result.data);
        } else {
          setError('Failed to load changelog.');
        }
      } catch (err) {
        setError('An error occurred while fetching the changelog.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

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

  const getActionColor = (action) => {
    switch (action) {
      case 'create':
        return 'green';
      case 'update':
        return 'blue';
      case 'delete':
        return 'red';
      default:
        return 'gray';
    }
  };

  // Format the record name based on the table
  const getRecordName = (entry) => {
    switch(entry.table_name) {
      case 'bordereaux':
        return entry.bordereau_name || `Bordereau #${entry.record_id}`;
      case 'discounts':
        return entry.discount_name || `Remise #${entry.record_id}`;
      case 'banking_transactions':
        return entry.nom_titre || `Transaction #${entry.record_id}`;
      case 'payment_items':
        return entry.nomTitre || `Élément #${entry.record_id}`;
      default:
        return `Record #${entry.record_id}`;
    }
  };

  // Format the additional info based on the table for the target column
  const getTargetInfo = (entry) => {
    switch(entry.table_name) {
      case 'bordereaux':
        return `${entry.bordereau_number ? `Numéro: ${entry.bordereau_number}` : ''}${entry.company_name ? ` | Société: ${entry.company_name}` : ''}`;
      case 'discounts':
        return `${entry.discount_company ? `Société: ${entry.discount_company}` : ''}${entry.discount_bank ? ` | Banque: ${entry.discount_bank}` : ''}`;
      case 'banking_transactions':
        return `${entry.montant ? `Montant: ${formatDA(entry.montant)}` : ''}${entry.bank ? ` | Banque: ${entry.bank}` : ''}`;
      case 'payment_items':
        return `${entry.pi_montant ? `Montant: ${formatDA(entry.pi_montant)}` : ''}${entry.pi_numeroCheque ? ` | Chèque: ${entry.pi_numeroCheque}` : ''}${entry.client ? ` | Client: ${entry.client}` : ''}`;
      default:
        return getRecordName(entry);
    }
  };

  const getTableNameDisplay = (tableName) => {
    switch(tableName) {
      case 'bordereaux':
        return 'Bordereau';
      case 'discounts':
        return 'Remise';
      case 'payment_items':
        return 'Élément de paiement';
      default:
        return tableName.replace('_', ' ');
    }
  };

  const columns = [
    {
      field: 'action',
      headerName: 'Action',
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => (
        <div className="flex items-center space-x-2">
          {getActionIcon(params.value)}
          <span className="capitalize font-medium text-sm">{params.value}</span>
        </div>
      ),
    },
    {
      field: 'table_name',
      headerName: 'Table',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <span className="font-medium text-sm">{getTableNameDisplay(params.value)}</span>
      ),
    },
    {
      field: 'target',
      headerName: 'Target',
      flex: 1.5,
      minWidth: 200,
      renderCell: (params) => (
        <div className="text-sm">
          <div className="font-medium text-gray-900 truncate max-w-[200px]">{getRecordName(params.row)}</div>
          <div className="text-gray-600 text-xs truncate max-w-[200px]">{getTargetInfo(params.row)}</div>
        </div>
      ),
    },
    {
      field: 'user_name',
      headerName: 'User',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <div className="flex items-center space-x-2">
          <User className="w-4 h-4 text-gray-500 flex-shrink-0" />
          <span className="text-sm truncate">{params.value || 'Utilisateur inconnu'}</span>
        </div>
      ),
    },
    {
      field: 'created_at',
      headerName: 'Date',
      flex: 1.2,
      minWidth: 150,
      renderCell: (params) => (
        <div className="flex items-center space-x-2">
          <Clock className="w-4 h-4 text-gray-500 flex-shrink-0" />
          <span className="text-sm">{new Date(params.value).toLocaleString()}</span>
        </div>
      ),
    },
  ];

  const rows = history.map((entry) => ({
    id: entry.id,
    ...entry,
    target: getTargetInfo(entry),
  }));

  if (loading) {
    return (
      <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-6">
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading changelog...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-6">
        <div className="text-center py-8 text-red-500">{error}</div>
      </div>
    );
  }

  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 overflow-hidden">
      <Box sx={{ 
        height: 'calc(100vh - 340px)', 
        width: '100%', 
        overflowX: 'auto',
        overflowY: 'hidden'
      }}>
        <DataGrid
          rows={rows}
          columns={columns}
          pageSize={100}
          rowsPerPageOptions={[25, 50, 100]}
          disableSelectionOnClick
          sx={{
            border: 'none',
            width: '100%',
            minWidth: 'max-content',
            '& .MuiDataGrid-root': {
              borderRadius: '0.75rem',
              width: '100%',
              minWidth: 'max-content',
            },
            '& .MuiDataGrid-cell': {
              borderBottom: '1px solid #e5e7eb',
              fontSize: '0.875rem',
            },
            '& .MuiDataGrid-columnHeader': {
              backgroundColor: '#f9fafb',
              borderBottom: '1px solid #e5e7eb',
              fontWeight: 600,
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            },
            '& .MuiDataGrid-row:hover': {
              backgroundColor: '#f9fafb',
            },
            '& .MuiDataGrid-virtualScroller': {
              overflowY: 'auto !important',
            },
          }}
          localeText={{
            noRowsLabel: (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg mb-6">
                  <Clock className="w-12 h-12 text-gray-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mb-3">
                  Aucun changement enregistré
                </h3>
                <p className="text-gray-600 mb-6 max-w-md">
                  Aucune modification n'a été enregistrée dans le système.
                </p>
              </div>
            ),
            MuiTablePagination: {
              labelRowsPerPage: 'Lignes par page',
              labelDisplayedRows: ({ from, to, count }) => `${from}–${to} sur ${count}`,
            },
          }}
        />
      </Box>
    </div>
  );
};

export default Changelog;
