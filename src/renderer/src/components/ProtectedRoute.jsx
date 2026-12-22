import React from 'react';
import authUtils from '../utils/auth';

const ProtectedRoute = ({ children, user = null, allowedRoles }) => {
  if (!user || (allowedRoles && !allowedRoles.includes(user.role))) {
    authUtils.clearSession();
    window.location.reload();
    return null;
  }
  return children;
};

export default ProtectedRoute; 