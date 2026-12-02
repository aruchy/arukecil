/* IndexedDB persistence, salted SHA-256 local gate, image compression, and validated JSON backup */
(function (global) {
  "use strict";

  const DB_NAME = "arukecil-db";
  const DB_VERSION = 1;
  const DATA_STORES = [
    "children",
    "measurements",
    "milestones",
    "vaccines",
    "healthLogs",
    "dailyLogs",
    "needs",
    "memories",
    "stimulations"
  ];
  const ALL_STORES = ["meta"].concat(DATA_STORES);

  const LS_PW_KEY = "arukecil_pw_v1";
  const LS_UNLOCK_KEY = "arukecil_unlocked_v1";
  const LS_THEME_KEY = "arukecil_theme_v1";
  const SAFE_PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("Browser tidak mendukung IndexedDB."));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        const db = event.target.result;
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("children")) {
          db.createObjectStore("children", { keyPath: "id" });
        }
        DATA_STORES.forEach(function (name) {
          if (name === "children") return;
          if (!db.objectStoreNames.contains(name)) {
            const store = db.createObjectStore(name, { keyPath: "id" });
            store.createIndex("byChild", "childId", { unique: false });
          }
        });
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error("Gagal membuka database lokal."));
      };
    });
    return dbPromise;
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function txDone(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error("Transaksi penyimpanan gagal.")); };
      tx.onabort = function () { reject(tx.error || new Error("Transaksi penyimpanan dibatalkan.")); };
    });
  }

  async function getAll(storeName) {
    const db = await open();
    const tx = db.transaction(storeName, "readonly");
    return reqToPromise(tx.objectStore(storeName).getAll());
  }

  async function get(storeName, key) {
    const db = await open();
    const tx = db.transaction(storeName, "readonly");
    return reqToPromise(tx.objectStore(storeName).get(key));
  }

  async function put(storeName, obj) {
    const db = await open();
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(obj);
    return txDone(tx);
  }

  async function remove(storeName, key) {
    const db = await open();
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    return txDone(tx);
  }

  async function clearStore(storeName) {
    const db = await open();
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).clear();
    return txDone(tx);
  }

  async function loadFullState() {
    const db = await open();
    const tx = db.transaction(DATA_STORES, "readonly");
    const results = await Promise.all(DATA_STORES.map(function (name) {
      return reqToPromise(tx.objectStore(name).getAll());
    }));
    const out = {};
    DATA_STORES.forEach(function (name, idx) {
      out[name] = Array.isArray(results[idx]) ? results[idx] : [];
    });
    return out;
  }

  async function replaceAllData(dataObj) {
    const db = await open();
    const tx = db.transaction(DATA_STORES, "readwrite");
    DATA_STORES.forEach(function (name) {
      const store = tx.objectStore(name);
      store.clear();
      const rows = Array.isArray(dataObj[name]) ? dataObj[name] : [];
      rows.forEach(function (item) {
        if (item && typeof item === "object" && typeof item.id === "string" && item.id) {
          store.put(item);
        }
      });
    });
    return txDone(tx);
  }

  async function clearAllUserData() {
    const db = await open();
    const tx = db.transaction(DATA_STORES, "readwrite");
    DATA_STORES.forEach(function (name) {
      tx.objectStore(name).clear();
    });
    return txDone(tx);
  }

  /* Compact pure-JS SHA-256 fallback if SubtleCrypto is unavailable on plain HTTP LAN */
  function sha256FallbackHex(str) {
    const bytes = new TextEncoder().encode(str);
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const msg = new Uint8Array(paddedLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

    function rrot(v, n) { return (v >>> n) | (v << (32 - n)); }

    const w = new Uint32Array(64);
    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rrot(w[i - 15], 7) ^ rrot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rrot(w[i - 2], 17) ^ rrot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (hh + S1 + ch + k[i] + w[i]) >>> 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    return Array.from(h).map(function (v) { return v.toString(16).padStart(8, "0"); }).join("");
  }

  async function sha256Hex(str) {
    if (global.crypto && global.crypto.subtle) {
      const buf = await global.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    }
    return sha256FallbackHex(str);
  }

  function randomSaltHex() {
    const arr = new Uint8Array(16);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function hashPassword(password, salt) {
    return sha256Hex("arukecil:v1:" + salt + ":" + String(password || ""));
  }

  function readPwRecord() {
    try {
      const raw = global.localStorage.getItem(LS_PW_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.salt === "string" && typeof parsed.hash === "string") {
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  function hasPassword() {
    return Boolean(readPwRecord());
  }

  function isUnlocked() {
    try {
      return hasPassword() && global.localStorage.getItem(LS_UNLOCK_KEY) === "1";
    } catch {
      return false;
    }
  }

  async function setInitialPassword(pw) {
    const clean = String(pw || "");
    if (clean.length < 4) {
      throw new Error("Password minimal 4 karakter.");
    }
    const salt = randomSaltHex();
    const hash = await hashPassword(clean, salt);
    const rec = { salt: salt, hash: hash, updatedAt: new Date().toISOString() };
    global.localStorage.setItem(LS_PW_KEY, JSON.stringify(rec));
    global.localStorage.setItem(LS_UNLOCK_KEY, "1");
    try {
      await put("meta", { key: "pwConfig", value: rec });
    } catch {
      /* localStorage remains authoritative for instant gate check */
    }
    return true;
  }

  async function verifyPassword(pw) {
    const rec = readPwRecord();
    if (!rec) return false;
    const candidate = await hashPassword(String(pw || ""), rec.salt);
    return candidate === rec.hash;
  }

  async function verifyAndUnlock(pw) {
    const ok = await verifyPassword(pw);
    if (ok) {
      global.localStorage.setItem(LS_UNLOCK_KEY, "1");
    }
    return ok;
  }

  function lockNow() {
    global.localStorage.setItem(LS_UNLOCK_KEY, "0");
  }

  async function changePassword(currentPw, newPw) {
    const ok = await verifyPassword(currentPw);
    if (!ok) {
      throw new Error("Password saat ini tidak cocok.");
    }
    const cleanNew = String(newPw || "");
    if (cleanNew.length < 4) {
      throw new Error("Password baru minimal 4 karakter.");
    }
    const salt = randomSaltHex();
    const hash = await hashPassword(cleanNew, salt);
    const rec = { salt: salt, hash: hash, updatedAt: new Date().toISOString() };
    global.localStorage.setItem(LS_PW_KEY, JSON.stringify(rec));
    global.localStorage.setItem(LS_UNLOCK_KEY, "1");
    try {
      await put("meta", { key: "pwConfig", value: rec });
    } catch {
      /* ignore mirror failure */
    }
    return true;
  }

  function getSavedTheme() {
    try {
      const t = global.localStorage.getItem(LS_THEME_KEY);
      return t === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  }

  function saveTheme(theme) {
    try {
      global.localStorage.setItem(LS_THEME_KEY, theme === "dark" ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }

  function safePhotoDataUrl(val) {
    if (!val || typeof val !== "string") return "";
    return SAFE_PHOTO_RE.test(val) ? val : "";
  }

  function sanitizeStr(val, maxLen) {
    if (val === null || val === undefined) return "";
    return String(val).slice(0, maxLen || 1000);
  }

  function validateBackup(raw) {
    if (!raw || typeof raw !== "object") {
      throw new Error("Format JSON backup tidak valid.");
    }
    if (raw.app !== "AruKecil" || raw.schemaVersion !== 1 || !raw.data || typeof raw.data !== "object") {
      throw new Error("File ini bukan backup AruKecil versi 1.");
    }
    const cleanData = {};
    DATA_STORES.forEach(function (storeName) {
      const arr = raw.data[storeName];
      if (arr !== undefined && !Array.isArray(arr)) {
        throw new Error("Bagian data " + storeName + " tidak berbentuk daftar.");
      }
      const list = Array.isArray(arr) ? arr : [];
      cleanData[storeName] = list.map(function (entry) {
        if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id.trim()) {
          throw new Error("Ada baris pada " + storeName + " yang tidak memiliki ID valid.");
        }
        const copy = Object.assign({}, entry);
        copy.id = sanitizeStr(copy.id, 120);
        if ("childId" in copy) copy.childId = sanitizeStr(copy.childId || "child-1", 80);
        if ("photoDataUrl" in copy) copy.photoDataUrl = safePhotoDataUrl(copy.photoDataUrl);
        return copy;
      });
    });
    return cleanData;
  }

  async function exportBackup() {
    const data = await loadFullState();
    return {
      app: "AruKecil",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: data
    };
  }

  async function importBackup(raw) {
    const cleanData = validateBackup(raw);
    await replaceAllData(cleanData);
    return cleanData;
  }

  function compressImageFile(file, maxEdge, quality) {
    const edgeLimit = maxEdge || 960;
    const jpegQuality = quality || 0.78;
    return new Promise(function (resolve, reject) {
      if (!file || !String(file.type || "").startsWith("image/")) {
        reject(new Error("Pilih file gambar (JPG, PNG, atau WebP)."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = function () {
        reject(new Error("Gagal membaca file foto."));
      };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () {
          reject(new Error("Foto tidak dapat didekode browser."));
        };
        img.onload = function () {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) {
            reject(new Error("Ukuran gambar tidak terbaca."));
            return;
          }
          const scale = Math.min(1, edgeLimit / Math.max(w, h));
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Kanvas kompresi tidak tersedia."));
            return;
          }
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          let out = canvas.toDataURL("image/jpeg", jpegQuality);
          if (out.length > 260000) {
            out = canvas.toDataURL("image/jpeg", 0.62);
          }
          if (!SAFE_PHOTO_RE.test(out)) {
            reject(new Error("Hasil kompresi gambar tidak valid."));
            return;
          }
          resolve(out);
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }

  global.AruDB = {
    DATA_STORES: DATA_STORES,
    ALL_STORES: ALL_STORES,
    open: open,
    getAll: getAll,
    get: get,
    put: put,
    remove: remove,
    clearStore: clearStore,
    loadFullState: loadFullState,
    replaceAllData: replaceAllData,
    clearAllUserData: clearAllUserData,
    hasPassword: hasPassword,
    isUnlocked: isUnlocked,
    setInitialPassword: setInitialPassword,
    verifyAndUnlock: verifyAndUnlock,
    lockNow: lockNow,
    changePassword: changePassword,
    getSavedTheme: getSavedTheme,
    saveTheme: saveTheme,
    safePhotoDataUrl: safePhotoDataUrl,
    validateBackup: validateBackup,
    exportBackup: exportBackup,
    importBackup: importBackup,
    compressImageFile: compressImageFile
  };
})(window);
