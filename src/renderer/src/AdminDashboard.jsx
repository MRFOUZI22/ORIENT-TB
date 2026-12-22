import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import CreateUserModal from "./components/CreateUserModal";
import EditUserModal from "./components/EditUserModal";
import ConfirmModal from "./components/ConfirmModal";
import { Plus, Trash2, Edit, User } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { TOAST_CONFIG } from './utils/toastConfig';
import { DataGrid } from '@mui/x-data-grid';
import { Box } from '@mui/material';

function AdminDashboard({ user, onLogout, onNavigate, currentPage }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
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

  const fetchUsers = async () => {
    console.log('Starting to fetch users...');
    try {
      setIsLoading(true);
      console.log('Calling window.api.getAllUsers()...');
      const result = await window.api.getAllUsers();
      console.log('Received result from getAllUsers:', result);
      
      if (result && result.success && Array.isArray(result.data)) {
        console.log(`Setting ${result.data.length} users`);
        setUsers(result.data);
        setError(null);
      } else {
        console.warn('Unexpected result format:', result);
        setUsers([]);
        setError('Unexpected response format from server');
      }
    } catch (err) {
      console.error("Error in fetchUsers:", err);
      setError("Failed to load users. Please try again later.");
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchUsers();
    }
  }, [user]);

  const handleCreateUser = async (userData) => {
    try {
      const result = await window.api.createUser(userData);
      if (result) {
        console.log("User created successfully:", result);
        await fetchUsers(); // Refresh the user list
        return { success: true };
      } else {
        console.error("Failed to create user");
        return { success: false, error: "Failed to create user" };
      }
    } catch (error) {
      console.error("Error creating user:", error);
      return { success: false, error: error.message || "An error occurred" };
    }
  };

  const handleDeleteUser = async (userId) => {
    setUserToDelete(userId);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    
    try {
      const result = await window.api.deleteUser({ id: userToDelete });
      if (result.success) {
        await fetchUsers(); // Refresh the user list
      } else {
        console.error("Failed to delete user:", result.error);
        // You could show an error message to the user here
      }
    } catch (error) {
      console.error("Error deleting user:", error);
      // You could show an error message to the user here
    } finally {
      setUserToDelete(null);
    }
  };

  const closeDeleteModal = () => {
    setUserToDelete(null);
    setIsDeleteModalOpen(false);
  };

  const handleEditUser = async (userData) => {
    try {
      const result = await window.api.updateUser(userData);
      if (result.success) {
        await fetchUsers(); // Refresh the user list
        return { success: true };
      } else {
        return { success: false, error: result.error || "Failed to update user" };
      }
    } catch (error) {
      console.error("Error updating user:", error);
      return { success: false, error: error.message || "Failed to update user" };
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditingUser(null);
    setIsEditModalOpen(false);
  };

  const userColumns = [
    {
      field: 'name',
      headerName: 'Nom',
      flex: 1.5,
      minWidth: 180,
      renderCell: (params) => (
        <div className="flex items-center">
          <div className="ml-0 sm:ml-4">
            <div className="text-sm font-medium text-gray-900">{params.row.name}</div>
            <div className="text-sm text-gray-500">@{params.row.username}</div>
          </div>
        </div>
      ),
    },
    {
      field: 'role',
      headerName: 'Rôle',
      flex: 0.8,
      minWidth: 140,
      renderCell: (params) => (
        <span
          className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
            params.row.role === 'admin'
              ? 'bg-green-100 text-green-800'
              : 'bg-blue-100 text-blue-800'
          }`}
        >
          {params.row.role}
        </span>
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
        <div className="flex justify-end gap-1 w-full">
          <button
            onClick={() => handleDeleteUser(params.row.id)}
            className="p-2 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all duration-200 hover:scale-105"
            title="Supprimer l'utilisateur"
          >
            <Trash2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => openEditModal(params.row)}
            className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors"
            title="Modifier l'utilisateur"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const userRows = users.map((u) => ({
    id: u.id,
    ...u,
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
        <div className="flex-1 overflow-auto px-4 sm:px-6 lg:px-10 pb-6">
          {/* Table Top Bar */}
          <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-4 mb-4 mt-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Tableau de Bord</h2>
                <p className="text-sm text-gray-600 font-medium">Gérez les utilisateurs du système</p>
              </div>
              {user.role === 'admin' && (
                <div className="flex gap-2 items-center">
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 hover:scale-105"
                  >
                    <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Créer un Utilisateur</span><span className="sm:hidden">Ajouter</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl border-0 p-2">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <User className="w-5 h-5" /> Liste des Utilisateurs
            </h2>
            {isLoading ? (
              <div className="flex justify-center items-center py-8 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              </div>
            ) : error ? (
              <div className="text-red-500 p-4 bg-red-50 rounded">{error}</div>
            ) : users.length === 0 ? (
              <div className="text-center py-16 bg-white/80 backdrop-blur-sm rounded-xl shadow-xl">
                <div className="relative mb-6">
                  <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center shadow-lg">
                    <User className="w-12 h-12 text-gray-600" />
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mb-3">
                  Aucun utilisateur trouvé
                </h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Commencez par créer votre premier utilisateur pour gérer les accès au système.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <Box sx={{
                  height: 'calc(100vh - 390px)',
                  width: '100%',
                  overflowX: 'auto',
                  overflowY: 'hidden',
                }}>
                  <DataGrid
                    rows={userRows}
                    columns={userColumns}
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
                      noRowsLabel: 'Aucun utilisateur trouvé',
                    }}
                  />
                </Box>
              </div>
            )}
          </div>
        </div>
      </main>
      
      <CreateUserModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onCreateUser={handleCreateUser} 
      />
      <EditUserModal
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        onEditUser={handleEditUser}
        user={editingUser}
      />
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={confirmDeleteUser}
        title="Supprimer l'utilisateur"
        message="Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible."
        confirmText="Supprimer"
        cancelText="Annuler"
        type="danger"
      />
    </div>
  );
}

export default AdminDashboard;