import React, { useState, useEffect } from "react";
import { formatDA } from './utils/format';
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import { Copy, Clipboard } from 'lucide-react';
import ContextMenuInput from './components/ContextMenuInput';

// Helper: convert numbers to French words (basic, suited for dinars/centimes displays)
const toTitleCase = (s) => s.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
const frenchUnits = [
  "zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf",
  "dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"
]; 
const frenchTens = ["","dix","vingt","trente","quarante","cinquante","soixante","soixante","quatre-vingt","quatre-vingt"]; // 7 & 9 handled specially
function twoDigitsToFr(n) {
  if (n < 20) return frenchUnits[n];
  const tens = Math.floor(n / 10);
  const unit = n % 10;
  if (tens === 7) {
    // 70-79 => soixante + 10..19
    return `soixante ${twoDigitsToFr(10 + unit)}`.trim();
  }
  if (tens === 9) {
    // 90-99 => quatre-vingt + 10..19
    return `quatre-vingt ${twoDigitsToFr(10 + unit)}`.trim();
  }
  if (tens === 8) {
    if (unit === 0) return "quatre-vingt"; // no trailing 's' as we space words
    return `quatre-vingt ${frenchUnits[unit]}`;
  }
  if (tens === 1) {
    return unit === 0 ? "dix" : frenchUnits[10 + unit];
  }
  if (unit === 1 && (tens === 2 || tens === 3 || tens === 4 || tens === 5 || tens === 6)) {
    // vingt et un, trente et un, etc. Use space per app style
    return `${frenchTens[tens]} et un`;
  }
  return unit === 0 ? frenchTens[tens] : `${frenchTens[tens]} ${frenchUnits[unit]}`;
}
function threeDigitsToFr(n) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  let parts = [];
  if (hundreds > 0) {
    if (hundreds === 1) parts.push("cent");
    else parts.push(`${frenchUnits[hundreds]} cent`);
  }
  if (rest > 0) parts.push(twoDigitsToFr(rest));
  return parts.join(" ").trim();
}
function intToFr(n) {
  if (n === 0) return frenchUnits[0];
  const scales = ["", "mille", "million", "milliard", "billion"]; // basic coverage
  let i = 0;
  let parts = [];
  while (n > 0 && i < scales.length) {
    const chunk = n % 1000;
    if (chunk) {
      let chunkText = threeDigitsToFr(chunk);
      const scale = scales[i];
      if (i === 1) {
        // mille: omit 'un' for 1000
        chunkText = chunk === 1 ? "mille" : `${chunkText} ${scale}`.trim();
      } else if (i > 1 && scale) {
        chunkText = `${chunkText} ${scale}`.trim();
      }
      parts.unshift(chunkText);
    }
    n = Math.floor(n / 1000);
    i++;
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}
function amountToFrenchDZDWords(amount) {
  if (amount === null || amount === undefined || amount === '') return '';
  const num = Number(amount);
  if (!isFinite(num)) return '';
  const abs = Math.abs(num);
  const dinars = Math.floor(abs + 1e-9);
  const centimes = Math.round((abs - dinars) * 100);
  const dinarsText = intToFr(dinars);
  const centimesText = centimes > 0 ? twoDigitsToFr(centimes) : null;
  const phrase = centimesText
    ? `${toTitleCase(dinarsText)} Dinar et ${toTitleCase(centimesText)} Centimes.`
    : `${toTitleCase(dinarsText)} Dinar.`;
  return phrase.replace(/\s+/g, ' ').trim();
}
import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import {
  ArrowLeft,
  CreditCard,
  DollarSign,
  Calendar,
  Building,
  Users,
  Plus,
  Check,
  X,
  Edit,
  Trash2,
  Save,
  AlertTriangle,
  FileText,
  FileSpreadsheet,
  Download,
  Archive,
} from "lucide-react";

function DiscountDetailPage({
  user,
  onLogout,
  onNavigate,
  currentPage,
  discountId,
}) {
  const [discount, setDiscount] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [discountItems, setDiscountItems] = useState([]);
  const [showPaymentItemsModal, setShowPaymentItemsModal] = useState(false);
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingItem, setEditingItem] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 100,
    page: 0
  });
  const [montantValue, setMontantValue] = useState("");
  const montantFormatted = montantValue !== "" ? formatDA(montantValue) : "";
  const montantEnLettres = montantValue !== "" ? amountToFrenchDZDWords(montantValue) : "";

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedData, setCopiedData] = useState(null);

  useEffect(() => {
    if (discountId) {
      fetchDiscountDetails();
      fetchDiscountItems();
    }
  }, [discountId]);

  const handleAddPaymentItems = () => {
    setEditingItem(null);
    setShowPaymentItemsModal(true);
  };

  useEffect(() => {
    if (showPaymentItemsModal) {
      const initial = editingItem?.montant ?? '';
      setMontantValue(initial !== null && initial !== undefined ? String(initial) : '');
    } else {
      setMontantValue('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPaymentItemsModal]);

  const handleEditItem = (item) => {
    setEditingItem(item);
    setShowPaymentItemsModal(true);
  };

  const handleDeleteClick = (item) => {
    setItemToDelete(item);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    
    setIsSubmitting(true);
    try {
      // Delete the transaction
      const result = await window.api.deleteBankTransaction(itemToDelete.id);
      
      if (result.success) {
        // Update discount total amount
        const currentTotal = parseFloat(discount.total_amount || 0);
        const newTotal = currentTotal - parseFloat(itemToDelete.montant);
        
        await window.api.updateDiscount(discountId, user.id, {
          ...discount,
          total_amount: Math.max(0, newTotal),
          total_commission: 0, // Will be calculated when discount is finalized
          total_tva: 0 // Will be calculated when discount is finalized
        });
        
        // Refresh data
        await fetchDiscountDetails();
        await fetchDiscountItems();
        
        // Automatically recalculate commission and TVA
        await finalizeDiscountAutomatically();
        
        toast.success("Élément supprimé avec succès");
      } else {
        throw new Error(result.error || "Erreur lors de la suppression");
      }
    } catch (error) {
      console.error("Erreur lors de la suppression:", error);
      toast.error("Erreur lors de la suppression de l'élément");
    } finally {
      setShowDeleteConfirm(false);
      setItemToDelete(null);
      setIsSubmitting(false);
    }
  };

  const handleSavePaymentItems = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    
    try {
      const bankCode = discount?.bank_type || "SGA";
      if (!bankCode) {
        throw new Error("Code banque requis pour les transactions");
      }

      const formData = new FormData(event.target);
      const today = new Date().toISOString().split("T")[0];
      const remiseDate = discount?.date_creation || discount?.date || today;

      const transactionData = {
        id_discount: discountId,
        date: remiseDate,
        code_agenc: formData.get("codeAgence"),
        etablissement_paye: formData.get("etablissementPaye"),
        nom_titre: formData.get("nomTitre"),
        numero_cheque: formData.get("numeroCheque"),
        montant: parseFloat(formData.get("montant")),
        bank: discount.bank || bankCode,
        company: discount.company,
        operation_type: "entreprise",
        transaction_type: "cheque",
        source: "discount_detail_page",
        commission: 0, // Will be calculated later for the entire discount
        user_id: user.id, // Add user_id for changelog
      };

      let currentTotal = parseFloat(discount.total_amount || 0);
      
      if (editingItem) {
        // Update existing item
        await window.api.updateBankTransaction(editingItem.id, transactionData);
        // Adjust total by removing old amount and adding new amount
        currentTotal = currentTotal - parseFloat(editingItem.montant) + transactionData.montant;
        toast.success("Élément mis à jour avec succès");
      } else {
        // Create new item
        await window.api.createBankTransaction(transactionData);
        // Add new amount to total
        currentTotal += transactionData.montant;
        toast.success("Élément ajouté avec succès");
      }

      // Update discount total amount
      await window.api.updateDiscount(discountId, user.id, {
        ...discount,
        total_amount: currentTotal,
        total_commission: 0, // Will be calculated when discount is finalized
        total_tva: 0 // Will be calculated when discount is finalized
      });

      // Refresh data
      await fetchDiscountDetails();
      await fetchDiscountItems();
      setShowPaymentItemsModal(false);
      setEditingItem(null);

      // Do not finalize automatically. Commission/TVA should be added only on explicit finalization.
    } catch (error) {
      console.error("Erreur lors de l'enregistrement:", error);
      toast.error(error.message || "Une erreur est survenue");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchDiscountDetails = async () => {
    setLoading(true);
    try {
      const result = await window.api.getDiscountById(discountId);
      if (result.success) {
        setDiscount(result.data);
      } else {
        setError("Remise introuvable ou supprimée");
        // If discount not found, redirect back to discounts list after a delay
        setTimeout(() => {
          onNavigate("gestion-remise");
        }, 2000);
      }
    } catch (error) {
      setError("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const fetchDiscountItems = async () => {
    try {
      // Fetch discount items (banking transactions linked to this discount)
      const result = await window.api.getAllDiscountItems(discountId);
      if (result.success) {
        const items = result.data || [];
        setDiscountItems(items);

        // Update the parent component with the item count (only cheques)
        if (window.updateDiscountItemCount) {
          const chequeCount = items.filter(item => 
            item.transaction_type === 'cheque' || 
            (item.transaction_type !== 'commission' && 
             item.transaction_type !== 'tva' && 
             item.etablissement_paye !== 'COMMISSION' && 
             item.etablissement_paye !== 'TVA')
          ).length;
          window.updateDiscountItemCount(discountId, chequeCount);
        }
      } else {
        setDiscountItems([]);
      }
    } catch (error) {
      console.error("Erreur lors du chargement des éléments:", error);
      setDiscountItems([]);
    }
  };

  const finalizeDiscountAutomatically = async () => {
    try {
      await window.api.updateDiscount(discountId, user.id, {
        ...discount,
        total_commission: 0,
        total_tva: 0,
        is_finalized: discount.is_finalized,
      });

      await fetchDiscountDetails();
      await fetchDiscountItems();
    } catch (error) {
      console.error("Erreur lors de la finalisation automatique:", error);
    }
  };

  const finalizeDiscount = async () => {
    setIsSubmitting(true);
    try {
      await window.api.updateDiscount(discountId, user.id, {
        ...discount,
        total_commission: 0,
        total_tva: 0,
        is_finalized: true,
      });

      toast.success("Remise finalisée sans commission ni TVA");
      fetchDiscountDetails();
      fetchDiscountItems();
    } catch (error) {
      console.error("Erreur lors de la finalisation:", error);
      toast.error(error.message || "Erreur lors de la finalisation");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportPDF = async () => {
    setExportLoading(true);
    try {
      // Filter only cheque records
      const chequeItems = discountItems.filter(item => 
        item.transaction_type === 'cheque' || 
        (item.transaction_type !== 'commission' && 
         item.transaction_type !== 'tva' && 
         item.etablissement_paye !== 'COMMISSION' && 
         item.etablissement_paye !== 'TVA')
      );

      if (chequeItems.length === 0) {
        toast.error("Aucun chèque à exporter");
        return;
      }

      const result = await window.api.generateDiscountPDF({
        discount,
        items: chequeItems,
        user
      });

      if (!result.success) {
        throw new Error(result.error || "Erreur lors de la génération du PDF");
      }

      // Download the PDF
      const link = document.createElement("a");
      link.href = result.pdfUrl;
      link.download = `remise_${discount.name}_cheques_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Export PDF généré avec succès");
      setShowExportModal(false);
    } catch (error) {
      console.error("Erreur lors de l'export PDF:", error);
      toast.error(error.message || "Erreur lors de l'export PDF");
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportXLS = async () => {
    setExportLoading(true);
    try {
      // Filter only cheque records
      const chequeItems = discountItems.filter(item => 
        item.transaction_type === 'cheque' || 
        (item.transaction_type !== 'commission' && 
         item.transaction_type !== 'tva' && 
         item.etablissement_paye !== 'COMMISSION' && 
         item.etablissement_paye !== 'TVA')
      );

      if (chequeItems.length === 0) {
        toast.error("Aucun chèque à exporter");
        return;
      }

      const result = await window.api.generateDiscountXLS({
        discount,
        items: chequeItems,
        user
      });

      if (!result.success) {
        throw new Error(result.error || "Erreur lors de la génération du fichier XLS");
      }

      // Download Excel file (always XLSX now)
      const link = document.createElement("a");
      link.href = result.excelUrl;
      link.download = `remise_${discount.name}_cheques_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Export Excel généré avec succès");
      setShowExportModal(false);
    } catch (error) {
      console.error("Erreur lors de l'export XLS:", error);
      toast.error(error.message || "Erreur lors de l'export XLS");
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportCustomTemplate = async () => {
    setExportLoading(true);
    try {
      // Filter only cheque records
      const chequeItems = discountItems.filter(item => 
        item.transaction_type === 'cheque' || 
        (item.transaction_type !== 'commission' && 
         item.transaction_type !== 'tva' && 
         item.etablissement_paye !== 'COMMISSION' && 
         item.etablissement_paye !== 'TVA')
      );

      if (chequeItems.length === 0) {
        toast.error("Aucun chèque à exporter");
        return;
      }

      // Force template-based export by setting bank_type to TRUST if not already a template bank
      const bankType = discount.bank_type?.toUpperCase();
      const templateBanks = ['NATIXIS', 'NATIXIS BANK', 'TRUST', 'TRUST BANK', 'AGB', 'AGB BANK'];
      
      let modifiedDiscount = { ...discount };
      if (!templateBanks.includes(bankType)) {
        modifiedDiscount.bank_type = 'TRUST'; // Default to TRUST template
        toast.info("Banque non reconnue pour template, utilisation du modèle TRUST");
      }

      const result = await window.api.generateDiscountXLS({
        discount: modifiedDiscount,
        items: chequeItems,
        user
      });

      if (!result.success) {
        throw new Error(result.error || "Erreur lors de la génération du fichier template");
      }

      // Download the template file (always XLSX for templates)
      const link = document.createElement("a");
      link.href = result.excelUrl;
      const templateName = modifiedDiscount.bank_type?.toLowerCase() || 'trust';
      link.download = `template_${templateName}_${discount.name}_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Template bancaire généré avec succès");
      setShowExportModal(false);
    } catch (error) {
      console.error("Erreur lors de l'export du template:", error);
      toast.error(error.message || "Erreur lors de l'export du template");
    } finally {
      setExportLoading(false);
    }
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

  const handleCopyRow = () => {
    if (selectedRowData) {
      setCopiedData({
        code_agenc: selectedRowData.code_agenc,
        etablissement_paye: selectedRowData.etablissement_paye,
        nom_titre: selectedRowData.nom_titre,
        numero_cheque: selectedRowData.numero_cheque,
        montant: selectedRowData.montant
      });
      toast.success("Ligne copiée");
    }
    handleCloseContextMenu();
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

  const handlePasteRow = async () => {
    if (copiedData) {
      try {
        setIsSubmitting(true);
        const bankCode = discount?.bank_type || "SGA";
        const today = new Date().toISOString().split("T")[0];
        const remiseDate = discount?.date_creation || discount?.date || today;

        const transactionData = {
          id_discount: discountId,
          date: remiseDate,
          code_agenc: copiedData.code_agenc,
          etablissement_paye: copiedData.etablissement_paye,
          nom_titre: copiedData.nom_titre,
          numero_cheque: copiedData.numero_cheque,
          montant: parseFloat(copiedData.montant),
          bank: discount.bank || bankCode,
          company: discount.company,
          operation_type: "entreprise",
          transaction_type: "cheque",
          source: "discount_detail_page",
          commission: 0,
          user_id: user.id,
        };

        // Create new item
        await window.api.createBankTransaction(transactionData);
        
        // Update discount total amount
        const currentTotal = parseFloat(discount.total_amount || 0);
        const newTotal = currentTotal + transactionData.montant;
        
        await window.api.updateDiscount(discountId, user.id, {
          ...discount,
          total_amount: newTotal,
          total_commission: 0,
          total_tva: 0
        });

        // Refresh data
        await fetchDiscountDetails();
        await fetchDiscountItems();
        
        toast.success("Ligne collée avec succès");
      } catch (error) {
        console.error("Erreur lors du collage:", error);
        toast.error("Erreur lors du collage de la ligne");
      } finally {
        setIsSubmitting(false);
      }
    }
    handleCloseContextMenu();
  };

  if (!discount) {
    return (
      <div className="flex min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 font-sans">
        <Sidebar
          onNavigate={onNavigate}
          onLogout={onLogout}
          currentPage={currentPage}
          user={user}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
        />
        <main className={`flex-1 p-0 flex flex-col min-h-screen ${isSidebarCollapsed } transition-all duration-300`}>
          <div className="px-4 sm:px-6 lg:px-10 mt-6 sm:mt-8 mb-6 sm:mb-8">
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Chargement...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const columns = [
    {
      field: 'code_agenc',
      headerName: 'Code Agence',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'code_agenc')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'etablissement_paye',
      headerName: 'Établissement',
      flex: 1,
      minWidth: 150,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'etablissement_paye')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'nom_titre',
      headerName: 'Nom de Titre',
      flex: 2,
      minWidth: 200,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'nom_titre')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'numero_cheque',
      headerName: 'N° Chèque',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'numero_cheque')}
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
      field: 'actions',
      headerName: 'Actions',
      flex: 1,
      minWidth: 120,
      sortable: false,
      renderCell: (params) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => handleEditItem(params.row)}
            className="p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Modifier"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDeleteClick(params.row)}
            className="p-2 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Supprimer"
            disabled={isSubmitting}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const filteredItems = discountItems.filter(item => 
    item.transaction_type === 'cheque' || 
    (item.transaction_type !== 'commission' && 
     item.transaction_type !== 'tva' && 
     item.etablissement_paye !== 'COMMISSION' && 
     item.etablissement_paye !== 'TVA')
  );

  const rows = filteredItems.map((item, index) => ({
    id: item.id || index,
    code_agenc: item.code_agenc || item.codeAgence || '-',
    etablissement_paye: item.etablissement_paye || item.etablissementPayeur || '-',
    nom_titre: item.nom_titre || item.etablissement_paye || item.etablissementPayeur || '-',
    numero_cheque: item.numero_cheque || item.numeroCheque || '-',
    montant: item.montant || 0,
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

              {/* Summary Card */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Détails de la Remise</h2>
                  <span className="text-gray-700 font-medium">{discount.name} ,{filteredItems.length} élément(s) trouvé(s)</span>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowExportModal(true)}
                      disabled={discountItems.filter(item => 
                        item.transaction_type === 'cheque' || 
                        (item.transaction_type !== 'commission' && 
                         item.transaction_type !== 'tva' && 
                         item.etablissement_paye !== 'COMMISSION' && 
                         item.etablissement_paye !== 'TVA')
                      ).length === 0}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold shadow hover:shadow-lg hover:from-emerald-600 hover:to-emerald-700 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                      title="Exporter la remise"
                    >
                      <Download className="w-4 h-4" />
                      Exporter
                    </button>
                    <button
                      onClick={handleAddPaymentItems}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter
                    </button>
                  </div>
                </div>
              </div>

              {/* Summary Details */}
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4">                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <DollarSign className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Montant Total
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {formatDA(
                        Number(
                          (discount && discount.total_amount != null && discount.total_amount !== 0)
                            ? discount.total_amount
                            : discountItems
                                .filter(item => 
                                  item.transaction_type === 'cheque' || 
                                  (item.transaction_type !== 'commission' && 
                                   item.transaction_type !== 'tva' && 
                                   item.etablissement_paye !== 'COMMISSION' && 
                                   item.etablissement_paye !== 'TVA')
                                )
                                .reduce((sum, item) => sum + parseFloat(item.montant || 0), 0)
                        )
                      )}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Date
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {discount.date}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Building className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Type de Banque
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {discount.bank_type === "SGA"
                        ? "SGA"
                        : discount.bank_type === "ALSALAM"
                        ? "AL SALAM"
                        : discount.bank_type === "BEA"
                        ? "BEA"
                        : discount.bank_type || "Non spécifié"}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Users className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-medium text-gray-500">
                        Société
                      </span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {discount.company_name || "Non spécifiée"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Items List */}
              {filteredItems.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <CreditCard className="w-12 h-12 text-blue-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucun élément dans cette remise
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par ajouter des éléments de paiement à cette remise
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                <Box 
                  sx={{ height: 'calc(100vh - 380px)', width: '100%', overflowX: 'hidden' }} 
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
                    pageSizeOptions={[10, 50, 100]}
                    disableRowSelectionOnClick
                    onRowDoubleClick={(params) => handleEditItem(params.row)}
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
                            Aucun élément dans cette remise
                          </h3>
                          <p className="text-gray-600 mb-6 max-w-md">
                            Commencez par ajouter des éléments de paiement à cette remise
                          </p>
                        </div>
                      ),
                      MuiTablePagination: {
                        labelRowsPerPage: 'Lignes par page',
                        labelDisplayedRows: ({ from, to, count }) => `${from}–${to} sur ${count !== -1 ? count : `plus de ${to}`}`,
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

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="p-8">
              <div className="flex items-center justify-center mb-4">
                <div className="rounded-full bg-red-100 p-3">
                  <AlertTriangle className="w-8 h-8 text-red-600" />
                </div>
              </div>
              <h3 className="text-lg font-medium text-center text-gray-900 mb-2">
                Confirmer la suppression
              </h3>
              <p className="text-sm text-gray-500 text-center mb-6">
                Êtes-vous sûr de vouloir supprimer cet élément ? Cette action est irréversible.
              </p>
              <div className="flex justify-center space-x-4">
                <button
                  type="button"
                  className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setItemToDelete(null);
                  }}
                  disabled={isSubmitting}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
                  onClick={confirmDelete}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <div className="flex items-center">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Suppression...
                    </div>
                  ) : (
                    'Supprimer définitivement'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-lg">
                    <Download className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Exporter la Remise
                    </h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      Résumé et options d'export
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowExportModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
                  disabled={exportLoading}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6">            
              {/* Export Options */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
                  Choisir le format d'export
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  <button
                    onClick={handleExportXLS}
                    disabled={exportLoading}
                    className="group relative flex flex-col items-center justify-center p-6 rounded-xl border-2 border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 transition-all duration-300 hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    <div className="p-3 bg-white rounded-full shadow-md mb-3 group-hover:shadow-lg transition-shadow">
                      <FileSpreadsheet className="w-8 h-8 text-green-600" />
                    </div>
                    <span className="text-lg font-bold text-gray-900 mb-1">Excel (XLS)</span>
                    <span className="text-xs text-gray-500 text-center">Format tableur pour analyse</span>
                    {exportLoading && (
                      <div className="absolute inset-0 bg-white bg-opacity-75 rounded-xl flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                      </div>
                    )}
                  </button>
                  <button
                    onClick={handleExportPDF}
                    disabled={exportLoading}
                    className="group relative flex flex-col items-center justify-center p-6 rounded-xl border-2 border-red-200 bg-gradient-to-br from-red-50 to-pink-50 hover:from-red-100 hover:to-pink-100 transition-all duration-300 hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    <div className="p-3 bg-white rounded-full shadow-md mb-3 group-hover:shadow-lg transition-shadow">
                      <FileText className="w-8 h-8 text-red-600" />
                    </div>
                    <span className="text-lg font-bold text-gray-900 mb-1">PDF</span>
                    <span className="text-xs text-gray-500 text-center">Document imprimable</span>
                    {exportLoading && (
                      <div className="absolute inset-0 bg-white bg-opacity-75 rounded-xl flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
                      </div>
                    )}
                  </button>
              
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Item Modal */}
      {showPaymentItemsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingItem ? "Modifier l'élément" : "Ajouter un élément de paiement"}
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Remise: {discount?.name}
                    {editingItem && (
                      <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full">
                        Modification en cours
                      </span>
                    )}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowPaymentItemsModal(false);
                    setEditingItem(null);
                  }}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                  disabled={isSubmitting}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              {isSubmitting && (
                <div className="mb-4 p-3 bg-blue-50 text-blue-700 rounded-lg flex items-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2"></div>
                  <span>{editingItem ? "Mise à jour en cours..." : "Enregistrement en cours..."}</span>
                </div>
              )}
              <form onSubmit={handleSavePaymentItems} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Code Agence
                    </label>
                    <ContextMenuInput>
                      <input
                        type="text"
                        name="codeAgence"
                        placeholder="Code agence"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        defaultValue={editingItem?.code_agenc || editingItem?.codeAgence || ''}
                      />
                    </ContextMenuInput>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Établissement Payeur
                    </label>
                    <ContextMenuInput>
                      <input
                        type="text"
                        name="etablissementPaye"
                        placeholder="Nom de l'établissement"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        defaultValue={editingItem?.etablissement_paye || editingItem?.etablissementPayeur || ''}
                      />
                    </ContextMenuInput>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Libellé*
                    </label>
                    <ContextMenuInput>
                      <input
                        type="text"
                        name="nomTitre"
                        placeholder="Nom du titre"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        required
                        defaultValue={editingItem?.nom_titre || ''}
                      />
                    </ContextMenuInput>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      N° Chèque*
                    </label>
                    <ContextMenuInput>
                      <input
                        type="text"
                        name="numeroCheque"
                        placeholder="Numéro de chèque"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        required
                        defaultValue={editingItem?.numero_cheque || editingItem?.numeroCheque || ''}
                      />
                    </ContextMenuInput>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Montant*
                    </label>
                    <ContextMenuInput
                      value={montantValue}
                      onChange={(e) => setMontantValue(e.target.value)}
                    >
                      <input
                        type="number"
                        name="montant"
                        placeholder="Montant"
                        step="0.01"
                        min="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        required
                        onKeyPress={(e) => {
                          // Allow: numbers, decimal point, backspace, tab, enter, escape
                          if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', 'Backspace', 'Tab', 'Enter', 'Escape', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                            return true;
                          }
                          e.preventDefault();
                          return false;
                        }}
                      />
                    </ContextMenuInput>
                  </div>
                  {(montantFormatted || montantEnLettres) && (
                    <div className="col-span-2 mt-2 rounded-lg border border-green-200 bg-green-50 p-3">
                      {montantFormatted && (
                        <div className="text-green-700 font-bold text-lg">
                          {montantFormatted}
                        </div>
                      )}
                      {montantEnLettres && (
                        <div className="text-gray-700 font-medium leading-relaxed">
                          {montantEnLettres}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                    onClick={() => {
                      setShowPaymentItemsModal(false);
                      setEditingItem(null);
                    }}
                    disabled={isSubmitting}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="ml-3 inline-flex items-center justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {editingItem ? 'Mise à jour...' : 'Enregistrement...'}
                      </>
                    ) : (
                      "Ajouter"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DiscountDetailPage;
