import React, { useState, useEffect, lazy, Suspense } from "react";
import { LogOut, Download, Upload } from "lucide-react";
import authUtils from "./utils/auth";
import Modal from "./components/modals/bank-operations/Modal";
import CloseConfirmationModal from "./components/modals/CloseConfirmationModal";

const Login = lazy(() => import("./Login"));
const BordereauxPage = lazy(() => import("./BordereauxPage"));
const BordereauDetailPage = lazy(() => import("./BordereauDetailPage"));
const BankOperationsPage = lazy(() => import("./BankOperationsPage"));
const BordereauHistorique = lazy(() => import("./BordereauHistorique"));
const AdminDashboard = lazy(() => import("./AdminDashboard"));
const GestionRemise = lazy(() => import("./GestionRemise"));
const DiscountDetailPage = lazy(() => import("./DiscountDetailPage"));
const SettingsPage = lazy(() => import("./SettingsPage"));
const BDRnew = lazy(() => import("./BDRnew"));

// Role-based access config
const ROLE_ACCESS = {
  admin: {
    defaultView: "home",
    allowed: [
      "bordraux",
      "bordereaux-dashboard",
      "bordereau-detail",
      "historique-dashboard",
      "gestion-remise",
    ],
  },
  manager: {
    defaultView: "bordereaux-dashboard",
    allowed: [
      "bordereaux-dashboard",
      "bordereau-detail",
      "bank-dashboard",
      "historique-dashboard",
    ],
  },
};

