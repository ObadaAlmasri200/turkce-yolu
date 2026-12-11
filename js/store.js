// store.js — a small in-house IndexedDB wrapper, mirrored to localStorage.
//
// CLAUDE.md §4: IndexedDB is the main store; every write is mirrored to
// localStorage. On load we read both and take whichever is newer, so a failed
// IndexedDB transaction or an evicted database cannot silently lose progress.
//
// Backends are injectable so the tests can run this under Node.

const DB_NAME = 'turkce-yolu';
const STORE_NAME = 'kv';
const DB_VERSION = 1;
const LS_PREFIX = 'ty:';

/** In-memory stand-in used by the tests and as a last-resort fallback. */
export class MemoryBackend {
  constructor() { this.map = new Map(); }
  async get(k) { return this.map.has(k) ? structuredClone(this.map.get(k)) : undefined; }
  async set(k, v) { this.map.set(k, structuredClone(v)); }
  async del(k) { this.map.delete(k); }
  async keys() { return [...this.map.keys()]; }
}

class IdbBackend {
  constructor(idb) { this.idb = idb; this.dbp = null; }

  open() {
    if (this.dbp) return this.dbp;
    this.dbp = new Promise((resolve, reject) => {
      const req = this.idb.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
    return this.dbp;
  }

  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE_NAME, mode);
      const s = t.objectStore(STORE_NAME);
      let out;
      try { out = fn(s); } catch (e) { reject(e); return; }
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('aborted'));
    });
  }

  async get(k) { return this.tx('readonly', (s) => s.get(k)); }
  async set(k, v) { return this.tx('readwrite', (s) => s.put(v, k)); }
  async del(k) { return this.tx('readwrite', (s) => s.delete(k)); }
  async keys() { return this.tx('readonly', (s) => s.getAllKeys()); }
}

class LocalBackend {
  constructor(local) { this.local = local; }
  async get(k) {
    const raw = this.local.getItem(LS_PREFIX + k);
    if (raw == null) return undefined;
    try { return JSON.parse(raw); } catch { return undefined; }
  }
  async set(k, v) { this.local.setItem(LS_PREFIX + k, JSON.stringify(v)); }
  async del(k) { this.local.removeItem(LS_PREFIX + k); }
  async keys() {
    const out = [];
    for (let i = 0; i < this.local.length; i++) {
      const k = this.local.key(i);
      if (k && k.startsWith(LS_PREFIX)) out.push(k.slice(LS_PREFIX.length));
    }
    return out;
  }
}

export class Store {
  /**
   * @param {object} opts
   * @param {*} opts.primary   main backend (IndexedDB in the browser)
   * @param {*} opts.mirror    mirror backend (localStorage in the browser)
   */
  constructor({ primary, mirror } = {}) {
    this.primary = primary ?? null;
    this.mirror = mirror ?? null;
    this.chain = Promise.resolve();
    this.lastError = null;
  }

  static fromEnvironment(global = globalThis) {
    let primary = null;
    let mirror = null;
    try { if (global.indexedDB) primary = new IdbBackend(global.indexedDB); } catch { /* ignore */ }
    try {
      if (global.localStorage) {
        global.localStorage.setItem('ty:probe', '1');
        global.localStorage.removeItem('ty:probe');
        mirror = new LocalBackend(global.localStorage);
      }
    } catch { /* private mode etc. */ }
    if (!primary && !mirror) primary = new MemoryBackend();
    return new Store({ primary, mirror });
  }

  /** Serialise writes so two fast answers cannot interleave. */
  enqueue(fn) {
    const run = () => fn();
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  /**
   * Read both backends and return whichever carries the newer `savedAt`.
   * A record without `savedAt` is treated as oldest.
   */
  async get(key) {
    const [a, b] = await Promise.all([
      this.primary ? this.primary.get(key).catch((e) => { this.lastError = e; return undefined; }) : undefined,
      this.mirror ? this.mirror.get(key).catch((e) => { this.lastError = e; return undefined; }) : undefined,
    ]);
    if (a === undefined) return b;
    if (b === undefined) return a;
    const ta = Number(a?.savedAt || 0);
    const tb = Number(b?.savedAt || 0);
    return tb > ta ? b : a;
  }

  /** Write to the primary, then mirror. A mirror failure is not fatal. */
  async set(key, value) {
    return this.enqueue(async () => {
      let primaryOk = false;
      if (this.primary) {
        try { await this.primary.set(key, value); primaryOk = true; }
        catch (e) { this.lastError = e; }
      }
      if (this.mirror) {
        try { await this.mirror.set(key, value); }
        catch (e) { this.lastError = e; if (!primaryOk) throw e; }
      } else if (!primaryOk) {
        throw this.lastError || new Error('no writable storage');
      }
      return value;
    });
  }

  async del(key) {
    return this.enqueue(async () => {
      if (this.primary) { try { await this.primary.del(key); } catch (e) { this.lastError = e; } }
      if (this.mirror) { try { await this.mirror.del(key); } catch (e) { this.lastError = e; } }
    });
  }

  /** Wait for every queued write to land — used before unload and on export. */
  async flush() { return this.chain; }
}

/**
 * Ask for storage that survives eviction (CLAUDE.md §4). On iOS this is granted
 * by heuristic with no prompt, and being installed to the Home Screen strongly
 * biases WebKit towards granting it — see docs/RESEARCH.md §2.11. It is never
 * the only defence: the localStorage mirror and the weekly export prompt are.
 */
export async function requestPersistence(nav = globalThis.navigator) {
  try {
    if (!nav?.storage?.persist) return { supported: false, persisted: false };
    if (await nav.storage.persisted()) return { supported: true, persisted: true, alreadyGranted: true };
    const persisted = await nav.storage.persist();
    return { supported: true, persisted };
  } catch {
    return { supported: false, persisted: false };
  }
}

export async function storageEstimate(nav = globalThis.navigator) {
  try {
    if (!nav?.storage?.estimate) return null;
    return await nav.storage.estimate();
  } catch { return null; }
}
