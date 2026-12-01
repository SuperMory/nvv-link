const DB_NAME = 'nvv_elink_im_db'
const DB_VERSION = 1
const STORE_KV = 'kv'

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function dbGet(key, fallback = null) {
  try {
    const db = await openDatabase()
    if (!db) {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : fallback
    }
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_KV, 'readonly')
      const store = tx.objectStore(STORE_KV)
      const req = store.get(key)
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback)
      req.onerror = () => resolve(fallback)
    })
  } catch {
    return fallback
  }
}

export async function dbSet(key, value) {
  try {
    const plain = JSON.parse(JSON.stringify(value))
    const db = await openDatabase()
    if (!db) {
      localStorage.setItem(key, JSON.stringify(plain))
      return
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite')
      const store = tx.objectStore(STORE_KV)
      const req = store.put(plain, key)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.warn('[IndexedDB] write failed:', err)
  }
}

export async function dbClearAll() {
  try {
    const db = await openDatabase()
    if (!db) {
      localStorage.clear()
      return
    }
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_KV, 'readwrite')
      tx.objectStore(STORE_KV).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // ignore
  }
}
