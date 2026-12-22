import React from "react";
import {
    FileText,
    Clock,
    Home,
    LogOut,
    User,
    DollarSign,
    Building2,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

// Centralized menu configuration
const menuConfig = {
    home: {
        label: "Accueil",
        icon: Home,
        path: "home",
        color: "text-blue-700",
        bgColor: "bg-blue-100",
        hoverBg: "hover:bg-blue-50",
    },
    "gestion-remise": {
        label: "Remises",
        icon: DollarSign,
        path: "gestion-remise",
        color: "text-emerald-700",
        bgColor: "bg-emerald-100",
        hoverBg: "hover:bg-emerald-50",
    },
    "bank-dashboard": {
        label: "Banques",
        icon: Building2,
        path: "bank-dashboard",
        color: "text-indigo-700",
        bgColor: "bg-indigo-100",
        hoverBg: "hover:bg-indigo-50",
    },
    "bordereaux-dashboard": {
        label: "Bordereaux",
        icon: FileText,
        path: "bordereaux-dashboard",
        color: "text-indigo-700",
        bgColor: "bg-indigo-100",
        hoverBg: "hover:bg-indigo-50",
    },
    "historique-dashboard": {
        label: "Historique",
        icon: Clock,
        path: "historique-dashboard",
        color: "text-purple-700",
        bgColor: "bg-purple-100",
        hoverBg: "hover:bg-purple-50",
    },
    settings: {
        label: "Paramètres",
        icon: Building2,
        path: "settings",
        color: "text-blue-700",
        bgColor: "bg-blue-100",
        hoverBg: "hover:bg-blue-50",
    },
};

// Role-based access config
const ROLE_ACCESS = {
    admin: [
        "home",
        "gestion-remise",
        "bank-dashboard",
        "bordereaux-dashboard",
        "historique-dashboard",
        "settings",
    ],
    manager: [
        "gestion-remise",
        "bank-dashboard",
        "bordereaux-dashboard",
        "historique-dashboard",
        "settings",
    ],
};

import { useEffect } from "react";

function Sidebar({ onNavigate, onLogout, currentPage, user, isCollapsed, onToggleCollapse }) {
    const userRole = user?.role || "manager"; // Default to 'guest' or a restricted role
    const allowedMenuItems = ROLE_ACCESS[userRole] || [];

    const menuItems = allowedMenuItems.map(itemId => ({
        id: itemId,
        ...menuConfig[itemId]
    }));

    // compute explicit widths to keep layout stable and expose to the rest of the app
    const computedWidth = isCollapsed ? '5rem' : '16rem'; // 5rem = 80px, 20rem = 320px

    useEffect(() => {
        // expose sidebar width to whole app so main content can use it
        try {
            document.documentElement.style.setProperty('--sidebar-width', computedWidth);
        } catch (e) {
            // ignore in non-browser contexts
        }
    }, [computedWidth]);

    // subtle color palette and rounded corners to emulate a clean modern look
    const baseBg = 'bg-gray-200';
    const hoverBg = 'hover:bg-gray-300';
    const activeBg = 'bg-gray-400';

    return (
        <aside
            className={`bg-blue-100 text-blue-800 border-r border-blue-200 flex flex-col fixed left-0 z-40 transition-all duration-300 shadow-xl`}
            style={{ top: '5rem', height: 'calc(100vh - 5rem)', width: computedWidth }}
        >
            {/* Toggle Button */}
            <button
                onClick={onToggleCollapse}
                className="absolute -right-3 top-6 bg-blue-600 p-1.5 rounded-full shadow-sm hover:shadow-md transform transition-all duration-300 z-50"
                title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
                {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-white" />
                ) : (
                    <ChevronLeft className="w-4 h-4 text-white" />
                )}
            </button>

            {/* Navigation Menu */}
            <nav className="flex-1 px-3 pt-10 pb-5">
                <div className="space-y-2">
                    {menuItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPage === item.path;
                        return (
                            <button
                                key={item.id}
                                onClick={() => onNavigate(item.path)}
                                className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} px-3 py-3 rounded-xl text-left transition-all duration-300 hover:scale-[1.02] ${
                                    isActive
                                        ? `bg-blue-600 text-white shadow-lg border border-blue-600/20`
                                        : `text-blue-800 hover:bg-blue-50 hover:shadow-md hover:text-blue-900`
                                }`}
                                title={isCollapsed ? item.label : ''}
                            >
                                <div className={`flex items-center justify-center p-2.5 rounded-xl transition-all duration-300 ${isActive ? 'bg-white shadow-md' : 'bg-blue-50 group-hover:bg-blue-100'} ${isActive ? 'scale-100' : 'group-hover:scale-105'}`}>
                                    <Icon className={`w-5 h-5 ${isActive ? 'text-blue-700' : 'text-blue-700'} transition-colors duration-300`} />
                                </div>
                                {!isCollapsed && <span className="font-medium text-sm">{item.label}</span>}
                            </button>
                        );
                    })}
                </div>
            </nav>

            {/* User Section */}
            <div className="p-4 border-t border-blue-200 bg-gradient-to-t from-blue-100 to-blue-50">
                <div className="bg-white/70 backdrop-blur-sm rounded-xl p-4 shadow-md border border-blue-200">
                    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg">
                            <User className="w-5 h-5 text-white" />
                        </div>
                        {!isCollapsed && (
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-blue-900">{user?.name || "Utilisateur"}</p>
                                <p className="text-xs text-blue-700 font-medium">{user?.role ? `Rôle: ${user.role}` : "Connecté"}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;