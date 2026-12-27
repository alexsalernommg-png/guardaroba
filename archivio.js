/* Archivio locale: dati e foto restano nel browser (IndexedDB). Nessun server, nessun account, nessuna IA.
   Espone le stesse funzioni che app.js usava prima, così il resto del codice non cambia. */
{
  const open = new Promise((ok, no) => { const r = indexedDB.open('guardaroba', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('foto'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (s, mode, f) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no({ code: 'quota_exceeded' }); }); };
  const all = async s => { const k = await tx(s, 'readonly', o => o.getAllKeys()), v = await tx(s, 'readonly', o => o.getAll()); return Object.fromEntries(k.map((x, i) => [x, v[i]])); };
  let docs = {}; const subs = [], urls = {};
  const fire = () => subs.forEach(f => f()), meta = { fromCache: false }, snap = p => ({ id: p.split('/').pop(), exists: p in docs, data: () => docs[p], metadata: meta });
  const ready = (async () => { docs = await all('docs'); for (const [k, b] of Object.entries(await all('foto'))) urls[k] = URL.createObjectURL(b); navigator.storage?.persist?.(); })();
  const db = {
    async record(entries) {
      // Un’unica transazione per preferenze e contatori dei capi.
      await tx('docs','readwrite',o=>{for(const [path,data] of entries)o.put(data,path);});
      for(const [path,data] of entries)docs[path]=data;
      fire();
    },
    doc: p => ({ async set(d) { await tx('docs', 'readwrite', o => o.put(d, p)); docs[p] = d; fire(); }, async delete() { await tx('docs', 'readwrite', o => o.delete(p)); delete docs[p]; fire(); }, onSnapshot(f) { const g = () => f(snap(p)); subs.push(g); g(); } }),
    collection: c => ({ onSnapshot(f) { const g = () => f({ docs: Object.keys(docs).filter(k => k.startsWith(c + '/')).map(snap), metadata: meta }); subs.push(g); g(); } })
  };
  const put = async (id, b) => { await tx('foto', 'readwrite', o => o.put(b, id)); if (urls[id]) URL.revokeObjectURL(urls[id]); urls[id] = URL.createObjectURL(b); };
  const assets = { async upload(b) { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await put(id, b); return { id }; } };
  window.photoURL = id => urls[id] || '';
  window.claude = { use: async n => { await ready; return { db, assets }[n] || null; } };
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  window.Backup = {
    async save() {
      const foto = {}; for (const [k, b] of Object.entries(await all('foto'))) foto[k] = await b64(b);
      const f = new File([JSON.stringify({ formato: 'guardaroba-backup', versione: 1, docs, foto })], `guardaroba-backup-${new Date().toLocaleDateString('sv')}.json`, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) return navigator.share({ files: [f] }).catch(() => {});
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
    async load(file) {
      const j = JSON.parse(await file.text()); if (j.formato !== 'guardaroba-backup' || !j.docs || !j.foto) throw new Error('formato');
      for (const [k, s] of Object.entries(j.foto)) await put(k, new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
      for (const [k, d] of Object.entries(j.docs)) if (/^(items|prefs|ideas)\/[\w.~:@+-]+$/.test(k) && d && typeof d === 'object') { await tx('docs', 'readwrite', o => o.put(d, k)); docs[k] = d; }
      fire(); return Object.keys(j.docs).filter(k => k.startsWith('items/')).length;
    }
  };
}
