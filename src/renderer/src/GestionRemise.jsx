import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import {
  Plus,
  Eye,
  Edit,
  Trash2,
  FileText,
  CreditCard,
  Receipt,
  ArrowLeft,
  X,
  CheckCircle,
  Calendar,
  DollarSign,
  Users,
  ArrowRight,
  Check,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Copy,
  Clipboard,
} from "lucide-react";
import { formatDA } from './utils/format';
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import ContextMenuInput from './components/ContextMenuInput';

function GestionRemise({ user, onLogout, onNavigate, currentPage }) {
  const [discounts, setDiscounts] = useState([]);
  const [filteredDiscounts, setFilteredDiscounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(false);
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
  const [banks, setBanks] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [remiseCounters, setRemiseCounters] = useState({});
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [selectedPaymentItems, setSelectedPaymentItems] = useState([]);
  const [allPaymentItems, setAllPaymentItems] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editDiscount, setEditDiscount] = useState(null);
  const [discountToDelete, setDiscountToDelete] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedData, setCopiedData] = useState(null);

  // Form state
  const todayIso = new Date().toISOString().split("T")[0];
  const [discountForm, setDiscountForm] = useState({
    bankType: "", // SGA, ALSALAM, or BEA
    companyName: "", // Company name field
    date: todayIso,
  });

  // Fetch banks and companies on component mount
  useEffect(() => {
    const fetchBanks = async () => {
      try {
        const result = await window.api.getAllBanks();
        if (result.success) {
          setBanks(result.data);
          // Initialize remise counters for each bank
          const counters = {};
          result.data.forEach((bank) => {
            counters[bank.code] = 0;
          });
          setRemiseCounters(counters);
        }
      } catch (error) {
        console.error("Error fetching banks:", error);
      }
    };

    const fetchCompanies = async () => {
      try {
        const result = await window.api.getAllCompanies();
        if (result.success) {
          console.log("Companies loaded:", result.data);
          setCompanies(result.data || []);
        } else {
          console.error("Failed to load companies:", result.error);
        }
      } catch (error) {
        console.error("Error fetching companies:", error);
      }
    };

    fetchBanks();
    fetchCompanies();
  }, []);

  useEffect(() => {
    fetchDiscounts();
  }, []);

  // Fetch payment items when in edit mode
  useEffect(() => {
    if (showDiscountModal && editMode && editDiscount) {
      const fetchEditData = async () => {
        try {
          const result = await window.api.getDiscountItemsByDiscountId(
            editDiscount.id
          );
          if (result.success) {
            const paymentItemIds = result.data.map(
              (item) => item.payment_item_id
            );
            const allItemsResult = await window.api.getAllPaymentItems();
            if (allItemsResult.success) {
              const selectedItems = allItemsResult.data.filter((item) =>
                paymentItemIds.includes(item.id)
              );
              setSelectedPaymentItems(selectedItems);
            }
          }
        } catch (error) {
          console.error("Error loading discount items:", error);
        }
      };
      fetchEditData();
    }
  }, [showDiscountModal, editMode, editDiscount]);

  // Filter discounts based on search criteria
  useEffect(() => {
    let filtered = [...discounts];

    if (searchDate) {
      filtered = filtered.filter((discount) => discount.date === searchDate);
    }

    setFilteredDiscounts(filtered);
  }, [discounts, searchDate]);

  useEffect(() => {
    setPaginationModel(prev => ({ ...prev, page: 0 }));
  }, [searchDate]);

  const fetchDiscounts = async () => {
    setLoading(true);
    try {
      const result = await window.api.getAllDiscounts();
      if (result.success) {
        // Fetch item count and total amount for each discount (only cheques, excluding commission and TVA)
        const discountsWithTotals = await Promise.all(
          result.data.map(async (discount) => {
            const itemsResult = await window.api.getAllDiscountItems(discount.id);
            const items = itemsResult.success ? itemsResult.data || [] : [];
            
            // Filter to get only cheques and calculate total amount
            const chequeItems = items.filter(item => 
              item.transaction_type === 'cheque' || 
              (item.transaction_type !== 'commission' && 
               item.transaction_type !== 'tva' && 
               item.etablissement_paye !== 'COMMISSION' && 
               item.etablissement_paye !== 'TVA')
            );
            
            // Calculate total amount of cheques
            const totalChequeAmount = chequeItems.reduce(
              (sum, item) => sum + (parseFloat(item.montant) || 0), 
              0
            );
            
            return {
              ...discount,
              items_count: chequeItems.length,
              total_cheque_amount: totalChequeAmount
            };
          })
        );
        
        setDiscounts(discountsWithTotals);
        setFilteredDiscounts(discountsWithTotals);

        // Initialize remise counters for the current day
        const today = new Date().toISOString().split("T")[0];
        const todayDiscounts = discountsWithTotals.filter(
          (discount) => discount.date === today
        );

        // Initialize counters for all banks
        const counters = {};
        banks.forEach((bank) => {
          counters[bank.code] = 0;
        });

        // Calculate highest remise number for each bank
        todayDiscounts.forEach((discount) => {
          const match = discount.name.match(/^REMISE (\d+)/);
          if (match && discount.bank) {
            const bankCode = discount.bank;
            const remiseNumber = parseInt(match[1], 10);
            if (counters.hasOwnProperty(bankCode)) {
              counters[bankCode] = Math.max(counters[bankCode], remiseNumber);
            }
          }
        });

        setRemiseCounters(counters);
      } else {
        setError("Erreur lors du chargement des remises");
      }
    } catch (error) {
      setError("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllPaymentItems = async () => {
    try {
      console.log("fetchAllPaymentItems called");
      // Fetch only remaining items (not already used in any discount)
      const result = await window.api.getPaymentItemsForDiscount();
      console.log("getPaymentItemsForDiscount result:", result);
      if (result.success) {
        let items = result.data || [];
        // In edit mode, also include the items already linked to the discount being edited
        if (
          editMode &&
          selectedPaymentItems &&
          selectedPaymentItems.length > 0
        ) {
          const map = new Map(items.map((i) => [i.id, i]));
          selectedPaymentItems.forEach((si) => {
            if (!map.has(si.id)) map.set(si.id, si);
          });
          items = Array.from(map.values());
        }
        console.log("Setting allPaymentItems with:", items);
        setAllPaymentItems(items);
      }
    } catch (error) {
      console.error(
        "Erreur lors du chargement des éléments de paiement:",
        error
      );
    }
  };

  const handleCreateDiscount = async () => {
    setEditMode(false);
    setEditDiscount(null);
    setDiscountForm({
      bankType: "",
      companyName: "",
      date: todayIso,
    });
    setSelectedPaymentItems([]);
    setShowDiscountModal(true);
  };

  const handleSubmit = async () => {
    if (!discountForm.bankType) {
      toast.error("Veuillez sélectionner une banque");
      return;
    }
    if (!discountForm.companyName.trim()) {
      toast.error("Veuillez saisir le nom de l'entreprise");
      return;
    }
    if (!discountForm.date) {
      toast.error("Veuillez sélectionner une date");
      return;
    }
    await handleDiscountSubmit();
  };

  const handlePaymentItemToggle = (item) => {
    console.log("handlePaymentItemToggle called with item:", item);
    setSelectedPaymentItems((prev) => {
      const isSelected = prev.some((selected) => selected.id === item.id);
      console.log("Current selectedPaymentItems:", prev);
      console.log("Is item already selected?", isSelected);
      if (isSelected) {
        const newState = prev.filter((selected) => selected.id !== item.id);
        console.log("Removing item, new state:", newState);
        return newState;
      } else {
        const newState = [...prev, item];
        console.log("Adding item, new state:", newState);
        return newState;
      }
    });
  };

  const calculateTotalAmount = (items) => {
    return items.reduce(
      (sum, item) => sum + (parseFloat(item.amount) || 0),
      0
    );
  };

  const handleDiscountSubmit = async () => {
    setLoading(true);
    try {
      // Calculate total amount from selected payment items
      const totalAmount = calculateTotalAmount(selectedPaymentItems);

      // Use existing discount's bank type in edit mode if available
      const bankType = editMode ? (discountForm.bankType || editDiscount.bank) : discountForm.bankType;
      
      if (!bankType) {
        toast.error("Veuillez sélectionner une banque");
        setLoading(false);
        return;
      }

      // Auto-generate name
      const newCounter = (remiseCounters[bankType] || 0) + 1;
      const paddedNumber = String(newCounter).padStart(2, "0");
      const autoGeneratedName = `REMISE ${paddedNumber} - ${bankType}`;

      const discountData = {
        name: autoGeneratedName,
        date: discountForm.date || todayIso,
        user_id: user.id,
        bank: bankType,
        company: editMode ? (discountForm.companyName || editDiscount.company) : discountForm.companyName,
      };

      let result;
      if (editMode) {
        // First, update the discount
        result = await window.api.updateDiscount(editDiscount.id, user.id, discountData);

        if (result.success) {
          // Remove existing discount items
          const existingItems = await window.api.getDiscountItemsByDiscountId(
            editDiscount.id
          );
          if (existingItems.success) {
            for (const item of existingItems.data) {
              await window.api.deleteDiscountItem(item.id);
            }
          }
        }
      } else {
        // Create new discount
        result = await window.api.createDiscount(discountData);
      }

      if (result.success) {
        const discountId = result.data.id;

        // Close the modal and refresh the list
        setShowDiscountModal(false);
        setLoading(false);

        toast.success(
          editMode ? "Remise modifiée avec succès" : "Remise créée avec succès"
        );
        setSelectedPaymentItems([]);
        fetchDiscounts();

        // Navigate to discount detail page
        onNavigate("discount-detail", discountId);
      } else {
        toast.error(result.error || "Erreur lors de l'enregistrement");
      }
    } catch (error) {
      console.error("Error in handleDiscountSubmit:", error);
      toast.error("Erreur lors de l'enregistrement");
    } finally {
      setLoading(false);
    }
  };

  const handleEditDiscount = async (discount) => {
    console.log("Editing discount:", discount);
    console.log("Bank fields:", { 
      bank_type: discount.bank_type, 
      bank: discount.bank, 
      company_name: discount.company_name, 
      company: discount.company 
    });
    setEditMode(true);
    setEditDiscount(discount);
    
    const formValues = {
      bankType: discount.bank_type || discount.bank || "",
      companyName: discount.company_name || discount.company || "",
      date: discount.date || todayIso,
    };
    
    console.log("Setting form values:", formValues);
    setDiscountForm(formValues);

    try {
      // Load the discount items for this discount
      const itemsResult = await window.api.getDiscountItemsByDiscountId(discount.id);
      if (itemsResult.success) {
        // Get the full payment item details for each discount item
        const paymentItemPromises = itemsResult.data.map(item => 
          window.api.getPaymentItemById(item.payment_item_id)
        );
        const paymentItems = await Promise.all(paymentItemPromises);
        const validItems = paymentItems
          .filter(result => result.success && result.data)
          .map(result => result.data);
          
        console.log("Loaded payment items for edit:", validItems);
        
        // Calculate total amount from the loaded payment items
        const totalAmount = calculateTotalAmount(validItems);
        
        // Update the discount with calculated total
        const updatedDiscount = {
          ...discount,
          total_amount: totalAmount
        };
        
        setEditDiscount(updatedDiscount);
        setSelectedPaymentItems(validItems);
      }
    } catch (error) {
      console.error("Error loading discount items:", error);
      toast.error("Erreur lors du chargement des éléments de la remise");
    }

    // Force a re-render to ensure form is updated
    setForceUpdate((prev) => !prev);
    setShowDiscountModal(true);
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
        bank_type: selectedRowData.bank || selectedRowData.bank_type,
        company: selectedRowData.company || selectedRowData.company_name,
        date: selectedRowData.date,
        total_amount: selectedRowData.total_amount || selectedRowData.total_cheque_amount || 0
      });
      toast.success("Ligne copiée");
    }
    handleCloseContextMenu();
  };

  const handlePasteRow = async () => {
    if (copiedData) {
      try {
        setLoading(true);
        
        // Create a new discount with copied data
        const newDiscountData = {
          name: `${copiedData.name} (Copie)`,
          bank_type: copiedData.bank_type,
          company: copiedData.company,
          date: new Date().toISOString().split("T")[0], // Use today's date
          total_amount: 0, // Start with 0, will be updated when items are added
          user_id: user.id,
        };

        const result = await window.api.createDiscount(newDiscountData);
        
        if (result.success) {
          toast.success("Remise copiée avec succès");
          fetchDiscounts(); // Refresh the list
        } else {
          throw new Error(result.error || "Erreur lors de la création de la remise");
        }
      } catch (error) {
        console.error("Erreur lors du collage:", error);
        toast.error("Erreur lors du collage de la remise");
      } finally {
        setLoading(false);
      }
    }
    handleCloseContextMenu();
  };

  // Helper to format amount with DA display
  const formatAmount = (amount) => formatDA(amount);

  const handleDeleteDiscount = (discount) => {
    setDiscountToDelete(discount);
    setShowDeleteModal(true);
  };

  const confirmDeleteDiscount = async () => {
    if (!discountToDelete) return;

    setLoading(true);
    try {
      const result = await window.api.deleteDiscount(discountToDelete.id, user.id);
      if (result.success) {
        toast.success("Remise supprimée avec succès");
        fetchDiscounts();
      } else {
        toast.error(result.error || "Erreur lors de la suppression");
      }
    } catch (error) {
      toast.error("Erreur lors de la suppression");
    } finally {
      setLoading(false);
      setShowDeleteModal(false);
      setDiscountToDelete(null);
    }
  };

  const updateDiscountItemCount = (discountId, count) => {
    setDiscounts((prevDiscounts) =>
      prevDiscounts.map((discount) =>
        discount.id === discountId
          ? { ...discount, items_count: count }
          : discount
      )
    );
    setFilteredDiscounts((prevFilteredDiscounts) =>
      prevFilteredDiscounts.map((discount) =>
        discount.id === discountId
          ? { ...discount, items_count: count }
          : discount
      )
    );
  };

  useEffect(() => {
    // Make the function available to child components
    window.updateDiscountItemCount = updateDiscountItemCount;
    return () => {
      delete window.updateDiscountItemCount;
    };
  }, []);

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
      field: 'company',
      headerName: 'Société',
      flex: 1,
      minWidth: 120,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'company')}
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
      field: 'date',
      headerName: 'Date',
      flex: 0.8,
      minWidth: 100,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'date')}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || '-'}
        </div>
      )
    },
    {
      field: 'items_count',
      headerName: 'Cheques',
      flex: 0.6,
      minWidth: 80,
      sortable: true,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => value || 0,
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'items_count')}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {params.value || 0}
        </div>
      )
    },
    {
      field: 'total_cheque_amount',
      headerName: 'Montant',
      flex: 0.8,
      minWidth: 100,
      sortable: true,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => formatDA(value || 0, 2),
      renderCell: (params) => (
        <div 
          onContextMenu={(event) => handleContextMenu(event, params, 'total_cheque_amount')}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier"
        >
          {formatDA(params.value || 0, 2)}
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
            onClick={() => handleEditDiscount(params.row)}
            className="p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Modifier la remise"
          >
            <Edit className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleDeleteDiscount(params.row)}
            className="p-2 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Supprimer"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      )
    }
  ];

  const rows = filteredDiscounts.map((discount, index) => ({
    id: discount.id || index,
    ...discount
  }));

  const handleViewDiscount = async (discount) => {
    // Navigate to discount detail page instead of opening modal
    onNavigate("discount-detail", discount.id);
  };

  const renderFormContent = () => {
    // Bank type selection
    const handleBankTypeChange = (type) => {
      // Re-initialize counters when bank type changes
      const today = new Date().toISOString().split("T")[0];
      const todayDiscounts = discounts.filter((d) => d.date === today);
      let currentCounter = 0;

      todayDiscounts.forEach((discount) => {
        if (discount.bank === type && discount.name) {
          const match = discount.name.match(/^REMISE (\d+)/);
          if (match) {
            const number = parseInt(match[1], 10);
            if (!isNaN(number) && number > currentCounter) {
              currentCounter = number;
            }
          }
        }
      });

      setRemiseCounters((prev) => ({
        ...prev,
        [type]: currentCounter,
      }));

      setDiscountForm((prev) => ({
        ...prev,
        bankType: type,
      }));
    };

    return (
      <div className="space-y-6">
        {/* Bank Selection */}
        <div>
          <label
            htmlFor="bankSelect"
            className="block text-sm font-medium mb-2"
          >
            Sélectionnez la Banque
          </label>
          <select
            id="bankSelect"
            value={discountForm.bankType}
            onChange={(e) => handleBankTypeChange(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            <option value="">-- Sélectionnez une banque --</option>
            {banks.map((bank) => (
              <option key={bank.id} value={bank.code}>
                {bank.name} ({bank.code})
              </option>
            ))}
          </select>
        </div>

        {/* Company Selection */}
        <div>
          <label
            htmlFor="companySelect"
            className="block text-sm font-medium mb-1"
          >
            Sélectionnez l'entreprise
          </label>
          <select
            id="companySelect"
            value={discountForm.companyName}
            onChange={(e) =>
              setDiscountForm({ ...discountForm, companyName: e.target.value })
            }
            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            <option value="">-- Sélectionnez une entreprise --</option>
            {companies.map((company) => (
              <option key={company.id} value={company.name}>
                {company.name}
              </option>
            ))}
          </select>
        
        </div>

        {/* Date Selection */}
        <div>
          <label
            htmlFor="discountDate"
            className="block text-sm font-medium mb-1"
          >
            Date de la remise
          </label>
          <ContextMenuInput
            value={discountForm.date}
            onChange={(e) =>
              setDiscountForm({ ...discountForm, date: e.target.value })
            }
          >
            <input
              type="date"
              id="discountDate"
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
            />
          </ContextMenuInput>
        </div>

        {/* Summary Section */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-semibold text-blue-900 mb-2">
            Résumé de la Remise
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Nom:</span>
              <span className="font-medium">
                {discountForm.bankType &&
                remiseCounters[discountForm.bankType] !== undefined
                  ? `REMISE ${String(
                      remiseCounters[discountForm.bankType] + 1
                    ).padStart(2, "0")} - ${discountForm.bankType}`
                  : "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Date:</span>
              <span className="font-medium">
                {discountForm.date
                  ? new Date(discountForm.date).toLocaleDateString()
                  : new Date().toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Entreprise:</span>
              <span className="font-medium">
                {discountForm.companyName || '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Numéro de remise:</span>
              <span className="font-medium">
                {discountForm.bankType &&
                remiseCounters[discountForm.bankType] !== undefined
                  ? remiseCounters[discountForm.bankType] + 1
                  : '-'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading && discounts.length === 0) {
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
        <main className={`flex-1 p-0 flex flex-col ${isSidebarCollapsed} transition-all duration-300`}>
          <div className="px-4 sm:px-6 lg:px-8 mt-4 sm:mt-6 mb-4 sm:mb-6">
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-10 w-10 md:h-12 md:w-12 border-b-2 border-blue-600 mx-auto mb-3"></div>
              <p className="text-gray-600">Chargement...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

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
                    <h2 className="text-xl font-bold text-gray-900">Remises</h2>
                    <p className="text-sm text-gray-600 font-medium">Créez et gérez vos remises avec leurs éléments de paiement</p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <ContextMenuInput
                      value={searchDate}
                      onChange={(e) => setSearchDate(e.target.value)}
                    >
                      <input
                        type="date"
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Filtrer par date"
                      />
                    </ContextMenuInput>
                    <button
                      onClick={handleCreateDiscount}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" /> Ajouter
                    </button>
                  </div>
                </div>
              </div>

              {/* Remises List */}
              {discounts.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <DollarSign className="w-12 h-12 text-blue-600" />
                    </div>
                    <div className="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                      <Plus className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucune remise créée
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par créer votre première remise pour organiser vos éléments de paiement
                  </p>
                  <button
                    onClick={handleCreateDiscount}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-colors"
                  >
                    Créer votre première remise
                  </button>
                </div>
              ) : filteredDiscounts.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <DollarSign className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucune remise trouvée
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Aucune remise ne correspond à vos critères de recherche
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
                onRowDoubleClick={(params) => handleViewDiscount(params.row)}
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
                        <DollarSign className="w-12 h-12 text-gray-600" />
                      </div>
                      <h3 className="text-2xl font-bold text-gray-800 mb-3">
                        Aucune remise trouvée
                      </h3>
                      <p className="text-gray-600 mb-6 max-w-md">
                        Aucune remise ne correspond à vos critères de recherche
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
        {/* Discount Modal */}
        {showDiscountModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-white/20">
              <div className="px-8 py-6 border-b border-gray-200/50 flex-shrink-0 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 backdrop-blur-sm rounded-t-3xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {editMode ? "Modifier" : "Créer"} une Remise
                    </h2>
                    <p className="text-sm text-gray-600 mt-1 font-medium">
                      {editMode
                        ? "Modifiez les informations de la remise"
                        : "Suivez les étapes pour créer une nouvelle remise"}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowDiscountModal(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white/80 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="px-8 py-6 flex-1 overflow-y-auto">
                {renderFormContent()}
              </div>
              <div className="px-8 py-6 border-t border-gray-200/50 bg-gradient-to-r from-gray-50/80 to-blue-50/80 backdrop-blur-sm rounded-b-3xl flex-shrink-0">
                <div className="flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setShowDiscountModal(false)}
                    className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white/80 transition-all duration-200 hover:scale-105"
                  >
                    Annuler
                  </button>
                  <div className="flex gap-3">
                    <button
                      onClick={handleSubmit}
                      disabled={loading}
                      className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl"
                    >
                      {loading && (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      )}
                      {editMode ? "Mettre à jour" : "Créer"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-md border border-white/20">
              <div className="px-8 py-6 border-b border-gray-200/50 bg-gradient-to-r from-red-50/80 to-orange-50/80 backdrop-blur-sm rounded-t-3xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">
                        Confirmer la suppression
                      </h3>
                      <p className="text-sm text-gray-600 font-medium mt-0.5">
                        Cette action est irréversible
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDiscountToDelete(null);
                    }}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-white/80 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
                
              <div className="px-8 py-6 flex-1">
                <div className="mb-6">
                  <p className="text-gray-700 mb-4 text-base">
                    Êtes-vous sûr de vouloir supprimer la remise <span className="font-bold text-gray-900">{discountToDelete?.name}</span> ?
                  </p>
                  <div className="bg-gradient-to-r from-red-50 to-orange-50 border-l-4 border-red-500 p-4 mb-6 rounded-r-lg">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <AlertTriangle className="h-5 w-5 text-red-500" />
                      </div>
                      <div className="ml-3">
                        <p className="text-sm text-red-700 font-medium">
                          <span className="font-bold">Attention :</span> Cette action est irréversible. Tous les éléments associés à cette remise seront également supprimés.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-gray-50/80 backdrop-blur-sm rounded-xl p-4">
                    <p className="text-sm font-medium text-gray-700 mb-3">Détails de la remise :</p>
                    <ul className="list-disc list-inside space-y-1 ml-2 text-sm text-gray-600">
                      <li>Banque : <span className="font-medium text-gray-900">{discountToDelete?.bank || "-"}</span></li>
                      <li>Nombre d'éléments : <span className="font-medium text-gray-900">{discountToDelete?.items_count || 0}</span></li>
                      <li>Date : <span className="font-medium text-gray-900">{discountToDelete?.date || "-"}</span></li>
                    </ul>
                  </div>
                </div>
                
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200/50">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDiscountToDelete(null);
                    }}
                    className="px-6 py-2.5 text-gray-600 hover:text-gray-800 font-semibold rounded-xl border border-gray-300 hover:border-gray-400 hover:bg-white/80 transition-all duration-200 hover:scale-105"
                    disabled={loading}
                  >
                    Annuler
                  </button>
                  <button
                    onClick={confirmDeleteDiscount}
                    disabled={loading}
                    className="px-6 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-xl"
                  >
                    {loading && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    )}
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

export default GestionRemise;
