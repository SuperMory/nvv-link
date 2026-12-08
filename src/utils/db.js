const DB_NAME = 'nvv_elink_im_db'
const DB_VERSION = 1
const STORE_KV = 'kv'
const IDB_TIMEOUT_MS = 2000

let cachedDbPromise = null

function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  if (cachedDbPromise) {
    return cachedDbPromise
  }
  cachedDbPromise = new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        cachedDbPromise = null
        reject(new Error('IndexedDB open timeout'))
      }
    }, IDB_TIMEOUT_MS)

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = (event) => {
        const db = event.target.result
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV)
        }
      }
      req.onblocked = () => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          cachedDbPromise = null
          reject(new Error('IndexedDB open blocked'))
        }
      }
      req.onsuccess = () => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          const db = req.result
          db.onversionchange = () => {
            try {
              db.close()
            } catch {
              // ignore
            }
            cachedDbPromise = null
          }
          resolve(db)
        }
      }
      req.onerror = () => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          cachedDbPromise = null
          reject(req.error || new Error('IndexedDB open error'))
        }
      }
    } catch (err) {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        cachedDbPromise = null
        reject(err)
      }
    }
  })
  return cachedDbPromise
}

export async function dbGet(key, fallback = null) {
  try {
    const db = await openDatabase()
    if (!db) {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
      return raw ? JSON.parse(raw) : fallback
    }
    return await new Promise((resolve) => {
      let settled = false
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          resolve(fallback)
        }
      }, IDB_TIMEOUT_MS)
      try {
        const tx = db.transaction(STORE_KV, 'readonly')
        const store = tx.objectStore(STORE_KV)
        const req = store.get(key)
        req.onsuccess = () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(req.result !== undefined ? req.result : fallback)
          }
        }
        req.onerror = () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(fallback)
          }
        }
      } catch {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          resolve(fallback)
        }
      }
    })
  } catch {
    return fallback
  }
}

export async function dbSet(key, value, { alreadyPlain = false } = {}) {
  try {
    const plain = alreadyPlain ? value : JSON.parse(JSON.stringify(value))
    const db = await openDatabase()
    if (!db) {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(plain))
      }
      return
    }
    await new Promise((resolve, reject) => {
      let settled = false
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          reject(new Error('IndexedDB write timeout'))
        }
      }, IDB_TIMEOUT_MS)
      try {
        const tx = db.transaction(STORE_KV, 'readwrite')
        const store = tx.objectStore(STORE_KV)
        const req = store.put(plain, key)
        req.onsuccess = () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve()
          }
        }
        req.onerror = () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            reject(req.error)
          }
        }
      } catch (err) {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          reject(err)
        }
      }
    })
  } catch (err) {
    console.warn('[IndexedDB] write failed:', err)
  }
}

export async function dbDelete(key) {
  try {
    const db = await openDatabase()
    if (!db) {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
      return
    }
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_KV, 'readwrite')
      tx.objectStore(STORE_KV).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // ignore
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
