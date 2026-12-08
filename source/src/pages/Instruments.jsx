// מכשירים וכיולים
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { daysTo, fmtDate } from '../lib/util.js';
import { ask } from '../lib/dialog.jsx';

const cal = i => { const n = daysTo(i.CalibUntil); return n === null ? ['אין תאריך כיול', 'po'] : n <= 0 ? ['כיול פג', 'pr'] : n <= 60 ? [`פג בעוד ${n} ימים`, 'po'] : ['בתוקף', 'pg']; };
// Company instruments as they appear in the reports (calibration dates are entered from the certificates)
const COMPANY = [
  { Title: 'מד מהירות זרימת אוויר', Maker: 'KIMO', Serial: '1D260703873' },
  { Title: 'פוטומטר', Maker: 'ATI', Serial: '26227', CalibUntil: '2027-05-04' },
  { Title: 'מונה חלקיקים', Maker: 'TSI', Serial: '95101643006' },
  { Title: 'מונה חלקיקים', Maker: 'TSI', Serial: '93501634002' },
  { Title: 'מונה חלקיקים', Maker: 'TSI', Serial: '95002227001' },
  { Title: 'מד אוויר דחוס', Maker: 'SUTO', Serial: '' , Model: 'S600' },
  { Title: 'אמפולות עשן', Maker: 'DRÄGER', Serial: 'N/A' },
];
const EMPTY = { Title: '', Maker: '', Model: '', Serial: '', CalibUntil: '', CertNo: '', Notes: '' };

export default function Instruments() {
  const { db, add, update, remove, toast } = useStore();
  const [edit, setEdit] = useState(null); // id or 'new'
  const [f, setF] = useState(EMPTY);
  const list = [...db.instruments].sort((a, b) => (a.CalibUntil || '0').localeCompare(b.CalibUntil || '0'));
  const has = c => db.instruments.some(i => c.Serial ? (i.Serial || '') === c.Serial : `${i.Title} ${i.Maker} ${i.Model}`.includes(c.Model || c.Maker));
  const missing = COMPANY.filter(c => !has(c));
  const start = i => { setEdit(i ? i.id : 'new'); setF(i ? { ...EMPTY, ...i } : EMPTY); };
  const save = async () => {
    if (!f.Title) { toast('חסר סוג מכשיר'); return; }
    const { id, ...rec } = f;
    if (edit === 'new') await add('instruments', rec); else await update('instruments', edit, rec);
    setEdit(null); toast('נשמר');
  };
  const addCompany = async () => { for (const c of missing) await add('instruments', { ...EMPTY, ...c }); toast(`נוספו ${missing.length} מכשירים. יש להשלים תאריכי כיול מהתעודות.`); };
  const F = (k, l, type = 'text') => <label className="ff-f"><span>{l}</span><input className="f" type={type} value={f[k] || ''} onChange={e => setF(p => ({ ...p, [k]: e.target.value }))} /></label>;
  return (
    <>
      <div className="top"><h1>מכשירים וכיולים</h1><button className="btn" onClick={() => start(null)}>+ מכשיר</button>{missing.length > 0 && <button className="btn w" onClick={addCompany}>הוספת מכשירי החברה ({missing.length})</button>}</div>
      {edit && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--b)' }}>
        <b>{edit === 'new' ? 'מכשיר חדש' : 'עריכת מכשיר'}</b>
        <div className="ff-grid" style={{ marginTop: 10 }}>{F('Title', 'סוג המכשיר')}{F('Maker', 'תוצרת')}{F('Model', 'דגם')}{F('Serial', "מס' מכשיר")}{F('CalibUntil', 'כיול בתוקף עד', 'date')}{F('CertNo', "מס' תעודת כיול")}{F('Notes', 'הערות')}</div>
        <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn g" onClick={save}>שמירה</button><button className="btn w" onClick={() => setEdit(null)}>ביטול</button>
          {edit !== 'new' && <><span className="sp" /><button className="btn r" onClick={async () => { if (await ask('למחוק את המכשיר?')) { await remove('instruments', edit); setEdit(null); } }}>מחיקה</button></>}</div>
      </div>}
      <div className="card">
        {list.length ? <table className="t"><thead><tr><th>מכשיר</th><th>תוצרת</th><th>מס' מכשיר</th><th>כיול בתוקף עד</th><th>תעודה</th><th>מצב</th></tr></thead><tbody>
          {list.map(i => { const [l, c] = cal(i); return <tr key={i.id} className="click" onClick={() => start(i)}><td><b>{i.Title}</b>{i.Model ? ' · ' + i.Model : ''}</td><td>{i.Maker || '—'}</td><td className="ltr">{i.Serial || '—'}</td><td className="ltr">{fmtDate(i.CalibUntil)}</td><td className="ltr">{i.CertNo || '—'}</td><td><span className={'pill ' + c}>{l}</span></td></tr>; })}
        </tbody></table> : <div className="empty">עוד אין מכשירים</div>}
      </div>
    </>
  );
}
