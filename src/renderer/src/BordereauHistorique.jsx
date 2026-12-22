import React, { useState, useEffect } from "react";
import { formatDA } from './utils/format';
import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import {
  FileText,
  Search,
  X,
  AlertTriangle,
  Copy,
  Clipboard,
  Filter,
} from "lucide-react";
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import ContextMenuInput from './components/ContextMenuInput';

function BordereauHistorique({ user, onLogout, onNavigate, currentPage }) {
  const [paymentItems, setPaymentItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebarCollapsed');
    return saved === 'true';
  });

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [showAdvancedSearchModal, setShowAdvancedSearchModal] = useState(false);
  const [advancedSearchFilters, setAdvancedSearchFilters] = useState({
    dateCreation: "",
    nomTitre: "",
    numeroCheque: "",
    numeroFacture: "",
    client: "",
    montant: "",
    bordereau_name: "",
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const newValue = !prev;
      localStorage.setItem('sidebarCollapsed', newValue.toString());
      return newValue;
    });
  };

  const [showPaymentItemModal, setShowPaymentItemModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [paymentType, setPaymentType] = useState("cheque");
  
  // Payment item form state
  const [paymentItemForm, setPaymentItemForm] = useState({
    nomTitre: "",
    numeroCheque: "",
    montant: "",
    client: "",
    numeroFacture: "",
  });

  const [paginationModel, setPaginationModel] = useState({
    pageSize: 100,
    page: 0
  });

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedData, setCopiedData] = useState(null);


  useEffect(() => {
    fetchPaymentItems();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [paymentItems, searchTerm, advancedSearchFilters]);

  const fetchPaymentItems = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await window.api.getAllPaymentItems();
      if (result.success) {
        setPaymentItems(result.data);
      } else {
        setError(result.error || "Erreur lors du chargement des éléments de paiement");
        toast.error("Erreur lors du chargement des données");
      }
    } catch (error) {
      console.error("Error fetching payment items:", error);
      setError("Erreur de connexion à la base de données");
      toast.error("Erreur de connexion");
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = paymentItems;

    // Filter by search term (searches in both nomTitre and numeroCheque)
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        (item.nomTitre && item.nomTitre.toLowerCase().includes(searchLower)) ||
        (item.numeroCheque && item.numeroCheque.toLowerCase().includes(searchLower))
      );
    }

    // Apply advanced search filters
    const { dateCreation, nomTitre, numeroCheque, numeroFacture, client, montant, bordereau_name } = advancedSearchFilters;

    // Advanced: date creation filter
    if (dateCreation && dateCreation.trim()) {
      filtered = filtered.filter(item => {
        if (!item.bordereau_date_creation) return false;
        const itemDate = new Date(item.bordereau_date_creation).toISOString().split("T")[0];
        return itemDate === dateCreation;
      });
    }

    // Advanced: Numero Facture filter
    if (numeroFacture && numeroFacture.trim()) {
      const numeroFactureLower = numeroFacture.toLowerCase();
      filtered = filtered.filter(item =>
        item.numeroFacture && item.numeroFacture.toLowerCase().includes(numeroFactureLower)
      );
    }

    // Advanced: Nom de Titre filter
    if (nomTitre && nomTitre.trim()) {
      const nomTitreLower = nomTitre.toLowerCase();
      filtered = filtered.filter(item =>
        item.nomTitre && item.nomTitre.toLowerCase().includes(nomTitreLower)
      );
    }

    // Advanced: Numéro Chèque filter
    if (numeroCheque && numeroCheque.trim()) {
      const numChequeLower = numeroCheque.toLowerCase();
      filtered = filtered.filter(item =>
        item.numeroCheque && item.numeroCheque.toLowerCase().includes(numChequeLower)
      );
    }

    // Advanced: Client filter
    if (client && client.trim()) {
      const clientLower = client.toLowerCase();
      filtered = filtered.filter(item =>
        item.client && item.client.toLowerCase().includes(clientLower)
      );
    }

    // Advanced: Montant filter
    if (montant && montant.trim()) {
      const montantValue = Number(montant);
      filtered = filtered.filter(item =>
        Number(item.montant || 0) === montantValue
      );
    }

    // Advanced: Bordereau filter
    if (bordereau_name && bordereau_name.trim()) {
      const bordereauLower = bordereau_name.toLowerCase();
      filtered = filtered.filter(item =>
        item.bordereau_name && item.bordereau_name.toLowerCase().includes(bordereauLower)
      );
    }

    setFilteredItems(filtered);
  };

  const handleSearchChange = (value) => {
    setSearchTerm(value);
  };

  const clearSearch = () => {
    setSearchTerm('');
  };

  const columns = [
    {
      field: 'bordereau_date_creation',
      headerName: 'Date Création',
      flex: 1,
      minWidth: 150,
      valueFormatter: (value) => formatDate(value),
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'bordereau_date_creation')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {formatDate(params.value)}
        </div>
      )
    },
    {
      field: 'nomTitre',
      headerName: 'Nom de Titre',
      flex: 1,
      minWidth: 150,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'nomTitre')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'numeroCheque',
      headerName: 'N° Chèque',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'numeroCheque')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'montant',
      headerName: 'Montant',
      flex: 1,
      minWidth: 120,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => formatCurrency(value),
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'montant')}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {formatCurrency(params.value)}
        </div>
      )
    },
    {
      field: 'numeroFacture',
      headerName: 'N° Facture',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'numeroFacture')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'client',
      headerName: 'Client',
      flex: 1,
      minWidth: 150,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'client')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'bordereau_name',
      headerName: 'Bordereau',
      flex: 1,
      minWidth: 150,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'bordereau_name')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    }
  ];

  const rows = filteredItems.map((item, index) => ({
    id: item.id || index,
    ...item
  }));

  const formatCurrency = (amount) => formatDA(amount);

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const raw = String(dateString);
    // Handle 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS'
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    // Handle already formatted 'DD/MM/YYYY'
    const frMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (frMatch) return `${frMatch[1]}/${frMatch[2]}/${frMatch[3]}`;
    // Fallback to Date parsing
    try {
      const d = new Date(raw.replace(' ', 'T'));
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    } catch {
      return raw;
    }
  };


  const handleEditItem = (item) => {
    setEditMode(true);
    setEditItem(item);
    setPaymentItemForm({
      nomTitre: item.nomTitre || "",
      numeroCheque: item.numeroCheque || "",
      montant: item.montant || "",
      client: item.client || "",
      numeroFacture: item.numeroFacture || "",
    });
    setPaymentType(item.type || "cheque");
    setShowPaymentItemModal(true);
  };

  const handleDeleteItem = async (item) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cet élément ?")) return;
    
    try {
      const result = await window.api.deletePaymentItem(item.id);
      if (result.success) {
        toast.success("Élément supprimé avec succès");
        fetchPaymentItems(); // Refresh the list
      } else {
        toast.error(result.error || "Erreur lors de la suppression");
      }
    } catch (error) {
      toast.error("Erreur lors de la suppression");
    }
  };

  // Context menu handlers
  const handleContextMenu = (event, params, field = null) => {
    console.log('Context menu triggered:', event, params, field);
    event.preventDefault();
    event.stopPropagation();
    
    const rowData = params?.row || params;
    if (!rowData) {
      console.log('No row data found');
      return;
    }
    
    setSelectedRowData(rowData);
    setSelectedCellField(field);
    setContextMenu({
      mouseX: event.clientX + 2,
      mouseY: event.clientY - 6,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
    setSelectedRowData(null);
    setSelectedCellField(null);
  };

  const handleCopyCell = async () => {
    if (selectedRowData && selectedCellField) {
      try {
        const cellValue = selectedRowData[selectedCellField] || '';
        await navigator.clipboard.writeText(String(cellValue));
        toast.success("Cellule copiée");
      } catch (error) {
        console.error('Erreur lors de la copie de la cellule:', error);
        toast.error('Erreur lors de la copie de la cellule');
      }
    }
    handleCloseContextMenu();
  };

  const handleCopyRow = () => {
    if (selectedRowData) {
      setCopiedData({
        nomTitre: selectedRowData.nomTitre,
        numeroCheque: selectedRowData.numeroCheque,
        montant: selectedRowData.montant,
        client: selectedRowData.client,
        numeroFacture: selectedRowData.numeroFacture
      });
      toast.success("Ligne copiée");
    }
    handleCloseContextMenu();
  };

  const handlePasteRow = () => {
    if (copiedData) {
      toast.info("Veuillez coller dans un bordereau spécifique");
    }
    handleCloseContextMenu();
  };



  return (
    <div className="flex bg-gradient-to-br from-gray-50 to-gray-100 font-sans">
      <Sidebar 
        onNavigate={onNavigate} 
        onLogout={onLogout} 
        currentPage={currentPage} 
        user={user}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />
      <main className={`flex-1 flex flex-col min-w-0 ${isSidebarCollapsed} transition-all duration-300`}>
        {/* Fixed Header Section */}
        <div className="flex-none px-4 sm:px-6 lg:px-10 py-6 bg-transparent">
          <ToastContainer {...TOAST_CONFIG} />
        </div>
        {/* Scrollable Content Section */}
        <div className="flex-1 overflow-hidden px-4 sm:px-6 lg:px-10 pb-6 flex flex-col">
          {loading ? (
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Chargement...</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
                {error}
              </div>
              )}

              {/* Header Section with Search */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h2 className="text-xl font-bold text-gray-900">Historique des Bordereaux</h2>
                    <p className="text-sm text-gray-600 font-medium">Recherche et consultation de tous les éléments de paiement</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 z-10" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Rechercher..."
                        className="w-64 pl-7 pr-7 py-1.5 text-sm rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                      />
                      {searchTerm && (
                        <button
                          onClick={clearSearch}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 z-10"
                          title="Effacer la recherche"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* Advanced Search Button */}
                    <button
                      onClick={() => setShowAdvancedSearchModal(true)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-sm border border-gray-200 rounded-lg hover:bg-white/90 transition-all duration-200 shadow-sm text-sm"
                    >
                      <Filter className="w-3 h-3" />
                      <span className="text-xs font-medium">Recherche avancée</span>
                    </button>

                    <div className="flex gap-2 items-center">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <span className="text-gray-700 font-medium">{filteredItems.length} élément(s) trouvé(s)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bordereaux List */}
              {paymentItems.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <FileText className="w-12 h-12 text-blue-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun élément trouvé
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Aucun élément de paiement trouvé
                  </p>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <FileText className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun élément trouvé
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Aucun élément de paiement ne correspond à vos critères
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <Box 
                    sx={{ height: 'calc(100vh - 280px)', width: '100%', overflowX: 'hidden' }} 
                    className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0"
                    onContextMenu={(event) => {
                      const target = event.target.closest('[data-id]');
                      if (target) {
                        const rowId = target.getAttribute('data-id');
                        const rowData = rows.find(row => row.id.toString() === rowId);
                        if (rowData) {
                          handleContextMenu(event, { row: rowData });
                        }
                      }
                    }}
                  >
                    <DataGrid
                      rows={rows}
                      columns={columns}
                      paginationModel={paginationModel}
                      onPaginationModelChange={setPaginationModel}
                      pageSizeOptions={[10, 50, 100]}
                      disableRowSelectionOnClick
                      onRowDoubleClick={(params) => {
                        if (params.row.bordereau_id) {
                          onNavigate('bordereau-detail', params.row.bordereau_id);
                        }
                      }}
                      slotProps={{
                        row: {
                          onContextMenu: (event) => {
                            const rowId = event.currentTarget.getAttribute('data-id');
                            const rowData = rows.find(row => row.id.toString() === rowId);
                            if (rowData) {
                              handleContextMenu(event, { row: rowData });
                            }
                          },
                        },
                      }}
                      sx={{
                        border: 'none',
                        '& .MuiDataGrid-root': {
                          borderRadius: '0.75rem',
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
                            <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg mb-6">
                              <FileText className="w-12 h-12 text-gray-600" />
                            </div>
                            <h3 className="text-2xl font-bold text-gray-800 mb-3">
                              Aucun élément trouvé
                            </h3>
                            <p className="text-gray-600 mb-6 max-w-md mx-auto">
                              Aucun élément de paiement trouvé
                            </p>
                          </div>
                        ),
                        MuiTablePagination: {
                          labelRowsPerPage: 'Lignes par page',
                          labelDisplayedRows: ({ from, to, count }) => `${from}–${to} sur ${count}`,
                        },
                      }}
                    />
                    
                    {/* Context Menu */}
                    <Menu
                      open={contextMenu !== null}
                      onClose={handleCloseContextMenu}
                      anchorReference="anchorPosition"
                      anchorPosition={
                        contextMenu !== null
                          ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
                          : undefined
                      }
                      slotProps={{
                        paper: {
                          sx: {
                            minWidth: 180,
                            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                            border: '1px solid #e5e7eb',
                            borderRadius: '0.5rem',
                          }
                        }
                      }}
                    >
                      {selectedCellField && (
                        <MenuItem onClick={handleCopyCell} sx={{ py: 1.5, px: 2 }}>
                          <ListItemIcon>
                            <Copy className="w-4 h-4" />
                          </ListItemIcon>
                          <ListItemText 
                            primary="Copier" 
                            primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 500 }}
                          />
                        </MenuItem>
                      )}
                    </Menu>
                  </Box>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Advanced Search Modal */}
      {showAdvancedSearchModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Recherche avancée
            </h3>
            <div className="space-y-4">
              {/* Date Création */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date Création
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.dateCreation}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      dateCreation: e.target.value,
                    }))
                  }
                >
                  <input
                    type="date"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </ContextMenuInput>
              </div>

              {/* Nom de Titre */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nom de Titre
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.nomTitre}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      nomTitre: e.target.value,
                    }))
                  }
                >
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le nom de titre"
                  />
                </ContextMenuInput>
              </div>

              {/* Numéro Chèque */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  N° Chèque
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.numeroCheque}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      numeroCheque: e.target.value,
                    }))
                  }
                >
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le numéro de chèque"
                  />
                </ContextMenuInput>
              </div>

              {/* Client */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.client}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      client: e.target.value,
                    }))
                  }
                >
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le nom du client"
                  />
                </ContextMenuInput>
              </div>

              {/* Numéro Facture */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  N° Facture
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.numeroFacture}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      numeroFacture: e.target.value,
                    }))
                  }
                >
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le numéro de facture"
                  />
                </ContextMenuInput>
              </div>

              {/* Montant */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Montant
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.montant}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      montant: e.target.value,
                    }))
                  }
                >
                  <input
                    type="number"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le montant"
                    min="0"
                    step="0.01"
                  />
                </ContextMenuInput>
              </div>

              {/* Bordereau */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Bordereau
                </label>
                <ContextMenuInput
                  value={advancedSearchFilters.bordereau_name}
                  onChange={(e) =>
                    setAdvancedSearchFilters((prev) => ({
                      ...prev,
                      bordereau_name: e.target.value,
                    }))
                  }
                >
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Saisir le nom du bordereau"
                  />
                </ContextMenuInput>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() =>
                  setAdvancedSearchFilters({
                    dateCreation: "",
                    nomTitre: "",
                    numeroCheque: "",
                    numeroFacture: "",
                    client: "",
                    montant: "",
                    bordereau_name: "",
                  })
                }
                className="px-4 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition-colors text-sm"
              >
                Effacer
              </button>
              <button
                onClick={() => setShowAdvancedSearchModal(false)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors text-sm"
              >
                Fermer
              </button>
              <button
                onClick={() => setShowAdvancedSearchModal(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                Rechercher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Item Modal */}
      {showPaymentItemModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">
                  {editMode ? "Modifier" : "Ajouter"} un élément de paiement
                </h2>
                <button
                  onClick={() => {
                    setShowPaymentItemModal(false);
                    setEditMode(false);
                    setEditItem(null);
                  }}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Form Fields */}
               
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nom du Titre</label>
                  <input 
                    type="text" 
                    name="nomTitre" 
                    value={paymentItemForm.nomTitre} 
                    onChange={e => setPaymentItemForm(prev => ({ ...prev, nomTitre: e.target.value }))}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors" 
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">N° Chèque</label>
                  <input 
                    type="text" 
                    name="numeroCheque" 
                    value={paymentItemForm.numeroCheque} 
                    onChange={e => setPaymentItemForm(prev => ({ ...prev, numeroCheque: e.target.value }))}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors" 
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Montant</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      name="montant" 
                      value={paymentItemForm.montant} 
                      onChange={e => setPaymentItemForm(prev => ({ ...prev, montant: e.target.value }))}
                      className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors pr-12" 
                      required 
                      step="0.01"
                      min="0"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">DA</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Client</label>
                  <input 
                    type="text" 
                    name="client" 
                    value={paymentItemForm.client} 
                    onChange={e => setPaymentItemForm(prev => ({ ...prev, client: e.target.value }))}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors" 
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">N° Facture</label>
                  <input 
                    type="text" 
                    name="numeroFacture" 
                    value={paymentItemForm.numeroFacture} 
                    onChange={e => setPaymentItemForm(prev => ({ ...prev, numeroFacture: e.target.value }))}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors" 
                    required 
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowPaymentItemModal(false);
                  setEditMode(false);
                  setEditItem(null);
                }}
                className="px-4 py-2 bg-white text-gray-700 hover:text-gray-900 font-medium border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={async () => {
                  try {
                    if (editMode && editItem) {
                      const result = await window.api.updatePaymentItem(editItem.id, {
                        ...paymentItemForm
                      });
                      if (result.success) {
                        toast.success("Élément modifié avec succès");
                        fetchPaymentItems();
                      } else {
                        toast.error(result.error || "Erreur lors de la modification");
                      }
                    }
                    setShowPaymentItemModal(false);
                    setEditMode(false);
                    setEditItem(null);
                  } catch (error) {
                    toast.error("Erreur lors de la modification");
                  }
                }}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-300 hover:scale-105 shadow-lg"
              >
                {editMode ? "Modifier" : "Ajouter"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BordereauHistorique;