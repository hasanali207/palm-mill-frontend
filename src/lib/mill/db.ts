/* ==========================================================================
   Small IndexedDB wrapper (no extra package).
   stores:
     queue   – records waiting to reach the server (FIFO)
     photos  – pictures waiting to upload (Blob)
     cache   – last data downloaded from the server (farmers, storage …)
   ========================================================================== */

const DB_NAME = "palm-mill";
const DB_VERSION = 1;

export type StoreName = "queue" | "photos" | "cache";

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("queue")) {
        db.createObjectStore("queue", { keyPath: "key" }).createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("photos")) {
        db.createObjectStore("photos", { keyPath: "id" }).createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("cache")) {
        db.createObjectStore("cache");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
};

const run = async <T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    let result: T;
    if (req) req.onsuccess = () => (result = req.result);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const idb = {
  put: <T>(store: StoreName, value: T, key?: IDBValidKey) =>
    run(store, "readwrite", (s) => (key === undefined ? s.put(value) : s.put(value, key))),

  get: <T>(store: StoreName, key: IDBValidKey) =>
    run<T | undefined>(store, "readonly", (s) => s.get(key) as IDBRequest<T | undefined>),

  del: (store: StoreName, key: IDBValidKey) => run(store, "readwrite", (s) => s.delete(key)),

  /** oldest first */
  all: async <T>(store: "queue" | "photos"): Promise<T[]> =>
    run<T[]>(store, "readonly", (s) => s.index("createdAt").getAll() as IDBRequest<T[]>),

  count: (store: StoreName) => run<number>(store, "readonly", (s) => s.count()),
};

/** ask the browser not to wipe our data when the phone is low on space */
export const askPersistentStorage = async () => {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* not supported */
  }
};
