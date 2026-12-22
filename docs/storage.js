/* GitHub Pages provides static files. The browser stores the demo records.
   A project-specific key separates this demo from other copies on the same host. */
const JournalStore = (() => {
  const folder = new URL('.', location.href).pathname;
  const name = 'trade-journal-demo:' + folder;
  const label = 'Demo data stays in this browser. Use fictional entries';
  const preferenceKey = name + ':last';
  let db;

  function init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('journals');
      request.onsuccess = () => { db = request.result; resolve(); };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Storage is busy'));
    });
  }

  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('journals', mode);
      const request = action(tx.objectStore('journals'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function load(key) {
    const saved = await transaction('readonly', store => store.get(key));
    if (saved !== undefined) return saved;
    return key === 'sample' ? sampleTrades() : [];
  }

  async function save(key, rows) {
    await transaction('readwrite', store => store.put(rows, key));
  }
  return {label, init, load, save, demo:true, preferenceKey};
})();
