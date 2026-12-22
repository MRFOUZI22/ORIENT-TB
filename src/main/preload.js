const { contextBridge, ipcRenderer } = require("electron");

// Add error logging for IPC communication
const invokeWithErrorHandling = async (channel, ...args) => {
  try {
    console.log(`[IPC] Sending: ${channel}`, args[0] || '');
    const result = await ipcRenderer.invoke(channel, ...args);
    console.log(`[IPC] Received from ${channel}:`, result ? 'Success' : 'No data');
    return result;
  } catch (error) {
    console.error(`[IPC] Error in ${channel}:`, error);
    throw error; // Re-throw to allow handling in the renderer
  }
};

// Expose a safe API to the renderer
contextBridge.exposeInMainWorld("api", {
  // Authentication
  login: (username, password) =>
    invokeWithErrorHandling("auth:login", { username, password }),

  // Companies
  getAllCompanies: () => invokeWithErrorHandling("companies:getAll"),
  getCompanyById: (id) => invokeWithErrorHandling("companies:getById", { id }),
  createCompany: (companyData) =>
    invokeWithErrorHandling("companies:create", companyData),
  updateCompany: (id, userId, companyData) =>
    invokeWithErrorHandling("companies:update", { id, userId, ...companyData }),
  deleteCompany: (id, userId) =>
    invokeWithErrorHandling("companies:delete", { id, userId }),

  // Addresses
  getAllAddresses: () => invokeWithErrorHandling("addresses:getAll"),
  getAddressById: (id) => invokeWithErrorHandling("addresses:getById", { id }),
  createAddress: (addressData) =>
    invokeWithErrorHandling("addresses:create", addressData),
  updateAddress: (id, userId, addressData) =>
    invokeWithErrorHandling("addresses:update", { id, userId, ...addressData }),
  deleteAddress: (id, userId) =>
    invokeWithErrorHandling("addresses:delete", { id, userId }),

  // Banks
  getAllBanks: () => invokeWithErrorHandling("banks:getAll"),
  getBankById: (id) => invokeWithErrorHandling("banks:getById", { id }),
  getBankByCode: (code) => invokeWithErrorHandling("banks:getByCode", { code }),
  createBank: (bankData) => invokeWithErrorHandling("banks:create", bankData),
  updateBank: (id, userId, bankData) =>
    invokeWithErrorHandling("banks:update", { id, userId, ...bankData }),
  deleteBank: (id, userId) =>
    invokeWithErrorHandling("banks:delete", { id, userId }),

  // Users
  getAllUsers: () => invokeWithErrorHandling("users:getAll"),
  createUser: (userData) => invokeWithErrorHandling("users:create", userData),
  updateUser: (userData) => invokeWithErrorHandling("users:update", userData),
  deleteUser: (userData) => invokeWithErrorHandling("users:delete", userData),
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },

  // Bordereaux
  getAllBordereaux: (userId) =>
    invokeWithErrorHandling("bordereaux:getAll", { userId }),
  getBordereauById: (id, userId) =>
    invokeWithErrorHandling("bordereaux:getById", { id, userId }),
  createBordereau: (bordereauData) =>
    invokeWithErrorHandling("bordereaux:create", bordereauData),
  updateBordereau: (id, userId, bordereauData) =>
    invokeWithErrorHandling("bordereaux:update", { id, userId, ...bordereauData }),
  deleteBordereau: (id, userId) =>
    invokeWithErrorHandling("bordereaux:delete", { id, userId }),
  // Bordereaux download
  downloadBordereau: (bordereauId, format = 'pdf') =>
    invokeWithErrorHandling("bordereaux:download", { id: bordereauId, format }),

  // Payment Items
  getAllPaymentItems: () => invokeWithErrorHandling("paymentItems:getAll"),
  getPaymentItemsByBordereauId: (bordereauId) =>
    invokeWithErrorHandling("paymentItems:getByBordereauId", bordereauId),
  createPaymentItem: (paymentItemData) =>
    invokeWithErrorHandling("paymentItems:create", paymentItemData),
  updatePaymentItem: (id, paymentItemData) =>
    invokeWithErrorHandling("paymentItems:update", { id, ...paymentItemData}),
  deletePaymentItem: (id, userId) => invokeWithErrorHandling("paymentItems:delete", { id, userId }),

  // Banking Operations
  getAllBankTransactions: (bankCode, operationType, company) =>
    invokeWithErrorHandling("bankTransactions:getAll", { bankCode, operationType, company }),
  getBankTransactionsByDateAndType: (bankCode, operationType, startDate, endDate) =>
    invokeWithErrorHandling("bankTransactions:getByDateAndType", {
      bankCode,
      operationType,
      startDate,
      endDate,
    }),
  getBankOpeningBalance: (bankCode, operationType, startDate) =>
    invokeWithErrorHandling("bankTransactions:getOpeningBalance", {
      bankCode,
      operationType,
      startDate,
    }),
  createBankTransaction: (transactionData) =>
    invokeWithErrorHandling("bankTransactions:create", transactionData),
  updateBankTransaction: (id, transactionData) =>
    invokeWithErrorHandling("bankTransactions:update", { id, ...transactionData}),
  validateBankOperation: (transactionData) =>
    invokeWithErrorHandling("bankTransactions:validate", transactionData),
  validateBankOperationReverse: (transactionData) =>
    invokeWithErrorHandling("bankTransactions:validateReverse", transactionData),
  deleteBankTransaction: (idOrPayload) => {
    // Accept either a numeric id or an object { id, userId }
    const payload = (idOrPayload && typeof idOrPayload === 'object' && (idOrPayload.id !== undefined || idOrPayload.userId !== undefined))
      ? idOrPayload
      : { id: idOrPayload };
    return invokeWithErrorHandling("bankTransactions:delete", payload);
  },
  getBankTransactionsByDiscountId: (discountId) =>
    invokeWithErrorHandling("bankTransactions:getByDiscountId", { discountId}),
  deleteBankTransactionsByDiscountId: (discountId) =>
    invokeWithErrorHandling("bankTransactions:deleteByDiscountId", { discountId }),
  getBankTransactionsByType: (types = ['cheque', 'virement'], bordereauCreationDate = null) =>
    invokeWithErrorHandling("bankTransactions:getByType", { types, bordereauCreationDate }),

  // TAX
  getTaxByTransactionId: (transactionId) =>
    invokeWithErrorHandling("tax:getByTransactionId", { transactionId }),

  // Historique
  getAllHistorique: (search = "", limit = 20, page = 1) =>
    invokeWithErrorHandling("historique:getAll", { search, limit, page }),
  getHistoriqueByTable: (tableName, recordId) =>
    invokeWithErrorHandling("historique:getByTable", { tableName, recordId }),
  addHistoriqueEntry: (entryData) =>
    invokeWithErrorHandling("historique:addEntry", entryData),
  getBankChangelog: (bankCode, operationType, search = "", limit = 20, page = 1) =>
    invokeWithErrorHandling("bankChangelog:getAll", {
      bankCode,
      operationType,
      search,
      limit,
      page,
    }),

  // Discounts
  getAllDiscounts: (userId) =>
    invokeWithErrorHandling("discounts:getAll", { userId}),
  getDiscountById: (id, userId) =>
    invokeWithErrorHandling("discounts:getById", { id, userId }),
  createDiscount: (discountData) =>
    invokeWithErrorHandling("discounts:create", discountData),
   getAllRemisesWithItems: (filterDate = null) =>
    invokeWithErrorHandling("discounts:getAllWithItems", { filterDate }),
  updateDiscount: (id, userId, discountData) =>
    invokeWithErrorHandling("discounts:update", { id, userId, ...discountData}),
  deleteDiscount: (id, userId) =>
    invokeWithErrorHandling("discounts:delete", { id, userId }),

  // Discount Items
  getAllDiscountItems: (discountId) =>
    invokeWithErrorHandling("discountItems:getAll", discountId),
  getDiscountItemsByDiscountId: (discountId) =>
    invokeWithErrorHandling("discountItems:getByDiscountId", discountId),
  createDiscountItem: (discountItemData) =>
    invokeWithErrorHandling("discountItems:create", discountItemData),
  updateDiscountItem: (id, discountItemData) =>
    invokeWithErrorHandling("discountItems:update", { id, ...discountItemData }),
  deleteDiscountItem: (id) =>
    invokeWithErrorHandling("discountItems:delete", { id }),

  // Payment Items for Discount
  getPaymentItemsForDiscount: () =>
    invokeWithErrorHandling("paymentItems:getForDiscount"),

  // Reports
  generatePaymentItemsPDF: (payload) =>
    invokeWithErrorHandling("reports:paymentItemsPDF", payload),
  generateBankTransactionsPDF: (payload) =>
    invokeWithErrorHandling("reports:bankTransactionsPDF", payload),
  
  // Discount Export
  generateDiscountPDF: (payload) =>
    invokeWithErrorHandling("reports:discountPDF", payload),
  generateDiscountXLS: (payload) =>
    invokeWithErrorHandling("reports:discountXLS", payload),

  // TVA
  getAllTvaRates: () => invokeWithErrorHandling("tva:getAll"),
  getDefaultTvaRate: () => invokeWithErrorHandling("tva:getDefault"),
  createTvaRate: (payload) => invokeWithErrorHandling("tva:create", payload),
  deleteTvaRate: (id) => invokeWithErrorHandling("tva:delete", { id }),
  setDefaultTvaRate: (id) => invokeWithErrorHandling("tva:setDefault", { id }),
  
  // License / Activation
  getLicenseStatus: () => invokeWithErrorHandling("license:getStatus"),
  activateApp: (code) => invokeWithErrorHandling("license:activate", { code }),

  // Application Close
  onAppClose: (callback) => ipcRenderer.on('app-close', callback),
  closeApp: () => ipcRenderer.send('app-close-confirmed'),
  setUserLoggedIn: (isLoggedIn) => ipcRenderer.send('user-login-status', isLoggedIn),
});
