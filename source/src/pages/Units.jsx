import { useState } from 'react';
import { useStore } from '../store.jsx';
import { validity, fmtDate, clientName } from '../lib/util.js';

export default function Units() {
  const { db } = useStore();
  const [flt, setFlt] = useState('all');
  const rows = db.units
    .map(u => ({ u, v: validity(u) }))
    .filter(({ v }) => flt === 'all' || (flt === 'bad' ? v.cls !== 'pg' : v.cls === 'pg'))
    .sort((a, b) => (a.u.ValidUntil || '9').localeCompare(b.u.ValidUntil || '9'));
  return (
    <>
      <div className="top"><h1>יחידות ותוקפים</h1>
        <select className="f" style={{ maxWidth: 220 }} value={flt} onChange={e => setFlt(e.target.value)}><option value="all">הכל</option><option value="bad">דורש טיפול</option><option value="ok">בתוקף</option></select>
      </div>
      <div className="card">
        {rows.length ? <table className="t"><thead><tr><th>לקוח</th><th>יחידה</th><th>מיקום</th><th>תקן</th><th>בתוקף עד</th><th>מצב</th></tr></thead><tbody>
          {rows.map(({ u, v }) => <tr key={u.id} className="click" onClick={() => (location.hash = '#/clients/' + u.ClientId)}><td>{clientName(db, u.ClientId)}</td><td><b>{u.Title}</b></td><td>{[u.Building, u.Room].filter(Boolean).join(' · ') || '—'}</td><td>{u.Standard || '—'}</td><td className="ltr">{fmtDate(u.ValidUntil)}</td><td><span className={'pill ' + v.cls}>{v.label}</span></td></tr>)}
        </tbody></table> : <div className="empty">אין יחידות</div>}
      </div>
    </>
  );
}
