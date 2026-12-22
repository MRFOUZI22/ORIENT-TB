import React, { useState, useEffect, useMemo } from "react";
import { DataGrid } from '@mui/x-data-grid';
import { Box } from '@mui/material';
import {
  Building2,
  Plus,
  Eye,
  Edit,
  Trash2,
  MapPin,
  Phone,
  Mail,
  User,
  CreditCard,
  Calculator,
  AlertCircle,
  UserCircle,
  Banknote,
  Percent,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Home,
} from "lucide-react";
import CompanyModal from "./components/CompanyModal";
import CreateBankModal from "./components/CreateBankModal";
import EditBankModal from "./components/EditBankModal";
import AddressModal from "./components/AddressModal";
import Sidebar from "./components/Sidebar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from './utils/toastConfig';
import BankDetailModal from "./components/BankDetailModal";
import { formatDA } from './utils/format';
import TvaRateModal from "./components/modals/TvaRateModal";

const SettingsPage = ({ user, onLogout, onNavigate, currentPage }) => {
  // Tabs state
  const [activeTab, setActiveTab] = useState("company");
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

  // Bank management state
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [bankSortConfig, setBankSortConfig] = useState({ key: "name", direction: "asc" });
  const [bankPage, setBankPage] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [bankToEdit, setBankToEdit] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [bankToDelete, setBankToDelete] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [bankToView, setBankToView] = useState(null);

  // TVA management state
  const [tvaRates, setTvaRates] = useState([]);
  const [tvaLoading, setTvaLoading] = useState(false);
  const [showTvaModal, setShowTvaModal] = useState(false);

  // Address management state
  const [addresses, setAddresses] = useState([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [currentAddress, setCurrentAddress] = useState(null);
  const [showAddressDeleteModal, setShowAddressDeleteModal] = useState(false);
  const [addressToDelete, setAddressToDelete] = useState(null);
  const [addressSearch, setAddressSearch] = useState("");
  const [addressSortConfig, setAddressSortConfig] = useState({ key: "code", direction: "asc" });

  // Company management state
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [companies, setCompanies] = useState([]); // Initialize as empty array
  const [currentCompany, setCurrentCompany] = useState(null);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [showCompanyDeleteModal, setShowCompanyDeleteModal] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState(null);
  const [companyNameFilter, setCompanyNameFilter] = useState("");
  const [companySortConfig, setCompanySortConfig] = useState({ key: "name", direction: "asc" });
  const [showCompanyViewModal, setShowCompanyViewModal] = useState(false);
  const [companyToView, setCompanyToView] = useState(null);

  useEffect(() => {
    loadBanks();

    // Load companies when the component mounts or tab changes
    if (activeTab === "company") {
      loadCompanies();
    }
    if (activeTab === "tva") {
      loadTvaRates();
    }
    if (activeTab === "address") {
      loadAddresses();
    }
  }, [activeTab]);

  // Reset bank pagination when search changes
  useEffect(() => {
    setBankPage(0);
  }, [search]);

  const loadTvaRates = async () => {
    try {
      setTvaLoading(true);
      const res = await window.api.getAllTvaRates();
      if (res && res.success) {
        setTvaRates(Array.isArray(res.data) ? res.data : []);
      } else {
        toast.error(res?.error || "Erreur lors du chargement des taux TVA");
      }
    } catch (e) {
      toast.error("Erreur lors du chargement des taux TVA");
    } finally {
      setTvaLoading(false);
    }
  };

  const handleAddTvaRate = async ({ rate, label }) => {
    try {
      const res = await window.api.createTvaRate({ rate, label, is_default: false });
      if (res && res.success) {
        toast.success("Taux TVA ajouté");
        await loadTvaRates();
        setShowTvaModal(false);
      } else {
        toast.error(res?.error || "Erreur lors de l'ajout du taux TVA");
      }
    } catch (e) {
      toast.error("Erreur lors de l'ajout du taux TVA");
    }
  };

  const handleDeleteTvaRate = async (id) => {
    try {
      const res = await window.api.deleteTvaRate(id);
      if (res && res.success) {
        toast.success("Taux TVA supprimé");
        await loadTvaRates();
      } else {
        toast.error(res?.error || "Erreur lors de la suppression");
      }
    } catch (e) {
      toast.error("Erreur lors de la suppression");
    }
  };

  const handleSetDefaultTvaRate = async (id) => {
    try {
      const res = await window.api.setDefaultTvaRate(id);
      if (res && res.success) {
        toast.success("Taux TVA par défaut mis à jour");
        await loadTvaRates();
      } else {
        toast.error(res?.error || "Erreur lors de la mise à jour");
      }
    } catch (e) {
      toast.error("Erreur lors de la mise à jour");
    }
  };

  // Address CRUD functions
  const loadAddresses = async () => {
    try {
      setAddressLoading(true);
      const response = await window.api.getAllAddresses();
      if (response && response.success) {
        setAddresses(Array.isArray(response.data) ? response.data : []);
      } else {
        toast.error(response?.error || "Erreur lors du chargement des adresses");
      }
    } catch (error) {
      console.error("Error loading addresses:", error);
      toast.error("Erreur lors du chargement des adresses");
    } finally {
      setAddressLoading(false);
    }
  };

  const handleCreateAddress = async (addressData) => {
    try {
      // Check for unique code validation
      const existingAddress = addresses.find(addr => addr.code === addressData.code);
      if (existingAddress) {
        toast.error("Ce code d'adresse existe déjà. Veuillez utiliser un code unique.");
        return false;
      }

      const response = await window.api.createAddress({
        ...addressData,
        created_by: user?.id
      });
      
      if (response && response.success) {
        await loadAddresses();
        toast.success("Adresse créée avec succès");
        setShowAddressModal(false);
        setCurrentAddress(null);
        return true;
      } else {
        toast.error(response?.error || "Erreur lors de la création de l'adresse");
        return false;
      }
    } catch (error) {
      console.error("Error creating address:", error);
      toast.error("Erreur lors de la création de l'adresse");
      return false;
    }
  };

  const handleUpdateAddress = async (addressData) => {
    try {
      // Check for unique code validation (exclude current address)
      const existingAddress = addresses.find(addr => addr.code === addressData.code && addr.id !== currentAddress.id);
      if (existingAddress) {
        toast.error("Ce code d'adresse existe déjà. Veuillez utiliser un code unique.");
        return false;
      }

      const response = await window.api.updateAddress(
        currentAddress.id,
        user?.id,
        addressData
      );
      
      if (response && response.success) {
        await loadAddresses();
        toast.success("Adresse mise à jour avec succès");
        setShowAddressModal(false);
        setCurrentAddress(null);
        return true;
      } else {
        toast.error(response?.error || "Erreur lors de la mise à jour de l'adresse");
        return false;
      }
    } catch (error) {
      console.error("Error updating address:", error);
      toast.error("Erreur lors de la mise à jour de l'adresse");
      return false;
    }
  };

  const handleDeleteAddress = async () => {
    if (!addressToDelete) return;
    
    try {
      const response = await window.api.deleteAddress(addressToDelete.id, user?.id);
      if (response && response.success) {
        await loadAddresses();
        toast.success("Adresse supprimée avec succès");
      } else {
        toast.error(response?.error || "Erreur lors de la suppression de l'adresse");
      }
    } catch (error) {
      console.error("Error deleting address:", error);
      toast.error("Erreur lors de la suppression de l'adresse");
    } finally {
      setShowAddressDeleteModal(false);
      setAddressToDelete(null);
    }
  };

  // Address filtering and sorting
  const filteredAddresses = useMemo(() => {
    let data = Array.isArray(addresses) ? [...addresses] : [];

    if (addressSearch.trim()) {
      const query = addressSearch.trim().toLowerCase();
      data = data.filter((address) =>
        (address?.code || "").toLowerCase().includes(query) ||
        (address?.description || "").toLowerCase().includes(query)
      );
    }

    if (addressSortConfig?.key) {
      const { key, direction } = addressSortConfig;
      const multiplier = direction === "asc" ? 1 : -1;

      data.sort((a, b) => {
        let aVal = a?.[key] ?? "";
        let bVal = b?.[key] ?? "";

        if (typeof aVal === "string") aVal = aVal.toLowerCase();
        if (typeof bVal === "string") bVal = bVal.toLowerCase();

        if (aVal === bVal) return 0;
        return aVal > bVal ? multiplier : -multiplier;
      });
    }

    return data;
  }, [addresses, addressSearch, addressSortConfig]);

  const handleAddressSort = (key) => {
    setAddressSortConfig((prev) => {
      if (prev?.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  const renderAddressSortIcon = (key) => {
    if (addressSortConfig.key !== key) {
      return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    }
    return addressSortConfig.direction === "asc" ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    );
  };

  const loadCompanies = async () => {
    try {
      console.log("Starting to load companies...");
      setCompanyLoading(true);
      const response = await window.api.getAllCompanies();
      console.log("Companies response:", response);

      if (!response) {
        console.error("No response received from getAllCompanies");
        toast.error("Erreur: Pas de réponse du serveur");
        return;
      }

      if (response.success) {
        if (!response.data) {
          console.error("No data in successful response");
          toast.error("Erreur: Données manquantes dans la réponse");
          return;
        }

        // Ensure data is an array
        const companiesData = Array.isArray(response.data) ? response.data : [];
        console.log("Setting companies data:", companiesData);
        setCompanies(companiesData);
        console.log("Companies state updated");

        if (companiesData.length === 0) {
          console.log("No companies found in database");
        } else {
          console.log("Companies loaded successfully:", companiesData);
        }
      } else {
        const errorMessage = response.error || "Erreur inconnue";
        console.error("Failed to load companies:", errorMessage);
        toast.error(`Erreur lors du chargement des sociétés: ${errorMessage}`);
      }
    } catch (error) {
      const errorMessage = error.message || "Erreur inconnue";
      console.error("Error in loadCompanies:", errorMessage, error);
      toast.error(`Erreur lors du chargement des sociétés: ${errorMessage}`);
    } finally {
      setCompanyLoading(false);
    }
  };

  const filteredCompanies = useMemo(() => {
    let data = Array.isArray(companies) ? [...companies] : [];

    if (companyNameFilter.trim()) {
      const query = companyNameFilter.trim().toLowerCase();
      data = data.filter((company) =>
        (company?.name || "").toLowerCase().includes(query)
      );
    }

    if (companySortConfig?.key) {
      const { key, direction } = companySortConfig;
      const multiplier = direction === "asc" ? 1 : -1;

      data.sort((a, b) => {
        let aVal;
        let bVal;

        aVal = a?.[key] ?? "";
        bVal = b?.[key] ?? "";

        if (typeof aVal === "string") aVal = aVal.toLowerCase();
        if (typeof bVal === "string") bVal = bVal.toLowerCase();

        if (aVal === bVal) return 0;
        return aVal > bVal ? multiplier : -multiplier;
      });
    }

    return data;
  }, [
    companies,
    companyNameFilter,
    companySortConfig,
  ]);

  const handleCompanySort = (key) => {
    setCompanySortConfig((prev) => {
      if (prev?.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  const renderSortIcon = (key) => {
    if (companySortConfig.key !== key) {
      return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    }
    return companySortConfig.direction === "asc" ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    );
  };

  const resetCompanyFilters = () => {
    setCompanyNameFilter("");
  };

  const handleDeleteCompany = async () => {
    if (!companyToDelete) return;
    try {
      const response = await window.api.deleteCompany(
        companyToDelete.id,
        user?.id
      );
      if (response && response.success) {
        setCompanies((prev) =>
          Array.isArray(prev)
            ? prev.filter((c) => c.id !== companyToDelete.id)
            : []
        );
        toast.success("Société supprimée avec succès");
      } else {
        toast.error(
          (response && response.error) ||
            "Erreur lors de la suppression de la société"
        );
      }
    } catch (error) {
      console.error("Error deleting company:", error);
      toast.error("Erreur lors de la suppression de la société");
    } finally {
      setShowCompanyDeleteModal(false);
      setCompanyToDelete(null);
    }
  };

  const loadBanks = async () => {
    setLoading(true);
    try {
      const response = await window.api.getAllBanks();
      if (response.success) {
        setBanks(response.data);
      } else {
        setError("Erreur lors du chargement des banques");
      }
    } catch (error) {
      console.error("Error loading banks:", error);
      setError("Erreur lors du chargement des banques");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBank = async (bankData) => {
    try {
      const response = await window.api.createBank(bankData);
      if (response.success) {
        setBanks((prev) => [...prev, response.data]);
        toast.success("Banque créée avec succès");
      } else {
        toast.error(
          response.error || "Erreur lors de la création de la banque"
        );
      }
    } catch (error) {
      console.error("Error creating bank:", error);
      toast.error("Erreur lors de la création de la banque");
    }
  };

  const handleDeleteBank = async () => {
    if (!bankToDelete) return;

    try {
      const response = await window.api.deleteBank(bankToDelete.id, user.id);
      if (response.success) {
        setBanks((prev) => prev.filter((bank) => bank.id !== bankToDelete.id));
        toast.success("Banque supprimée avec succès");
      } else {
        toast.error(
          response.error || "Erreur lors de la suppression de la banque"
        );
      }
    } catch (error) {
      console.error("Error deleting bank:", error);
      toast.error("Erreur lors de la suppression de la banque");
    } finally {
      setShowDeleteModal(false);
      setBankToDelete(null);
    }
  };

  const handleEditBank = async (bankId, bankData) => {
    try {
      // Add user_id to bankData for the update
      const dataToUpdate = { ...bankData, user_id: user?.id };
      
      // Call updateBank with the correct parameters (id, userId, bankData)
      const response = await window.api.updateBank(bankId, user?.id, dataToUpdate);
      
      // Refresh the banks list to get the updated data
      await loadBanks();
      
      // Close the edit modal and reset the bankToEdit state
      setShowEditModal(false);
      setBankToEdit(null);
      
      toast.success("Banque mise à jour avec succès");
    } catch (error) {
      console.error("Error updating bank:", error);
      toast.error("Erreur lors de la mise à jour de la banque: " + (error.message || 'Erreur inconnue'));
    }
  };

  const formatCurrency = (amount) => formatDA(amount);

  // Filtering (by name/code), sorting and pagination for banks
  const filteredBanks = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return Array.isArray(banks) ? banks : [];
    return (Array.isArray(banks) ? banks : []).filter((b) =>
      (b.name || "").toLowerCase().includes(query) || (b.code || "").toLowerCase().includes(query)
    );
  }, [banks, search]);

  const sortedBanks = useMemo(() => {
    const data = [...(Array.isArray(filteredBanks) ? filteredBanks : [])];
    const { key, direction } = bankSortConfig || {};
    const multiplier = direction === "asc" ? 1 : -1;
    if (!key) return data;
    data.sort((a, b) => {
      let aVal = a?.[key] ?? "";
      let bVal = b?.[key] ?? "";
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();
      if (aVal === bVal) return 0;
      return aVal > bVal ? multiplier : -multiplier;
    });
    return data;
  }, [filteredBanks, bankSortConfig]);

  const BANK_PAGE_SIZE = 100;
  const totalBankPages = useMemo(() => Math.max(1, Math.ceil((sortedBanks.length || 0) / BANK_PAGE_SIZE)), [sortedBanks]);
  const pagedBanks = useMemo(() => {
    const start = bankPage * BANK_PAGE_SIZE;
    return sortedBanks.slice(start, start + BANK_PAGE_SIZE);
  }, [sortedBanks, bankPage]);

  const handleBankSort = (key) => {
    setBankSortConfig((prev) => {
      if (prev?.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "asc" };
    });
  };

  const renderBankSortIcon = (key) => {
    if (bankSortConfig.key !== key) return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    return bankSortConfig.direction === "asc" ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    );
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
          <ToastContainer {...TOAST_CONFIG} />
        </div>

        {/* Content Section */}
        <div className="flex-1 overflow-hidden px-4 sm:px-6 lg:px-10 pb-6 flex flex-col">
          {/* Error Banner */}
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4">
              {error}
            </div>
          )}

          {/* Header Card */}
          <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-gray-900 mb-1">Paramètres</h1>
                <p className="text-sm text-gray-600 font-medium">Gérez vos préférences et paramètres du système</p>
              </div>

              <div className="flex gap-2 items-center">
                {activeTab === "bank" && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all durée-300 hover:scale-105"
                  >
                    <Plus className="w-5 h-5" /> Nouvelle Banque
                  </button>
                )}
                {activeTab === "company" && (
                  <button
                    onClick={() => {
                      setCurrentCompany(null);
                      setShowCompanyModal(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all durée-300 hover:scale-105"
                  >
                    <Plus className="w-5 h-5" /> Nouvelle Société
                  </button>
                )}
                {activeTab === "tva" && (
                  <button
                    onClick={() => setShowTvaModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all durée-300 hover:scale-105"
                  >
                    <Plus className="w-5 h-5" /> Ajouter un taux
                  </button>
                )}
                {activeTab === "address" && (
                  <button
                    onClick={() => {
                      setCurrentAddress(null);
                      setShowAddressModal(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all durée-300 hover:scale-105"
                  >
                    <Plus className="w-5 h-5" /> Nouvelle Adresse
                  </button>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="mt-4 border-t border-gray-200 pt-3">
              <nav className="-mb-px flex flex-wrap gap-4">
                <button
                  onClick={() => setActiveTab("company")}
                  className={`${
                    activeTab === "company"
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } 
                    whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                >
                  <Building2 className="w-5 h-5" />
                  Gestion Société
                </button>
                <button
                  onClick={() => setActiveTab("bank")}
                  className={`${
                    activeTab === "bank"
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } 
                    whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                >
                  <Banknote className="w-5 h-5" />
                  Gestion des Banques
                </button>
                <button
                  onClick={() => setActiveTab("tva")}
                  className={`${
                    activeTab === "tva"
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } 
                    whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                >
                  <Percent className="w-5 h-5" />
                  TVA
                </button>
                <button
                  onClick={() => setActiveTab("address")}
                  className={`${
                    activeTab === "address"
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } 
                    whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                >
                  <Home className="w-5 h-5" />
                  Adresses
                </button>
              </nav>
            </div>
          </div>

          {activeTab === "company" ? (
            <div className="space-y-4">
              {companyLoading ? (
                <div className="text-center py-12 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Chargement...</p>
                </div>
              ) : companies.length === 0 ? (
                <div className="text-center py-16 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <Building2 className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    Aucune société configurée
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    Commencez par ajouter votre première société.
                  </p>
                  <button
                    onClick={() => {
                      setCurrentCompany(null);
                      setShowCompanyModal(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all durée-300 hover:scale-105"
                  >
                    Ajouter une société
                  </button>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <Box sx={{ height: 'calc(100vh - 352px)', width: '100%', overflowX: 'hidden' }} className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0">
                    <DataGrid
                      rows={filteredCompanies.map(c => ({ id: c.id, ...c }))}
                      columns={[
                        {
                          field: 'name',
                          headerName: 'Nom de la société',
                          flex: 1.4,
                          minWidth: 200,
                          renderCell: (params) => (
                            <div className="text-sm font-medium text-gray-900">
                              {params.row.name || '-'}
                            </div>
                          ),
                        },
                        {
                          field: 'address',
                          headerName: 'Adresse',
                          flex: 1.2,
                          minWidth: 220,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.address || '-'}</span>
                          ),
                        },
                        {
                          field: 'phone',
                          headerName: 'Téléphone',
                          flex: 0.8,
                          minWidth: 150,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.phone || '-'}</span>
                          ),
                        },
                        {
                          field: 'email',
                          headerName: 'Email',
                          flex: 1,
                          minWidth: 200,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.email || '-'}</span>
                          ),
                        },
                        {
                          field: 'actions',
                          headerName: 'Actions',
                          flex: 0.8,
                          minWidth: 160,
                          sortable: false,
                          filterable: false,
                          renderCell: (params) => (
                            <div className="flex justify-end gap-2 w-full">
                              <button
                                onClick={() => {
                                  setCurrentCompany(params.row);
                                  setShowCompanyModal(true);
                                }}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                title="Modifier"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setCompanyToDelete(params.row);
                                  setShowCompanyDeleteModal(true);
                                }}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ),
                        },
                      ]}
                      pageSize={100}
                      rowsPerPageOptions={[25, 50, 100]}
                      disableSelectionOnClick
                      onRowDoubleClick={(params) => {
                        setCompanyToView(params.row);
                        setShowCompanyViewModal(true);
                      }}
                      sx={{
                        border: 'none',
                        width: '100%',
                        minWidth: 'max-content',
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
                        '& .MuiDataGrid-virtualScroller': {
                          overflowY: 'auto !important',
                        },
                      }}
                      localeText={{
                        noRowsLabel: 'Aucune société ne correspond à vos filtres.',
                      }}
                    />
                  </Box>
                </div>
              )}
            </div>
          ) : activeTab === "tva" ? (
            <div className="space-y-4">
              {tvaLoading ? (
                <div className="text-center py-12 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Chargement...</p>
                </div>
              ) : tvaRates.length === 0 ? (
                <div className="text-center py-12 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg">
                    <Percent className="w-8 h-8 text-gray-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">Aucun taux TVA</h3>
                  <p className="text-gray-600 max-w-md mx-auto">Ajoutez votre premier taux de TVA pour commencer.</p>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <Box sx={{ height: 'calc(100vh - 352px)', width: '100%', overflowX: 'hidden' }} className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0">
                  <DataGrid
                    rows={tvaRates.map(r => ({ id: r.id, ...r }))}
                    columns={[
                      {
                        field: 'rate',
                        headerName: 'Taux',
                        flex: 0.6,
                        minWidth: 100,
                        renderCell: (params) => (
                          <span className="text-sm text-gray-900">{params.row.rate}%</span>
                        ),
                      },
                      {
                        field: 'label',
                        headerName: 'Libellé',
                        flex: 1.4,
                        minWidth: 220,
                        renderCell: (params) => (
                          <span className="text-sm text-gray-700">{params.row.label || '-'}</span>
                        ),
                      },
                      {
                        field: 'is_default',
                        headerName: 'Par défaut',
                        flex: 0.8,
                        minWidth: 140,
                        sortable: false,
                        renderCell: (params) => (
                          params.row.is_default ? (
                            <span className="text-green-700 bg-green-100 px-2 py-1 rounded text-xs">Oui</span>
                          ) : (
                            <button
                              onClick={() => handleSetDefaultTvaRate(params.row.id)}
                              className="text-blue-600 hover:underline text-sm"
                            >
                              Définir
                            </button>
                          )
                        ),
                      },
                      {
                        field: 'actions',
                        headerName: 'Actions',
                        flex: 0.6,
                        minWidth: 120,
                        sortable: false,
                        filterable: false,
                        renderCell: (params) => (
                          <div className="flex justify-end w-full">
                            <button
                              onClick={() => handleDeleteTvaRate(params.row.id)}
                              className="text-red-600 hover:text-red-800 text-sm flex items-center gap-1"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ),
                      },
                    ]}
                    pageSize={100}
                    rowsPerPageOptions={[25, 50, 100]}
                    disableSelectionOnClick
                    sx={{
                      border: 'none',
                      width: '100%',
                      minWidth: 'max-content',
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
                      '& .MuiDataGrid-virtualScroller': {
                        overflowY: 'auto !important',
                      },
                    }}
                    localeText={{
                      noRowsLabel: 'Aucun taux TVA',
                    }}
                  />
                </Box>
                </div>
              )}
            </div>
          ) : activeTab === "address" ? (
            <div className="space-y-4">
              {addressLoading ? (
                <div className="text-center py-12 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Chargement...</p>
                </div>
              ) : filteredAddresses.length === 0 ? (
                <div className="text-center py-16 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <Home className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    {addressSearch ? "Aucune adresse trouvée" : "Aucune adresse configurée"}
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    {addressSearch ? `Aucune adresse ne correspond à votre recherche "${addressSearch}"` : "Commencez par ajouter votre première adresse."}
                  </p>
                  <div className="flex gap-2 justify-center">
                    {addressSearch && (
                      <button
                        onClick={() => setAddressSearch("")}
                        className="px-4 py-2 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 font-semibold shadow hover:shadow-lg hover:from-gray-200 hover:to-gray-300 transition-all duration-300 hover:scale-105 rounded-lg"
                      >
                        Effacer les filtres
                      </button>
                    )}
                    {!addressSearch && (
                      <button
                        onClick={() => {
                          setCurrentAddress(null);
                          setShowAddressModal(true);
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105 rounded-lg"
                      >
                        Ajouter une adresse
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <Box sx={{ height: 'calc(100vh - 352px)', width: '100%', overflowX: 'hidden' }} className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0">
                    <DataGrid
                      rows={filteredAddresses.map(a => ({ id: a.id, ...a }))}
                      columns={[
                        {
                          field: 'code',
                          headerName: 'Code',
                          flex: 0.8,
                          minWidth: 120,
                          renderCell: (params) => (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-700 font-mono">{params.row.code || '-'}</span>
                            </div>
                          ),
                        },
                        {
                          field: 'description',
                          headerName: 'Description',
                          flex: 1.4,
                          minWidth: 250,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.description || '-'}</span>
                          ),
                        },
                        {
                          field: 'actions',
                          headerName: 'Actions',
                          flex: 0.8,
                          minWidth: 160,
                          sortable: false,
                          filterable: false,
                          renderCell: (params) => (
                            <div className="flex justify-end gap-2 w-full">
                              <button
                                onClick={() => {
                                  setCurrentAddress(params.row);
                                  setShowAddressModal(true);
                                }}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                title="Modifier"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setAddressToDelete(params.row);
                                  setShowAddressDeleteModal(true);
                                }}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ),
                        },
                      ]}
                      pageSize={100}
                      rowsPerPageOptions={[25, 50, 100]}
                      disableSelectionOnClick
                      sx={{
                        border: 'none',
                        width: '100%',
                        minWidth: 'max-content',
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
                        '& .MuiDataGrid-virtualScroller': {
                          overflowY: 'auto !important',
                        },
                      }}
                      localeText={{
                        noRowsLabel: 'Aucune adresse à afficher',
                      }}
                    />
                  </Box>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {sortedBanks.length === 0 ? (
                <div className="text-center py-16 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                  <div className="relative mb-6">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                      <Building2 className="w-12 h-12 text-gray-600" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">
                    {search ? "Aucune banque trouvée" : "Aucune banque configurée"}
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    {search ? `Aucune banque ne correspond à votre recherche "${search}"` : "Commencez par ajouter votre première banque."}
                  </p>
                  <div className="flex gap-2 justify-center">
                    {search && (
                      <button
                        onClick={() => setSearch("")}
                        className="px-4 py-2 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 font-semibold shadow hover:shadow-lg hover:from-gray-200 hover:to-gray-300 transition-all duration-300 hover:scale-105 rounded-lg"
                      >
                        Effacer les filtres
                      </button>
                    )}
                    {!search && (
                      <button
                        onClick={() => setShowCreateModal(true)}
                        className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow hover:shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105 rounded-lg"
                      >
                        Ajouter une banque
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <Box sx={{ height: 'calc(100vh - 352px)', width: '100%', overflowX: 'hidden' }} className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0">
                    <DataGrid
                      rows={pagedBanks.map(b => ({ id: b.id, ...b }))}
                      columns={[
                        {
                          field: 'name',
                          headerName: 'Nom',
                          flex: 1.4,
                          minWidth: 180,
                          renderCell: (params) => (
                            <span className="font-medium text-gray-900 text-sm">{params.row.name || '-'}</span>
                          ),
                        },
                        {
                          field: 'code',
                          headerName: 'Code',
                          flex: 0.8,
                          minWidth: 120,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700 font-mono">{params.row.code || '-'}</span>
                          ),
                        },
                        {
                          field: 'address',
                          headerName: 'Adresse',
                          flex: 1.2,
                          minWidth: 200,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.address || '-'}</span>
                          ),
                        },
                        {
                          field: 'phone',
                          headerName: 'Téléphone',
                          flex: 0.8,
                          minWidth: 140,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.phone || '-'}</span>
                          ),
                        },
                        {
                          field: 'email',
                          headerName: 'Email',
                          flex: 1,
                          minWidth: 200,
                          renderCell: (params) => (
                            <span className="text-sm text-gray-700">{params.row.email || '-'}</span>
                          ),
                        },
                        {
                          field: 'actions',
                          headerName: 'Actions',
                          flex: 0.9,
                          minWidth: 190,
                          sortable: false,
                          filterable: false,
                          renderCell: (params) => (
                            <div className="flex justify-end gap-2 w-full">
                              <button
                                onClick={() => { setBankToView(params.row); setShowDetailModal(true); }}
                                className="p-1.5 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
                                title="Voir"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => { setBankToEdit(params.row); setShowEditModal(true); }}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                title="Modifier"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => { setBankToDelete(params.row); setShowDeleteModal(true); }}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ),
                        },
                      ]}
                      pageSize={BANK_PAGE_SIZE}
                      rowsPerPageOptions={[BANK_PAGE_SIZE]}
                      disableSelectionOnClick
                      sx={{
                        border: 'none',
                        width: '100%',
                        minWidth: 'max-content',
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
                        '& .MuiDataGrid-virtualScroller': {
                          overflowY: 'auto !important',
                        },
                      }}
                      localeText={{
                        noRowsLabel: 'Aucune banque à afficher',
                      }}
                    />
                  </Box>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Create Bank Modal */}
        <CreateBankModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSave={handleCreateBank}
          user={user}
        />

        {/* Delete Confirmation Modal */}
        {showDeleteModal && bankToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      Supprimer la banque
                    </h3>
                    <p className="text-sm text-gray-600">
                      Cette action est irréversible
                    </p>
                  </div>
                </div>

                <p className="text-gray-700 mb-6">
                  Êtes-vous sûr de vouloir supprimer la banque{" "}
                  <strong>{bankToDelete.name}</strong> ? Toutes les données
                  associées seront perdues.
                </p>

                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setBankToDelete(null);
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleDeleteBank}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bank Detail Modal */}
        {showDetailModal && bankToView && (
          <BankDetailModal
            isOpen={showDetailModal}
            bank={bankToView}
            onClose={() => {
              setShowDetailModal(false);
              setBankToView(null);
            }}
          />
        )}

        {/* Edit Bank Modal */}
        <EditBankModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setBankToEdit(null);
          }}
          onSave={handleEditBank}
          bank={bankToEdit}
          user={user}
        />
      </main>

      <TvaRateModal
        isOpen={showTvaModal}
        onClose={() => setShowTvaModal(false)}
        onSave={handleAddTvaRate}
      />

      {/* Company Delete Confirmation Modal */}
      {showCompanyDeleteModal && companyToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Supprimer la société
                  </h3>
                  <p className="text-sm text-gray-600">Cette action est irréversible</p>
                </div>
              </div>

              <p className="text-gray-700 mb-6">
                Êtes-vous sûr de vouloir supprimer la société {" "}
                <strong>{companyToDelete.name}</strong> ?
              </p>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowCompanyDeleteModal(false);
                    setCompanyToDelete(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={handleDeleteCompany}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Company View Modal */}
      {showCompanyViewModal && companyToView && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Détails de la société</h3>
                <button
                  onClick={() => { setShowCompanyViewModal(false); setCompanyToView(null); }}
                  className="px-3 py-1.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  Fermer
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-gray-500">Nom de la société</p>
                  <p className="text-sm text-gray-900">{companyToView?.name || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500">Téléphone</p>
                  <p className="text-sm text-gray-900">{companyToView?.phone || '-'}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-xs font-medium text-gray-500">Adresse</p>
                  <p className="text-sm text-gray-900 break-words">{companyToView?.address || '-'}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-xs font-medium text-gray-500">Email</p>
                  <p className="text-sm text-gray-900 break-words">{companyToView?.email || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500">RC</p>
                  <p className="text-sm text-gray-900">{companyToView?.rc || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500">NIF</p>
                  <p className="text-sm text-gray-900">{companyToView?.nif || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500">NIS</p>
                  <p className="text-sm text-gray-900">{companyToView?.nis || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500">AI</p>
                  <p className="text-sm text-gray-900">{companyToView?.ai || '-'}</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => { setShowCompanyViewModal(false); setCompanyToView(null); }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Company Modal */}
      <CompanyModal
        isOpen={showCompanyModal}
        onClose={() => {
          setShowCompanyModal(false);
          setCurrentCompany(null);
        }}
        onSave={async (companyData) => {
          try {
            setCompanyLoading(true);
            let result;
            if (currentCompany) {
              result = await window.api.updateCompany(
                currentCompany.id,
                user.id,
                companyData
              );
            } else {
              result = await window.api.createCompany({
                ...companyData,
                created_by: user.id,
              });
            }
            if (result.success) {
              await loadCompanies();
              toast.success("Société enregistrée avec succès");
              setShowCompanyModal(false);
              setCurrentCompany(null);
              return true;
            } else {
              throw new Error(
                result.error || "Erreur lors de l'enregistrement de la société"
              );
            }
          } catch (error) {
            console.error("Error saving company:", error);
            toast.error(
              error.message || "Erreur lors de l'enregistrement de la société"
            );
            throw error;
          } finally {
            setCompanyLoading(false);
          }
        }}
        company={currentCompany}
        mode={currentCompany ? "edit" : "create"}
      />

      {/* Address Delete Confirmation Modal */}
      {showAddressDeleteModal && addressToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Supprimer l'adresse
                  </h3>
                  <p className="text-sm text-gray-600">Cette action est irréversible</p>
                </div>
              </div>

              <p className="text-gray-700 mb-6">
                Êtes-vous sûr de vouloir supprimer l'adresse{" "}
                <strong>{addressToDelete.code}</strong> ?
              </p>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowAddressDeleteModal(false);
                    setAddressToDelete(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={handleDeleteAddress}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Address Modal */}
      <AddressModal
        isOpen={showAddressModal}
        onClose={() => {
          setShowAddressModal(false);
          setCurrentAddress(null);
        }}
        onSave={async (addressData) => {
          try {
            const success = currentAddress?.id 
              ? await handleUpdateAddress(addressData)
              : await handleCreateAddress(addressData);
            
            if (success) {
              setShowAddressModal(false);
              setCurrentAddress(null);
            }
            return success;
          } catch (error) {
            console.error("Error saving address:", error);
            return false;
          }
        }}
        address={currentAddress}
        mode={currentAddress ? "edit" : "create"}
      />
    </div>
  );
};

export default SettingsPage;
