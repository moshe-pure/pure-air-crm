import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { CHAPTERS } from '../lib/catalog.js';
import { getCatalog, getStencils } from './QuoteEditor.jsx';
import { ils } from '../lib/stencils.js';

export default function Catalog() {
  const { db, add, update, toast } = useStore();
  const cat = useMemo(() => getCatalog(db), [db]);
  const sten = useMemo(() => getStencils(db), [db]);
  const [edits, setEdits] = useState({});
  const val = (sku, k, def) => edits[sku]?.[k] ?? def;
  const setV = (sku, k, v) => setEdits(e => ({ ...e, [sku]: { ...e[sku], [k]: v } }));
  const saveAll = async () => {
    for (const [sku, ch] of Object.entries(edits)) {
      const base = cat.find(c => c.sku === sku) || sten.find(s => s.sku === sku);
      const fields = { sku, title: base.title, cost: +(ch.cost ?? base.cost ?? 0), price: +(ch.price ?? base.price) };
      const ex = db.catalog.find(c => c.sku === sku);
      if (ex) await update('catalog', ex.id, fields); else await add('catalog', fields);
    }
    setEdits({}); toast('המחירון נשמר');
  };
  return (
    <>
      <div className="top"><h1>קטלוג ומחירון</h1><span className="sp" /><button className="btn" disabled={!Object.keys(edits).length} onClick={saveAll}>שמירת שינויים</button></div>
      {!db.catalog.length && <div className="banner">המחירים בקטלוג הקמה הם מחירים לדוגמה. עדכנו כאן את מחירי העלות והמכירה שלכם — כל הצעה חדשה תשתמש בהם.</div>}
      <div className="card" style={{ marginBottom: 14 }}><b>שטנץ בדיקות — מחיר ברירת מחדל</b>
        <table className="t"><tbody>{sten.map(s => <tr key={s.sku}><td className="ltr">{s.sku}</td><td>{s.title}</td><td style={{ width: 140 }}><input className="f" type="number" value={val(s.sku, 'price', s.price)} onChange={e => setV(s.sku, 'price', e.target.value)} /></td></tr>)}</tbody></table>
      </div>
      {CHAPTERS.map(ch => (
        <div className="card" key={ch} style={{ marginBottom: 14 }}><b>{ch}</b>
          <table className="t"><thead><tr><th>מק״ט</th><th>פריט</th><th>יחידה</th><th style={{ width: 130 }}>עלות</th><th style={{ width: 130 }}>מחיר מכירה</th><th>רווח</th></tr></thead><tbody>
            {cat.filter(c => c.chapter === ch).map(c => { const cost = +val(c.sku, 'cost', c.cost), price = +val(c.sku, 'price', c.price); return <tr key={c.sku} style={/HPL/.test(c.title) ? { background: '#f2fbf5' } : null}><td className="ltr">{c.sku}</td><td>{c.title}</td><td>{c.unit}</td>
              <td><input className="f" type="number" value={val(c.sku, 'cost', c.cost)} onChange={e => setV(c.sku, 'cost', e.target.value)} /></td>
              <td><input className="f" type="number" value={val(c.sku, 'price', c.price)} onChange={e => setV(c.sku, 'price', e.target.value)} /></td>
              <td>{ils(price - cost)} · {price ? Math.round((price - cost) / price * 100) : 0}%</td></tr>; })}
          </tbody></table>
        </div>
      ))}
    </>
  );
}
