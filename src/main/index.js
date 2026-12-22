const { app, BrowserWindow, ipcMain, Menu, MenuItem, dialog, shell } = require("electron");
const path = require("path");
const { db, DatabaseOperations } = require("./db/database");
const license = require("./license");

// License / Activation
ipcMain.handle("license:getStatus", async () => {
  try {
    const data = license.getStatus();
    return { success: true, data };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle("license:activate", async (event, { code }) => {
  try {
    const result = license.activate(code);
    return result;
  } catch (e) {
    return { success: false, error: e.message };
  }
});

const registeredHandlers = [];
const originalHandle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, listener) => {
  registeredHandlers.push(channel);
  originalHandle(channel, listener);
};

// Menu template
const menuTemplate = [
  {
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'selectall' }
    ]
  },
  {
    label: 'View',
    submenu: [
      { role: 'reload' },
      { role: 'forcereload' },
      { type: 'separator' },
      { role: 'resetzoom' },
      { role: 'zoomin' },
      { role: 'zoomout' },
      { type: 'separator' },
      { role: 'togglefullscreen' },
      { type: 'separator' },
    ]
  },
  {
    label: 'Window',
    submenu: [
      { role: 'minimize' },
      { role: 'close' }
    ]
  },
   {
    label: 'About',
    submenu: [
      {
        label: 'Support',
        click: () => {
        shell.openExternal('https://oussamaboularak.vercel.app');
        }
      },
      { type: 'separator' },
      {
        label: "À propos d'Orient Groupe",
        click: () => {
          const url = 'https://oussamaboularak.vercel.app';
          dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: "À propos d'Orient Groupe",
            message: 'Orient Groupe — Solutions de gestion financière',
            detail: 'Orient Groupe édite Orient Transaction Bancaire, une solution complète pour gérer les transactions, bordereaux et rapports.',
            buttons: ['Visiter le site', 'OK'],
            cancelId: 1,
            defaultId: 0
          }).then(result => {
            if (result.response === 0) {
              shell.openExternal(url);
            }
          }).catch(err => {
            console.error('Failed to show about dialog', err);
          });
        }
      }
    ]
  }
];

