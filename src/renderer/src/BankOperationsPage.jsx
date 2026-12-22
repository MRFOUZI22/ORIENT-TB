import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import * as XLSX from "xlsx";
import {
  Plus,
  FileText,
  Building2,
  Filter,
  Download,
  Edit,
  Trash2,
  HelpCircle,
  CheckCircle,
  FileSpreadsheet,
  Copy,
  Clipboard,
  BarChart3,
} from "lucide-react";
import Modal from "./components/modals/bank-operations/Modal";
import ExcelDataPreviewModal from "./components/modals/bank-operations/ExcelDataPreviewModal";
import Toast from "./components/modals/bank-operations/Toast";
import DateUpdateModal from "./components/modals/bank-operations/DateUpdateModal";
import AddEditOperationModal from "./components/modals/bank-operations/AddEditOperationModal";
import ExportModal from "./components/modals/bank-operations/ExportModal";
import DeleteConfirmationModal from "./components/modals/bank-operations/DeleteConfirmationModal";
import BankSelectorModal from "./components/modals/bank-operations/BankSelectorModal";
import CompanySelectorModal from "./components/modals/bank-operations/CompanySelectorModal";
import BankValidationModal from "./components/modals/bank-operations/BankValidationModal";
import { formatDA } from './utils/format';
import { DataGrid } from '@mui/x-data-grid';
import { Box, Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import StatusUpdateModal from "./components/modals/bank-operations/StatusUpdateModal";
import ContextMenuInput from "./components/ContextMenuInput";
import {
  effectiveBankingStatus,
  statusLabelFr,
  isImpayeStored,
} from "./utils/bankingTransactionStatus";

function BankOperationsPage({ user, onLogout, onNavigate, currentPage }) {
  const [selectedBank, setSelectedBank] = useState("SGA");
  const [activeTab, setActiveTab] = useState("entreprise");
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

  const handleRowDoubleClick = (operation) => {
    // Same eligibility rules as the context menu: entreprise cheque that is not already marked as impayé
    const opType = String(operation.operation_type || operation.type || "").toLowerCase();
    const txType = String(operation.transaction_type || "").toLowerCase();
    const isEntreprise = opType === "entreprise";
    const isCheque = txType === "cheque" || txType === "cheques" || txType === "check";
    const isNotAlreadyImpaye = !isImpayeStored(operation.status);

    if (isEntreprise && isCheque && isNotAlreadyImpaye) {
      handleOpenDateUpdateModal(operation);
    }
  };
  const [changelogData, setChangelogData] = useState([]);
  const [changelogLoading, setChangelogLoading] = useState(false);
  const [changelogPage, setChangelogPage] = useState(1);
  const [changelogSearch, setChangelogSearch] = useState("");
  const changelogLimit = 10;
  const [paginationModel, setPaginationModel] = useState({
    pageSize: 100,
    page: 0
  });
  const [operations, setOperations] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [companyDropdownVisible, setCompanyDropdownVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [taxByTransactionId, setTaxByTransactionId] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "success",
  });
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [operationToDelete, setOperationToDelete] = useState(null);
  const [editingOperation, setEditingOperation] = useState(null);
  const [showBankDropdown, setShowBankDropdown] = useState(false);
  const [showBankSelectorModal, setShowBankSelectorModal] = useState(false);
  const [showCompanySelectorModal, setShowCompanySelectorModal] = useState(false);
  const [excelData, setExcelData] = useState([]);
  const [showDateUpdateModal, setShowDateUpdateModal] = useState(false);
  const [operationToUpdateDate, setOperationToUpdateDate] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [excelPreviewData, setExcelPreviewData] = useState([]);
  const [showExcelData, setShowExcelData] = useState(false);
  const [entrepriseSolde, setEntrepriseSolde] = useState(null);
  const [banqueSolde, setBanqueSolde] = useState(null);
  const [displayedEntrepriseSolde, setDisplayedEntrepriseSolde] = useState(null);
  const [displayedBanqueSolde, setDisplayedBanqueSolde] = useState(null);
  const [filteredSolde, setFilteredSolde] = useState(null);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationMessage, setValidationMessage] = useState("");
  const [pendingOperationData, setPendingOperationData] = useState(null);
  const [showAdvancedSearchModal, setShowAdvancedSearchModal] = useState(false);
  const [showStatusUpdateModal, setShowStatusUpdateModal] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [allBankOperations, setAllBankOperations] = useState([]);
  const [operationToUpdateStatus, setOperationToUpdateStatus] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [advancedSearchFilters, setAdvancedSearchFilters] = useState({
    startDate: "",
    endDate: "",
    libelle: "",
    reference: "",
    status: "",
    transactionType: "",
  });
  // Context menu state for right-click actions
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, operation: null });
  const [cellContextMenu, setCellContextMenu] = useState(null);
  const [selectedRowData, setSelectedRowData] = useState(null);
  const [selectedCellField, setSelectedCellField] = useState(null);
  const [copiedOperationData, setCopiedOperationData] = useState(null);
  // Single select state for table
  const [selectedRow, setSelectedRow] = useState(null);

  // Calculate filtered solde whenever operations or filters change
  useEffect(() => {
    if (activeTab !== "entreprise") return;

    if (operations.length === 0) {
      setFilteredSolde(0);
      return;
    }

    const filtered = getFilteredOperations();
    
    // Calculate total including TAX and commissions
    const total = filtered.reduce((sum, op) => {
      let opTotal = Number(op.montant || 0);
      
      // Add TAX amounts for this operation
      if (taxByTransactionId[op.id]) {
        const taxes = taxByTransactionId[op.id];
        const taxSum = taxes.reduce((taxSum, tax) => taxSum + Math.abs(Number(tax.Amount || 0)), 0);
        // If this is a TAX/commission row, it's already included in montant
        if (op.transaction_type !== 'Commission' && op.transaction_type !== 'TVA') {
          opTotal -= taxSum; // Subtract TAX from the operation total
        }
      }
      
      return sum + opTotal;
    }, 0);
    
    setFilteredSolde(total);
  }, [operations, selectedCompany, activeTab, taxByTransactionId]);

  // Export state
  const [exportDates, setExportDates] = useState({
    startDate: "",
    endDate: "",
  });
  const [exportLoading, setExportLoading] = useState(false);

  const INITIAL_OPERATION_FORM = {
    date: "",
    nomTitre: "",
    numeroCheque: "",
    montant: "",
    type: "entreprise",
    transactionType: "cheque",
    commission: "",
    company: "",
    reference: "",
    tva_rate_id: "",
  };

  // Form state for adding operations
  const [operationForm, setOperationForm] = useState(INITIAL_OPERATION_FORM);

  // Bank options state
  const [bankOptions, setBankOptions] = useState([]);
  const [bankDetails, setBankDetails] = useState({
    transfer_commission: 0,
    transfer_commission_vat: 0,
    cheque_commission: 0,
    cheque_commission_vat: 0,
    unpaid_cheque_commission: 0,
    unpaid_cheque_commission_vat: 0,
  });

  // Fetch banks from database
  const fetchBanks = async () => {
    try {
      const result = await window.api.getAllBanks();
      if (result.success) {
        const formattedBanks = result.data.map((bank, index) => ({
          value: bank.code,
          label: bank.name,
          color: `bg-${
            ["blue", "green", "purple", "indigo", "pink"][index % 5]
          }-600`,
          transfer_commission: bank.transfer_commission || 0,
          transfer_commission_vat: bank.transfer_commission_vat || 0,
          cheque_commission: bank.cheque_commission || 0,
          cheque_commission_vat: bank.cheque_commission_vat || 0,
          unpaid_cheque_commission: bank.unpaid_cheque_commission || 0,
          unpaid_cheque_commission_vat: bank.unpaid_cheque_commission_vat || 0,
        }));

        console.log("Fetched banks with commissions:", formattedBanks);
        setBankOptions(formattedBanks);

        // Always select the first bank from the database
        if (formattedBanks.length > 0) {
          const firstBank = formattedBanks[0];
          setSelectedBank(firstBank.value);
          // Set initial bank details
          setBankDetails({
            transfer_commission: firstBank.transfer_commission,
            transfer_commission_vat: firstBank.transfer_commission_vat,
            cheque_commission: firstBank.cheque_commission,
            cheque_commission_vat: firstBank.cheque_commission_vat,
            unpaid_cheque_commission: firstBank.unpaid_cheque_commission,
            unpaid_cheque_commission_vat:
              firstBank.unpaid_cheque_commission_vat,
          });
        }
      } else {
        console.error("Error fetching banks:", result.error);
      }
    } catch (error) {
      console.error("Error fetching banks:", error);
    }
  };

  const handleBankChange = (e) => {
    const bankCode = e.target.value;
    setSelectedBank(bankCode);
    // The useEffect will handle updating bank details when selectedBank changes
  };

  // Update bank details when selected bank changes
  useEffect(() => {
    if (selectedBank && bankOptions.length > 0) {
      const selectedBankData = bankOptions.find(
        (bank) => bank.value === selectedBank
      );
      if (selectedBankData) {
        setBankDetails({
          transfer_commission: selectedBankData.transfer_commission || 0,
          transfer_commission_vat:
            selectedBankData.transfer_commission_vat || 0,
          cheque_commission: selectedBankData.cheque_commission || 0,
          cheque_commission_vat: selectedBankData.cheque_commission_vat || 0,
          unpaid_cheque_commission:
            selectedBankData.unpaid_cheque_commission || 0,
          unpaid_cheque_commission_vat:
            selectedBankData.unpaid_cheque_commission_vat || 0,
        });
        console.log(
          "Updated bank details for:",
          selectedBank,
          selectedBankData
        );
      }
    }
  }, [selectedBank, bankOptions]);

  useEffect(() => {
    fetchBanks();
  }, []);

  useEffect(() => {
    const fetchSolds = async () => {
      // Helper: compute solde including TAX deductions
      const computeSoldeWithTax = async (ops) => {
        if (!Array.isArray(ops) || ops.length === 0) return 0;
        const base = ops.reduce((acc, op) => acc + (Number(op.montant) || 0), 0);
        const ids = ops.map((o) => o.id).filter(Boolean);
        try {
          const taxResults = await Promise.all(
            ids.map((id) =>
              window.api
                .getTaxByTransactionId(id)
                .catch(() => ({ success: false, data: [] }))
            )
          );
          // Sum all TAX amounts (positive amounts represent deductions)
          const totalTax = taxResults.reduce((acc, r) => {
            const list = r && r.success && Array.isArray(r.data) ? r.data : [];
            const sum = list.reduce(
              (s, t) => s + (Number(t.Amount) || 0),
              0
            );
            return acc + sum;
          }, 0);
          return base - totalTax;
        } catch (e) {
          // Fallback to base if TAX fetch fails
          return base;
        }
      };

      // Fetch entreprise operations and include TAX
      const entRes = await window.api.getAllBankTransactions(
        selectedBank,
        "entreprise",
        selectedCompany
      );
      if (entRes.success && Array.isArray(entRes.data)) {
        const sorted = [...entRes.data].sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        );
        const soldeWithTax = await computeSoldeWithTax(sorted);
        setEntrepriseSolde(soldeWithTax);
      } else {
        setEntrepriseSolde(null);
      }

      // Fetch banque operations and include TAX
      const banRes = await window.api.getAllBankTransactions(
        selectedBank,
        "banque",
        selectedCompany
      );
      if (banRes.success && Array.isArray(banRes.data)) {
        const sorted = [...banRes.data].sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        );
        const soldeWithTax = await computeSoldeWithTax(sorted);
        setBanqueSolde(soldeWithTax);
      } else {
        setBanqueSolde(null);
      }
    };
    fetchSolds();
  }, [selectedBank, selectedCompany]);

  useEffect(() => {
    fetchOperations();
  }, [selectedBank, selectedCompany, activeTab]);

  // Fetch all operations for summary calculations when bank or company changes
  useEffect(() => {
    fetchAllBankOperations();
  }, [selectedBank, selectedCompany]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".relative")) {
        setShowBankDropdown(false);
        setCompanyDropdownVisible(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleBankSelectorClick = () => {
    setShowBankSelectorModal(true);
  };

  const handleCompanySelectorClick = () => {
    setShowCompanySelectorModal(true);
  };

  const handleBankSelect = (bank) => {
    setSelectedBank(bank.value);
    setSelectedRow(null); // Clear selection when bank changes
    setBankDetails({
      transfer_commission: bank.transfer_commission,
      transfer_commission_vat: bank.transfer_commission_vat,
      cheque_commission: bank.cheque_commission,
      cheque_commission_vat: bank.cheque_commission_vat,
      unpaid_cheque_commission: bank.unpaid_cheque_commission,
      unpaid_cheque_commission_vat: bank.unpaid_cheque_commission_vat,
    });
  };

  const handleCompanySelect = (company) => {
    setSelectedCompany(company.name);
    setSelectedRow(null); // Clear selection when company changes
  };

  // Fetch companies when component mounts
  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const result = await window.api.getAllCompanies();
        if (result.success) {
          const list = result.data || [];
          setCompanies(list);
          // Default to the first company if none selected
          if (!selectedCompany && Array.isArray(list) && list.length > 0) {
            setSelectedCompany(list[0].name);
          }
        } else {
          console.error("Failed to load companies:", result.error);
        }
      } catch (error) {
        console.error("Error fetching companies:", error);
      }
    };

    fetchCompanies();
  }, []);

  const fetchOperations = async () => {
    setLoading(true);
    try {
      let operations = [];
      const result = await window.api.getAllBankTransactions(
        selectedBank,
        activeTab,
        selectedCompany
      );
      if (result.success) {
        // Get the discount information for each operation
        operations = await Promise.all(
          result.data.map(async (op) => {
            if (op.id_discount) {
              try {
                const discountResult = await window.api.getDiscountById(
                  op.id_discount
                );
                if (discountResult.success) {
                  return {
                    ...op,
                    discount: {
                      id: discountResult.data.id,
                      name: discountResult.data.name,
                      company: discountResult.data.company,
                    },
                  };
                }
              } catch (err) {
                console.error("Error fetching discount info:", err);
              }
            }
            return op;
          })
        );
        setOperations(operations);
        setError("");
      } else {
        setError(result.error || "Erreur lors du chargement des opérations");
        setOperations([]);
      }
    } catch (error) {
      setError("Erreur lors du chargement des opérations");
      console.error("Error fetching operations:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all operations for the selected bank (both entreprise and banque) for summary calculations
  const fetchAllBankOperations = async () => {
    try {
      const entrepriseResult = await window.api.getAllBankTransactions(
        selectedBank,
        'entreprise',
        selectedCompany
      );
      const banqueResult = await window.api.getAllBankTransactions(
        selectedBank,
        'banque',
        selectedCompany
      );

      if (entrepriseResult.success && banqueResult.success) {
        const allOps = [...entrepriseResult.data, ...banqueResult.data];
        
        // Get discount information for each operation
        const operationsWithDiscount = await Promise.all(
          allOps.map(async (op) => {
            if (op.id_discount) {
              try {
                const discountResult = await window.api.getDiscountById(
                  op.id_discount
                );
                if (discountResult.success) {
                  return {
                    ...op,
                    discount: {
                      id: discountResult.data.id,
                      name: discountResult.data.name,
                      company: discountResult.data.company,
                    },
                  };
                }
              } catch (err) {
                console.error("Error fetching discount info:", err);
              }
            }
            return op;
          })
        );
        
        setAllBankOperations(operationsWithDiscount);
      }
    } catch (error) {
      console.error("Error fetching all bank operations:", error);
    }
  };

  // Fetch TAX entries for current operations
  useEffect(() => {
    const loadTax = async () => {
      try {
        if (!allBankOperations || allBankOperations.length === 0) {
          setTaxByTransactionId({});
          return;
        }
        const ids = allBankOperations.map((op) => op.id).filter(Boolean);
        const results = await Promise.all(
          ids.map((id) =>
            window.api
              .getTaxByTransactionId(id)
              .catch(() => ({ success: false, data: [] }))
          )
        );
        const map = {};
        ids.forEach((id, idx) => {
          const r = results[idx];
          map[id] = r && r.success && Array.isArray(r.data) ? r.data : [];
        });
        setTaxByTransactionId(map);
      } catch (e) {
        console.error("Error loading TAX entries:", e);
      }
    };
    loadTax();
  }, [allBankOperations]);


  // Calculate running balance
  const getOperationsWithBalance = () => {
    // First sort by date (oldest first) to calculate proper running balance
    const chronologicalOps = [...operations].sort((a, b) => new Date(a.date) - new Date(b.date) || a.id - b.id);
    
    // Calculate running balance in chronological order
    let runningBalance = 0;
    const withBalance = chronologicalOps.map((operation) => {
      runningBalance += operation.montant;
      return {
        ...operation,
        solde: runningBalance,
      };
    });
    
    // Then sort by newest first for display
    return withBalance.sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);
  };

  // Context menu helpers
  const hideContextMenu = () => setContextMenu({ visible: false, x: 0, y: 0, operation: null });

  const handleRowContextMenu = (e, operation) => {
    e.preventDefault();
    
    // Conditions: operation_type = entreprise, transaction_type = cheque, and not already marked as impayé
    const opType = String(operation.operation_type || operation.type || "").toLowerCase();
    const txType = String(operation.transaction_type || "").toLowerCase();
    const isEntreprise = opType === "entreprise";
    const isCheque = txType === "cheque" || txType === "cheques" || txType === "check";
    const isNotAlreadyImpaye = !isImpayeStored(operation.status);

    if (isEntreprise && isCheque && isNotAlreadyImpaye) {
      setContextMenu({ visible: true, x: e.clientX, y: e.clientY, operation });
    } else {
      hideContextMenu();
    }
  };

  const handleMarkChequeUnpaid = () => {
    if (contextMenu.operation) {
      // Reuse existing modal flow to mark cheque as unpaid
      handleOpenDateUpdateModal(contextMenu.operation);
    }
    hideContextMenu();
  };

  // Hide context menu on outside click
  useEffect(() => {
    const onClick = () => {
      if (contextMenu.visible) hideContextMenu();
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [contextMenu.visible]);

  // Cell context menu (copy/paste) - same UX as Bordereaux
  const handleCellContextMenu = (params, event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!params?.row || !params?.field) return;
    setSelectedRowData(params.row);
    setSelectedCellField(params.field);
    setCellContextMenu({
      mouseX: event.clientX + 2,
      mouseY: event.clientY - 6,
    });
  };

  const handleCloseCellContextMenu = () => {
    setCellContextMenu(null);
    setSelectedRowData(null);
    setSelectedCellField(null);
  };

  const handleCopyCell = async () => {
    if (selectedRowData && selectedCellField) {
      try {
        const cellValue = selectedRowData[selectedCellField] ?? '';
        await navigator.clipboard.writeText(String(cellValue));
        setToast({ show: true, message: "Cellule copiée", type: "success" });
      } catch (error) {
        console.error('Erreur lors de la copie de la cellule:', error);
        setToast({ show: true, message: "Erreur lors de la copie de la cellule", type: "error" });
      }
    }
    handleCloseCellContextMenu();
  };

  const handleCopyOperation = () => {
    if (selectedRowData) {
      setCopiedOperationData({
        bank: selectedRowData.bank || selectedBank,
        operation_type: selectedRowData.operation_type || activeTab,
        transaction_type: selectedRowData.transaction_type || "cheque",
        date: selectedRowData.date,
        nom_titre: selectedRowData.nom_titre,
        numero_cheque: selectedRowData.numero_cheque || "-",
        montant: Number(selectedRowData.montant) || 0,
        company: selectedRowData.company || selectedCompany,
        reference: selectedRowData.reference || selectedRowData.numero_cheque || null,
      });
      setToast({ show: true, message: "Ligne copiée", type: "success" });
    }
    handleCloseCellContextMenu();
  };

  const handlePasteOperation = async () => {
    if (!copiedOperationData) {
      handleCloseCellContextMenu();
      return;
    }
    try {
      setLoading(true);
      const newOperationData = {
        ...copiedOperationData,
        nom_titre: `${copiedOperationData.nom_titre || "Opération"} (Copie)`,
        user_id: user?.id || null,
      };
      const result = await window.api.createBankTransaction(newOperationData);
      if (result && result.success) {
        await fetchOperations();
        await fetchAllBankOperations();
        setToast({ show: true, message: "Opération collée avec succès", type: "success" });
      } else {
        throw new Error(result?.error || "Erreur lors du collage de l'opération");
      }
    } catch (error) {
      console.error("Erreur lors du collage de l'opération:", error);
      setToast({ show: true, message: "Erreur lors du collage de l'opération", type: "error" });
    } finally {
      setLoading(false);
      handleCloseCellContextMenu();
    }
  };

  // Filter operations based on bank, company, and advanced search filters
  const getFilteredOperations = () => {
    const operationsWithBalance = getOperationsWithBalance();

    return operationsWithBalance.filter((operation) => {
      const { startDate, endDate, libelle, reference, status, transactionType } = advancedSearchFilters;

      // Filter by selected bank
      const matchesBank = !selectedBank || operation.bank === selectedBank;
      
      // Filter by selected company; still include Commission/TVA rows
      const matchesCompany =
        !selectedCompany
          ? true
          : operation.company === selectedCompany ||
            operation.discount?.company === selectedCompany ||
            operation.transaction_type === "Commission" ||
            operation.transaction_type === "TVA";

      // Advanced: date range filter
      let matchesDate = true;
      if (startDate || endDate) {
        if (!operation.date) {
          matchesDate = false;
        } else {
          const opDate = new Date(operation.date).toISOString().split("T")[0];
          if (startDate && opDate < startDate) matchesDate = false;
          if (endDate && opDate > endDate) matchesDate = false;
        }
      }

      // Advanced: libelle filter (nom_titre)
      let matchesLibelle = true;
      const libelleTerm = (libelle || "").toString().trim().toLowerCase();
      if (libelleTerm) {
        const opLabel = (operation.nom_titre || operation.nomTitre || "")
          .toString()
          .trim()
          .toLowerCase();
        matchesLibelle = opLabel.includes(libelleTerm);
      }

      // Advanced: reference filter (reference or numero_cheque)
      let matchesReference = true;
      const refTerm = (reference || "").toString().trim().toLowerCase();
      if (refTerm) {
        const opRef = (operation.reference || operation.numero_cheque || "")
          .toString()
          .trim()
          .toLowerCase();
        matchesReference = opRef.includes(refTerm);
      }

      let matchesStatus = true;
      const statusFilter = (status || "").toString().trim();
      if (statusFilter) {
        matchesStatus =
          effectiveBankingStatus(operation) === statusFilter;
      }

      // Advanced: transaction type filter
      let matchesTransactionType = true;
      const txTypeFilter = (transactionType || "").toString().trim().toLowerCase();
      if (txTypeFilter) {
        const opTxType = (operation.transaction_type || "")
          .toString()
          .trim()
          .toLowerCase();
        matchesTransactionType = opTxType === txTypeFilter;
      }

      return (
        matchesBank &&
        matchesCompany &&
        matchesDate &&
        matchesLibelle &&
        matchesReference &&
        matchesStatus &&
        matchesTransactionType
      );
    });
  };

  // Calculate summary totals for the modal
  const calculateSummaryTotals = () => {
    const allOperations = allBankOperations;
    
    // Calculate Company Side total (all entreprise operations for selected bank)
    const companySideTotal = allOperations
      .filter(op => op.operation_type === 'entreprise')
      .reduce((sum, op) => {
        let opTotal = Number(op.montant || 0);
        // Add TAX amounts for this operation
        if (taxByTransactionId[op.id]) {
          const taxes = taxByTransactionId[op.id];
          const taxSum = taxes.reduce((taxSum, tax) => taxSum + Math.abs(Number(tax.Amount || 0)), 0);
          // If this is a TAX/commission row, it's already included in montant
          if (op.transaction_type !== 'Commission' && op.transaction_type !== 'TVA') {
            opTotal += taxSum;
          }
        }
        return sum + opTotal;
      }, 0);

    // Calculate Bank Side total (all banque operations for selected bank)
    const bankSideTotal = allOperations
      .filter(op => op.operation_type === 'banque')
      .reduce((sum, op) => {
        let opTotal = Number(op.montant || 0);
        // Add TAX amounts for this operation
        if (taxByTransactionId[op.id]) {
          const taxes = taxByTransactionId[op.id];
          const taxSum = taxes.reduce((taxSum, tax) => taxSum + Math.abs(Number(tax.Amount || 0)), 0);
          // Always add TAX amounts for bank operations (they're separate from the main amount)
          opTotal += taxSum;
        }
        return sum + opTotal;
      }, 0);

    // Calculate Pending Operations total amount (all operations not yet confirmed for selected bank)
    const pendingOperationsTotal = allOperations
      .filter(op => {
        const opStatus = effectiveBankingStatus(op);
        return opStatus !== 'confirmed' && opStatus !== 'impayé';
      })
      .reduce((sum, op) => {
        let opTotal = Number(op.montant || 0);
        // Add TAX amounts for this operation
        if (taxByTransactionId[op.id]) {
          const taxes = taxByTransactionId[op.id];
          const taxSum = taxes.reduce((taxSum, tax) => taxSum + Math.abs(Number(tax.Amount || 0)), 0);
          // If this is a TAX/commission row, it's already included in montant
          if (op.transaction_type !== 'Commission' && op.transaction_type !== 'TVA') {
            opTotal += taxSum;
          }
        }
        return sum + opTotal;
      }, 0);

    return {
      companySideTotal,
      bankSideTotal,
      pendingOperationsTotal
    };
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

        if (jsonData.length === 0) {
          setToast({
            show: true,
            message: "Le fichier Excel est vide",
            type: "error",
          });
          return;
        }

        // Map the Excel data to match your operation structure
        const formattedData = jsonData.map((row, index) => {
          // Get values with case-insensitive matching
          const getValue = (keys) => {
            for (const key of keys) {
              if (row[key] !== undefined) return row[key];
              const lowerKey = Object.keys(row).find(
                (k) => k.toLowerCase() === key.toLowerCase()
              );
              if (lowerKey) return row[lowerKey];
            }
            return "";
          };

          const dateValue = getValue(["Date", "date", "DATE"]);
          const nomValue = getValue([
            "Nom",
            "nom",
            "NOM",
            "Nom du Titre",
            "Nom du titre",
          ]);
          const chequeValue = getValue([
            "N° Chèque",
            "Numero Cheque",
            "N° Cheque",
            "numéro de chèque",
            "Numéro de chèque",
          ]);
          const montantValue = getValue([
            "Montant",
            "montant",
            "MONTANT",
            "Montant DA",
            "Montant en DA",
          ]);

          // Parse date - handle both Excel serial dates and string dates
          let formattedDate = "";
          if (typeof dateValue === "number" && dateValue > 0) {
            // Excel serial date
            const excelEpoch = new Date(1899, 11, 30);
            const date = new Date(
              excelEpoch.getTime() + (dateValue - 1) * 24 * 60 * 60 * 1000
            );
            formattedDate = date.toISOString().split("T")[0];
          } else if (dateValue) {
            // Try to parse string date
            try {
              const parsedDate = new Date(dateValue);
              if (!isNaN(parsedDate.getTime())) {
                formattedDate = parsedDate.toISOString().split("T")[0];
              } else {
                console.warn("Invalid date format:", dateValue);
              }
            } catch (e) {
              console.error("Error parsing date:", e);
            }
          }

          // Parse amount - handle different number formats
          let parsedMontant = 0;
          if (typeof montantValue === "number") {
            parsedMontant = montantValue;
          } else if (typeof montantValue === "string") {
            // Remove any non-numeric characters except decimal point and minus
            const cleanValue = montantValue
              .replace(/[^\d.,-]/g, "")
              .replace(/,/g, ".");
            parsedMontant = parseFloat(cleanValue) || 0;
          }

          return {
            id: index + 1,
            date: formattedDate,
            nom_titre: String(nomValue || "").trim(),
            numero_cheque: String(chequeValue || "").trim(),
            montant: parsedMontant,
            type: activeTab,
          };
        });

        // Log formatted data to console in a table format
        console.group("=== Excel Data Preview ===");
        console.log("Total Rows:", formattedData.length);
        console.table(formattedData, [
          "date",
          "nom_titre",
          "numero_cheque",
          "montant",
          "type",
        ]);
        console.groupEnd();

        // Log raw data for debugging
        console.group("=== Raw Excel Data ===");
        console.log("First 5 rows of raw data:", jsonData.slice(0, 5));
        console.groupEnd();

        setExcelData(formattedData);
        setExcelPreviewData(formattedData);
        setShowExcelData(true);
        setToast({
          show: true,
          message: "Fichier Excel chargé avec succès!",
          type: "success",
        });
      } catch (error) {
        console.error("Error reading Excel file:", error);
        setToast({
          show: true,
          message: `Erreur lors de la lecture du fichier Excel: ${error.message}`,
          type: "error",
        });
      }
    };

    reader.onerror = (error) => {
      console.error("FileReader error:", error);
      setToast({
        show: true,
        message: "Erreur lors de la lecture du fichier",
        type: "error",
      });
    };

    reader.readAsArrayBuffer(file);
  };

  const handleImportExcelData = async () => {
    if (excelData.length === 0) return;

    try {
      setLoading(true);
      let successCount = 0;
      let errorCount = 0;
      const errors = [];

      // Filter out invalid rows (missing required fields)
      const validData = excelData.filter((item) => {
        const isValid =
          item.date && item.nom_titre && item.montant !== undefined;
        if (!isValid) {
          errors.push(
            `Ligne ignorée: Champs manquants (Date: ${item.date}, Nom: ${item.nom_titre}, Montant: ${item.montant})`
          );
        }
        return isValid;
      });

      if (validData.length === 0) {
        setToast({
          show: true,
          message:
            "Aucune donnée valide à importer. Vérifiez que toutes les lignes ont une date, un nom et un montant.",
          type: "error",
        });
        return;
      }

      // Process valid data
      for (const [index, item] of validData.entries()) {
        try {
          const operationData = {
            bank: selectedBank,
            operation_type: activeTab,
            transaction_type: "Cheque", // Default for Excel imports
            date: item.date,
            nom_titre: item.nom_titre,
            numero_cheque: item.numero_cheque ? String(item.numero_cheque) : "",
            montant: parseFloat(item.montant),
            company: selectedCompany,
            user_id: user?.id || null,
          };

          console.log(`Importing row ${index + 1}:`, operationData);

          const result = await window.api.createBankTransaction(operationData);

          if (result && result.success) {
            successCount++;
          } else {
            const errorMsg = result?.error || "Erreur inconnue";
            errors.push(`Ligne ${index + 1}: ${errorMsg}`);
            errorCount++;
          }
        } catch (error) {
          console.error(`Error importing row ${index + 1}:`, error);
          errors.push(
            `Ligne ${index + 1}: ${error.message || "Erreur inconnue"}`
          );
          errorCount++;
        }
      }

      // Show success/error message
      let message = `Import terminé: ${successCount} opération(s) réussie(s)`;
      if (errorCount > 0) {
        message += `, ${errorCount} échec(s)`;
      }

      if (errors.length > 0) {
        console.error("Import errors:", errors);
        if (errors.length <= 5) {
          message += `\nDétails des erreurs:\n${errors.join("\n")}`;
        } else {
          message += `\n${errors.length} erreurs détaillées sont disponibles dans la console.`;
        }
      }

      setToast({
        show: true,
        message: message,
        type: successCount > 0 ? "success" : "error",
        duration: errors.length > 0 ? 10000 : 5000,
      });

      // Only close and clear if there were no errors or if some imports succeeded
      if (successCount > 0) {
        setShowExcelData(false);
        setExcelData([]);
        await fetchOperations();
        await fetchAllBankOperations();
      }
    } catch (error) {
      console.error("Error during import:", error);
      setToast({
        show: true,
        message: `Erreur lors de l'importation des données: ${
          error.message || "Erreur inconnue"
        }`,
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddOperation = async () => {
    if (editingOperation) {
      await handleUpdateOperation();
    } else {
      // Conditional validation based on transaction type
      if (
        !operationForm.date ||
        !operationForm.nomTitre ||
        !operationForm.montant ||
        !selectedBank ||
        (operationForm.transactionType === "cheque" && !operationForm.reference) ||
        (operationForm.transactionType === "commission" && !operationForm.reference)
      ) {
        setToast({
          show: true,
          message:
            "Veuillez remplir tous les champs et sélectionner une banque",
          type: "error",
        });
        return;
      }

      setLoading(true);
      try {
        // NOTE: Cheques in a Remise should only be added through the DiscountDetailPage.
        // Therefore, we do NOT create or link to discounts from BankOperationsPage.
        // Users must go through the proper Remise workflow.

        // Virement can only be added from Banque side
        if (operationForm.transactionType === 'virement' && activeTab !== 'banque') {
          setToast({ show: true, message: "Le virement ne peut être ajouté que du côté Banque", type: 'error' });
          setLoading(false);
          return;
        }

        // Special handling: Commission operation creates Commission + optional TVA entries
        if (operationForm.transactionType === 'commission') {
          if (activeTab !== 'banque') {
            setToast({ show: true, message: "La commission ne peut être ajoutée que du côté Banque", type: 'error' });
            setLoading(false);
            return;
          }
          const commissionAmount = Math.abs(parseFloat(operationForm.montant));
          const commissionData = {
            bank: selectedBank,
            operation_type: 'banque',
            transaction_type: 'Commission',
            date: operationForm.date,
            nom_titre: operationForm.nomTitre,
            numero_cheque: operationForm.reference || '-',
            montant: -commissionAmount, // debit
            user_id: user?.id || null,
            parent_operation_id: null,
            operation_nature: 'commission',
            id_discount: null,
            is_finalization: true,
            skip_tax_creation: true,
            company: selectedCompany,
            reference: operationForm.reference || null,
          };
          const commissionRes = await window.api.createBankTransaction(commissionData);
          if (!commissionRes || !commissionRes.success) {
            throw new Error(commissionRes?.error || 'Échec de création de la commission');
          }

          // If TVA rate selected, create TVA transaction
          if (operationForm.tva_rate_id) {
            let rate = 0;
            try {
              const tvaRes = await window.api.getAllTvaRates();
              if (tvaRes && tvaRes.success && Array.isArray(tvaRes.data)) {
                const match = tvaRes.data.find(r => String(r.id) === String(operationForm.tva_rate_id));
                rate = match ? Number(match.rate) || 0 : 0;
              }
            } catch (_) {
              rate = 0;
            }

            if (rate > 0) {
              const tvaAmount = commissionAmount * (rate / 100);
              const tvaData = {
                bank: selectedBank,
                operation_type: 'banque',
                transaction_type: 'TVA',
                date: operationForm.date,
                nom_titre: `TVA (${rate}%) - ${operationForm.nomTitre}`,
                numero_cheque: operationForm.reference || '-',
                montant: -Math.abs(tvaAmount), // debit
                user_id: user?.id || null,
                parent_operation_id: commissionRes.id || null,
                operation_nature: 'tva',
                id_discount: null,
                is_finalization: true,
                skip_tax_creation: true,
                company: selectedCompany,
                reference: operationForm.reference || null,
              };
              await window.api.createBankTransaction(tvaData);
            }
          }

          await fetchOperations();
          await fetchAllBankOperations();
          setShowAddModal(false);
          setOperationForm(INITIAL_OPERATION_FORM);
          setToast({ show: true, message: 'Commission ajoutée avec succès', type: 'success' });
          return;
        }

        // Special handling: Virement operation (same flow as commission)
        // - only from Banque side
        // - create Banque + Entreprise transactions
        // - both statuses set to confirmed
        if (operationForm.transactionType === 'virement') {
          if (activeTab !== 'banque') {
            setToast({ show: true, message: "Le virement ne peut être ajouté que du côté Banque", type: 'error' });
            setLoading(false);
            return;
          }

          const amount = parseFloat(operationForm.montant);
          const reference = operationForm.reference || '-';

          const bankVirementData = {
            bank: selectedBank,
            operation_type: 'banque',
            transaction_type: 'virement',
            date: operationForm.date,
            nom_titre: operationForm.nomTitre,
            numero_cheque: reference,
            montant: amount,
            status: 'confirmed',
            user_id: user?.id || null,
            company: selectedCompany,
            reference: operationForm.reference || null,
          };

          const bankRes = await window.api.createBankTransaction(bankVirementData);
          if (!bankRes || !bankRes.success) {
            throw new Error(bankRes?.error || "Échec de création du virement (Banque)");
          }

          const entrepriseVirementData = {
            bank: selectedBank,
            operation_type: 'entreprise',
            transaction_type: 'virement',
            date: operationForm.date,
            nom_titre: operationForm.nomTitre,
            numero_cheque: reference,
            montant: amount,
            status: 'confirmed',
            user_id: user?.id || null,
            company: selectedCompany,
            reference: operationForm.reference || null,
            linked_operation_id: bankRes.id || null,
          };

          const entrepriseRes = await window.api.createBankTransaction(entrepriseVirementData);
          if (!entrepriseRes || !entrepriseRes.success) {
            throw new Error(entrepriseRes?.error || "Échec de création du virement (Entreprise)");
          }

          // Link back bank operation to entreprise operation for bidirectional traceability
          if (bankRes.id && entrepriseRes.id) {
            await window.api.updateBankTransaction(bankRes.id, {
              linked_operation_id: entrepriseRes.id,
              user_id: user?.id || null,
            });
          }

          await fetchOperations();
          await fetchAllBankOperations();
          setShowAddModal(false);
          setOperationForm(INITIAL_OPERATION_FORM);
          setToast({ show: true, message: 'Virement ajouté et confirmé sur Banque et Entreprise', type: 'success' });
          return;
        }

        // Main operation data - NO discount linking for other types
        const operationData = {
          bank: selectedBank,
          operation_type: activeTab,
          transaction_type: operationForm.transactionType,
          date: operationForm.date,
          nom_titre: operationForm.nomTitre,
          numero_cheque:
            operationForm.transactionType === "cheque"
              ? (operationForm.reference || "-")
              : "-",
          montant: parseFloat(operationForm.montant),
          company: selectedCompany,
          user_id: user?.id || null,
          // IMPORTANT: Do NOT set id_discount - cheques in Remises must be added via DiscountDetailPage
          // Commission (TVA will be calculated automatically based on bank settings)
          commission: parseFloat(operationForm.commission) || 0,
          reference: operationForm.reference || null,
        };

        // Bank side validation logic for non-commission operations
        if (activeTab === 'banque' && operationForm.transactionType !== 'commission') {
          try {
            // First, check if there's a matching operation on the Entreprise side.
            // validateBankOperation expects these exact field names:
            //   transaction_type, nom_titre, numero_cheque, montant
            const validationResult = await window.api.validateBankOperation({
              transaction_type: operationData.transaction_type,
              nom_titre: operationData.nom_titre,
              numero_cheque: operationData.numero_cheque,
              montant: operationData.montant,
            });
            
            console.log('Bank validation result:', validationResult);
            
            if (validationResult && validationResult.success && validationResult.data) {
              // Found matching enterprise operation - update both sides
              console.log('Found matching enterprise operation:', validationResult.data);
              
              // Create bank transaction with confirmed status
              const bankOperationData = {
                ...operationData,
                status: 'confirmed',
                // Link to the matching entreprise operation
                linked_operation_id: validationResult.data.id
              };
              
              // Ensure date is properly set
              if (!bankOperationData.date || bankOperationData.date === '') {
                bankOperationData.date = new Date().toISOString().split('T')[0];
              }
              
              // Create the bank operation
              const bankResult = await window.api.createBankTransaction(bankOperationData);
              
              if (bankResult && bankResult.success) {
                // Update the matching entreprise operation
                const entrepriseUpdateData = {
                  status: 'confirmed',
                  linked_operation_id: bankResult.id,  // Link back to the bank operation
                  user_id: user?.id || null
                };
                
                await window.api.updateBankTransaction(validationResult.data.id, entrepriseUpdateData);
                
                // Refresh operations and reset form
                await fetchOperations();
                await fetchAllBankOperations();
                setShowAddModal(false);
                setOperationForm(INITIAL_OPERATION_FORM);
                
                setToast({
                  show: true,
                  message: "Opération bancaire ajoutée avec succès et mise à jour avec l'opération entreprise correspondante.",
                  type: "success",
                });
                
                setLoading(false);
                return; // Exit early since we handled everything
              } else {
                console.error('Failed to create bank transaction:', bankResult);
                throw new Error(bankResult?.error || 'Échec de la création de l\'opération bancaire');
              }
            } else {
              // No matching entreprise operation found, show validation modal
              console.log('No matching entreprise operation found, showing validation modal');
              setPendingOperationData(operationData);
              setValidationMessage("Aucune opération correspondante trouvée dans le côté Entreprise. Voulez-vous continuer quand même ?");
              setShowValidationModal(true);
              setLoading(false);
              return; // Wait for user decision
            }
          } catch (validationError) {
            console.error('Bank validation error:', validationError);
            setToast({
              show: true,
              message: `Erreur lors de la validation: ${validationError.message || 'Erreur inconnue'}`,
              type: 'error'
            });
            setLoading(false);
            return; // Stop execution on validation error
          }
        }

        // Entreprise side validation logic
        if (activeTab === 'entreprise' && operationForm.transactionType !== 'virement') {
          try {
            const validationResult = await window.api.validateBankOperationReverse(operationData);
            
            console.log('Entreprise validation result:', validationResult); // Debug log
            
            if (validationResult && validationResult.success && validationResult.data) {
              // Found matching bank operation - update both sides
              console.log('Found matching bank operation:', validationResult.data); // Debug log
              
              // Create entreprise transaction with confirmed status
              const entrepriseOperationData = {
                ...operationData,
                status: 'confirmed'
              };
              
              // Ensure date is properly set - double check
              if (!entrepriseOperationData.date || entrepriseOperationData.date === '') {
                entrepriseOperationData.date = new Date().toISOString().split('T')[0];
                console.log('Entreprise date was missing, set to:', entrepriseOperationData.date); // Debug log
              } else {
                console.log('Entreprise date is present:', entrepriseOperationData.date); // Debug log
              }
              
              console.log('Creating entreprise operation with data:', entrepriseOperationData); // Debug log
              
              const entrepriseResult = await window.api.createBankTransaction(entrepriseOperationData);
              
              if (entrepriseResult && entrepriseResult.success) {
                // Update the matching bank operation with exact status values
                const bankUpdateData = {
                  status: 'confirmed',
                  user_id: user?.id || null
                };
                
                console.log('Updating bank operation:', validationResult.data.id, bankUpdateData); // Debug log
                
                const updateResult = await window.api.updateBankTransaction(validationResult.data.id, bankUpdateData);
                
                console.log('Bank update result:', updateResult); // Debug log
                
                await fetchOperations();
                await fetchAllBankOperations();
                setShowAddModal(false);
                setOperationForm(INITIAL_OPERATION_FORM);
                
                setToast({
                  show: true,
                  message: "Opération ajoutée avec succès! Correspondance trouvée et confirmée avec l'opération banque.",
                  type: "success",
                });
                
                setLoading(false);
                return; // Exit early since we handled everything
              } else {
                console.error('Failed to create entreprise transaction:', entrepriseResult);
              }
            } else {
              console.log('No matching bank operation found'); // Debug log
            }
          } catch (validationError) {
            console.error('Entreprise validation error:', validationError);
            // Continue with normal flow if validation fails
          }
        }

        let result = await window.api.createBankTransaction(operationData);
        

        if (result && result.success) {
          await fetchOperations(); // Refresh the list
          await fetchAllBankOperations();
          setShowAddModal(false);
          setOperationForm(INITIAL_OPERATION_FORM);

          // Show appropriate message based on the operation type and result
          if (activeTab === "banque" && result.matchedId) {
            setToast({
              show: true,
              message:
                "Opération ajoutée avec succès! Correspondance trouvée avec une opération entreprise - Statut: Confirmé",
              type: "success",
            });
          } else if (activeTab === "banque") {
            setToast({
              show: true,
              message:
                "Opération ajoutée avec succès! Aucune correspondance trouvée - Statut: Non confirmé",
              type: "success",
            });
          } else if (
            activeTab === "entreprise" &&
            operationForm.transactionType === "virement"
          ) {
            setToast({
              show: true,
              message: "Opération virement ajoutée avec succès!",
              type: "success",
            });
          } else if (
            activeTab === "entreprise" &&
            operationForm.transactionType === "cheque"
          ) {
            setToast({
              show: true,
              message: "Opération chèque ajoutée avec succès! Pour l'ajouter à une remise, utilisez la page de détail de remise.",
              type: "success",
            });
          } else {
            setToast({
              show: true,
              message: "Opération ajoutée avec succès!",
              type: "success",
            });
          }
        } else {
          const errorMsg =
            result?.error || "Erreur lors de l'ajout de l'opération";
          console.error("Add operation error:", errorMsg);
          setToast({ show: true, message: errorMsg, type: "error" });
        }
      } catch (error) {
        setToast({
          show: true,
          message: "Erreur lors de l'ajout de l'opération",
          type: "error",
        });
        console.error("Error adding operation:", error);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    if (name === "transactionType") {
      // When switching to virement, set numeroCheque to "-"
      const newValue = value === "virement" ? "-" : "";
      // Clear TVA rate when switching away from commission or other types
      const clearTva = (value !== "commission" && value !== "other");
      setOperationForm((prev) => ({
        ...prev,
        [name]: value,
        numeroCheque: newValue,
        tva_rate_id: clearTva ? "" : prev.tva_rate_id,
      }));
    } else if (
      name === "numeroCheque" &&
      operationForm.transactionType === "virement"
    ) {
      // Do not allow changes to numeroCheque when type is virement
      return;
    } else {
      setOperationForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const formatCurrency = (amount) => formatDA(amount);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("fr-FR");
  };

  const operationsWithBalance = getOperationsWithBalance();
  const filteredOps = getFilteredOperations();

  // DataGrid configuration
  const columns = [
    {
      field: 'date',
      headerName: 'Date',
      flex: 0.8,
      minWidth: 100,
      sortable: true,
      valueFormatter: (value) => {
        const date = value || '';
        return date ? new Date(date).toLocaleDateString() : '-';
      },
      renderCell: (params) => (
        <div
          onContextMenu={(event) => handleCellContextMenu(params, event)}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier/coller"
        >
          {params.value ? new Date(params.value).toLocaleDateString() : '-'}
        </div>
      )
    },
    {
      field: 'nom_titre',
      headerName: 'Nom de Titre',
      flex: 1.5,
      minWidth: 150,
      sortable: true,
      valueFormatter: (value) => value || '-',
      renderCell: (params) => (
        <div
          onContextMenu={(event) => handleCellContextMenu(params, event)}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier/coller"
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
          onContextMenu={(event) => handleCellContextMenu(params, event)}
          className="w-full h-full flex items-center px-2 cursor-pointer"
          title="Clic droit pour copier/coller"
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
      cellClassName: (params) => {
        const operation = params.row;
        const opType = String(operation.operation_type || "").toLowerCase();
        const eff = effectiveBankingStatus(operation);

        if (opType !== "banque" && eff !== "confirmed" && eff !== "impayé") {
          return 'text-yellow-600 font-semibold';
        }
        
        // Default coloring based on amount value
        return params.value >= 0 ? 'text-green-600' : 'text-red-600';
      },
      renderCell: (params) => (
        <div
          onContextMenu={(event) => handleCellContextMenu(params, event)}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier/coller"
        >
          {params.value ? formatDA(params.value) : '-'}
        </div>
      )
    },
    {
      field: 'solde',
      headerName: 'Solde',
      flex: 1,
      minWidth: 120,
      sortable: true,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value) => value ? formatDA(value) : '-',
      cellClassName: (params) => {
        return params.value >= 0 ? 'text-green-700' : 'text-red-700';
      },
      renderCell: (params) => (
        <div
          onContextMenu={(event) => handleCellContextMenu(params, event)}
          className="w-full h-full flex items-center justify-end px-2 cursor-pointer"
          title="Clic droit pour copier/coller"
        >
          {params.value ? formatDA(params.value) : '-'}
        </div>
      )
    },
    {
      field: 'status',
      headerName: 'Statut',
      flex: 0.8,
      minWidth: 100,
      sortable: false,
      renderCell: (params) => {
        const operation = params.row;
        const eff = effectiveBankingStatus(operation);
        const statusText = statusLabelFr(eff);
        const statusColor =
          eff === "impayé"
            ? "text-red-600 font-semibold"
            : eff === "confirmed"
              ? "text-green-600 font-semibold"
              : eff === "unconfirmed"
                ? "text-red-600 font-semibold"
                : "text-yellow-600 font-semibold";

        return (
          <div
            onContextMenu={(event) => handleCellContextMenu(params, event)}
            className="w-full h-full flex items-center px-2 cursor-pointer"
            title="Clic droit pour copier/coller"
          >
            <span className={statusColor}>
              {statusText}
            </span>
          </div>
        );
      }
    },
  ];

  const rows = filteredOps.map((operation, index) => ({
    id: operation.id || index,
    ...operation
  }));

  
  const handleOpenExport = () => {
    setShowExportModal(true);
  };

  const validateExportDates = () => {
    if (!exportDates.startDate || !exportDates.endDate) {
      setToast({
        show: true,
        message: "Veuillez sélectionner une période (date début et date fin)",
        type: "error",
      });
      return false;
    }
    if (exportDates.startDate > exportDates.endDate) {
      setToast({
        show: true,
        message: "La date de début doit être antérieure à la date de fin",
        type: "error",
      });
      return false;
    }
    return true;
  };

  const handleExportXLS = async () => {
    if (!validateExportDates()) return;
    setExportLoading(true);
    try {
      const { startDate, endDate } = exportDates;
      const bankLabel =
        bankOptions.find((b) => b.value === selectedBank)?.label ||
        selectedBank;
      const lines = [];
      lines.push(`Banque: ${bankLabel}`);
      lines.push(
        `Période: Du ${new Date(startDate).toLocaleDateString(
          "fr-FR"
        )} au ${new Date(endDate).toLocaleDateString("fr-FR")}`
      );
      lines.push("");

      // ===== ENTRIES ENTREPRISE =====
      lines.push("=== OPERATIONS ENTREPRISE ===");
      lines.push("");

      const openingRes = await window.api.getBankOpeningBalance(
        selectedBank,
        "entreprise",
        startDate
      );
      const openingBalanceEnt =
        openingRes && openingRes.success && openingRes.data
          ? Number(openingRes.data.balance) || 0
          : 0;

      const resultEnt = await window.api.getBankTransactionsByDateAndType(
        selectedBank,
        "entreprise",
        startDate,
        endDate
      );

      lines.push(
        [
          "ID",
          "Date",
          "Nom de Titre",
          "N° Chèque",
          "Type",
          "Crédit (DA)",
          "Débit (DA)",
          "Solde (DA)",
        ].join("\t")
      );

      let runningEnt = openingBalanceEnt;
      let totalCreditEnt = 0;
      let totalDebitEnt = 0;

      
      if (resultEnt?.success && resultEnt.data?.length > 0) {
        const sortedEnt = resultEnt.data
          .slice()
          .sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);

        sortedEnt.forEach((item) => {
          const montant = Number(item.montant) || 0;
          runningEnt += montant;

          if (montant > 0) totalCreditEnt += montant;
          else if (montant < 0) totalDebitEnt += Math.abs(montant);

          const credit = montant > 0 ? formatDA(montant) : "";
          const debit = montant < 0 ? formatDA(Math.abs(montant)) : "";

          const row = [
            item.id,
            item.date ? new Date(item.date).toLocaleDateString("fr-FR") : "",
            item.nom_titre || item.nomTitre || "",
            item.numero_cheque || item.numeroCheque || "",
            item.transaction_type || "",
            credit,
            debit,
            formatDA(runningEnt),
          ];
          lines.push(row.join("\t"));
        });
      }

      // Totals row entreprise
      lines.push(
        [
          "",
          "",
          "TOTAL ENTREPRISE",
          "",
          "",
          formatDA(totalCreditEnt),
          formatDA(totalDebitEnt),
          "",
        ].join("\t")
      );

      lines.push("");
      lines.push("");

      // ===== ENTRIES BANQUE =====
      lines.push("=== OPERATIONS BANQUE ===");
      lines.push("");

      const openingResBanque = await window.api.getBankOpeningBalance(
        selectedBank,
        "banque",
        startDate
      );
      const openingBalanceBanque =
        openingResBanque && openingResBanque.success && openingResBanque.data
          ? Number(openingResBanque.data.balance) || 0
          : 0;

      const resultBanque = await window.api.getBankTransactionsByDateAndType(
        selectedBank,
        "banque",
        startDate,
        endDate
      );

      lines.push(
        [
          "ID",
          "Date",
          "Nom de Titre",
          "N° Chèque",
          "Type",
          "Crédit (DA)",
          "Débit (DA)",
          "Solde (DA)",
        ].join("\t")
      );

      let runningBanque = openingBalanceBanque;
      let totalCreditBanque = 0;
      let totalDebitBanque = 0;

      // Opening balance row
     
      if (resultBanque?.success && resultBanque.data?.length > 0) {
        const sortedBanque = resultBanque.data
          .slice()
          .sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);

        sortedBanque.forEach((item) => {
          const montant = Number(item.montant) || 0;
          runningBanque += montant;

          if (montant > 0) totalCreditBanque += montant;
          else if (montant < 0) totalDebitBanque += Math.abs(montant);

          const credit = montant > 0 ? formatDA(montant) : "";
          const debit = montant < 0 ? formatDA(Math.abs(montant)) : "";

          const row = [
            item.id,
            item.date ? new Date(item.date).toLocaleDateString("fr-FR") : "",
            item.nom_titre || item.nomTitre || "",
            item.numero_cheque || item.numeroCheque || "",
            item.transaction_type || "",
            credit,
            debit,
            formatDA(runningBanque),
          ];
          lines.push(row.join("\t"));
        });
      }

      // Totals row banque
      lines.push(
        [
          "",
          "",
          "TOTAL BANQUE",
          "",
          "",
          formatDA(totalCreditBanque),
          formatDA(totalDebitBanque),
          "",
        ].join("\t")
      );

      // Check if there's any data at all
      const hasData =
        (resultEnt?.data?.length || 0) > 0 || (resultBanque?.data?.length || 0) > 0;
      if (!hasData) {
        setToast({
          show: true,
          message: "Aucune donnée pour la période sélectionnée",
          type: "error",
        });
        return;
      }

      const content = lines.join("\n");
      const blob = new Blob([content], { type: "application/vnd.ms-excel" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport_operations_${selectedBank}_${exportDates.startDate}_au_${exportDates.endDate}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setShowExportModal(false);
      setToast({
        show: true,
        message: "Export XLS généré avec succès",
        type: "success",
      });
    } catch (e) {
      setToast({
        show: true,
        message: e.message || "Erreur lors de l'export XLS",
        type: "error",
      });
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!validateExportDates()) return;
    setExportLoading(true);
    try {
      const bankLabel =
        bankOptions.find((b) => b.value === selectedBank)?.label ||
        selectedBank;
      const payload = {
        bankLabel,
        bankCode: selectedBank,
        startDate: exportDates.startDate,
        endDate: exportDates.endDate,
      };
      const result = await window.api.generateBankTransactionsPDF(payload);
      if (!result?.success)
        throw new Error(result?.error || "Erreur lors de la génération du PDF");
      const link = document.createElement("a");
      link.href = result.pdfUrl;
      link.download = `rapport_operations_${selectedBank}_${exportDates.startDate}_au_${exportDates.endDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShowExportModal(false);
      setToast({
        show: true,
        message: "PDF généré avec succès",
        type: "success",
      });
    } catch (e) {
      setToast({
        show: true,
        message: e.message || "Erreur lors de l'export PDF",
        type: "error",
      });
    } finally {
      setExportLoading(false);
    }
  };

  const handleDeleteOperation = (operation) => {
    setOperationToDelete(operation);
    setShowDeleteModal(true);
  };

  const confirmDeleteOperation = async () => {
    if (!operationToDelete) return;
    setLoading(true);
    try {
      // Pass id and userId as an object
      const result = await window.api.deleteBankTransaction({
        id: operationToDelete.id,
        userId: user?.id || null,
      });
      if (result.success) {
        await fetchOperations();
        await fetchAllBankOperations();
        setToast({
          show: true,
          message: "Opération supprimée avec succès!",
          type: "success",
        });
      } else {
        setToast({
          show: true,
          message: "Erreur lors de la suppression",
          type: "error",
        });
      }
    } catch (error) {
      setToast({
        show: true,
        message: "Erreur lors de la suppression",
        type: "error",
      });
      console.error("Error deleting operation:", error);
    } finally {
      setLoading(false);
      setShowDeleteModal(false);
      setOperationToDelete(null);
    }
  };

  const handleEditOperation = (operation) => {
    setEditingOperation(operation);
    setOperationForm({
      date: operation.date,
      nomTitre: operation.nom_titre,
      numeroCheque: operation.numero_cheque,
      montant: operation.montant.toString(),
      type: operation.operation_type,
      transactionType: operation.transaction_type || "cheque",
      reference: operation.reference || operation.numero_cheque || "",
    });
    setShowAddModal(true);
  };

  const handleOpenDateUpdateModal = (operation) => {
    setOperationToUpdateDate(operation);
    setNewDate(operation.date.split("T")[0]); // Format date for input[type="date"]
    setShowDateUpdateModal(true);
  };

  const handleOpenStatusUpdateModal = (operation) => {
    setOperationToUpdateStatus(operation);
    setNewStatus(effectiveBankingStatus(operation));
    setShowStatusUpdateModal(true);
  };

  const handleCloseStatusUpdateModal = () => {
    if (!loading) {
      setShowStatusUpdateModal(false);
      setOperationToUpdateStatus(null);
      setNewStatus("");
    }
  };

  const handleUpdateStatus = async () => {
    if (!operationToUpdateStatus || !newStatus) return;

    try {
      setLoading(true);
      
      const updateData = {
        status: newStatus,
        user_id: user?.id || null
      };

      const result = await window.api.updateBankTransaction(operationToUpdateStatus.id, updateData);
      
      if (result && result.success) {
        await fetchOperations();
        await fetchAllBankOperations();
        handleCloseStatusUpdateModal();
        setToast({ show: true, message: 'Statut mis à jour avec succès', type: 'success' });
      } else {
        throw new Error(result?.error || 'Échec de la mise à jour du statut');
      }
    } catch (error) {
      console.error("Error updating status:", error);
      setToast({ show: true, message: "Erreur lors de la mise à jour du statut", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOperationDate = async () => {
    if (!operationToUpdateDate || !newDate) return;

    try {
      setLoading(true);

      // 1. Update the original transaction to mark it as 'Non Payé' and 'Unconfirmed'
      const updateOriginalOperation = {
        // Keep existing persisted fields required by the update API
        date: operationToUpdateDate.date,
        nom_titre: operationToUpdateDate.nom_titre,
        numero_cheque: operationToUpdateDate.numero_cheque,
        montant: operationToUpdateDate.montant,
        bank: operationToUpdateDate.bank,
        operation_type: operationToUpdateDate.operation_type,
        transaction_type: operationToUpdateDate.transaction_type,
        // Apply requested changes
        status: "impayé",
        user_id: user?.id || null,
      };

      // Update the original transaction status
      const updateResult = await window.api.updateBankTransaction(
        operationToUpdateDate.id,
        updateOriginalOperation
      );
      if (!updateResult.success) {
        throw new Error(updateResult.error || "Failed to update original transaction status");
      }

      // 2. Create a new operation with the new date and negative amount
      const newOperation = {
        ...operationToUpdateDate,
        date: newDate,
        // Strict reversal of the original amount: +15000 -> -15000, -15000 -> +15000
        montant: (typeof operationToUpdateDate.montant === "number"
          ? operationToUpdateDate.montant
          : Number(operationToUpdateDate.montant) || 0) * -1,
        status: "impayé",
        id: undefined, // Let the database generate a new ID
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        isDateUpdated: true, // Add a flag to identify this as a date-updated operation
        id_discount: null, // Explicitly set id_discount to null as requested
      };

      const createResult = await window.api.createBankTransaction(newOperation);

      if (!createResult.success) {
        throw new Error(createResult.error || "Failed to create new operation");
      }

      // Refresh operations
      await fetchOperations();
      await fetchAllBankOperations();

      setToast({
        show: true,
        message:
          "Nouvelle opération créée avec un montant négatif et marquée comme Non Payé",
        type: "success",
      });
      setShowDateUpdateModal(false);
    } catch (error) {
      console.error("Error updating operation:", error);
      setToast({
        show: true,
        message:
          "Erreur lors de la mise à jour de l'opération: " +
          (error.message || "Erreur inconnue"),
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOperation = async () => {
    if (
      !editingOperation ||
      !operationForm.date ||
      !operationForm.nomTitre ||
      !operationForm.numeroCheque ||
      !operationForm.montant
    ) {
      setToast({
        show: true,
        message: "Veuillez remplir tous les champs",
        type: "error",
      });
      return;
    }

    setLoading(true);
    try {
      const operationData = {
        bank: selectedBank,
        operation_type: activeTab,
        transaction_type: operationForm.transactionType,
        date: operationForm.date,
        nom_titre: operationForm.nomTitre,
        numero_cheque:
          operationForm.transactionType === "cheque"
            ? (operationForm.reference || editingOperation.numero_cheque || "-")
            : operationForm.numeroCheque,
        montant: parseFloat(operationForm.montant),
        reference: operationForm.reference || null,
      };

      // Bank side validation logic for updates
      if (activeTab === 'banque' && operationForm.transactionType !== 'commission') {
        try {
          const validationResult = await window.api.validateBankOperation(operationData, true);
          
          if (validationResult && validationResult.success && validationResult.data) {
            // Found matching enterprise operation - update both sides
            // Update bank operation with confirmed status
            operationData.status = 'confirmed';
            
            // Update bank transaction
            const bankResult = await window.api.updateBankTransaction(
              editingOperation.id,
              operationData
            );
            
            if (bankResult && bankResult.success) {
              // Update the matching enterprise operation
              const enterpriseUpdateData = {
                status: 'confirmed',
                user_id: user?.id || null
              };
              
              await window.api.updateBankTransaction(validationResult.data.id, enterpriseUpdateData);
              
              await fetchOperations();
              await fetchAllBankOperations();
              setShowAddModal(false);
              setEditingOperation(null);
              setOperationForm(INITIAL_OPERATION_FORM);
              
              setToast({
                show: true,
                message: "Opération modifiée avec succès! Correspondance trouvée et confirmée avec l'opération entreprise.",
                type: "success",
              });
              return;
            }
          } else {
            // No matching operation found - show validation modal
            setValidationMessage("Ces valeurs ne correspondent à aucune opération entreprise valide.");
            setPendingOperationData(operationData);
            setShowValidationModal(true);
            return;
          }
        } catch (error) {
          console.error('Validation error:', error);
          // Continue with normal flow if validation fails
        }
      }

      const result = await window.api.updateBankTransaction(
        editingOperation.id,
        operationData
      );
      if (result.success) {
        await fetchOperations();
        await fetchAllBankOperations();
        setShowAddModal(false);
        setEditingOperation(null);
        setOperationForm(INITIAL_OPERATION_FORM);
        setToast({
          show: true,
          message: "Opération modifiée avec succès!",
          type: "success",
        });
      } else {
        setToast({
          show: true,
          message: "Erreur lors de la modification",
          type: "error",
        });
      }
    } catch (error) {
      setToast({
        show: true,
        message: "Erreur lors de la modification",
        type: "error",
      });
      console.error("Error updating operation:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = () => {
    setShowAddModal(false);
    setEditingOperation(null);
    setOperationForm({
      date: "",
      nomTitre: "",
      numeroCheque: "",
      montant: "",
      type: "entreprise",
      transactionType: "cheque",
    });
  };

  const handleValidationModalClose = () => {
    setShowValidationModal(false);
    setValidationMessage("");
    setPendingOperationData(null);
  };

  const handleValidationContinue = async () => {
    if (!pendingOperationData) return;
    
    try {
      setLoading(true);
      let result;
      
      if (editingOperation) {
        // Update operation
        result = await window.api.updateBankTransaction(
          editingOperation.id,
          pendingOperationData
        );
      } else {
        // Add operation
        result = await window.api.createBankTransaction(pendingOperationData);
      }
      
      if (result && result.success) {
        await fetchOperations();
        await fetchAllBankOperations();
        setShowAddModal(false);
        setEditingOperation(null);
        setOperationForm({
          date: "",
          nomTitre: "",
          numeroCheque: "",
          montant: "",
        });
        
        setToast({
          show: true,
          message: editingOperation 
            ? "Opération modifiée avec succès!"
            : "Opération ajoutée avec succès!",
          type: "success",
        });
      } else {
        const errorMsg = result?.error || "Erreur lors de l'opération";
        setToast({ show: true, message: errorMsg, type: "error" });
      }
    } catch (error) {
      setToast({
        show: true,
        message: "Erreur lors de l'opération",
        type: "error",
      });
      console.error("Error in operation:", error);
    } finally {
      setLoading(false);
      handleValidationModalClose();
    }
  };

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
          {/* Toast */}
          <Toast
            show={toast.show}
            message={toast.message}
            type={toast.type}
            onClose={() => setToast({ ...toast, show: false })}
          />
        </div>
        
        {/* Content Section */}
        <div className="flex-1 px-4 sm:px-6 lg:px-10 pb-6">
          {/* Header with Filters */}
          <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Opérations Bancaires</h2>
                <p className="text-sm text-gray-600 font-medium">Gérez vos opérations bancaires avec leurs détails</p>
              </div>
              <div className="flex gap-2 items-center">
                {/* Bank Side Layout */}
                {activeTab === "banque" && (
                  <>
                    {/* Import Button - Green like Export style */}
                    <label className="flex items-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-2 rounded-lg hover:from-green-600 hover:to-green-700 transition-all duration-300 hover:scale-105 cursor-pointer shadow-lg font-semibold">
                      <FileSpreadsheet className="w-5 h-5" /> <span className="hidden sm:inline">Importer</span><span className="sm:hidden">Imp</span>
                      <input
                        type="file"
                        accept=".xlsx, .xls"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>

                    {/* Delete Button - Disabled when no row selected */}
                    <button
                      onClick={() => {
                        if (selectedRow) {
                          setOperationToDelete(selectedRow);
                          setShowDeleteModal(true);
                        }
                      }}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:from-red-600 hover:to-red-700 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" /> <span className="hidden sm:inline">Supprimer</span><span className="sm:hidden">Sup</span>
                    </button>

                    {/* Edit Button - Disabled when no row selected */}
                    <button
                      onClick={() => selectedRow && handleEditOperation(selectedRow)}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Modifier"
                    >
                      <Edit className="w-4 h-4" /> <span className="hidden sm:inline">Modifier</span><span className="sm:hidden">Mod</span>
                    </button>

                    {/* Status Update Button */}
                    <button
                      onClick={() => selectedRow && handleOpenStatusUpdateModal(selectedRow)}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Mettre à jour le statut"
                    >
                      <CheckCircle className="w-4 h-4" /> <span className="hidden sm:inline">Statut</span><span className="sm:hidden">St</span>
                    </button>

                    {/* Add Button */}
                    <button
                      onClick={() => {
                        setOperationForm((prev) => ({
                          ...prev,
                          date: prev.date || new Date().toISOString().split('T')[0],
                        }));
                        setShowAddModal(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Ajouter</span><span className="sm:hidden">Aj</span>
                    </button>
                  </>
                )}

                {/* Company Side Layout */}
                {activeTab === "entreprise" && (
                  <>
                    {/* Export Button */}
                    <button
                      onClick={handleOpenExport}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 font-semibold shadow hover:shadow-lg hover:from-gray-200 hover:to-gray-300 transition-all duration-300 hover:scale-105"
                      title="Exporter"
                    >
                      <Download className="w-5 h-5" /> <span className="hidden sm:inline">Exporter</span><span className="sm:hidden">Exp</span>
                    </button>

                    {/* Delete Button - Disabled when no row selected */}
                    <button
                      onClick={() => {
                        if (selectedRow) {
                          setOperationToDelete(selectedRow);
                          setShowDeleteModal(true);
                        }
                      }}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:from-red-600 hover:to-red-700 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" /> <span className="hidden sm:inline">Supprimer</span><span className="sm:hidden">Sup</span>
                    </button>

                    {/* Edit Button - Disabled when no row selected */}
                    <button
                      onClick={() => selectedRow && handleEditOperation(selectedRow)}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Modifier"
                    >
                      <Edit className="w-4 h-4" /> <span className="hidden sm:inline">Modifier</span><span className="sm:hidden">Mod</span>
                    </button>

                    {/* Status Update Button */}
                    <button
                      onClick={() => selectedRow && handleOpenStatusUpdateModal(selectedRow)}
                      disabled={!selectedRow}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold shadow transition-all duration-300 hover:scale-105 ${
                        selectedRow
                          ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700 hover:shadow-lg'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      title="Mettre à jour le statut"
                    >
                      <CheckCircle className="w-4 h-4" /> <span className="hidden sm:inline">Statut</span><span className="sm:hidden">St</span>
                    </button>

                    {/* Add Button */}
                    <button
                      onClick={() => {
                        setOperationForm((prev) => ({
                          ...prev,
                          date: prev.date || new Date().toISOString().split('T')[0],
                        }));
                        setShowAddModal(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                    >
                      <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Ajouter</span><span className="sm:hidden">Aj</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Tabs with Filters */}
          <div className="flex flex-col sm:flex-row border-b border-gray-200">
            <div className="flex flex-1">
              <button
                onClick={() => {
                  setActiveTab("entreprise");
                  setSelectedRow(null);
                }}
                className={`py-3 px-4 sm:px-6 font-medium text-sm flex items-center gap-2 border-b-2 -mb-px transition-colors ${
                  activeTab === "entreprise"
                    ? "text-blue-600 border-blue-600"
                    : "text-gray-500 border-transparent hover:text-gray-700"
                }`}
              >
                <FileText className="w-4 h-4" /> <span className="hidden sm:inline">Entreprise</span><span className="sm:hidden">Ent.</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab("banque");
                  setSelectedRow(null);
                }}
                className={`py-3 px-4 sm:px-6 font-medium text-sm flex items-center gap-2 border-b-2 -mb-px transition-colors ${
                  activeTab === "banque"
                    ? "text-blue-600 border-blue-600"
                    : "text-gray-500 border-transparent hover:text-gray-700"
                }`}
              >
                <Building2 className="w-4 h-4" /> <span className="hidden sm:inline">Banque</span><span className="sm:hidden">Bq.</span>
              </button>
            </div>
            
            {/* Filters on the same line as tabs */}
            <div className="flex items-center gap-2 ml-4">
              {/* Bank Filter Button */}
              <button
                onClick={handleBankSelectorClick}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-sm border border-gray-200 rounded-lg hover:bg-white/90 transition-all duration-200 shadow-sm text-sm"
              >
                <Filter className="w-3 h-3" />
                <span className="text-xs font-medium">
                  {bankOptions.find((b) => b.value === selectedBank)?.label || "Banque"}
                </span>
              </button>

              {/* Company Filter Button */}
              <button
                onClick={handleCompanySelectorClick}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-sm border border-gray-200 rounded-lg hover:bg-white/90 transition-all duration-200 shadow-sm text-sm"
              >
                <Building2 className="w-3 h-3" />
                <span className="text-xs font-medium">
                  {(selectedCompany && companies.find((c) => c.name === selectedCompany)?.name) ||
                    (companies.length > 0 ? companies[0].name : "Société")}
                </span>
              </button>

              {/* Advanced Search Button */}
              <button
                onClick={() => setShowAdvancedSearchModal(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-sm border border-gray-200 rounded-lg hover:bg-white/90 transition-all duration-200 shadow-sm text-sm"
              >
                <Filter className="w-3 h-3" />
                <span className="text-xs font-medium">Recherche avancée</span>
              </button>

              {/* Summary Button */}
              <button
                onClick={() => setShowSummaryModal(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-sm border border-gray-200 rounded-lg hover:bg-white/90 transition-all duration-200 shadow-sm text-sm"
              >
                <BarChart3 className="w-3 h-3" />
                <span className="text-xs font-medium">Résumé</span>
              </button>
            </div>
          </div>
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}
        </div>

        {/* Scrollable Table Section */}
        <div className="flex-1 px-4 sm:px-6 lg:px-10 pb-6 pt-0">
          {loading ? (
            <div className="text-center py-10 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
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

              {/* Operations List */}
              {operations.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <Building2 className="w-12 h-12 text-blue-600" />
                    </div>
                    <div className="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                      <Plus className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucune opération trouvée
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par ajouter votre première opération bancaire
                  </p>
                  <button
                    onClick={() => {
                      setOperationForm((prev) => ({
                        ...prev,
                        date: prev.date || new Date().toISOString().split('T')[0],
                      }));
                      setShowAddModal(true);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-colors"
                  >
                    Créer votre première opération
                  </button>
                </div>
              ) : (
                <Box sx={{ height: 'calc(100vh - 345px)', width: '100%', overflowX: 'hidden' }} className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0">
                  <DataGrid
                    rows={rows}
                    columns={columns}
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    onCellContextMenu={handleCellContextMenu}
                    pageSizeOptions={[10, 25, 50, 100]}
                    onRowClick={(params) => setSelectedRow(params.row)}
                    onRowDoubleClick={(params) => handleRowDoubleClick(params.row)}
                    getRowId={(row) => row.id || row.index}
                    sx={{
                      border: 'none',
                      '& .MuiDataGrid-root': {
                        borderRadius: '0.75rem',
                      },
                      '& .MuiDataGrid-cell': {
                        borderBottom: '1px solid #e5e7eb',
                        fontSize: '0.875rem',
                        display: 'flex',
                        alignItems: 'center',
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
                      '& .MuiDataGrid-row.Mui-selected': {
                        backgroundColor: '#dbeafe',
                        '&:hover': {
                          backgroundColor: '#bfdbfe',
                        },
                      },
                      '& .MuiDataGrid-virtualScroller': {
                        overflowY: 'auto !important',
                      },
                    }}
                    localeText={{
                      noRowsLabel: (
                        <div className="flex flex-col items-center justify-center py-16">
                          <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg mb-6">
                            <Building2 className="w-12 h-12 text-gray-600" />
                          </div>
                          <h3 className="text-2xl font-bold text-gray-800 mb-3">
                            Aucune opération trouvée
                          </h3>
                          <p className="text-gray-600 mb-6 max-w-md">
                            Aucune opération ne correspond à vos critères de recherche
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
              )}
            </>
          )}
        </div>

        <Menu
          open={cellContextMenu !== null}
          onClose={handleCloseCellContextMenu}
          anchorReference="anchorPosition"
          anchorPosition={
            cellContextMenu !== null
              ? { top: cellContextMenu.mouseY, left: cellContextMenu.mouseX }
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

        {/* Context menu for right-click on operations */}
        {contextMenu.visible && (
          <div className="fixed z-50" style={{ top: contextMenu.y, left: contextMenu.x }}>
            <div className="bg-white rounded-md shadow-lg border border-gray-200">
              <button
                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full text-left"
                onClick={handleMarkChequeUnpaid}
              >
                Is this cheque unpaid?
              </button>
            </div>
          </div>
        )}

        {/* Advanced Search Modal */}
        {showAdvancedSearchModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Recherche avancée
              </h3>
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date de début
                    </label>
                    <ContextMenuInput
                      value={advancedSearchFilters.startDate}
                      onChange={(e) =>
                        setAdvancedSearchFilters((prev) => ({
                          ...prev,
                          startDate: e.target.value,
                        }))
                      }
                    >
                      <input
                        type="date"
                        className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </ContextMenuInput>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date de fin
                    </label>
                    <ContextMenuInput
                      value={advancedSearchFilters.endDate}
                      onChange={(e) =>
                        setAdvancedSearchFilters((prev) => ({
                          ...prev,
                          endDate: e.target.value,
                        }))
                      }
                    >
                      <input
                        type="date"
                        className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </ContextMenuInput>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={advancedSearchFilters.status}
                    onChange={(e) =>
                      setAdvancedSearchFilters((prev) => ({
                        ...prev,
                        status: e.target.value,
                      }))
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Tous</option>
                    <option value="unconfirmed">Non confirmé</option>
                    <option value="pending">En attente</option>
                    <option value="confirmed">Confirmé</option>
                    <option value="impayé">Impayé</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type d'opération
                  </label>
                  <select
                    value={advancedSearchFilters.transactionType}
                    onChange={(e) =>
                      setAdvancedSearchFilters((prev) => ({
                        ...prev,
                        transactionType: e.target.value,
                      }))
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Tous</option>
                    <option value="cheque">Chèque</option>
                    <option value="virement">Virement</option>
                    <option value="commission">Commission</option>
                    <option value="tva">TVA</option>
                    <option value="versement">Versement</option>
                    <option value="other">Autre</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Libellé
                  </label>
                  <ContextMenuInput
                    value={advancedSearchFilters.libelle}
                    onChange={(e) =>
                      setAdvancedSearchFilters((prev) => ({
                        ...prev,
                        libelle: e.target.value,
                      }))
                    }
                  >
                    <input
                      type="text"
                      className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Saisir le libellé"
                    />
                  </ContextMenuInput>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Référence
                  </label>
                  <ContextMenuInput
                    value={advancedSearchFilters.reference}
                    onChange={(e) =>
                      setAdvancedSearchFilters((prev) => ({
                        ...prev,
                        reference: e.target.value,
                      }))
                    }
                  >
                    <input
                      type="text"
                      className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Saisir la référence"
                    />
                  </ContextMenuInput>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() =>
                    setAdvancedSearchFilters({
                      startDate: "",
                      endDate: "",
                      libelle: "",
                      reference: "",
                      status: "",
                      transactionType: "",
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

        <DateUpdateModal
          isOpen={showDateUpdateModal}
          onClose={() => !loading && setShowDateUpdateModal(false)}
          operationToUpdateDate={operationToUpdateDate}
          newDate={newDate}
          setNewDate={setNewDate}
          handleUpdateOperationDate={handleUpdateOperationDate}
          loading={loading}
          formatDate={formatDate}
          formatCurrency={formatCurrency}
          bankDetails={bankDetails}
        />

        {/* Add/Edit Operation Modal */}
        <AddEditOperationModal
          isOpen={showAddModal}
          onClose={handleModalClose}
          editingOperation={editingOperation}
          operationForm={operationForm}
          handleFormChange={handleFormChange}
          handleAddOperation={handleAddOperation}
          loading={loading}
          activeTab={activeTab}
          bankOptions={bankOptions}
          selectedBank={selectedBank}
          formatCurrency={formatCurrency}
          bankDetails={bankDetails}
          companies={companies}
          selectedCompany={selectedCompany}
        />

        {/* Bank Validation Modal */}
        <BankValidationModal
          isOpen={showValidationModal}
          onClose={handleValidationModalClose}
          onContinue={handleValidationContinue}
          message={validationMessage}
        />

        {/* Export Modal */}
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          exportDates={exportDates}
          setExportDates={setExportDates}
          handleExportXLS={handleExportXLS}
          handleExportPDF={handleExportPDF}
          exportLoading={exportLoading}
          bankOptions={bankOptions}
          selectedBank={selectedBank}
        />

        {/* Excel Data Preview Modal */}
        <ExcelDataPreviewModal
          isOpen={showExcelData}
          onClose={() => setShowExcelData(false)}
          excelData={excelPreviewData}
          handleImportExcelData={handleImportExcelData}
          loading={loading}
        />

        {/* Delete Confirmation Modal */}
        <DeleteConfirmationModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          operationToDelete={operationToDelete}
          confirmDeleteOperation={confirmDeleteOperation}
          loading={loading}
          formatDate={formatDate}
          formatCurrency={formatCurrency}
        />

        {/* Bank Selector Modal */}
        <BankSelectorModal
          isOpen={showBankSelectorModal}
          onClose={() => setShowBankSelectorModal(false)}
          banks={bankOptions}
          selectedBank={selectedBank}
          onSelectBank={handleBankSelect}
        />

        {/* Company Selector Modal */}
        <CompanySelectorModal
          isOpen={showCompanySelectorModal}
          onClose={() => setShowCompanySelectorModal(false)}
          companies={companies}
          selectedCompany={selectedCompany}
          onSelectCompany={handleCompanySelect}
        />

        {/* Status Update Modal */}
        <StatusUpdateModal
          isOpen={showStatusUpdateModal}
          onClose={handleCloseStatusUpdateModal}
          operation={operationToUpdateStatus}
          newStatus={newStatus}
          setNewStatus={setNewStatus}
          onUpdate={handleUpdateStatus}
          loading={loading}
          formatCurrency={formatCurrency}
        />

        {/* Summary Modal */}
        {showSummaryModal && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
            onClick={() => setShowSummaryModal(false)}
          >
            <div 
              className="bg-white rounded-lg p-6 max-w-md w-full mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Résumé des Opérations
                </h3>
                <button
                  onClick={() => setShowSummaryModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-4">
                {/* Company Side Total */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-5 h-5 text-blue-600" />
                    <span className="text-sm font-medium text-blue-900">
                      Total – Côté Entreprise
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-blue-700">
                    {formatDA(calculateSummaryTotals().companySideTotal)}
                  </p>
                </div>

                {/* Bank Side Total */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-5 h-5 text-green-600" />
                    <span className="text-sm font-medium text-green-900">
                      Total – Côté Banque
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-green-700">
                    {formatDA(calculateSummaryTotals().bankSideTotal)}
                  </p>
                </div>

                {/* Pending Operations Total */}
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Filter className="w-5 h-5 text-orange-600" />
                    <span className="text-sm font-medium text-orange-900">
                      Total – Opérations en attente
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-orange-700">
                    {formatDA(calculateSummaryTotals().pendingOperationsTotal)}
                  </p>
                  <p className="text-xs text-orange-600 mt-1">
                    Montant des opérations non confirmées
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default BankOperationsPage;
