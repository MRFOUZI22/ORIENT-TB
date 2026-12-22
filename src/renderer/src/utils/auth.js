// Authentication utility functions

const AUTH_KEYS = {
  USER: 'user',
  CURRENT_VIEW: 'currentView',
  SESSION_TIMESTAMP: 'sessionTimestamp'
};

// Session timeout in hours (24 hours)
const SESSION_TIMEOUT_HOURS = 24;

export const authUtils = {
  // Save user session
  saveSession: (user, view = 'home') => {
    try {
      localStorage.setItem(AUTH_KEYS.USER, JSON.stringify(user));
      localStorage.setItem(AUTH_KEYS.CURRENT_VIEW, view);
      localStorage.setItem(AUTH_KEYS.SESSION_TIMESTAMP, Date.now().toString());
      return true;
    } catch (error) {
      console.error('Error saving session:', error);
      return false;
    }
  },

  // Load user session
  loadSession: () => {
    try {
      const savedUser = localStorage.getItem(AUTH_KEYS.USER);
      const savedView = localStorage.getItem(AUTH_KEYS.CURRENT_VIEW);
      const savedTimestamp = localStorage.getItem(AUTH_KEYS.SESSION_TIMESTAMP);

      if (!savedUser || !savedTimestamp) {
        return { user: null, view: null };
      }

      // Check if session has expired
      const sessionAge = Date.now() - parseInt(savedTimestamp);
      const sessionTimeoutMs = SESSION_TIMEOUT_HOURS * 60 * 60 * 1000;

      if (sessionAge > sessionTimeoutMs) {
        authUtils.clearSession();
        return { user: null, view: null };
      }

      const user = JSON.parse(savedUser);
      return { user, view: savedView || 'home' };
    } catch (error) {
      console.error('Error loading session:', error);
      authUtils.clearSession();
      return { user: null, view: null };
    }
  },

  // Clear user session
  clearSession: () => {
    try {
      Object.values(AUTH_KEYS).forEach(key => {
        localStorage.removeItem(key);
      });
      return true;
    } catch (error) {
      console.error('Error clearing session:', error);
      return false;
    }
  },

  // Check if user is authenticated
  isAuthenticated: () => {
    const { user } = authUtils.loadSession();
    return !!user;
  },

  // Get current user
  getCurrentUser: () => {
    const { user } = authUtils.loadSession();
    return user;
  },

  // Update current view
  updateView: (view) => {
    try {
      localStorage.setItem(AUTH_KEYS.CURRENT_VIEW, view);
      return true;
    } catch (error) {
      console.error('Error updating view:', error);
      return false;
    }
  },

  // Refresh session timestamp
  refreshSession: () => {
    try {
      const { user, view } = authUtils.loadSession();
      if (user) {
        localStorage.setItem(AUTH_KEYS.SESSION_TIMESTAMP, Date.now().toString());
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error refreshing session:', error);
      return false;
    }
  }
};

export default authUtils; 