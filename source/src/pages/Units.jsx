import { useState } from 'react';
import { useStore } from '../store.jsx';
import { validity, fmtDate, clientName, daysTo, today } from '../lib/util.js';
import { getStencils } from './QuoteEditor.jsx';

// Which quote stencil renews which unit
const stencilFor = u => { const t = `${u.UnitType || ''} ${u.Title || ''}`; return /ביולוג/.test(t) ? 'BSC-01' : /כימי|פחם|שאיבה|יניקה|זרוע/.test(t) ? 'FH-01' : /למינר/.test(t) ? 'LAF-01' : ''; };
const due = u => { const n = daysTo(u.ValidUntil); return u.Result === 'לא תקין' || (n !== null && n <= 60); };

export default function Units() {
  const { db, add, update, toast } = useStore();
  const [flt, setFlt] = useState('all');
  const rows = db.units
    .map(u => ({ u, v: validity(u) }))
    .filter(({ v }) => flt === 'all' || (flt === 'bad' ? v.cls !== 'pg' : v.cls === 'pg'))
    .sort((a, b) => (a.u.ValidUntil || '9').localeCompare(b.u.ValidUntil || '9'));

  // Renewals: units due within 60 days (or expired), grouped by client
  const groups = {};
  db.units.filter(due).forEach(u => { (groups[u.ClientId] = groups[u.ClientId] || []).push(u); });
  const openQuote = u => u.RenewQuoteId && db.quotes.some(q => q.id === u.RenewQuoteId && !['נדחתה'].includes(q.Status));

  const renew = async (clientId, units) => {
    const st = getStencils(db); const by = sku => st.find(s => s.sku === sku);
    const lines = []; const skipped = [];
    const take = units.filter(u => !openQuote(u));
    ['BSC-01', 'FH-01', 'LAF-01'].forEach(sku => {
      const list = take.filter(u => stencilFor(u) === sku); const s = by(sku); if (!list.length || !s) return;
      if (s.serial) list.forEach(u => lines.push({ sku, title: s.title, details: s.details, unit: s.unit, qty: 1, price: s.price, cost: 0, serial: u.Serial || '' }));
      else lines.push({ sku, title: s.title, details: s.details, unit: s.unit, qty: list.length, price: s.price, cost: 0 });
    });
    take.filter(u => !stencilFor(u)).forEach(u => skipped.push(u.Title));
    if (!lines.length) { toast('אין יחידות שמתאימות לשטנץ – צריך להוסיף שורות ידנית'); return; }
    const trv = by('TRV-01'); if (trv) lines.push({ sku: 'TRV-01', title: trv.title, details: trv.details, unit: trv.unit, qty: 1, price: trv.price, cost: 0 });
    const n = await add('quotes', { Kind: 'service', ClientId: clientId, Title: 'חידוש בדיקות תקופתיות', QuoteDate: today(), Status: 'טיוטה', Discount: 0, Lines: lines, Notes: ['המחירים אינם כוללים מע״מ.', 'תוקף ההצעה: 30 יום.'], Amount: 0 });
    for (const u of take.filter(stencilFor)) await update('units', u.id, { RenewQuoteId: n.id });
    if (skipped.length) toast('נוספו שורות לכל היחידות. חסר שטנץ ל: ' + skipped.join(', '));
    location.hash = '#/quotes/' + n.id;
  };

  return (
    <>
      <div className="top"><h1>יחידות ותוקפים</h1>
        <select className="f" style={{ maxWidth: 220 }} value={flt} onChange={e => setFlt(e.target.value)}><option value="all">הכל</option><option value="bad">דורש טיפול</option><option value="ok">בתוקף</option></select>
      </div>
      {Object.keys(groups).length > 0 && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--o)' }}>
        <b>חידושים – לקוחות עם תוקפים שפגים ב־60 הימים הקרובים</b>
        <table className="t" style={{ marginTop: 6 }}><tbody>
          {Object.entries(groups).map(([cid, us]) => { const quoted = us.filter(openQuote); return <tr key={cid}>
            <td><b>{clientName(db, cid)}</b></td>
            <td>{us.map(u => <span key={u.id} className={'pill ' + validity(u).cls} style={{ marginInlineEnd: 4 }}>{u.Title} · {fmtDate(u.ValidUntil)}</span>)}</td>
            <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{quoted.length === us.length ? <a className="btn sm w" href={'#/quotes/' + us[0].RenewQuoteId}>הצעה נשלחה ✓</a> : <button className="btn sm" onClick={() => renew(cid, us)}>הצעת מחיר לחידוש</button>}</td>
          </tr>; })}
        </tbody></table>
      </div>}
      <div className="card">
        {rows.length ? <table className="t"><thead><tr><th>לקוח</th><th>יחידה</th><th>מיקום</th><th>תקן</th><th>בתוקף עד</th><th>מצב</th></tr></thead><tbody>
          {rows.map(({ u, v }) => <tr key={u.id} className="click" onClick={() => (location.hash = '#/clients/' + u.ClientId)}><td>{clientName(db, u.ClientId)}</td><td><b>{u.Title}</b></td><td>{[u.Building, u.Room].filter(Boolean).join(' · ') || '—'}</td><td>{u.Standard || '—'}</td><td className="ltr">{fmtDate(u.ValidUntil)}</td><td><span className={'pill ' + v.cls}>{v.label}</span></td></tr>)}
        </tbody></table> : <div className="empty">אין יחידות</div>}
      </div>
    </>
  );
}
