// Standardized toast configuration for the entire application
export const TOAST_CONFIG = {
  position: "bottom-left",
  autoClose: 3000,
  hideProgressBar: false,
  newestOnTop: true,
  closeOnClick: true,
  pauseOnFocusLoss: true,
  draggable: true,
  pauseOnHover: true,
  theme: "light",
  style: {
    bottom: "20px",
    left: "20px",
  }
};

// Standard toast options for different types
export const getToastOptions = (type = 'default') => {
  const baseOptions = { ...TOAST_CONFIG };
  
  switch (type) {
    case 'success':
      return {
        ...baseOptions,
        className: 'toast-success',
        style: {
          ...baseOptions.style,
          backgroundColor: '#10b981',
          color: 'white',
        }
      };
    case 'error':
      return {
        ...baseOptions,
        className: 'toast-error',
        style: {
          ...baseOptions.style,
          backgroundColor: '#ef4444',
          color: 'white',
        }
      };
    case 'warning':
      return {
        ...baseOptions,
        className: 'toast-warning',
        style: {
          ...baseOptions.style,
          backgroundColor: '#f59e0b',
          color: 'white',
        }
      };
    case 'info':
      return {
        ...baseOptions,
        className: 'toast-info',
        style: {
          ...baseOptions.style,
          backgroundColor: '#3b82f6',
          color: 'white',
        }
      };
    default:
      return baseOptions;
  }
};

// Helper functions for consistent toast usage
export const showToast = {
  success: (message, toast) => toast.success(message, getToastOptions('success')),
  error: (message, toast) => toast.error(message, getToastOptions('error')),
  warning: (message, toast) => toast.warning(message, getToastOptions('warning')),
  info: (message, toast) => toast.info(message, getToastOptions('info')),
};
