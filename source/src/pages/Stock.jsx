// רכש ומלאי — הזמנות רכש לספקים (עם מסמך להדפסה), מלאי מסננים וחלפים, וספקים.
// קבלת הזמנה מעדכנת את המלאי, ואם ההזמנה שייכת לפרויקט – נרשמת כהוצאה בפרויקט.
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { ask } from '../lib/dialog.jsx';
import { fmtDate, today } from '../lib/util.js';
import { ils, VAT } from '../lib/stencils.js';
import { CHAPTERS } from '../lib/catalog.js';

export const PO_ST = ['טיוטה', 'נשלחה', 'אושרה ע״י הספק', 'התקבלה', 'בוטלה'];
const CATS = ['מסננים', 'חלפים למנדפים', 'חלפים ל־FFU', 'חומרים מתכלים', 'ציוד בדיקה', 'אחר'];
const KNOWN = [{ Title: 'BTI', Supplies: 'חלקים לחופות ויחידות למינריות' }, { Title: 'לירד', Supplies: 'פחם פעיל' }, { Title: 'איסורד', Supplies: '' }];

const poTotal = po => (po.Lines || []).reduce((a, l) => a + (+l.qty || 0) * (+l.price || 0), 0);
const nextPo = list => { const y = new Date().getFullYear(); return `PO-${y}-${String(list.filter(p => String(p.No || '').includes(String(y))).length + 1).padStart(3, '0')}`; };
const stCls = s => ({ 'טיוטה': 'pn', 'נשלחה': 'pb', 'אושרה ע״י הספק': 'po', 'התקבלה': 'pg', 'בוטלה': 'pr' }[s] || 'pn');

