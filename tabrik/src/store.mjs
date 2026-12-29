import { getStore } from '@netlify/blobs';

/** Netlify Blobs ustidagi yupqa qatlam. Sinovda o'rniga memoryStore ishlaydi. */
export function blobStore() {
  const s = getStore({ name: 'tabrik', consistency: 'strong' });
  return {
    get: (key) => s.get(key, { type: 'json' }),
    set: (key, value) => s.setJSON(key, value),
    /** Kalit bo'sh bo'lsagina yozadi: ikki mijozga bitta summa tushib qolmaydi. */
    add: async (key, value) => (await s.setJSON(key, value, { onlyIfNew: true })).modified,
    del: (key) => s.delete(key),
    /** Bir vaqtda faqat bitta nusxa ishlasin. Ochadigan funksiyani yoki (band bo'lsa) null qaytaradi. */
    lock: async (key, ms) => {
      const old = await s.getWithMetadata(key, { type: 'json' });
      if (old?.data.until > Date.now()) return null;
      const mine = await s.setJSON(key, { until: Date.now() + ms }, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
      return mine.modified ? async () => void (await s.setJSON(key, { until: 0 }, { onlyIfMatch: mine.etag })) : null;
    },
    keys: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key),
    getFile: async (key) => {
      const r = await s.getWithMetadata(key, { type: 'arrayBuffer' });
      return r && { bytes: new Uint8Array(r.data), type: r.metadata.type };
    },
    setFile: (key, bytes, type) => s.set(key, new Blob([bytes]), { metadata: { type } }),
  };
}

export function memoryStore() {
  const m = new Map();
  const copy = (v) => (v === undefined ? null : structuredClone(v));
  return {
    get: async (k) => copy(m.get(k)),
    set: async (k, v) => void m.set(k, copy(v)),
    add: async (k, v) => !m.has(k) && Boolean(m.set(k, copy(v))),
    del: async (k) => void m.delete(k),
    lock: async (k, ms) => {
      if (m.get(k)?.until > Date.now()) return null;
      m.set(k, { until: Date.now() + ms });
      return async () => void m.set(k, { until: 0 });
    },
    keys: async (p) => [...m.keys()].filter((k) => k.startsWith(p)),
    getFile: async (k) => copy(m.get(k)),
    setFile: async (k, bytes, type) => void m.set(k, { bytes: Uint8Array.from(bytes), type }),
  };
}
