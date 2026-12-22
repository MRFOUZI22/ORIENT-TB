import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import { Plus, Eye, Trash2, Edit, FileText, User, FileSpreadsheet, AlertCircle, ArrowUp, ArrowDown, ArrowUpDown, Download, Copy, Clipboard } from "lucide-react";
import BordereauFormModal from "./components/modals/BordereauFormModal";
import PdfPreviewModal from "./components/modals/PdfPreviewModal";
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';

function BordereauxPage({ user, onLogout, onNavigate, currentPage }) {
  const [bordereaux, setBordereaux] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchDate, setSearchDate] = useState("");
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 100,
    page: 0
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebarCollapsed');
    return saved === 'true';
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const newValue = !prev;
      localStorage.setItem('sidebarCollapsed', newValue.toString());
      return newValue;
    });
  };

  // Modal states
  const [showBordereauModal, setShowBordereauModal] = useState(false);
  const [editBordereauModal, setEditBordereauModal] = useState(false);
  const [selectedBordereau, setSelectedBordereau] = useState(null);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [selectedBordereauForDownload, setSelectedBordereauForDownload] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [bordereauToDelete, setBordereauToDelete] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedData, setCopiedData] = useState(null);

  // Form data
  const [bordereauForm, setBordereauForm] = useState({
    address_id: null,
    date_creation: new Date().toISOString().slice(0, 10),
    date_envoi: new Date().toISOString().slice(0, 10), // YYYY-MM-DD
    user: user?.name || "",
    destination_id: null,
    company_id: null,
    company_name: ""
  });

  useEffect(() => {
    fetchBordereaux();
    // Update user name in form if user changes
    setBordereauForm(prev => ({ ...prev, user: user?.name || "" }));
  }, [user]);

  const fetchBordereaux = async () => {
    setLoading(true);
    try {
      const result = await window.api.getAllBordereaux();
      if (result.success) {
        setBordereaux(result.data);
      } else {
        setError("Erreur lors du chargement des bordereaux");
      }
    } catch (error) {
      setError("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const handleBordereauSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const bordereauData = { ...bordereauForm, user_id: user.id };
      const result = await window.api.createBordereau(bordereauData);
      console.log('Create Bordereau Result:', result);
      if (result && result.success) {
        toast.success("Bordereau créé avec succès");
        setShowBordereauModal(false);
        setBordereauForm({
          address_id: null,
          date_creation: new Date().toISOString().slice(0, 10),
          date_envoi: new Date().toISOString().slice(0, 10),
          user: user?.name || "",
          destination_id: null,
          company_id: null,
          company_name: ""
        });
        // Refresh the bordereau list instead of navigating
        fetchBordereaux();
      } else {
        toast.error(result.error || "Erreur lors de la création");
      }
    } catch (error) {
      toast.error("Erreur lors de la création");
    } finally {
      setLoading(false);
    }
  };

  const handleEditBordereau = (bordereau) => {
    setSelectedBordereau(bordereau);
    setBordereauForm({
      address_id: bordereau.address_id || null,
      date_creation: bordereau.date_creation || new Date().toISOString().slice(0, 10),
      date_envoi: bordereau.date_envoi || new Date().toISOString().slice(0, 10),
      user: user?.name || "",
      destination_id: bordereau.destination_id || null,
      company_id: bordereau.company_id || null,
      company_name: bordereau.company_name || ""
    });
    setEditBordereauModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const bordereauData = { ...bordereauForm, user_id: user.id };
      const result = await window.api.updateBordereau(selectedBordereau.id, user.id, bordereauData);
      if (result.success) {
        toast.success("Bordereau modifié avec succès");
        setEditBordereauModal(false);
        setSelectedBordereau(null);
        fetchBordereaux(); // Refresh the list
      } else {
        toast.error(result.error || "Erreur lors de la modification");
      }
    } catch (error) {
      toast.error("Erreur lors de la modification");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadModal = async (bordereau) => {
    setLoading(true);
    try {
      // First show the preview
      const result = await window.api.downloadBordereau(bordereau.id, 'pdf');
      if (result.success) {
        setPdfUrl(result.data.pdfUrl);
        setSelectedBordereauForDownload(bordereau);
        setShowPdfPreviewModal(true);
      } else {
        toast.error(result.error || "Erreur lors du chargement de l'aperçu");
      }
    } catch (error) {
      toast.error("Erreur lors du chargement de l'aperçu");
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewDownload = async (format) => {
    if (!selectedBordereauForDownload) return;

    setShowPdfPreviewModal(false);

    if (format === 'excel') {
      // For Excel, download directly from the preview
      await handleDownloadBordereau(selectedBordereauForDownload.id, 'excel');
    } else if (format === 'pdf') {
      // For PDF, download the current preview
      await handleDownloadBordereau(selectedBordereauForDownload.id, 'pdf');
    }

    setSelectedBordereauForDownload(null);
    setPdfUrl(null);
  };

  const handleDownloadBordereau = async (bordereauId, format = 'pdf') => {
    setLoading(true);
    try {
      const result = await window.api.downloadBordereau(bordereauId, format);
      if (result.success) {
        if (format === 'pdf' && result.data.pdfUrl) {
          // Create a temporary link and trigger download
          const link = document.createElement('a');
          link.href = result.data.pdfUrl;
          link.download = `bordereau_${bordereauId}.pdf`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success("Bordereau PDF téléchargé avec succès");
        } else if (format === 'excel' && result.data.excelUrl) {
          // Create a temporary link and trigger download
          const link = document.createElement('a');
          link.href = result.data.excelUrl;
          link.download = `bordereau_${bordereauId}.xls`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success("Bordereau Excel téléchargé avec succès");
        }
      } else {
        toast.error(result.error || "Erreur lors du téléchargement");
      }
    } catch (error) {
      toast.error("Erreur lors du téléchargement");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBordereau = async () => {
    if (!bordereauToDelete) return;
    
    setDeletingId(bordereauToDelete.id);
    setShowDeleteModal(false);
    setLoading(true);
    try {
      const result = await window.api.deleteBordereau(bordereauToDelete.id, user.id);
      if (result.success) {
        toast.success("Bordereau et tous ses éléments supprimés avec succès");
        fetchBordereaux();
        
        // If the deleted bordereau was the currently selected one, clear the selection
        if (selectedBordereau && selectedBordereau.id === bordereauToDelete.id) {
          setSelectedBordereau(null);
        }
      } else {
        toast.error(result.error || "Erreur lors de la suppression");
      }
    } catch (error) {
      toast.error("Erreur lors de la suppression");
    } finally {
      setLoading(false);
      setDeletingId(null);
      setBordereauToDelete(null);
    }
  };

  const handleViewBordereau = (bordereau) => {
    setSelectedBordereau(bordereau);
    setShowViewModal(true);
  };

  // Context menu handlers
  const handleContextMenu = (event, params, field = null) => {
    console.log('Context menu triggered:', event, params, field);
    event.preventDefault();
    event.stopPropagation();
    
    // Handle different event structures from DataGrid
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
        name: selectedRowData.name,
        address: selectedRowData.address,
        destination: selectedRowData.destination,
        company_name: selectedRowData.company_name,
        date_creation: selectedRowData.date_creation,
        date_envoi: selectedRowData.date_envoi
      });
      toast.success("Ligne copiée");
    }
    handleCloseContextMenu();
  };

  const handlePasteRow = async () => {
    if (copiedData) {
      try {
        setLoading(true);
        
        // Create a new bordereau with copied data
        const newBordereauData = {
          name: `${copiedData.name} (Copie)`,
          address: copiedData.address,
          destination: copiedData.destination,
          company_name: copiedData.company_name,
          date_creation: new Date().toISOString().slice(0, 10), // Use today's date
          date_envoi: copiedData.date_envoi || new Date().toISOString().slice(0, 10),
          user_id: user.id,
        };

        const result = await window.api.createBordereau(newBordereauData);
        
        if (result.success) {
          toast.success("Bordereau copié avec succès");
          fetchBordereaux(); // Refresh the list
        } else {
          throw new Error(result.error || "Erreur lors de la création du bordereau");
        }
      } catch (error) {
        console.error("Erreur lors du collage:", error);
        toast.error("Erreur lors du collage du bordereau");
      } finally {
        setLoading(false);
      }
    }
    handleCloseContextMenu();
  };

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      // Search is handled in the filter function below
    }, 300); // 300ms delay

    return () => clearTimeout(timeoutId);
  }, [searchDate, bordereaux]);

  // Filtering and search
  const filteredBordereaux = bordereaux.filter(b => {
    // Single date filtering (match exact day)
    let matchesDate = true;
    if (searchDate) {
      const bordereauDate = b.date_creation ? new Date(b.date_creation) : null;
      if (!bordereauDate) {
        matchesDate = false;
      } else {
        const day = new Date(bordereauDate).toISOString().slice(0, 10);
        matchesDate = (day === searchDate);
      }
    }

    return matchesDate;
  });

  const columns = [
    {
      field: 'name',
      headerName: 'Nom',
      flex: 1,
      minWidth: 120,
      sortable: true,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'name')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'company_name',
      headerName: 'Société',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'company_name')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'user_name',
      headerName: 'Utilisateur',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'user_name')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'date_creation',
      headerName: 'Créé',
      flex: 0.8,
      minWidth: 100,
      sortable: true,
      valueFormatter: (value) => {
        const date = value || '';
        return date ? new Date(date).toLocaleDateString() : '-';
      },
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'date_creation')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value ? new Date(params.value).toLocaleDateString() : '-'}
        </div>
      )
    },
    {
      field: 'items_count',
      headerName: 'Éléments',
      flex: 0.6,
      minWidth: 80,
      sortable: true,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => value ?? '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'items_count')}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value ?? '-'}
        </div>
      )
    },
    {
      field: 'date_envoi',
      headerName: 'Envoi',
      flex: 0.8,
      minWidth: 100,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'date_envoi')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'actions',
      headerName: 'Actions',
      flex: 1.2,
      minWidth: 180,
      sortable: false,
      renderCell: (params) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => handleEditBordereau(params.row)}
            className="p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Modifier le bordereau"
          >
            <Edit className="w-5 h-5" />
          </button>
          <button
            onClick={() => {
              setBordereauToDelete(params.row);
              setShowDeleteModal(true);
            }}
            className="p-2 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Supprimer"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      )
    }
  ];

  const rows = filteredBordereaux.map((bordereau, index) => ({
    id: bordereau.id || index,
    ...bordereau
  }));

  useEffect(() => {
    setPaginationModel(prev => ({ ...prev, page: 0 }));
  }, [searchDate]);

  return (
    <div className="flex bg-gradient-to-br from-gray-50 to-gray-100 font-sans">
      <Sidebar 
        onNavigate={onNavigate} 
        onLogout={onLogout} 
        currentPage={currentPage} 
        user={user}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />
      
      <main className={`flex-1 flex flex-col min-w-0 ${isSidebarCollapsed} transition-all duration-300`}>
        {/* Fixed Header Section */}
        <div className="flex-none px-4 sm:px-6 lg:px-10 py-6 bg-transparent">
          <ToastContainer {...TOAST_CONFIG} />
        </div>

        {/* Scrollable Content Section */}
        <div className="flex-1 overflow-auto px-4 sm:px-6 lg:px-10 pb-6">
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


              {/* Table Top Bar */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Bordereaux</h2>
                    <p className="text-sm text-gray-600 font-medium">Créez et gérez vos bordereaux avec leurs éléments de paiement</p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <input
                      type="date"
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      placeholder="Filtrer par date"
                      value={searchDate}
                      onChange={(e) => setSearchDate(e.target.value)}
                    />
                    <button
                      onClick={() => setShowBordereauModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" /> Ajouter
                    </button>
                  </div>
                </div>
              </div>

              {/* Bordereaux List */}
              {bordereaux.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <FileText className="w-12 h-12 text-blue-600" />
                    </div>
                    <div className="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                      <Plus className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun bordereau créé
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par créer votre premier bordereau pour organiser vos éléments de paiement
                  </p>
                  <button
                    onClick={() => setShowBordereauModal(true)}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-colors"
                  >
                    Créer votre premier bordereau
                  </button>
                </div>
              ) : filteredBordereaux.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <FileText className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun bordereau trouvé
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Aucun bordereau ne correspond à vos critères de recherche
                  </p>
                  <button
                    onClick={() => {
                      setSearchDate("");
                    }}
                    className="px-4 py-2 bg-gray-200 text-gray-600 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <Box 
                  sx={{ height: 'calc(100vh - 280px)', width: '100%', overflowX: 'hidden' }} 
                  className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0"
                  onContextMenu={(event) => {
                    // Fallback context menu handler for the entire grid area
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
                    pageSizeOptions={[10, 25, 50, 100]}
                    disableRowSelectionOnClick
                    onRowDoubleClick={(params) => onNavigate("bordereau-detail", params.row.id)}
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
                          <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg mb-6">
                            <FileText className="w-12 h-12 text-gray-600" />
                          </div>
                          <h3 className="text-2xl font-bold text-gray-800 mb-3">
                            Aucun bordereau trouvé
                          </h3>
                          <p className="text-gray-600 mb-6 max-w-md">
                            Aucun bordereau ne correspond à vos critères de recherche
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
              )}
            </>
          )}
        </div>

        {/* Bordereau Creation Modal */}
        <BordereauFormModal
          isOpen={showBordereauModal}
          onClose={() => setShowBordereauModal(false)}
          onSubmit={handleBordereauSubmit}
          title="Nouveau Bordereau"
          bordereauForm={bordereauForm}
          setBordereauForm={setBordereauForm}
          loading={loading}
          submitButtonText="Créer"
          isEdit={false}
        />

        {/* Edit Bordereau Modal */}
        <BordereauFormModal
          isOpen={editBordereauModal}
          onClose={() => {
            setEditBordereauModal(false);
            setSelectedBordereau(null);
          }}
          onSubmit={handleEditSubmit}
          title="Modifier le Bordereau"
          bordereauForm={bordereauForm}
          setBordereauForm={setBordereauForm}
          loading={loading}
          submitButtonText="Modifier"
          isEdit={true}
          selectedBordereau={selectedBordereau}
        />

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={showPdfPreviewModal}
        onClose={() => {
          setShowPdfPreviewModal(false);
          setSelectedBordereauForDownload(null);
          setPdfUrl(null);
        }}
        pdfUrl={pdfUrl}
        onDownload={() => {
          if (selectedBordereauForDownload) {
            handlePreviewDownload('pdf');
          }
        }}
        onDownloadExcel={() => {
          if (selectedBordereauForDownload) {
            handlePreviewDownload('excel');
          }
        }}
        loading={loading}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteModal && bordereauToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-md border border-white/20">
            <div className="px-8 py-6 border-b border-gray-200/50 bg-gradient-to-r from-red-50/80 to-orange-50/80 backdrop-blur-sm rounded-t-3xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">Confirmer la suppression</h3>
                    <p className="text-sm text-gray-600 font-medium mt-0.5">Cette action est irréversible</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setBordereauToDelete(null);
                  }}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white/80 transition-all duration-200 hover:scale-105"
                >
                  {/* Close icon reused from imported set if available */}
                  <span className="sr-only">Fermer</span>
                </button>
              </div>
            </div>
            <div className="px-8 py-6">
              <div className="mb-6">
                <p className="text-gray-700 mb-4 text-base">
                  Êtes-vous sûr de vouloir supprimer le bordereau <span className="font-bold text-gray-900">{bordereauToDelete?.name}</span> ?
                </p>
                <div className="bg-gradient-to-r from-red-50 to-orange-50 border-l-4 border-red-500 p-4 mb-6 rounded-r-lg">
                  <p className="text-sm text-red-700 font-medium">
                    <span className="font-bold">Attention :</span> Tous les éléments associés à ce bordereau seront également supprimés.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200/50">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setBordereauToDelete(null);
                  }}
                  className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white/80 transition-all duration-200 hover:scale-105"
                  disabled={loading}
                >
                  Annuler
                </button>
                <button
                  onClick={handleDeleteBordereau}
                  disabled={loading}
                  className="px-6 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      </main>
    </div>
  );
}

export default BordereauxPage;
