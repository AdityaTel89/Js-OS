/**
 * LocalDB — Async localStorage Wrapper
 *
 * CONCEPTS COVERED:
 *  - Promises
 *  - Async/Await usage
 *  - Serialization (JSON.stringify / parse)
 *  - Error handling (try/catch)
 *  - Closures (namespace captured per instance)
 *  - this keyword
 */

class LocalDB {

  constructor(namespace = 'js-os') {
    // Closure: this._ns is captured in every method call
    this._ns = namespace;
  }

  // ─── Private Helpers ─────────────────────────────────────────────

  _key(name) {
    return `${this._ns}::${name}`;
  }

  _serialize(data) {
    return JSON.stringify(data);
  }

  _deserialize(str) {
    try {
      return JSON.parse(str);
    } catch {
      return str; // return raw string if not JSON
    }
  }

  // ─── Core CRUD — all return Promises ─────────────────────────────

  /**
   * Save a value under a key
   * @returns {Promise<boolean>}
   */
  set(name, value) {
    return new Promise((resolve, reject) => {
      try {
        localStorage.setItem(this._key(name), this._serialize(value));
        resolve(true);
      } catch (err) {
        // localStorage can throw if storage quota exceeded
        reject(new Error(`LocalDB.set failed: ${err.message}`));
      }
    });
  }

  /**
   * Retrieve a value. Returns null if key doesn't exist.
   * @returns {Promise<any>}
   */
  get(name) {
    return new Promise((resolve, reject) => {
      try {
        const raw = localStorage.getItem(this._key(name));
        resolve(raw === null ? null : this._deserialize(raw));
      } catch (err) {
        reject(new Error(`LocalDB.get failed: ${err.message}`));
      }
    });
  }

  /**
   * Delete a key
   * @returns {Promise<boolean>}
   */
  delete(name) {
    return new Promise((resolve, reject) => {
      try {
        localStorage.removeItem(this._key(name));
        resolve(true);
      } catch (err) {
        reject(new Error(`LocalDB.delete failed: ${err.message}`));
      }
    });
  }

  /**
   * Get all keys in this namespace
   * @returns {Promise<string[]>}
   */
  keys() {
    return new Promise((resolve, reject) => {
      try {
        const prefix = this._key('');
        const result = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith(prefix)) {
            result.push(k.slice(prefix.length));
          }
        }
        resolve(result);
      } catch (err) {
        reject(new Error(`LocalDB.keys failed: ${err.message}`));
      }
    });
  }

  /**
   * Get all values in this namespace as an array
   * @returns {Promise<any[]>}
   */
  async getAll() {
    const keys = await this.keys();
    // Promise.all — run all gets in parallel (event loop concept)
    return Promise.all(keys.map(k => this.get(k)));
  }

  /**
   * Get all key-value pairs as an object
   * @returns {Promise<Object>}
   */
  async getMap() {
    const keys = await this.keys();
    const values = await Promise.all(keys.map(k => this.get(k)));
    return keys.reduce((map, key, i) => {
      map[key] = values[i];
      return map;
    }, {});
  }

  /**
   * Clear ALL data in this namespace (not global localStorage)
   * @returns {Promise<number>} number of deleted keys
   */
  async clear() {
    const keys = await this.keys();
    await Promise.all(keys.map(k => this.delete(k)));
    return keys.length;
  }

}

// Shared DB instances per module
const DB = {
  notes:    new LocalDB('js-os-notes'),
  tasks:    new LocalDB('js-os-tasks'),
  settings: new LocalDB('js-os-settings'),
  files:    new LocalDB('js-os-files'),
  calendar: new LocalDB('js-os-calendar'),
};