export default function Stock() {
  const { db, add, update, remove, toast } = useStore();
  const [tab, setTab] = useState('הזמנות רכש');
  const [po, setPo] = useState(null), [it, setIt] = useState(null), [sp, setSp] = useState(null);
  const pos = [...(db.purchases || [])].sort((a, b) => (b.Date || '').localeCompare(a.Date || ''));
  const stock = [...(db.stock || [])].sort((a, b) => (a.Category || '').localeCompare(b.Category || '') || (a.Title || '').localeCompare(b.Title || ''));
  const sups = [...(db.suppliers || [])].sort((a, b) => (a.Title || '').localeCompare(b.Title || ''));
  const supName = id => (db.suppliers || []).find(s => s.id === id)?.Title || '—';
  const projName = id => (db.projects || []).find(p => p.id === id)?.Title || '';
  const low = stock.filter(s => (+s.Qty || 0) <= (+s.Min || 0) && (+s.Min || 0) > 0);

  // purchase orders
  const newPo = () => setPo({ No: nextPo(db.purchases || []), Date: today(), SupplierId: '', ProjectId: '', Chapter: CHAPTERS[0], Status: 'טיוטה', Expected: '', Lines: [{ text: '', qty: 1, price: 0, stockId: '' }], Notes: '' });
  const savePo = async (extra = {}) => {
    if (!po.SupplierId) { toast('יש לבחור ספק'); return null; }
    const { id, ...rec } = { ...po, ...extra, Lines: po.Lines.filter(l => l.text || l.stockId), Total: poTotal(po) };
    if (id) { await update('purchases', id, rec); setPo({ id, ...rec }); return id; }
    const n = await add('purchases', rec); setPo({ id: n.id, ...rec }); return n.id;
  };
  const receive = async () => {
    if (!(await ask('לסמן שההזמנה התקבלה? המלאי יתעדכן' + (po.ProjectId ? ' וההוצאה תירשם בפרויקט.' : '.')))) return;
    for (const l of po.Lines) if (l.stockId) { const s = db.stock.find(x => x.id === l.stockId); if (s) await update('stock', s.id, { Qty: (+s.Qty || 0) + (+l.qty || 0), Cost: +l.price || s.Cost }); }
    if (po.ProjectId) { const p = db.projects.find(x => x.id === po.ProjectId); if (p) await update('projects', p.id, { Expenses: [...(p.Expenses || []), { date: today(), supplier: supName(po.SupplierId), chapter: po.Chapter || CHAPTERS[0], desc: `הזמנת רכש ${po.No}`, amount: poTotal(po), po: po.No }] }); }
    await savePo({ Status: 'התקבלה', ReceivedAt: today() }); toast('ההזמנה התקבלה');
  };
  const setLine = (i, f) => setPo({ ...po, Lines: po.Lines.map((l, j) => (j === i ? { ...l, ...f } : l)) });

  // stock items / suppliers
  const saveIt = async () => { if (!it.Title) { toast('חסר שם פריט'); return; } const { id, ...r } = it; if (id) await update('stock', id, r); else await add('stock', r); setIt(null); toast('נשמר'); };
  const move = async (s, d) => { const v = Math.max(0, (+s.Qty || 0) + d); await update('stock', s.id, { Qty: v }); };
  const saveSp = async () => { if (!sp.Title) { toast('חסר שם ספק'); return; } const { id, ...r } = sp; if (id) await update('suppliers', id, r); else await add('suppliers', r); setSp(null); toast('נשמר'); };
  const missing = KNOWN.filter(k => !sups.some(s => s.Title === k.Title));

  const I = (o, set, k, l, type = 'text') => <label className="ff-f"><span>{l}</span><input className="f" type={type} value={o[k] ?? ''} onChange={e => set({ ...o, [k]: e.target.value })} /></label>;

  return (
    <>
      <div className="top"><h1>רכש ומלאי</h1><span className="sp" />
        <button className="btn" onClick={() => { setTab('הזמנות רכש'); newPo(); }}>+ הזמנת רכש</button>
      </div>
      {low.length > 0 && <div className="banner" style={{ background: 'var(--o2)', color: 'var(--o)', marginBottom: 10 }}>מלאי נמוך: {low.map(s => `${s.Title} (${s.Qty || 0} ${s.Unit || ''})`).join(' · ')}</div>}
      <div className="ff-choice" style={{ marginBottom: 12 }}>{['הזמנות רכש', 'מלאי', 'ספקים'].map(t => <button key={t} type="button" className={'sm ' + (tab === t ? 'on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>

      {tab === 'הזמנות רכש' && <>
        {po && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--b)' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>הזמנת רכש {po.No}</b><span className={'pill ' + stCls(po.Status)}>{po.Status}</span></div>
          <div className="ff-grid" style={{ marginTop: 8 }}>
            <label className="ff-f"><span>ספק</span><select className="f" value={po.SupplierId} onChange={e => setPo({ ...po, SupplierId: e.target.value })}><option value="">בחירה…</option>{sups.map(s => <option key={s.id} value={s.id}>{s.Title}</option>)}</select></label>
            {I(po, setPo, 'Date', 'תאריך', 'date')}{I(po, setPo, 'Expected', 'אספקה צפויה', 'date')}
            <label className="ff-f"><span>פרויקט (לא חובה)</span><select className="f" value={po.ProjectId} onChange={e => setPo({ ...po, ProjectId: e.target.value })}><option value="">ללא</option>{(db.projects || []).map(p => <option key={p.id} value={p.id}>{p.Title}</option>)}</select></label>
            {po.ProjectId && <label className="ff-f"><span>פרק בתקציב הפרויקט</span><select className="f" value={po.Chapter} onChange={e => setPo({ ...po, Chapter: e.target.value })}>{CHAPTERS.map(c => <option key={c}>{c}</option>)}</select></label>}
            <label className="ff-f"><span>סטטוס</span><select className="f" value={po.Status} onChange={e => setPo({ ...po, Status: e.target.value })}>{PO_ST.filter(s => s !== 'התקבלה' || po.Status === 'התקבלה').map(s => <option key={s}>{s}</option>)}</select></label>
          </div>
          <table className="t" style={{ marginTop: 10 }}><thead><tr><th>פריט</th><th style={{ width: 170 }}>פריט מהמלאי</th><th style={{ width: 80 }}>כמות</th><th style={{ width: 110 }}>מחיר ליחידה</th><th style={{ width: 110 }}>סה״כ</th><th style={{ width: 34 }} /></tr></thead>
            <tbody>{po.Lines.map((l, i) => <tr key={i}>
              <td><input className="f" value={l.text} onChange={e => setLine(i, { text: e.target.value })} placeholder="תיאור הפריט" /></td>
              <td><select className="f" value={l.stockId} onChange={e => { const s = stock.find(x => x.id === e.target.value); setLine(i, { stockId: e.target.value, ...(s ? { text: l.text || s.Title, price: l.price || s.Cost || 0 } : {}) }); }}><option value="">לא למלאי</option>{stock.map(s => <option key={s.id} value={s.id}>{s.Title}</option>)}</select></td>
              <td><input className="f" type="number" value={l.qty} onChange={e => setLine(i, { qty: e.target.value })} /></td>
              <td><input className="f" type="number" value={l.price} onChange={e => setLine(i, { price: e.target.value })} /></td>
              <td>{ils((+l.qty || 0) * (+l.price || 0))}</td>
              <td><button className="btn sm w" onClick={() => setPo({ ...po, Lines: po.Lines.filter((_, j) => j !== i) })}>×</button></td></tr>)}</tbody></table>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}><button className="btn sm w" onClick={() => setPo({ ...po, Lines: [...po.Lines, { text: '', qty: 1, price: 0, stockId: '' }] })}>+ שורה</button><b>סה״כ לפני מע״מ: {ils(poTotal(po))}</b></div>
          <label className="ff-f" style={{ marginTop: 8 }}><span>הערות לספק</span><textarea className="f" rows={2} value={po.Notes || ''} onChange={e => setPo({ ...po, Notes: e.target.value })} /></label>
          <div className="row" style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={async () => { if (await savePo()) toast('נשמר'); }}>שמירה</button>
            <button className="btn w" onClick={async () => { const id = await savePo(); if (id) location.hash = '#/stock/po/' + id; }}>מסמך להדפסה / PDF</button>
            {po.id && !['התקבלה', 'בוטלה'].includes(po.Status) && <button className="btn g" onClick={receive}>ההזמנה התקבלה</button>}
            <button className="btn w" onClick={() => setPo(null)}>סגירה</button>
            {po.id && po.Status !== 'התקבלה' && <button className="btn r" onClick={async () => { if (await ask('למחוק את ההזמנה?')) { await remove('purchases', po.id); setPo(null); } }}>מחיקה</button>}
          </div>
        </div>}
        <div className="card">{!pos.length ? <div className="empty">אין הזמנות רכש. {sups.length ? '' : 'קודם כדאי להוסיף ספקים בלשונית "ספקים".'}</div> :
          <table className="t"><thead><tr><th>מס׳</th><th>תאריך</th><th>ספק</th><th>פרויקט</th><th>סכום</th><th>אספקה צפויה</th><th>סטטוס</th></tr></thead>
            <tbody>{pos.map(p => <tr key={p.id} className="click" onClick={() => setPo({ ...p, Lines: p.Lines?.length ? p.Lines : [{ text: '', qty: 1, price: 0, stockId: '' }] })}><td className="ltr">{p.No}</td><td>{fmtDate(p.Date)}</td><td><b>{supName(p.SupplierId)}</b></td><td>{projName(p.ProjectId) || '—'}</td><td>{ils(p.Total ?? poTotal(p))}</td><td>{fmtDate(p.Expected)}</td><td><span className={'pill ' + stCls(p.Status)}>{p.Status}</span></td></tr>)}</tbody></table>}</div>
      </>}

      {tab === 'מלאי' && <>
        {it && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--b)' }}>
          <b>{it.id ? 'עריכת פריט' : 'פריט חדש'}</b>
          <div className="ff-grid" style={{ marginTop: 8 }}>{I(it, setIt, 'Title', 'שם הפריט')}{I(it, setIt, 'Sku', 'מק״ט')}
            <label className="ff-f"><span>קטגוריה</span><select className="f" value={it.Category} onChange={e => setIt({ ...it, Category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
            {I(it, setIt, 'Qty', 'כמות במלאי', 'number')}{I(it, setIt, 'Unit', 'יחידה')}{I(it, setIt, 'Min', 'מינימום (התראה)', 'number')}{I(it, setIt, 'Cost', 'עלות ליחידה ₪', 'number')}{I(it, setIt, 'Location', 'מיקום')}</div>
          <div className="row" style={{ marginTop: 10, gap: 8 }}><button className="btn" onClick={saveIt}>שמירה</button><button className="btn w" onClick={() => setIt(null)}>ביטול</button>{it.id && <button className="btn r" onClick={async () => { if (await ask('למחוק את הפריט?')) { await remove('stock', it.id); setIt(null); } }}>מחיקה</button>}</div>
        </div>}
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><b>מלאי ({stock.length} פריטים · שווי {ils(stock.reduce((a, s) => a + (+s.Qty || 0) * (+s.Cost || 0), 0))})</b><button className="btn sm" onClick={() => setIt({ Title: '', Sku: '', Category: CATS[0], Qty: 0, Unit: 'יח׳', Min: 0, Cost: 0, Location: '' })}>+ פריט</button></div>
          {!stock.length ? <div className="empty">אין פריטים במלאי. מוסיפים מסננים, חלפים וחומרים מתכלים – והמערכת מתריעה כשהכמות יורדת מתחת למינימום.</div> :
            <table className="t"><thead><tr><th>פריט</th><th>קטגוריה</th><th>מיקום</th><th>עלות</th><th style={{ width: 170 }}>כמות</th></tr></thead>
              <tbody>{stock.map(s => { const lo = (+s.Min || 0) > 0 && (+s.Qty || 0) <= +s.Min; return <tr key={s.id}>
                <td className="click" onClick={() => setIt({ ...s })}><b>{s.Title}</b>{s.Sku ? <span className="muted ltr"> · {s.Sku}</span> : null}</td><td>{s.Category}</td><td>{s.Location || '—'}</td><td>{ils(s.Cost)}</td>
                <td><div className="row" style={{ gap: 6 }}><button className="btn sm w" onClick={() => move(s, -1)}>−</button><b style={{ minWidth: 50, textAlign: 'center', color: lo ? 'var(--r)' : 'inherit' }}>{s.Qty || 0} {s.Unit}</b><button className="btn sm w" onClick={() => move(s, 1)}>+</button></div></td></tr>; })}</tbody></table>}
        </div>
      </>}

      {tab === 'ספקים' && <>
        {sp && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--b)' }}>
          <b>{sp.id ? 'עריכת ספק' : 'ספק חדש'}</b>
          <div className="ff-grid" style={{ marginTop: 8 }}>{I(sp, setSp, 'Title', 'שם הספק')}{I(sp, setSp, 'Contact', 'איש קשר')}{I(sp, setSp, 'Phone', 'טלפון')}{I(sp, setSp, 'Email', 'אימייל')}{I(sp, setSp, 'Supplies', 'מה מספק')}{I(sp, setSp, 'Terms', 'תנאי תשלום')}</div>
          <div className="row" style={{ marginTop: 10, gap: 8 }}><button className="btn" onClick={saveSp}>שמירה</button><button className="btn w" onClick={() => setSp(null)}>ביטול</button>{sp.id && <button className="btn r" onClick={async () => { if (await ask('למחוק את הספק?')) { await remove('suppliers', sp.id); setSp(null); } }}>מחיקה</button>}</div>
        </div>}
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><b>ספקים</b><div className="row" style={{ gap: 6 }}>{missing.length > 0 && <button className="btn sm w" onClick={async () => { for (const k of missing) await add('suppliers', { Contact: '', Phone: '', Email: '', Terms: '', ...k }); toast('נוספו ' + missing.length + ' ספקים. יש להשלים טלפון ואימייל.'); }}>הוספת הספקים הקבועים</button>}<button className="btn sm" onClick={() => setSp({ Title: '', Contact: '', Phone: '', Email: '', Supplies: '', Terms: 'שוטף + 30' })}>+ ספק</button></div></div>
          {!sups.length ? <div className="empty">אין ספקים.</div> :
            <table className="t"><thead><tr><th>ספק</th><th>מה מספק</th><th>איש קשר</th><th>טלפון</th><th>הזמנות</th></tr></thead>
              <tbody>{sups.map(s => <tr key={s.id} className="click" onClick={() => setSp({ ...s })}><td><b>{s.Title}</b></td><td>{s.Supplies || '—'}</td><td>{s.Contact || '—'}</td><td className="ltr">{s.Phone || '—'}</td><td>{pos.filter(p => p.SupplierId === s.id).length}</td></tr>)}</tbody></table>}
        </div>
      </>}
    </>
  );
}

// Printable purchase order (one A4 page, black & white)
export function PoDoc({ id }) {
  const { db } = useStore();
  const po = (db.purchases || []).find(x => x.id === id);
  if (!po) return <div className="card empty">ההזמנה לא נמצאה</div>;
  const s = (db.suppliers || []).find(x => x.id === po.SupplierId) || {};
  const net = poTotal(po);
  return (
    <>
      <div className="top noprint"><a className="btn w" href="#/stock">חזרה לרכש</a><button className="btn" onClick={() => window.print()}>הדפסה / שמירה כ־PDF</button></div>
      <div className="doc">
        <div className="hd">
          <div className="co"><b>פיור־אייר פרוג׳קטס בע״מ</b><div className="ltr" style={{ textAlign: 'right' }}>PURE-AIR PROJECTS LTD</div><div>ח.פ. 517242129</div><div>האילן 12, אור עקיבא</div><div>טל׳ 04-600-1112 · office@pure-air-projects.co.il</div></div>
          <div className="lg"><img src="https://www.pure-air-projects.co.il/logo.png" alt="Pure Air Projects" onError={e => (e.currentTarget.style.display = 'none')} /><div className="ltr">ISO 9001:2015</div></div>
        </div>
        <h2>הזמנת רכש מספר {po.No}</h2>
        <div className="box"><div><b>לכבוד:</b> {s.Title || ''}</div><div><b>תאריך:</b> {fmtDate(po.Date)}</div><div><b>לידי:</b> {s.Contact || ''}</div><div><b>אספקה עד:</b> {fmtDate(po.Expected)}</div></div>
        <table><thead><tr><th style={{ width: 30 }}>#</th><th>פריט</th><th style={{ width: 70 }}>כמות</th><th style={{ width: 90 }}>מחיר ליחידה</th><th style={{ width: 90 }}>סה״כ</th></tr></thead>
          <tbody>{(po.Lines || []).map((l, i) => <tr key={i}><td style={{ textAlign: 'center' }}>{i + 1}</td><td>{l.text}</td><td style={{ textAlign: 'center' }}>{l.qty}</td><td>{ils(l.price)}</td><td>{ils((+l.qty || 0) * (+l.price || 0))}</td></tr>)}</tbody></table>
        <div className="tot"><div>סה״כ לפני מע״מ: {ils(net)}</div><div>מע״מ {VAT * 100}%: {ils(net * VAT)}</div><div><b>סה״כ לתשלום: {ils(net * (1 + VAT))}</b></div></div>
        {po.Notes && <div style={{ marginTop: 10 }}><b>הערות:</b> {po.Notes}</div>}
        <div style={{ marginTop: 10 }}>תנאי תשלום: {s.Terms || 'שוטף + 30'}. נא לציין את מספר ההזמנה בחשבונית ובתעודת המשלוח.</div>
        <div style={{ marginTop: 36 }}>בברכה,<br />פיור־אייר פרוג׳קטס בע״מ<br /><br />חתימה: ____________________</div>
      </div>
    </>
  );
}
