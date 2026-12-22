# Authentication System Documentation

## Overview
This application implements a protected route system that prevents unauthorized access to pages and maintains user sessions across page reloads.

## Features

### 🔐 **Session Persistence**
- User authentication state is saved in localStorage
- Sessions persist across page reloads and browser restarts
- Automatic session timeout after 24 hours of inactivity

### 🛡️ **Protected Routes**
- All application pages are protected by authentication
- Unauthorized users are automatically redirected to login
- Session validation on every route access

### ⏰ **Session Management**
- Automatic session refresh on user activity
- Session timeout handling
- Secure session cleanup on logout

## How It Works

### 1. **Login Process**
```javascript
// When user logs in
authUtils.saveSession(user, view);
```

### 2. **Session Validation**
```javascript
// On app load
const { user, view } = authUtils.loadSession();
```

### 3. **Route Protection**
```javascript
// All pages are wrapped with ProtectedRoute
<ProtectedRoute user={user} onLogout={handleLogout}>
  <PageComponent />
</ProtectedRoute>
```

### 4. **Session Refresh**
- Session timestamp is refreshed on user activity
- Events monitored: mousedown, mousemove, keypress, scroll, touchstart
- Prevents session expiration during active use

## Files Structure

```
src/renderer/src/
├── utils/
│   ├── auth.js          # Authentication utilities
│   └── README.md        # This documentation
├── components/
│   └── ProtectedRoute.jsx  # Route protection component
└── App.jsx              # Main app with auth logic
```

## Security Features

- **Session Timeout**: 24-hour automatic logout
- **Data Validation**: JSON parsing error handling
- **Secure Cleanup**: Complete session removal on logout
- **Activity Monitoring**: Session refresh on user interaction

## Usage

### For Developers
1. All pages automatically inherit protection
2. No additional setup required
3. Session management is handled transparently

### For Users
1. Login once and stay logged in
2. Session persists across browser restarts
3. Automatic logout after 24 hours of inactivity
4. Manual logout available in sidebar

## Troubleshooting

### Common Issues
1. **Login page appears on reload**: Check localStorage permissions
2. **Session expires too quickly**: Verify system clock accuracy
3. **Cannot logout**: Clear browser localStorage manually

### Debug Commands
```javascript
// Check if user is authenticated
authUtils.isAuthenticated()

// Get current user
authUtils.getCurrentUser()

// Clear session manually
authUtils.clearSession()
``` 