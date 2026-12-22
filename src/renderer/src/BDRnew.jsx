import React, { useState } from "react";
import { formatDA } from './utils/format';
import Sidebar from "./components/Sidebar";
import { Plus, Edit, Trash2 } from "lucide-react";

// Modal component moved outside to prevent re-creation on each render
const ChequeModal = ({ isOpen, onClose, onSubmit, form, onChange, mode }) => {
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md relative">
        <button onClick={onClose} className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 text-2xl">×</button>
        <h2 className="text-xl font-bold mb-4">{mode === "add" ? "Ajouter un Chèque" : "Modifier le Chèque"}</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Nom du Titre</label>
            <input 
              name="nomTitre" 
              value={form.nomTitre || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="text"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">N° Chèque</label>
            <input 
              name="numeroCheque" 
              value={form.numeroCheque || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="text"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Montant</label>
            <input 
              name="montant" 
              value={form.montant || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="number" 
              min="0" 
              step="0.01" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Client</label>
            <input 
              name="client" 
              value={form.client || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="text"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">N° Facture</label>
            <input 
              name="numeroFacture" 
              value={form.numeroFacture || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="text"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Banque</label>
            <input 
              name="banque" 
              value={form.banque || ""} 
              onChange={onChange} 
              className="w-full border px-3 py-2 rounded" 
              required 
              type="text"
            />
          </div>
          <div className="flex justify-end gap-2 mt-6">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded font-semibold border border-gray-300 hover:bg-gray-200">Annuler</button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded font-semibold hover:bg-blue-700">{mode === "add" ? "Ajouter" : "Enregistrer"}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

function BDRnew({ user, onLogout, onNavigate, currentPage }) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  // Bordereau info state
  const [bordereau, setBordereau] = useState({
    sendDate: "",
    sendLocation: "",
  });

  // Cheques state
  const [cheques, setCheques] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("add"); // 'add' or 'edit'
  const [chequeForm, setChequeForm] = useState({
    nomTitre: "",
    numeroCheque: "",
    montant: "",
    client: "",
    numeroFacture: "",
    banque: "",
  });
  const [editIndex, setEditIndex] = useState(null);

  // Handlers for Bordereau info
  const handleBordereauChange = (e) => {
    const { name, value } = e.target;
    setBordereau((prev) => ({ ...prev, [name]: value }));
  };

  // Handlers for Cheque modal
  const openAddModal = () => {
    setModalMode("add");
    setChequeForm({
      nomTitre: "",
      numeroCheque: "",
      montant: "",
      client: "",
      numeroFacture: "",
      banque: "",
    });
    setEditIndex(null);
    setShowModal(true);
  };
  const openEditModal = (index) => {
    setModalMode("edit");
    setChequeForm({ ...cheques[index] });
    setEditIndex(index);
    setShowModal(true);
  };
  const closeModal = () => {
    setShowModal(false);
    setEditIndex(null);
  };
  const handleChequeFormChange = (e) => {
    const { name, value } = e.target;
    setChequeForm((prev) => ({ ...prev, [name]: value }));
  };
  const handleChequeSubmit = (e) => {
    e.preventDefault();
    if (modalMode === "add") {
      setCheques((prev) => [...prev, chequeForm]);
    } else if (modalMode === "edit" && editIndex !== null) {
      setCheques((prev) => prev.map((c, i) => (i === editIndex ? chequeForm : c)));
    }
    closeModal();
  };
  const handleDeleteCheque = (index) => {
    setCheques((prev) => prev.filter((_, i) => i !== index));
  };



  return (
    <div className="flex min-h-screen bg-gray-50 font-sans">
      {/* Sidebar */}
      <Sidebar 
        onNavigate={onNavigate} 
        onLogout={onLogout} 
        currentPage={currentPage} 
        user={user}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />
      {/* Main content */}
      <main className={`flex-1 flex flex-col min-h-screen relative ${isSidebarCollapsed } transition-all duration-300`}>
        {/* Bordereau Info */}
        <div className="px-4 sm:px-6 lg:px-10 mt-6 sm:mt-8 mb-6 sm:mb-8">
          <h1 className="text-2xl font-bold mb-6 text-blue-700">Création de Bordereau</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Date d'envoi</label>
              <input type="date" name="sendDate" value={bordereau.sendDate} onChange={handleBordereauChange} className="w-full border px-3 py-2 rounded" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Lieu d'envoi</label>
              <input type="text" name="sendLocation" value={bordereau.sendLocation} onChange={handleBordereauChange} className="w-full border px-3 py-2 rounded" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Nom de l'expéditeur</label>
              <input type="text" value={user?.name || ""} disabled className="w-full border px-3 py-2 rounded bg-gray-100" />
            </div>
          </div>
        </div>

        {/* Cheques List */}
        <div className="px-4 sm:px-6 lg:px-10 mt-6 sm:mt-8 mb-6 sm:mb-8">
          <h2 className="text-xl font-bold mb-4 text-gray-800">Chèques du Bordereau</h2>
          {cheques.length === 0 ? (
            <div className="text-gray-400 text-center py-8">Aucun chèque ajouté.</div>
          ) : (
            <div className="space-y-4 pb-6 sm:pb-10">
              {cheques.map((cheque, idx) => (
                <div key={idx} className="bg-white shadow rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                    <div><span className="font-semibold">N° Chèque:</span> {cheque.numeroCheque}</div>
                    <div><span className="font-semibold">Montant:</span> {formatDA(cheque.montant)}</div>
                    <div><span className="font-semibold">Client:</span> {cheque.client}</div>
                    <div><span className="font-semibold">N° Facture:</span> {cheque.numeroFacture}</div>
                    <div><span className="font-semibold">Banque:</span> {cheque.banque}</div>
                    <div><span className="font-semibold">Titre:</span> {cheque.nomTitre}</div>
                  </div>
                  <div className="flex gap-2 mt-2 md:mt-0">
                    <button onClick={() => openEditModal(idx)} className="p-2 rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200" title="Modifier"><Edit className="w-5 h-5" /></button>
                    <button onClick={() => handleDeleteCheque(idx)} className="p-2 rounded-full bg-red-100 text-red-700 hover:bg-red-200" title="Supprimer"><Trash2 className="w-5 h-5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Floating Add Cheque Button */}
        <button
          onClick={openAddModal}
          className="fixed bottom-8 right-8 z-40 w-16 h-16 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg hover:bg-blue-700 transition-all text-3xl"
          title="Ajouter un Chèque"
        >
          <Plus className="w-8 h-8" />
        </button>

        {/* Modal */}
        <ChequeModal
          isOpen={showModal}
          onClose={closeModal}
          onSubmit={handleChequeSubmit}
          form={chequeForm}
          onChange={handleChequeFormChange}
          mode={modalMode}
        />

        {/* Retour button */}
        <div className="max-w-3xl mx-auto mt-10 text-center">
        <button
          onClick={() => onNavigate("bordraux")}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-all"
        >
          Retour à la liste des Bordereaux
        </button>
      </div>
      </main>
    </div>
  );
}

export default BDRnew;