const createWindow = () => {
  // Create the browser window with specific settings
  const isDev = process.env.NODE_ENV === 'development';
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "ORIENT Financial Transactions",
    icon: path.join(__dirname, '../../build/icons/icon.png'),
    show: false, // Don't show the window until it's ready
    autoHideMenuBar: false, // Keep the menu bar always visible
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: isDev, // Disable webSecurity in production for file:// protocol
      webviewTag: false,
      sandbox: false, // Disable sandbox for better compatibility
      enableRemoteModule: true, // Enable remote module for IPC
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      allowRunningInsecureContent: isDev,
    },
    show: false // Don't show until ready-to-show
  });

  // Store the main window reference
  mainWindow = win;

  // Prevent window close without confirmation
  win.on('close', (event) => {
    if (!isClosing && userLoggedIn) {
      event.preventDefault();
      win.webContents.send('app-close');
    }
  });

  // Show window when page is ready and maximize it
  win.once('ready-to-show', () => {
    win.maximize(); // Maximize the window
    win.show();
  });

  // Enable dev tools in development
  if (process.env.NODE_ENV === 'development') {
    win.webContents.openDevTools();
  }

  // Add F12 keyboard shortcut to toggle developer tools
  win.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12') {
      if (win.webContents.isDevToolsOpened()) {
        win.webContents.closeDevTools();
      } else {
        win.webContents.openDevTools();
      }
    }
  });

  // Set the custom menu
  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);

  // Function to load the app
  const loadApp = () => {
    const isDev = process.env.NODE_ENV === 'development';
    const startUrl = isDev
      ? 'http://localhost:5173'
      : `file://${path.join(__dirname, '../renderer/dist/index.html')}`;
        
    win.loadURL(startUrl).catch(err => {
      console.error('Failed to load URL:', err);
      if (!isDev) {
        // If we're in production and the main load fails, show an error
        win.loadURL(`data:text/html;charset=utf-8,
          <html>
            <body>
              <h1>Application Error</h1>
              <p>Failed to load the application. Please try again or contact support.</p>
              <p>Error: ${err.message}</p>
            </body>
          </html>`);
      }
    });
  };

  // Handle navigation and loading errors
  win.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', { errorCode, errorDescription });
    // Don't automatically reload to prevent loops
    if (process.env.NODE_ENV === 'development') {
    }
  });

  // Handle window navigation - prevent navigation to external URLs
  win.webContents.on('will-navigate', (event, url) => {
    if (process.env.NODE_ENV === 'development') {
      // Allow navigation in development
      return;
    }
    
    // In production, only allow navigation to our app's pages
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  // Initial load with license gate
  try {
    const status = license.getStatus();
    if (status.deviceMismatch) {
            loadApp();
    } else {
      // Load the app even if trial expired; renderer will show blocking modal
      loadApp();
    }
  } catch (e) {
    console.error('License check failed, loading activation page as fallback:', e);
    const activationUrl = `file://${path.join(__dirname, 'activation.html')}`;
    win.loadURL(activationUrl).catch(err => {
      console.error('Failed to load activation page:', err);
    });
  }
};

ipcMain.handle("auth:login", async (event, { username, password }) => {
  
  // Check if database is connected
  if (!db || !db.open) {
    console.error('[AUTH] Database is not connected');
    return {
      success: false,
      error: 'Database connection error. Please try again later.'
    };
  }

  try {
    if (!username || !password) {
      return {
        success: false,
        error: "Veuillez fournir un nom d'utilisateur et un mot de passe",
      };
    }

    const user = await DatabaseOperations.getUserByCredentials(username, password)
      .catch(err => {
        console.error('[AUTH] Database error during login:', err);
        throw new Error('Database error during authentication');
      });
      

    if (!user) {
      return {
        success: false,
        error: "Nom d'utilisateur ou mot de passe incorrect",
      };
    }

    // Remove password before sending user data back
    const { password: _, ...userWithoutPassword } = user;
    return { success: true, user: userWithoutPassword };
  } catch (error) {
    console.error("Login error:", error);
    return {
      success: false,
      error: error.message,
      stack: error.stack,
    };
  }
});

// Bank operations
ipcMain.handle("banks:getAll", async () => {
  try {
    const banks = await DatabaseOperations.getAllBanks();
    return { success: true, data: banks };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("banks:getById", async (event, { id }) => {
  try {
    const bank = await DatabaseOperations.getBankById(id);
    return { success: true, data: bank };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("banks:create", async (event, bankData) => {
  try {
    const bank = await DatabaseOperations.createBank(bankData);
    return { success: true, data: bank };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("banks:update", async (event, { id, userId, ...bankData }) => {
  try {
    const bank = await DatabaseOperations.updateBank(id, userId, bankData);
    return { success: true, data: bank };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("banks:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deleteBank(id, userId);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// User operations
// Only register users:getAll handler if it doesn't exist
if (!ipcMain.eventNames().includes('users:getAll')) {
  ipcMain.handle("users:getAll", async () => {
    try {
      const users = await DatabaseOperations.getAllUsers();
      return { success: true, data: users };
    } catch (error) {
      console.error('Error fetching users:', error);
      return { success: false, error: 'Failed to fetch users' };
    }
  });
}

ipcMain.handle("users:create", async (event, userData) => {
  try {
    const user = await DatabaseOperations.createUser(userData);
    return { success: true, data: user };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("users:update", async (event, userData) => {
  try {
    const { id, ...updateData } = userData;
    const user = await DatabaseOperations.updateUser(id, updateData);
    return { success: true, data: user };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("users:delete", async (event, userData) => {
  try {
    const { id } = userData;
    const result = await DatabaseOperations.deleteUser(id);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Bank Changelog operations
// Company operations
ipcMain.handle("companies:getAll", async () => {
  try {
    const result = await DatabaseOperations.getAllCompanies();
    return result; // Return the result directly since it already has success/error fields
  } catch (error) {
    console.error("Error in companies:getAll handler:", error);
    return { success: false, error: "Internal server error: " + error.message };
  }
});

ipcMain.handle("companies:getById", async (event, { id }) => {
  try {
    const company = await DatabaseOperations.getCompanyById(id);
    return { success: true, data: company };
  } catch (error) {
    console.error("Error getting company by ID:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("banks:getByCode", async (event, { code }) => {
  try {
    const bank = await DatabaseOperations.getBankByCode(code);
    return bank;
  } catch (error) {
    console.error("Error getting bank by code:", error);
    return { success: false, error: error.message };
  }
});
ipcMain.handle("companies:create", async (event, companyData) => {
  try {
    const company = await DatabaseOperations.createCompany(companyData);
    return { success: true, data: company };
  } catch (error) {
    console.error("Error creating company:", error);
    return { success: false, error: error.message };
  }
});
ipcMain.handle(
  "companies:update",
  async (event, { id, userId, ...companyData }) => {
    try {
      const company = await DatabaseOperations.updateCompany(
        id,
        userId,
        companyData
      );
      return { success: true, data: company };
    } catch (error) {
      console.error("Error updating company:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:getOpeningBalance",
  async (event, { bankCode, operationType, startDate }) => {
    try {
      const balance = await DatabaseOperations.getBankOpeningBalance(
        bankCode,
        operationType,
        startDate
      );
      return { success: true, data: { balance } };
    } catch (error) {
      console.error("Error getting opening balance:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("companies:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deleteCompany(id, userId);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error deleting company:", error);
    return { success: false, error: error.message };
  }
});

// Address operations
ipcMain.handle("addresses:getAll", async () => {
  try {
    const result = await DatabaseOperations.getAllAddresses();
    return result;
  } catch (error) {
    console.error("Error in addresses:getAll handler:", error);
    return { success: false, error: "Internal server error: " + error.message };
  }
});

ipcMain.handle("addresses:getById", async (event, { id }) => {
  try {
    const address = await DatabaseOperations.getAddressById(id);
    return { success: true, data: address };
  } catch (error) {
    console.error("Error getting address:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("addresses:create", async (event, addressData) => {
  try {
    const address = await DatabaseOperations.createAddress(addressData);
    return { success: true, data: address };
  } catch (error) {
    console.error("Error creating address:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "addresses:update",
  async (event, { id, userId, ...addressData }) => {
    try {
      const address = await DatabaseOperations.updateAddress(
        id,
        userId,
        addressData
      );
      return { success: true, data: address };
    } catch (error) {
      console.error("Error updating address:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("addresses:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deleteAddress(id, userId);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error deleting address:", error);
    return { success: false, error: error.message };
  }
});

// Bank Changelog operations
ipcMain.handle(
  "bankChangelog:getAll",
  async (event, { search = "", limit = 20, page = 1 }) => {
    try {
      const offset = (page - 1) * limit;
      const result = await DatabaseOperations.getAllHistorique(
        search,
        limit,
        offset
      );
      return { success: true, ...result };
    } catch (error) {
      console.error("Error getting bank changelog:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankChangelog:getByBank",
  async (
    event,
    { bankCode, operationType, search = "", limit = 20, page = 1 }
  ) => {
    try {
      const offset = (page - 1) * limit;
      const result = await DatabaseOperations.getBankHistorique(
        bankCode,
        operationType,
        search,
        limit,
        offset
      );
      return { success: true, ...result };
    } catch (error) {
      console.error("Error getting bank changelog:", error);
      return { success: false, error: error.message };
    }
  }
);

// Banking Transactions operations
ipcMain.handle("bankTransactions:create", async (event, data) => {
  try {
    const result = await DatabaseOperations.createBankTransaction(data);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error creating bank transaction:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "bankTransactions:getByDiscountId",
  async (event, discountId) => {
    try {
      const result = await DatabaseOperations.getBankTransactionsByDiscountId(
        discountId
      );
      return result;
    } catch (error) {
      console.error("Error getting bank transactions:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:deleteByDiscountId",
  async (event, discountId) => {
    try {
      const result =
        await DatabaseOperations.deleteBankTransactionsByDiscountId(discountId);
      return result;
    } catch (error) {
      console.error("Error deleting bank transactions:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:getAll",
  async (event, { bankCode, operationType, company }) => {
    try {
      const transactions = await DatabaseOperations.getAllBankTransactions(
        bankCode,
        operationType,
        company
      );
      return { success: true, data: transactions };
    } catch (error) {
      console.error("Error getting bank transactions:", error);
      return { success: false, error: error.message };
    }
  }
);

// TAX handlers
ipcMain.handle("tax:getByTransactionId", async (event, { transactionId }) => {
  try {
    const result = await DatabaseOperations.getTaxByTransactionId(
      transactionId
    );
    return result;
  } catch (error) {
    console.error("Error getting TAX entries:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "bankTransactions:getByDateAndType",
  async (event, { bankCode, operationType, startDate, endDate }) => {
    try {
      const items = await DatabaseOperations.getBankTransactionsByDateAndType(
        bankCode,
        operationType,
        startDate,
        endDate
      );
      return { success: true, data: items };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:update",
  async (event, { id, ...transactionData }) => {
    try {
      const result = await DatabaseOperations.updateBankTransaction(
        id,
        transactionData
      );
      return { success: true, data: result };
    } catch (error) {
      console.error("Error updating bank transaction:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:validate",
  async (event, transactionData) => {
    try {
      const result = await DatabaseOperations.validateBankOperation(transactionData);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error validating bank operation:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "bankTransactions:validateReverse",
  async (event, transactionData) => {
    try {
      const result = await DatabaseOperations.validateBankOperationReverse(transactionData);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error validating reverse bank operation:", error);
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("bankTransactions:delete", async (event, payload) => {
  try {
    const id = payload && (payload.id || payload === 0) ? payload.id : null;
    const userId = payload && payload.userId ? payload.userId : null;
    if (!id && id !== 0) {
      return { success: false, error: 'Missing id' };
    }

    // Call DB delete which will also remove TAX entries and add historique
    const result = await DatabaseOperations.deleteBankTransaction(id);

    // If userId is provided and historique didn't include it, try to add a secondary historique entry
    if (userId && result && result.success) {
      try {
        await DatabaseOperations.addHistoriqueEntry({
          action: 'delete',
          table_name: 'banking_transactions',
          record_id: id,
          user_id: userId,
        });
      } catch (e) {
        // non-fatal
        console.warn('Failed to add user-specific historique after delete:', e.message || e);
      }
    }

    return { success: true, data: result };
  } catch (error) {
    console.error("Error deleting bank transaction:", error);
    return { success: false, error: error.message };
  }
});

// Get banking transactions by type (cheque/virement) for bordereau import
ipcMain.handle("bankTransactions:getByType", async (event, { types = ['cheque', 'virement'], bordereauCreationDate = null }) => {
  try {
    const transactions = await DatabaseOperations.getBankTransactionsByType(types, bordereauCreationDate);
    return { success: true, data: transactions };
  } catch (error) {
    console.error("Error getting bank transactions by type:", error);
    return { success: false, error: error.message };
  }
});

// Bordereaux operations (updated)
ipcMain.handle("bordereaux:getAll", async () => {
  try {
    const bordereaux = await DatabaseOperations.getAllBordereaux();
    return { success: true, data: bordereaux };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("bordereaux:getById", async (event, { id }) => {
  try {
    const bordereau = await DatabaseOperations.getBordereauById(id);
    return { success: true, data: bordereau };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("bordereaux:create", async (event, bordereauData) => {
  try {
    const bordereau = await DatabaseOperations.createBordereau(bordereauData);
    return { success: true, data: bordereau };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "bordereaux:update",
  async (event, { id, userId, ...bordereauData }) => {
    try {
      const bordereau = await DatabaseOperations.updateBordereau(
        id,
        userId,
        bordereauData
      );
      return { success: true, data: bordereau };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("bordereaux:download", async (event, { id, format = 'pdf' }) => {
  try {
    const result = await DatabaseOperations.downloadBordereau(id, format);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error downloading bordereau:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("bordereaux:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deleteBordereau(id, userId);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error deleting bordereau:", error);
    return { success: false, error: error.message };
  }
});

// Payment Items operations
ipcMain.handle("paymentItems:getAll", async () => {
  try {
    const paymentItems = await DatabaseOperations.getAllPaymentItems();
    return { success: true, data: paymentItems };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("paymentItems:getByBordereauId", async (event, bordereauId) => {
  try {
    const paymentItems = await DatabaseOperations.getPaymentItemsByBordereauId(
      bordereauId
    );
    return { success: true, data: paymentItems };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("paymentItems:create", async (event, paymentItemData) => {
  try {
    const { user_id, ...data } = paymentItemData;
    const paymentItem = await DatabaseOperations.createPaymentItem(data, user_id);

    return { success: true, data: paymentItem };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "paymentItems:update",
  async (event, { id, user_id, ...paymentItemData }) => {
    try {
      const paymentItem = await DatabaseOperations.updatePaymentItem(
        id,
        paymentItemData,
        user_id
      );

      return { success: true, data: paymentItem };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("paymentItems:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deletePaymentItem(id, userId);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Historique operations
ipcMain.handle(
  "historique:getByTable",
  async (event, { tableName, recordId }) => {
    try {
      const historique = await DatabaseOperations.getHistoriqueByTable(
        tableName,
        recordId
      );
      return { success: true, data: historique };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle(
  "historique:getAll",
  async (event, { search = "", limit = 20, page = 1 }) => {
    try {
      const offset = (page - 1) * limit;
      const result = await DatabaseOperations.getAllHistorique(
        search,
        limit,
        offset
      );
      return { success: true, data: result.data, total: result.total };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("historique:add", async (event, entryData) => {
  try {
    const entry = await DatabaseOperations.addHistoriqueEntry(entryData);
    return { success: true, data: entry };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Discount operations
ipcMain.handle("discounts:getAll", async () => {
  try {
    const discounts = await DatabaseOperations.getAllDiscounts();
    return { success: true, data: discounts };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discounts:getById", async (event, { id }) => {
  try {
    const discount = await DatabaseOperations.getDiscountById(id);
    return { success: true, data: discount };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discounts:create", async (event, discountData) => {
  try {
    const discount = await DatabaseOperations.createDiscount(discountData);
    return { success: true, data: discount };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle(
  "discounts:update",
  async (event, { id, userId, ...discountData }) => {
    try {
      const discount = await DatabaseOperations.updateDiscount(
        id,
        userId,
        discountData
      );
      return { success: true, data: discount };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

ipcMain.handle("discounts:getAllWithItems", async (event, { filterDate } = {}) => {
  try {
    console.log('[IPC] discounts:getAllWithItems - Fetching discounts with date filter:', filterDate);
    const discounts = await DatabaseOperations.getAllDiscountsWithItems(filterDate);
    console.log('[IPC] discounts:getAllWithItems - Found', discounts?.length || 0, 'discounts');
    return { success: true, data: discounts };
  } catch (error) {
    console.error('[IPC] discounts:getAllWithItems - Error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discounts:delete", async (event, { id, userId }) => {
  try {
    const result = await DatabaseOperations.deleteDiscount(id, userId);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Discount Items operations
ipcMain.handle("discountItems:getAll", async (event, discountId) => {
  try {
    const discountItems = await DatabaseOperations.getAllDiscountItems(
      discountId
    );
    return { success: true, data: discountItems };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discountItems:getByDiscountId", async (event, discountId) => {
  try {
    const discountItems = await DatabaseOperations.getDiscountItemsByDiscountId(
      discountId
    );
    return { success: true, data: discountItems };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discountItems:create", async (event, discountItemData) => {
  try {
    const discountItem = await DatabaseOperations.createDiscountItem(
      discountItemData
    );
    return { success: true, data: discountItem };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("discountItems:delete", async (event, id) => {
  try {
    const result = await DatabaseOperations.deleteDiscountItem(id);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Payment Items for Discount operations
ipcMain.handle("paymentItems:getForDiscount", async () => {
  try {
    const paymentItems =
      await DatabaseOperations.getAllPaymentItemsForDiscount();
    return { success: true, data: paymentItems };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("reports:paymentItemsPDF", async (event, payload) => {
  try {
    const result = await DatabaseOperations.generatePaymentItemsReportPDF(
      payload
    );
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("reports:bankTransactionsPDF", async (event, payload) => {
  try {
    const result = await DatabaseOperations.generateBankTransactionsReportPDF(
      payload
    );
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("reports:discountPDF", async (event, payload) => {
  try {
    const result = await DatabaseOperations.generateDiscountReportPDF(payload);
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("reports:discountXLS", async (event, payload) => {
  try {
    const result = await DatabaseOperations.generateDiscountReportXLS(payload);
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// TVA rates handlers
ipcMain.handle("tva:getAll", async () => {
  try {
    const rates = await DatabaseOperations.getAllTvaRates();
    return { success: true, data: rates };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("tva:getDefault", async () => {
  try {
    const rate = await DatabaseOperations.getDefaultTvaRate();
    return { success: true, data: rate };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("tva:create", async (event, payload) => {
  try {
    const created = await DatabaseOperations.createTvaRate(payload);
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("tva:delete", async (event, { id }) => {
  try {
    const result = await DatabaseOperations.deleteTvaRate(id);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("tva:setDefault", async (event, { id }) => {
  try {
    const result = await DatabaseOperations.setDefaultTvaRate(id);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Application close handlers
let mainWindow;
let isClosing = false;
let userLoggedIn = false;

ipcMain.on('app-close-confirmed', () => {
  isClosing = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  } else {
    app.quit();
  }
});

// Track user login status
ipcMain.on('user-login-status', (event, isLoggedIn) => {
  userLoggedIn = isLoggedIn;
});

// Override all close behaviors
app.on('before-quit', (event) => {
  if (!isClosing && userLoggedIn && mainWindow && !mainWindow.isDestroyed()) {
    event.preventDefault();
    mainWindow.webContents.send('app-close');
  }
});

app.on('window-all-closed', (event) => {
  if (!isClosing && userLoggedIn) {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app-close');
    }
  } else if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on('will-quit', (event) => {
  if (!isClosing && userLoggedIn) {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app-close');
    }
  }
});

app.whenReady().then(() => {
  // Set application icon
  app.setAppUserModelId(app.name);
  try {
    const iconPath = path.join(__dirname, '../../build/icons/icon.png');
    const fallbackIconPath = path.join(__dirname, '../renderer/public/logo_transaction.png');
    
    let finalIconPath = iconPath;
    if (!require('fs').existsSync(iconPath)) {
      finalIconPath = fallbackIconPath;
      console.log('Using fallback icon path:', fallbackIconPath);
    }
    
    if (require('fs').existsSync(finalIconPath)) {
      app.setAppUserModelId(app.name);
      if (process.platform === 'win32') {
        app.setAppUserModelIcon(finalIconPath);
      }
    }
  } catch (error) {
    console.log('Could not set app icon:', error.message);
  }
  
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