function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState(null);
  const [editContract, setEditContract] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [trialOpen, setTrialOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [license, setLicense] = useState(null);
  const [activationCode, setActivationCode] = useState("");
  const [activationMsg, setActivationMsg] = useState("");
    const [showCloseConfirmation, setShowCloseConfirmation] = useState(false);

  // Check for existing session on app load
  useEffect(() => {
    const checkAuthStatus = () => {
      try {
        const { user, view } = authUtils.loadSession();
        if (user) {
          setUser(user);
          setView(view);
          authUtils.refreshSession();
        }
      } catch (error) {
        authUtils.clearSession();
      } finally {
        setIsLoading(false);
      }
    };
    checkAuthStatus();
  }, []);

  // Send user login status to main process
  useEffect(() => {
    if (window.api && window.api.setUserLoggedIn) {
      window.api.setUserLoggedIn(!!user);
    }
  }, [user]);

  useEffect(() => {
    const fn = async () => {
      try {
        if (!window.api || !window.api.getLicenseStatus) return;
        const res = await window.api.getLicenseStatus();
        const data = res && (res.data || (res.success !== false ? res : null));
        if (!data) return;
        setLicense(data);
        // Always show activation modal if not activated
        if (!data.activated && !data.deviceMismatch) {
          setTrialOpen(true);
        }
      } catch {}
    };
    fn();
  }, []);


  // Refresh session on user activity
  useEffect(() => {
    if (!user) return;
    const refreshSessionOnActivity = () => {
      authUtils.refreshSession();
    };
    const events = [
      "mousedown",
      "mousemove",
      "keypress",
      "scroll",
      "touchstart",
    ];
    events.forEach((event) => {
      document.addEventListener(event, refreshSessionOnActivity, true);
    });
    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, refreshSessionOnActivity, true);
      });
    };
  }, [user]);

  // Intercept application close actions
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (user && !showCloseConfirmation) {
        e.preventDefault();
        e.returnValue = '';
        setShowCloseConfirmation(true);
        return '';
      }
    };

    const handleUnload = (e) => {
      if (user && !showCloseConfirmation) {
        e.preventDefault();
        setShowCloseConfirmation(true);
        return false;
      }
    };

    // Add multiple event listeners to catch all close attempts
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('unload', handleUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    // Handle Electron app close
    if (window.api && window.api.onAppClose) {
      window.api.onAppClose(() => {
        if (user && !showCloseConfirmation) {
          setShowCloseConfirmation(true);
        }
      });
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('unload', handleUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [user, showCloseConfirmation]);

  // Handle close confirmation
  const handleCloseConfirmed = async () => {
    try {
      // Logout user first if still logged in
      if (user) {
        await handleLogout();
      }
      
      // Close the application
      if (window.api && window.api.closeApp) {
        window.api.closeApp();
      } else {
        // Fallback for web environment
        window.close();
      }
    } catch (error) {
      console.error('Error during application close:', error);
    }
  };

  // Role-based login redirect
  const handleLogin = (loggedUser, selectedView) => {
    let targetView = "home";
    if (selectedView === "bordraux") {
      targetView = "bordereaux-dashboard";
    } else if (loggedUser.role && ROLE_ACCESS[loggedUser.role]) {
      targetView = ROLE_ACCESS[loggedUser.role].defaultView;
    }
    authUtils.saveSession(loggedUser, targetView);
    setUser(loggedUser);
    setView(targetView);
  };

  const handleLogout = () => {
    setUser(null);
    setView(null);
    setEditContract(null);
    authUtils.clearSession();
  };

  const handleNavigate = (newView, contractData = null) => {
    setView(newView);
    setEditContract(contractData);
    authUtils.updateView(newView);
  };

  const openTrialModal = async () => {
    try {
      if (!license && window.api?.getLicenseStatus) {
        const res = await window.api.getLicenseStatus();
        const data = res && (res.data || (res.success !== false ? res : null));
        if (data) setLicense(data);
      }
    } catch {}
    setTrialOpen(true);
  };

  // Export activation code to .txt file
  const handleExportActivationCode = () => {
    if (!license?.deviceId) {
      setActivationMsg("No activation code available to export.");
      return;
    }

    const content = license.deviceId;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activation-code-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    setActivationMsg("Activation code exported successfully!");
    setTimeout(() => setActivationMsg(""), 3000);
  };

  // Import activation key from .txt file
  const handleImportActivationKey = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.txt')) {
      setActivationMsg("Please select a .txt file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result.trim();
      if (content) {
        setActivationCode(content);
        setActivationMsg("Activation key imported successfully!");
        setTimeout(() => setActivationMsg(""), 3000);
      } else {
        setActivationMsg("The selected file is empty.");
      }
    };
    reader.onerror = () => {
      setActivationMsg("Error reading the file.");
    };
    reader.readAsText(file);
    
    // Reset the input
    event.target.value = '';
  };

  const renderContent = () => {
    if (view === "home") {
      if (user.role === "admin") {
        return (
          <AdminDashboard
            user={user}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
            currentPage={view}
          />
        );
      }
    }
    if (view === "bordraux") {
      return (
        <BordereauxPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "bordereaux-dashboard") {
      return (
        <BordereauxPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "bordereau-detail") {
      return (
        <BordereauDetailPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
          bordereauId={editContract} // Using editContract to pass bordereauId
        />
      );
    }
    if (view === "bank-dashboard") {
      return (
        <BankOperationsPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "BDRnew") {
      return (
        <BDRnew
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "historique-dashboard") {
      return (
        <BordereauHistorique
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "gestion-remise") {
      return (
        <GestionRemise
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }
    if (view === "discount-detail") {
      return (
        <DiscountDetailPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage="gestion-remise" // Set to gestion-remise to highlight the correct menu item
          discountId={editContract}
        />
      );
    }
    if (view === "settings") {
      return (
        <SettingsPage
          user={user}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={view}
        />
      );
    }

    // Default fallback - redirect to default for role
    if (user && !view) {
      let fallbackView = "home";
      if (user.role && ROLE_ACCESS[user.role]) {
        fallbackView = ROLE_ACCESS[user.role].defaultView;
      }
      setView(fallbackView);
      authUtils.updateView(fallbackView);
      if (user.role === "admin") {
        return (
          <AdminDashboard
            user={user}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
            currentPage={fallbackView}
          />
        );
      }
    }

    return null;
  };

  if (isLoading) {
    return (
      <div className=" bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <div className="relative">
          <Login onLogin={handleLogin} onOpenTrial={openTrialModal} />
          <Modal isOpen={!license?.activated && trialOpen} onClose={() => {}} className="p-0 max-w-xl" backdrop="static">
            <div className="p-6">
              <div className="text-lg font-bold mb-1">{license?.activated ? "Activated" : "Activation Required"}</div>
              <div className="text-sm text-gray-600 mb-2">{license?.activated ? "Your application is fully activated and ready to use." : "Please activate your application to continue using all features."}</div>
              <div className={`text-sm mb-4 ${license?.activated ? 'text-green-600' : 'text-red-600'}`}>
                {license?.activated ? 'Application is fully activated.' : 'Application requires activation to proceed.'}
              </div>
              {purchaseOpen && !license?.activated ? (
                <div className="space-y-3">
                  <div className="text-sm">
                    <div className="text-gray-500 mb-1">Your code</div>
                    <div className="font-mono text-xs break-all bg-gray-100 p-2 rounded pr-8 relative">
                      {license?.deviceId || ''}
                      <button
                        onClick={handleExportActivationCode}
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-blue-500 hover:text-blue-600 transition-colors"
                        title="Export activation code to .txt file"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm">
                    <div className="text-gray-500 mb-1">Enter activation code</div>
                    <div className="relative">
                      <input 
                        value={activationCode} 
                        onChange={(e) => setActivationCode(e.target.value)} 
                        className="w-full px-3 py-2 pr-10 border rounded outline-none focus:ring" 
                        placeholder="Paste the activation code" 
                      />
                      <label className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-green-500 hover:text-green-600 transition-colors cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <input
                          type="file"
                          accept=".txt"
                          onChange={handleImportActivationKey}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                  {activationMsg && <div className={`text-sm ${activationMsg.includes('successfully') || activationMsg.startsWith('Success') ? 'text-green-600' : 'text-red-600'}`}>{activationMsg}</div>}
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-end gap-2 border-t p-4">
              {license?.activated ? (
                <button onClick={() => setTrialOpen(false)} className="px-4 py-2 rounded bg-green-600 text-white font-semibold">OK</button>
              ) : (
                <>
                  {!purchaseOpen && (
                    <button onClick={() => setPurchaseOpen(true)} className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">Purchase Key</button>
                  )}
                  {purchaseOpen && (
                    <>
                      <button onClick={async () => {
                        setActivationMsg("");
                        if (!activationCode.trim()) { setActivationMsg("Please paste the activation code."); return; }
                        const res = await window.api.activateApp(activationCode);
                        if (res && res.success) {
                          setActivationMsg("Success. Please restart the application.");
                        } else {
                          setActivationMsg("Activation failed: " + ((res && res.error) || "Unknown error"));
                        }
                      }} className="px-4 py-2 rounded bg-green-600 text-white font-semibold">Unlock</button>
                    </>
                  )}
                </>
              )}
            </div>
          </Modal>
        </div>
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <header className="fixed top-0 left-0 right-0 z-50 w-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white backdrop-blur-sm border-b border-gray-200/50 shadow-lg">
          <div className="flex items-center justify-between px-6 py-2">
            <div className="flex items-center gap-3">
              <div className="h-20 w-20 rounded-full bg-transparent flex items-center justify-center">
                <img src={`${import.meta.env.BASE_URL}logo_transaction.png`} alt="Logo" className="h-full w-full object-cover rounded-full" />
              </div>
              <span className="text-xl font-extrabold text-white">ORIENT Transaction Bancaire</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openTrialModal}
                className="px-3 py-2 rounded-lg border border-white/30 text-white font-semibold hover:bg-white/20 transition"
              >
                {license?.activated ? "License Info" : "Activation Info"}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-red-500 to-red-600 text-white font-semibold shadow hover:shadow-lg hover:from-red-600 hover:to-red-700 transition-all duration-300 hover:scale-105"
              >
                <LogOut className="w-4 h-4" />
                Déconnexion
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 pt-16" style={{ marginLeft: 'var(--sidebar-width, 0px)' }}>
          {renderContent()}
        </main>

        <Modal isOpen={!license?.activated && trialOpen} onClose={() => {}} className="p-0 max-w-xl" backdrop="static">
          <div className="p-6">
            <div className="text-lg font-bold mb-1">{license?.activated ? "Activated" : "Activation Required"}</div>
            <div className="text-sm text-gray-600 mb-2">{license?.activated ? "Your application is fully activated and ready to use." : "Please activate your application to continue using all features."}</div>
            <div className={`text-sm mb-4 ${license?.activated ? 'text-green-600' : 'text-red-600'}`}>
              {license?.activated ? 'Application is fully activated.' : 'Application requires activation to proceed.'}
            </div>
            {purchaseOpen && !license?.activated ? (
              <div className="space-y-3">
                <div className="text-sm">
                  <div className="text-gray-500 mb-1">Your code</div>
                  <div className="font-mono text-xs break-all bg-gray-100 p-2 rounded pr-8 relative">
                    {license?.deviceId || ''}
                    <button
                      onClick={handleExportActivationCode}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-blue-500 hover:text-blue-600 transition-colors"
                      title="Export activation code to .txt file"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="text-sm">
                  <div className="text-gray-500 mb-1">Enter activation code</div>
                  <div className="relative">
                    <input 
                      value={activationCode} 
                      onChange={(e) => setActivationCode(e.target.value)} 
                      className="w-full px-3 py-2 pr-10 border rounded outline-none focus:ring" 
                      placeholder="Paste the activation code" 
                    />
                    <label className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-green-500 hover:text-green-600 transition-colors cursor-pointer">
                      <Upload className="w-4 h-4" />
                      <input
                        type="file"
                        accept=".txt"
                        onChange={handleImportActivationKey}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                {activationMsg && <div className={`text-sm ${activationMsg.includes('successfully') || activationMsg.startsWith('Success') ? 'text-green-600' : 'text-red-600'}`}>{activationMsg}</div>}
              </div>
            ) : null}
          </div>
          <div className="flex items-center justify-end gap-2 border-t p-4">
            {license?.activated ? (
              <button onClick={() => setTrialOpen(false)} className="px-4 py-2 rounded bg-green-600 text-white font-semibold">OK</button>
            ) : (
              <>
                {!purchaseOpen && (
                  <button onClick={() => setPurchaseOpen(true)} className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">Purchase Key</button>
                )}
                {purchaseOpen && (
                  <>
                    <button onClick={async () => {
                      setActivationMsg("");
                      if (!activationCode.trim()) { setActivationMsg("Please paste the activation code."); return; }
                      const res = await window.api.activateApp(activationCode);
                      if (res && res.success) {
                        setActivationMsg("Success. Please restart the application.");
                      } else {
                        setActivationMsg("Activation failed: " + ((res && res.error) || "Unknown error"));
                      }
                    }} className="px-4 py-2 rounded bg-green-600 text-white font-semibold">Unlock</button>
                  </>
                )}
              </>
            )}
          </div>
        </Modal>

        <CloseConfirmationModal
          isOpen={showCloseConfirmation}
          onClose={() => setShowCloseConfirmation(false)}
          onConfirm={handleCloseConfirmed}
        />
      </div>
    </Suspense>
  );
}

const LoadingSpinner = () => (
  <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
      <p className="text-gray-600">Chargement...</p>
    </div>
  </div>
);

export default App;
