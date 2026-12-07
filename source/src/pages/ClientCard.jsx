import { ask, tell, askText } from '../lib/dialog.jsx';
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { validity, fmtDate, statusCls } from '../lib/util.js';
import { totals, ils } from '../lib/stencils.js';

const UNIT_FIELDS = [['Title', 'שם היחידה'], ['UnitType', 'סוג'], ['Building', 'בניין'], ['Room', 'חדר'], ['Serial', 'מספר סידורי'], ['Standard', 'תקן'], ['LastTest', 'בדיקה אחרונה', 'date'], ['ValidUntil', 'בתוקף עד', 'date']];

export default function ClientCard({ id }) {
  const { db, update, add, remove, toast } = useStore();
  const c = db.clients.find(x => x.id === id);
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(c || {});
  const [unit, setUnit] = useState(null);
  if (!c) return <div className="card empty">הלקוח לא נמצא</div>;
  const units = db.units.filter(u => u.ClientId === id);
  const contacts = db.contacts.filter(p => p.ClientId === id);
  const quotes = db.quotes.filter(q => q.ClientId === id);
  const saveClient = async () => { await update('clients', id, f); setEdit(false); toast('נשמר'); };
  const saveUnit = async e => { e.preventDefault(); if (unit.id) await update('units', unit.id, unit); else await add('units', { ...unit, ClientId: id }); setUnit(null); toast('היחידה נשמרה'); };
  return (
    <>
      <div className="top"><h1>{c.Title}</h1><a className="btn" href={`#/quotes/new?type=service&client=${id}`}>+ הצעת מחיר</a><a className="btn w" href={`#/quotes/new?type=project&client=${id}`}>+ הצעה לפרויקט</a></div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(260px,1fr) 2.4fr', alignItems: 'start' }}>
        <div className="card">
          {edit ? (
            <>
              {[['Title', 'שם'], ['Crn', 'ח.פ.'], ['Address', 'כתובת'], ['City', 'עיר'], ['Phone', 'טלפון'], ['Email', 'אימייל לחשבוניות'], ['Notes', 'הערות']].map(([k, l]) => <div key={k} style={{ marginBottom: 8 }}><div className="lbl">{l}</div><input className="f" value={f[k] || ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>)}
              <div className="row"><button className="btn" onClick={saveClient}>שמירה</button><button className="btn w" onClick={() => setEdit(false)}>ביטול</button></div>
            </>
          ) : (
            <>
              {[['ח.פ.', c.Crn], ['כתובת', [c.Address, c.City].filter(Boolean).join(', ')], ['טלפון', c.Phone], ['אימייל לחשבוניות', c.Email], ['הערות', c.Notes]].map(([l, v]) => <div key={l} style={{ marginBottom: 10 }}><div className="k">{l}</div><div>{v || '—'}</div></div>)}
              <div className="k">אנשי קשר</div>
              {contacts.length ? contacts.map(p => <div key={p.id}>{p.Title} <span className="muted">· {p.Role}</span></div>) : <div>—</div>}
              <button className="btn sm w" style={{ marginTop: 12 }} onClick={() => { setF(c); setEdit(true); }}>עריכת פרטים</button>
            </>
          )}
        </div>
        <div className="grid">
          <div className="card">
            <div className="row"><b>יחידות ({units.length})</b><span className="sp" /><button className="btn sm" onClick={() => setUnit({ Title: '', UnitType: '', Standard: '' })}>+ יחידה</button></div>
            {unit && (
              <form onSubmit={saveUnit} style={{ margin: '12px 0', padding: 12, background: '#f6f9fd', borderRadius: 10 }}>
                <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
                  {UNIT_FIELDS.map(([k, l, t]) => <div key={k}><div className="lbl">{l}</div><input className="f" type={t || 'text'} value={unit[k] || ''} onChange={e => setUnit({ ...unit, [k]: e.target.value })} /></div>)}
                </div>
                <div className="row" style={{ marginTop: 10 }}><button className="btn sm">שמירה</button><button type="button" className="btn sm w" onClick={() => setUnit(null)}>ביטול</button>{unit.id && <button type="button" className="btn sm r" onClick={async () => { if (await ask('למחוק את היחידה?')) { await remove('units', unit.id); setUnit(null); } }}>מחיקה</button>}</div>
              </form>
            )}
            {units.length ? <table className="t"><thead><tr><th>יחידה</th><th>מיקום</th><th>תקן</th><th>בתוקף עד</th><th>מצב</th></tr></thead><tbody>
              {units.map(u => { const v = validity(u); return <tr key={u.id} className="click" onClick={() => setUnit(u)}><td><b>{u.Title}</b><div className="muted ltr" style={{ fontSize: 13, textAlign: 'right' }}>{u.Serial}</div></td><td>{[u.Building, u.Room].filter(Boolean).join(' · ') || '—'}</td><td>{u.Standard || '—'}</td><td className="ltr">{fmtDate(u.ValidUntil)}</td><td><span className={'pill ' + v.cls}>{v.label}</span></td></tr>; })}
            </tbody></table> : <div className="empty">אין יחידות</div>}
          </div>
          <div className="card"><b>הצעות מחיר ({quotes.length})</b>
            {quotes.length ? <table className="t"><tbody>{quotes.map(q => <tr key={q.id} className="click" onClick={() => (location.hash = '#/quotes/' + q.id)}><td className="ltr">{q.Number || '—'}</td><td>{q.Title}</td><td>{ils(totals(q.Lines || [], q.Discount).net || q.Amount)}</td><td><span className={'pill ' + statusCls(q.Status || 'טיוטה')}>{q.Status || 'טיוטה'}</span></td></tr>)}</tbody></table> : <div className="empty">אין הצעות</div>}
          </div>
        </div>
      </div>
    </>
  );
}
