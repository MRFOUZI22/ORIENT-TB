import React, { useState, useEffect } from 'react';
import { X, Maximize2, Minimize2, Minus, FileText } from 'lucide-react';

const PdfPreviewModal = ({
  isOpen,
  onClose,
  pdfUrl,
  onDownload,
  onDownloadExcel,
  loading
}) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsMaximized(false);
      setIsMinimized(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsMaximized(false);
    setIsMinimized(false);
    if (onClose) onClose();
  };

  if (!isOpen) return null;

  // Minimized floating dock in bottom-right corner
  if (isMinimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-gray-200/90 p-3 px-4 flex items-center gap-3 transition-all duration-200 animate-in fade-in slide-in-from-bottom-4">
        <div 
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-3 cursor-pointer group"
          title="Cliquez pour agrandir"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-red-500 to-rose-600 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
              Aperçu du Bordereau
            </h4>
            <p className="text-xs text-gray-500">Fenêtre réduite</p>
          </div>
        </div>
        <div className="flex items-center gap-1 border-l border-gray-200 pl-2">
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
            title="Agrandir / Restaurer"
            aria-label="Agrandir / Restaurer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleClose}
            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
            title="Fermer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 transition-all duration-200 ${
      isMaximized ? 'p-0' : 'p-4'
    }`}>
      <div className={`bg-white shadow-2xl flex flex-col transition-all duration-300 ${
        isMaximized
          ? 'w-full h-full rounded-none p-6'
          : 'w-full max-w-5xl h-[85vh] rounded-2xl p-6 border border-gray-100'
      }`}>
        {/* Header with Title and Window Controls */}
        <div 
          className="flex justify-between items-center mb-4 select-none"
          onDoubleClick={() => setIsMaximized(prev => !prev)}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Aperçu du Bordereau</h2>
              <span className="text-xs text-gray-500 hidden sm:inline">Double-cliquez sur la barre pour agrandir/restaurer</span>
            </div>
          </div>
          
          <div className="flex items-center gap-1 bg-gray-100/80 p-1 rounded-xl">
            {/* Minimize button */}
            <button
              onClick={() => setIsMinimized(true)}
              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-white rounded-lg transition-all shadow-none hover:shadow-sm"
              title="Réduire"
              aria-label="Réduire"
            >
              <Minus className="w-4 h-4" />
            </button>

            {/* Maximize / Restore button */}
            <button
              onClick={() => setIsMaximized(prev => !prev)}
              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-white rounded-lg transition-all shadow-none hover:shadow-sm"
              title={isMaximized ? "Restaurer" : "Agrandir"}
              aria-label={isMaximized ? "Restaurer" : "Agrandir"}
            >
              {isMaximized ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* Close button */}
            <button
              onClick={handleClose}
              className="p-2 text-gray-500 hover:text-red-600 hover:bg-white rounded-lg transition-all shadow-none hover:shadow-sm"
              title="Fermer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {/* PDF Viewer Body */}
        <div className="flex-1 bg-gray-100 rounded-xl overflow-hidden border border-gray-200">
          {pdfUrl ? (
            <iframe
              src={pdfUrl}
              className="w-full h-full border-0"
              title="Aperçu du bordereau"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-gray-500">Chargement de l'aperçu...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PdfPreviewModal;
