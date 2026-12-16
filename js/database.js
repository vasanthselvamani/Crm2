/**
 * IndexedDB transactional local database engine with schema versioning.
 */

export const DB_NAME = 'ClientPulseCRM_DB';
export const DB_VERSION = 1;

export const STORES = {
  CUSTOMERS: 'customers',
  ACTIVITIES: 'activities',
  APPOINTMENTS: 'appointments',
  FOLLOWUPS: 'followups',
  TEMPLATES: 'templates',
  SETTINGS: 'settings',
};

export class DatabaseManager {
  constructor() {
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains(STORES.CUSTOMERS)) {
          const customerStore = db.createObjectStore(STORES.CUSTOMERS, { keyPath: 'id' });
          customerStore.createIndex('mobile', 'mobile', { unique: false });
          customerStore.createIndex('status', 'status', { unique: false });
          customerStore.createIndex('archived', 'archived', { unique: false });
          customerStore.createIndex('enquiryDate', 'enquiryDate', { unique: false });
          customerStore.createIndex('nextFollowupDate', 'nextFollowupDate', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.ACTIVITIES)) {
          const actStore = db.createObjectStore(STORES.ACTIVITIES, { keyPath: 'id' });
          actStore.createIndex('customerId', 'customerId', { unique: false });
          actStore.createIndex('type', 'type', { unique: false });
          actStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.APPOINTMENTS)) {
          const apptStore = db.createObjectStore(STORES.APPOINTMENTS, { keyPath: 'id' });
          apptStore.createIndex('customerId', 'customerId', { unique: false });
          apptStore.createIndex('date', 'date', { unique: false });
          apptStore.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.FOLLOWUPS)) {
          const fupStore = db.createObjectStore(STORES.FOLLOWUPS, { keyPath: 'id' });
          fupStore.createIndex('customerId', 'customerId', { unique: false });
          fupStore.createIndex('dueDate', 'dueDate', { unique: false });
          fupStore.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.TEMPLATES)) {
          const tplStore = db.createObjectStore(STORES.TEMPLATES, { keyPath: 'id' });
          tplStore.createIndex('category', 'category', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        this.db.onversionchange = () => {
          this.db.close();
          this.db = null;
        };
        resolve(this.db);
      };

      request.onerror = () => {
        reject(request.error || new Error('Failed to open IndexedDB database.'));
      };
    });
  }

  async getAll(storeName) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async getById(storeName, id) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async getByIndex(storeName, indexName, value) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async put(storeName, item) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve(item);
      tx.onerror = () => reject(tx.error || req.error);
    });
  }

  async putMany(storeName, items = [], clearFirst = false) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      if (clearFirst) {
        store.clear();
      }
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve(items.length);
      tx.onerror = () => reject(tx.error);
    });
  }

  async delete(storeName, id) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      tx.onerror = () => reject(tx.error || req.error);
    });
  }

  async clearStore(storeName) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const db = new DatabaseManager();
