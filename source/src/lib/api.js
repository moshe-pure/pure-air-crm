// Data layer. Live mode talks to /api/data (Neon database, Microsoft sign-in).
// Demo mode (?demo in the address) keeps everything in this browser only, with sample data.
import { idToken } from './auth.js';
import { seed } from './seed.js';

export const DEMO = import.meta.env.VITE_FORCE_DEMO === '1' || new URLSearchParams(location.search).has('demo');
export const KINDS = ['clients', 'contacts', 'units', 'activities', 'quotes', 'leads', 'tasks', 'instruments', 'jobs', 'catalog', 'settings', 'projects', 'quality', 'suppliers', 'purchases', 'stock', 'tenders'];

async function call(path, opts = {}) {
  const r = await fetch(`/api/${path}`, { ...opts, headers: { Authorization: `Bearer ${await idToken()}`, 'Content-Type': 'application/json' } });
  if (!r.ok) throw new Error(`שגיאת שרת ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

const LS = 'pureair-demo-db';
const demoLoad = () => { try { return JSON.parse(localStorage.getItem(LS)) || seed(); } catch { return seed(); } };
const demoSave = db => { try { localStorage.setItem(LS, JSON.stringify(db)); } catch {} };
let demoDb = null;

export async function loadAll() {
  if (DEMO) { demoDb = demoLoad(); for (const k of KINDS) demoDb[k] ||= []; return structuredClone(demoDb); }
  const db = await call('data');
  for (const k of KINDS) db[k] ||= [];
  return db;
}

export async function addItem(kind, fields) {
  if (DEMO) { const it = { ...fields, id: String(Date.now() + Math.floor(Math.random() * 1000)) }; demoDb[kind].push(it); demoSave(demoDb); return it; }
  return call('data', { method: 'POST', body: JSON.stringify({ kind, fields }) });
}

export async function updateItem(kind, id, fields) {
  if (DEMO) { demoDb[kind] = demoDb[kind].map(x => (x.id === id ? { ...x, ...fields } : x)); demoSave(demoDb); return; }
  await call(`data?id=${id}`, { method: 'PATCH', body: JSON.stringify({ fields }) });
}

export async function removeItem(kind, id) {
  if (DEMO) { demoDb[kind] = demoDb[kind].filter(x => x.id !== id); demoSave(demoDb); return; }
  await call(`data?id=${id}`, { method: 'DELETE' });
}

// Hyp / EZcount: action = 'quote' | 'order' | 'invoice'
export async function hyp(action, payload) {
  if (DEMO) {
    await new Promise(r => setTimeout(r, 700));
    return { ok: true, demo: true, doc_number: String(30000 + Math.floor(Math.random() * 999)), pdf_link: '' };
  }
  return call('hyp', { method: 'POST', body: JSON.stringify({ action, ...payload }) });
}

export const resetDemo = () => { localStorage.removeItem(LS); location.reload(); };
