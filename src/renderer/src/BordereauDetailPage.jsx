import React, { useState, useEffect } from "react";

import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import { Plus, Eye, Edit, Trash2, FileText, CreditCard, Receipt, X, AlertCircle, Download, FileSpreadsheet, Calendar, DollarSign, User, Building, Map, Copy, Clipboard } from "lucide-react";

import { formatDA } from './utils/format';
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import ContextMenuInput from './components/ContextMenuInput';
import PdfPreviewModal from "./components/modals/PdfPreviewModal";

const normalizeDateForFilter = (value) => {
  if (!value) return null;
  const raw = typeof value === "string" ? value.trim() : value;
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString().split("T")[0];
};

const formatDateForDisplay = (value) => {
  if (!value) return "";
  const normalized = normalizeDateForFilter(value);
  if (normalized) {
    const [year, month, day] = normalized.split("-");
    return `${day}/${month}/${year}`;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return typeof value === "string" ? value : "";
  }
  const [year, month, day] = [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0"),
  ];
  return `${day}/${month}/${year}`;
};

function BordereauDetailPage({ user, onLogout, onNavigate, currentPage, bordereauId }) {
  const [bordereau, setBordereau] = useState(null);
  const [paymentItems, setPaymentItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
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
  const [showPaymentItemModal, setShowPaymentItemModal] = useState(false);
  const [paymentType, setPaymentType] = useState("cheque");
  const [editMode, setEditMode] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [showRemisesModal, setShowRemisesModal] = useState(false);
  const [remises, setRemises] = useState([]);
  const [loadingRemises, setLoadingRemises] = useState(false);
  const [selectedRemiseItems, setSelectedRemiseItems] = useState([]);
  const [exportLoading, setExportLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 100,
    page: 0
  });

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedData, setCopiedData] = useState(null);

  // Initial form state
  const [paymentItemForm, setPaymentItemForm] = useState({
    nomTitre: "",
    numeroCheque: "",
    montant: "",
    client: "",
    numeroFacture: "",
    description: "",
  });

  useEffect(() => {
    if (bordereauId) {
      fetchBordereauDetails();
      fetchPaymentItems();
    }
  }, [bordereauId]);

  const fetchBordereauDetails = async () => {
    setLoading(true);
    try {
      const result = await window.api.getBordereauById(bordereauId);
      if (result.success) {
        setBordereau(result.data);
      } else {
        setError("Bordereau introuvable ou supprimé");
        // If bordereau not found, redirect back to bordereaux list after a delay
        setTimeout(() => {
          onNavigate("bordereaux-dashboard");
        }, 2000);
      }
    } catch (error) {
      setError("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentItems = async () => {
    try {
      const result = await window.api.getPaymentItemsByBordereauId(bordereauId);
      if (result.success) {
        setPaymentItems(result.data);
      } else {
        // If no payment items found, set empty array
        setPaymentItems([]);
      }
    } catch (error) {
      console.error("Erreur lors du chargement des éléments:", error);
      setPaymentItems([]);
    }
  };

  const totalAmount = paymentItems.reduce(
    (sum, item) => sum + (parseFloat(item.montant) || 0),
    0
  );
  const hasPaymentItems = paymentItems.length > 0;
  const remiseReferenceDateRaw = bordereau?.date_creation || bordereau?.created_at || null;
  const remiseFilterDate = normalizeDateForFilter(remiseReferenceDateRaw);
  const remiseDisplayDate = formatDateForDisplay(remiseFilterDate || remiseReferenceDateRaw);

  const fetchRemisesWithItems = async () => {
    setLoadingRemises(true);
    try {
      console.log('[BordereauDetailPage] Fetching remises for creation date:', remiseFilterDate || remiseReferenceDateRaw);
      const result = await window.api.getAllRemisesWithItems(remiseFilterDate || remiseReferenceDateRaw);
      console.log('[BordereauDetailPage] Remises result:', result);
      
      if (result.success) {
        console.log('[BordereauDetailPage] Remises data:', result.data);
        setRemises(result.data || []);
        if (!result.data || result.data.length === 0) {
          toast.info(`Aucune remise avec des chèques disponible pour la date ${remiseDisplayDate || 'sélectionnée'}.`);
        }
      } else {
        console.error('[BordereauDetailPage] Error loading remises:', result.error);
        toast.error(`Erreur lors du chargement des remises: ${result.error || 'Erreur inconnue'}`);
        setRemises([]);
      }
    } catch (error) {
      console.error('[BordereauDetailPage] Exception loading remises:', error);
      toast.error(`Erreur lors du chargement des remises: ${error.message || 'Erreur inconnue'}`);
      setRemises([]);
    } finally {
      setLoadingRemises(false);
    }
  };

  const handleOpenRemisesModal = () => {
    fetchRemisesWithItems();
    setShowRemisesModal(true);
  };

  const handleCloseRemisesModal = () => {
    setShowRemisesModal(false);
    setSelectedRemiseItems([]);
  };

  const handleRemiseItemSelect = (item, isSelected) => {
    if (isSelected) {
      setSelectedRemiseItems(prev => [...prev, item]);
    } else {
      setSelectedRemiseItems(prev => prev.filter(i => i.id !== item.id));
    }
  };

  const handleRemiseSelectAll = (remise, isSelected) => {
    if (isSelected) {
      // Add all items from this remise that aren't already selected
      const newItems = remise.items.filter(
        item => !selectedRemiseItems.some(selected => selected.id === item.id)
      );
      setSelectedRemiseItems(prev => [...prev, ...newItems]);
    } else {
      // Remove all items from this remise
      const remiseItemIds = remise.items.map(item => item.id);
      setSelectedRemiseItems(prev => prev.filter(item => !remiseItemIds.includes(item.id)));
    }
  };

  const isRemiseFullySelected = (remise) => {
    if (!remise.items || remise.items.length === 0) return false;
    return remise.items.every(item => 
      selectedRemiseItems.some(selected => selected.id === item.id)
    );
  };

  const isRemisePartiallySelected = (remise) => {
    if (!remise.items || remise.items.length === 0) return false;
    const selectedCount = remise.items.filter(item =>
      selectedRemiseItems.some(selected => selected.id === item.id)
    ).length;
    return selectedCount > 0 && selectedCount < remise.items.length;
  };

  const handleImportRemiseItems = async () => {
    if (selectedRemiseItems.length === 0) {
      toast.error("Veuillez sélectionner au moins un élément.");
      return;
    }

    setLoading(true);
    try {
      let successCount = 0;
      let errorCount = 0;
      let skippedCount = 0;
      const makeKey = (title, number) => `${(title || '').trim().toLowerCase()}||${(number || '').trim().toLowerCase()}`;
      const existingKeys = new Set(paymentItems.map(pi => makeKey(pi.nomTitre, pi.numeroCheque)));

      for (const item of selectedRemiseItems) {
        const key = makeKey(item.nom_titre, item.numero_cheque);
        if (existingKeys.has(key)) {
          skippedCount++;
          continue;
        }
        const paymentItemData = {
          bordereau_id: bordereauId,
          nomTitre: item.nom_titre || "",
          numeroCheque: item.numero_cheque || "",
          montant: parseFloat(item.montant),
          client: "",
          numeroFacture: "",
          description: "",
        };
        const result = await window.api.createPaymentItem({ ...paymentItemData, user_id: user.id });
        if (result.success) {
          successCount++;
          existingKeys.add(key);
        } else {
          errorCount++;
        }
      }

      if (successCount > 0) {
        toast.success(`${successCount} élément(s) importé(s) avec succès.`);
        fetchPaymentItems();
        handleCloseRemisesModal();
      }

      if (skippedCount > 0) {
        toast.info(`${skippedCount} élément(s) déjà présent(s) dans ce bordereau ont été ignoré(s).`);
      }

      if (errorCount > 0) {
        toast.error(`${errorCount} élément(s) n'ont pas pu être importé(s).`);
      }
    } catch (error) {
      toast.error("Erreur lors de l'importation des éléments.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePaymentItem = (type) => {
    setPaymentType(type);
    setEditMode(false);
    setEditItem(null);
    resetPaymentItemForm();
    setPaymentItemForm(prev => ({ ...prev, type }));
    setShowPaymentItemModal(true);
  };

  const handlePreviewPDF = async () => {
    if (!hasPaymentItems) {
      toast.error("Aucun élément à exporter");
      return;
    }

    setPdfLoading(true);
    try {
      const result = await window.api.downloadBordereau(bordereauId, "pdf");

      if (!result.success || !result.data?.pdfUrl) {
        throw new Error(result.error || "Erreur lors du chargement de l'aperçu PDF");
      }

      setPdfUrl(result.data.pdfUrl);
      setShowPdfPreviewModal(true);
    } catch (error) {
      console.error("Erreur lors de l'aperçu PDF:", error);
      toast.error(error.message || "Erreur lors du chargement de l'aperçu PDF");
    } finally {
      setPdfLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!hasPaymentItems) {
      toast.error("Aucun élément à exporter");
      return;
    }

    setExportLoading(true);
    try {
      let downloadUrl = pdfUrl;
      if (!downloadUrl) {
        const result = await window.api.downloadBordereau(bordereauId, "pdf");
        if (!result.success || !result.data?.pdfUrl) {
          throw new Error(result.error || "Erreur lors de la génération du PDF");
        }
        downloadUrl = result.data.pdfUrl;
      }

      const link = document.createElement("a");
      link.href = downloadUrl;
      const dateSuffix = new Date().toISOString().split("T")[0];
      link.download = `bordereau_${bordereau?.name || bordereauId}_${dateSuffix}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Export PDF généré avec succès");
    } catch (error) {
      console.error("Erreur lors de l'export PDF:", error);
      toast.error(error.message || "Erreur lors de l'export PDF");
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!hasPaymentItems) {
      toast.error("Aucun élément à exporter");
      return;
    }

    setExportLoading(true);
    try {
      const result = await window.api.downloadBordereau(bordereauId, "excel");

      if (!result.success || !result.data?.excelUrl) {
        throw new Error(result.error || "Erreur lors de la génération du fichier Excel");
      }

      const link = document.createElement("a");
      link.href = result.data.excelUrl;
      const dateSuffix = new Date().toISOString().split("T")[0];
      link.download = `bordereau_${bordereau?.name || bordereauId}_${dateSuffix}.xls`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Export Excel généré avec succès");
    } catch (error) {
      console.error("Erreur lors de l'export Excel:", error);
      toast.error(error.message || "Erreur lors de l'export Excel");
    } finally {
      setExportLoading(false);
    }
  };

  const handlePaymentItemSubmit = async (e) => {
    e.preventDefault();
    
    // Check for duplicates before submitting
    const newPaymentItem = {
      numeroCheque: paymentItemForm.numeroCheque,
      montant: parseFloat(paymentItemForm.montant),
      nomTitre: paymentItemForm.nomTitre,
      description: paymentItemForm.description,
    };
    
    const isDuplicate = paymentItems.some(paymentItem => {
      if (editMode && paymentItem.id === editItem.id) return false; // Don't check against the item being edited
      return (
        paymentItem.numeroCheque === newPaymentItem.numeroCheque &&
        paymentItem.montant === newPaymentItem.montant &&
        paymentItem.nomTitre === newPaymentItem.nomTitre
        && paymentItem.description === newPaymentItem.description
      );
    });
    
    if (isDuplicate) {
      toast.error("Un élément de paiement avec les mêmes détails (chèque, montant, titre) existe déjà dans ce bordereau");
      return;
    }
    
    setLoading(true);
    try {
      const paymentItemData = {
        bordereau_id: bordereauId,
        nomTitre: paymentItemForm.nomTitre,
        numeroCheque: paymentItemForm.numeroCheque,
        montant: parseFloat(paymentItemForm.montant),
        client: paymentItemForm.client,
        numeroFacture: paymentItemForm.numeroFacture,
        description: paymentItemForm.description,
      };
      
      let result;
      if (editMode) {
        result = await window.api.updatePaymentItem(editItem.id, { ...paymentItemData, user_id: user.id });
      } else {
        result = await window.api.createPaymentItem({ ...paymentItemData, user_id: user.id });
      }
      
      if (result.success) {
        toast.success(editMode ? "Élément modifié avec succès" : "Élément ajouté avec succès");
        setShowPaymentItemModal(false);
        resetPaymentItemForm();
        fetchPaymentItems();
      } else {
        toast.error(result.error || "Erreur lors de l'enregistrement");
      }
    } catch (error) {
      toast.error("Erreur lors de l'enregistrement");
    } finally {
      setLoading(false);
    }
  };

  const handleEditPaymentItem = (item) => {
    setEditMode(true);
    setEditItem(item);
    // type removed from schema
    setPaymentItemForm({
      type: item.type || "cheque",
      nomTitre: item.nomTitre || "",
      numeroCheque: item.numeroCheque || "",
      montant: item.montant ? item.montant.toString() : "",
      client: item.client || "",
      numeroFacture: item.numeroFacture || "",
      description: item.description || "",
    });
    setShowPaymentItemModal(true);
  };

  const [deletingId, setDeletingId] = useState(null);

  const handleDeletePaymentItem = async () => {
    if (!itemToDelete) return;
    
    setDeletingId(itemToDelete.id);
    setShowDeleteModal(false);
    
    try {
      // First, remove the item from the UI for better UX
      setPaymentItems(prevItems => prevItems.filter(i => i.id !== itemToDelete.id));
      
      // Then make the API call
      const result = await window.api.deletePaymentItem(itemToDelete.id, user.id);
      
      if (!result || !result.success) {
        // If the API call fails, revert the UI and show an error
        fetchPaymentItems(); // Refresh the list to restore the item
        throw new Error(result?.error || "Échec de la suppression de l'élément");
      }
      
      // If successful, refresh the data
      await fetchBordereauDetails();
      
      
      toast.success("Élément supprimé avec succès");
      
    } catch (error) {
      console.error("Erreur lors de la suppression:", error);
      toast.error(`Échec de la suppression: ${error.message || 'Une erreur est survenue'}`);
    } finally {
      setDeletingId(null);
      setItemToDelete(null);
    }
  };

  const resetPaymentItemForm = () => {
    setPaymentItemForm({
      // type removed from schema
      nomTitre: "",
      numeroCheque: "",
      montant: "",
      client: "",
      numeroFacture: "",
      description: "",
    });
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
        numeroFacture: selectedRowData.numeroFacture,
        description: selectedRowData.description
      });
      toast.success("Ligne copiée");
    }
    handleCloseContextMenu();
  };

  const handlePasteRow = async () => {
    if (copiedData) {
      try {
        setLoading(true);
        
        const paymentItemData = {
          bordereau_id: bordereauId,
          nomTitre: copiedData.nomTitre,
          numeroCheque: copiedData.numeroCheque,
          montant: parseFloat(copiedData.montant),
          client: copiedData.client,
          numeroFacture: copiedData.numeroFacture,
          description: copiedData.description,
        };

        const result = await window.api.createPaymentItem({ ...paymentItemData, user_id: user.id });
        
        if (result.success) {
          toast.success("Ligne collée avec succès");
          fetchPaymentItems();
        } else {
          throw new Error(result.error || "Erreur lors de la création de l'élément");
        }
      } catch (error) {
        console.error("Erreur lors du collage:", error);
        toast.error("Erreur lors du collage de la ligne");
      } finally {
        setLoading(false);
      }
    }
    handleCloseContextMenu();
  };

  if (!bordereau) {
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
      <main className={`flex-1 flex flex-col min-w-0 ${isSidebarCollapsed} transition-all duration-300`}>          <div className="flex-none px-4 sm:px-6 lg:px-10 py-6 bg-gray-100">
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Chargement...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const columns = [
    {
      field: 'nomTitre',
      headerName: 'Nom de Titre',
      flex: 1.5,
      minWidth: 150,
      sortable: true,
      valueFormatter: (value) => value || '-',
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
      sortable: true,
      valueFormatter: (value) => value || '-',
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
      sortable: true,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => value ? formatDA(value) : '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'montant')}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value ? formatDA(params.value) : '-'}
        </div>
      )
    },
    {
      field: 'numeroFacture',
      headerName: 'N° Facture',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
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
      flex: 1.2,
      minWidth: 130,
      sortable: true,
      valueFormatter: (value) => value || '-',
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
      field: 'description',
      headerName: 'Description',
      flex: 1.5,
      minWidth: 150,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'description')}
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
      flex: 1,
      minWidth: 150,
      sortable: false,
      renderCell: (params) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => handleEditPaymentItem(params.row)}
            className="p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Modifier"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setItemToDelete(params.row);
              setShowDeleteModal(true);
            }}
            disabled={deletingId === params.row.id}
            className={`p-2 rounded-lg transition-all duration-200 ${
              deletingId === params.row.id 
                ? 'text-gray-400 cursor-wait' 
                : 'text-red-600 hover:bg-red-50 hover:text-red-700 hover:scale-105'
            }`}
            title={deletingId === params.row.id ? 'Suppression en cours...' : 'Supprimer'}
          >
            {deletingId === params.row.id ? (
              <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        </div>
      )
    }
  ];

  const rows = paymentItems.map((item, index) => ({
    id: item.id || index,
    ...item
  }));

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
                </div>)}
              {/* Summary Card */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Détails du Bordereau</h2>
                  <span className="text-gray-700 font-medium">{bordereau.name} ,{paymentItems.length} élément(s) trouvé(s)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleExportExcel}
                      disabled={!hasPaymentItems || exportLoading}
                      className="inline-flex items-center justify-center p-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow hover:shadow-lg hover:from-emerald-600 hover:to-emerald-700 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                      title="Export to Excel"
                      aria-label="Export to Excel"
                    >
                      {exportLoading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      onClick={handlePreviewPDF}
                      disabled={!hasPaymentItems || pdfLoading}
                      className="inline-flex items-center justify-center p-2.5 rounded-lg bg-gradient-to-r from-red-500 to-red-600 text-white shadow hover:shadow-lg hover:from-red-600 hover:to-red-700 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                      title="Preview PDF"
                      aria-label="Preview PDF"
                    >
                      {pdfLoading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FileText className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      onClick={handleOpenRemisesModal}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold shadow hover:shadow-lg hover:from-green-700 hover:to-emerald-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" />
                      Importer
                    </button>
                    <button
                      onClick={() => handleCreatePaymentItem("cheque")}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter
                    </button>
                  </div>
                </div>
              </div>

              {/* Summary Details */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl gap-2 shadow-xl border-0 p-4 mb-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5">
                 
                  <div>
                    <div className="flex items-center mb-1">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Date de création
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {bordereau?.date_creation ? new Date(bordereau.date_creation).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center mb-1">
                      <Building className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Société
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {bordereau?.company_name || "Non spécifiée"}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center mb-1">
                      <Map className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Adress
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {bordereau?.address || "Non spécifiée"}
                    </p>
                  </div>
                 <div>
                    <div className="flex items-center mb-1">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-medium text-gray-500">
                       Date d'envoi
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {bordereau?.date_envoi ? new Date(bordereau.date_envoi).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                   <div>
                    <div className="flex items-center mb-1">
                      <Map className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-medium text-gray-500">
                          Destination
                        </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {bordereau?.destination || "Non spécifiée"}
                      </p>
                  </div>
                </div>
              </div>

              {/* Items List */}
              {paymentItems.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <CreditCard className="w-12 h-12 text-blue-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun élément dans ce bordereau
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par ajouter des éléments de paiement à ce bordereau
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                <Box 
                  sx={{ height: 'calc(100vh - 380px)', width: '100%', overflowX: 'hidden' }} 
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
                    pageSizeOptions={[10, 25, 50, 100]}
                    disableRowSelectionOnClick
                    onRowDoubleClick={(params) => handleEditPaymentItem(params.row)}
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
                            <CreditCard className="w-12 h-12 text-gray-600" />
                          </div>
                          <h3 className="text-2xl font-bold text-gray-800 mb-3">
                            Aucun élément de paiement
                          </h3>
                          <p className="text-gray-600 mb-6 max-w-md">
                            Commencez par ajouter votre premier élément de paiement à ce bordereau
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

        {/* PDF Preview Modal */}
        <PdfPreviewModal
          isOpen={showPdfPreviewModal}
          onClose={() => {
            setShowPdfPreviewModal(false);
            setPdfUrl(null);
          }}
          pdfUrl={pdfUrl}
          onDownload={handleExportPDF}
          onDownloadExcel={handleExportExcel}
          loading={exportLoading}
        />

        {/* Payment Item Modal */}
        {showPaymentItemModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-4xl sm:max-w-2xl border border-white border-opacity-20 max-h-[90vh] flex flex-col">
              <div className="px-8 py-6 border-b border-gray-200 border-opacity-50 bg-gradient-to-r from-blue-50 to-indigo-50 backdrop-blur-sm rounded-t-3xl" style={{background: 'linear-gradient(to right, rgba(239, 246, 255, 0.8), rgba(238, 242, 255, 0.8))'}}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {editMode ? "Modifier" : "Ajouter"} un élément de paiement
                    </h2>
                    <p className="text-sm text-gray-600 mt-1 font-medium">
                      Bordereau: {bordereau?.name}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowPaymentItemModal(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="px-8 py-6 overflow-y-auto max-h-[calc(90vh-160px)]">
                <form onSubmit={handlePaymentItemSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Libellé *</label>
                      <ContextMenuInput
                        value={paymentItemForm.nomTitre || ''}
                        onChange={e => setPaymentItemForm(prev => ({ ...prev, nomTitre: e.target.value }))}
                      >
                        <input
                          type="text"
                          name="nomTitre"
                          className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                          required
                        />
                      </ContextMenuInput>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">N° Chèque</label>
                      <ContextMenuInput
                        value={paymentItemForm.numeroCheque || ''}
                        onChange={e => setPaymentItemForm(prev => ({ ...prev, numeroCheque: e.target.value }))}
                      >
                        <input
                          type="text"
                          name="numeroCheque"
                          className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                        />
                      </ContextMenuInput>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Montant</label>
                      <div className="relative">
                        <ContextMenuInput
                          value={paymentItemForm.montant || ''}
                          onChange={e => setPaymentItemForm(prev => ({ ...prev, montant: e.target.value }))}
                        >
                          <input
                            type="number"
                            name="montant"
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors pr-12 appearance-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            step="0.01"
                            min="0"
                          />
                        </ContextMenuInput>
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">DA</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">N° Facture</label>
                      <ContextMenuInput
                        value={paymentItemForm.numeroFacture || ''}
                        onChange={e => setPaymentItemForm(prev => ({ ...prev, numeroFacture: e.target.value }))}
                      >
                        <input
                          type="text"
                          name="numeroFacture"
                          className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                        />
                      </ContextMenuInput>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Client</label>
                      <ContextMenuInput
                        value={paymentItemForm.client || ''}
                        onChange={e => setPaymentItemForm(prev => ({ ...prev, client: e.target.value }))}
                      >
                        <input
                          type="text"
                          name="client"
                          className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                        />
                      </ContextMenuInput>
                    </div>
                    <div className="md:col-span-2 md:row-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                      <ContextMenuInput
                        value={paymentItemForm.description || ''}
                        onChange={e => setPaymentItemForm(prev => ({ ...prev, description: e.target.value }))}
                      >
                        <textarea
                          name="description"
                          className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors"
                          rows="4"
                          placeholder="Ajouter une description (optionnel)"
                        />
                      </ContextMenuInput>
                    </div>
                  </div>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-6 border-t border-gray-200 border-opacity-50">
                    <button 
                      type="button" 
                      onClick={() => setShowPaymentItemModal(false)} 
                      className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105"
                    >
                      Annuler
                    </button>
                    <button 
                      type="submit" 
                      className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl" 
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span>Enregistrement...</span>
                        </>
                      ) : (
                        editMode ? "Modifier" : "Ajouter"
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Remises Modal */}
        {showRemisesModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-4xl sm:max-w-6xl border border-white border-opacity-20 max-h-[90vh] flex flex-col">
              <div className="px-8 py-6 border-b border-gray-200 border-opacity-50 bg-gradient-to-r from-green-50 to-emerald-50 backdrop-blur-sm rounded-t-3xl" style={{background: 'linear-gradient(to right, rgba(240, 253, 244, 0.8), rgba(236, 253, 245, 0.8))'}}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                      <Receipt className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900">Importer depuis une Remise</h2>
                      <p className="text-sm text-gray-600 mt-1 font-medium">
                        Sélectionnez les éléments à importer
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleCloseRemisesModal}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="px-8 py-6 overflow-y-auto max-h-[calc(90vh-160px)]">
                {loadingRemises ? (
                  <div className="text-center py-10 bg-white bg-opacity-80 backdrop-blur-sm rounded-xl shadow-xl">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Chargement des remises...</p>
                  </div>
                ) : remises.length === 0 ? (
                  <div className="text-center py-10 text-gray-500">
                    Aucune remise disponible
                  </div>
                ) : (
                  <div>
                    <div className="mb-4 text-sm text-gray-600">
                      <span className="font-medium">Remises (même date que le bordereau)</span>
                      <span className="ml-4">Choisissez une Remise pour charger ses chèques</span>
                      <span className="float-right">Transactions du {remiseDisplayDate || 'N/A'}</span>
                    </div>
                    <div className="space-y-3">
                      {remises.map(remise => {
                        const isSelected = isRemiseFullySelected(remise);
                        const totalAmount = remise.items?.reduce((sum, item) => sum + (parseFloat(item.montant) || 0), 0) || 0;
                        return (
                          <div 
                            key={remise.id} 
                            className={`border rounded-lg p-4 cursor-pointer transition-all hover:shadow-md ${
                              isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                            }`}
                            onClick={() => handleRemiseSelectAll(remise, !isSelected)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  ref={input => {
                                    if (input) {
                                      input.indeterminate = isRemisePartiallySelected(remise);
                                    }
                                  }}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    handleRemiseSelectAll(remise, e.target.checked);
                                  }}
                                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-5 h-5"
                                />
                                <div>
                                  <div className="font-semibold text-gray-900">{remise.name}</div>
                                  <div className="text-sm text-gray-600 mt-1">
                                    <span className="text-blue-600 font-medium">{remise.items?.length || 0} chèque(s)</span>
                                    <span className="mx-2">•</span>
                                    <span>Société: {remise.company || 'N/A'}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-gray-600">{remise.date || ''}</div>
                                <div className="text-lg font-semibold text-green-600 mt-1">
                                  {formatDA(totalAmount)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="px-4 sm:px-8 py-6 border-t border-gray-200 border-opacity-50 bg-gradient-to-r from-gray-50 to-green-50 backdrop-blur-sm rounded-b-3xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" style={{background: 'linear-gradient(to right, rgba(249, 250, 251, 0.8), rgba(240, 253, 244, 0.8))'}}>
                <div className="text-sm text-gray-600 font-medium">
                  {selectedRemiseItems.length} élément(s) sélectionné(s)
                </div>
                <div className="flex gap-3">
                  <button onClick={handleCloseRemisesModal} className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105">Annuler</button>
                  <button 
                    onClick={handleImportRemiseItems} 
                    disabled={selectedRemiseItems.length === 0 || loading}
                    className="px-6 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl"
                  >
                    {loading ? 'Importation...' : 'Importer'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && itemToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-md border border-white border-opacity-20 max-h-[90vh] flex flex-col">
              <div className="px-8 py-6 border-b border-gray-200 border-opacity-50 bg-gradient-to-r from-red-50 to-orange-50 backdrop-blur-sm rounded-t-3xl" style={{background: 'linear-gradient(to right, rgba(254, 242, 242, 0.8), rgba(255, 247, 237, 0.8))'}}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">
                        Supprimer l'élément
                      </h3>
                      <p className="text-sm text-gray-600 mt-0.5 font-medium">
                        Cette action est irréversible
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setItemToDelete(null);
                    }}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              <div className="px-8 py-6">
                <div className="mb-6">
                  <p className="text-gray-700 mb-4 text-base">
                    Êtes-vous sûr de vouloir supprimer l'élément de paiement{" "}
                    <span className="font-bold text-gray-900">{itemToDelete.nomTitre}</span> (Chèque N° {itemToDelete.numeroCheque}) ?
                  </p>
                  <div className="bg-gray-50 bg-opacity-80 backdrop-blur-sm rounded-xl p-4">
                    <p className="text-sm font-medium text-gray-700 mb-3">Détails de l'élément :</p>
                    <ul className="list-disc list-inside space-y-1 ml-2 text-sm text-gray-600">
                      <li>Montant : <span className="font-medium text-gray-900">{formatDA(itemToDelete.montant || 0)}</span></li>
                      <li>Client : <span className="font-medium text-gray-900">{itemToDelete.client || '-'}</span></li>
                      <li>Facture : <span className="font-medium text-gray-900">{itemToDelete.numeroFacture || '-'}</span></li>
                    </ul>
                  </div>
                </div>
                
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-4 border-t border-gray-200 border-opacity-50">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setItemToDelete(null);
                    }}
                    className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white hover:bg-opacity-80 transition-all duration-200 hover:scale-105"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleDeletePaymentItem}
                    className="px-6 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 font-semibold flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl"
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

export default BordereauDetailPage;