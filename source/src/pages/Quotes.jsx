import { useState } from 'react';
import { useStore } from '../store.jsx';
import { clientName, fmtDate, statusCls } from '../lib/util.js';
import { totals, ils, QUOTE_STATUSES } from '../lib/stencils.js';

export default function Quotes() {
  const { db } = useStore();
  const [st, setSt] = useState('');
  const list = [...db.quotes].filter(q => !st || (q.Status || 'טיוטה') === st).sort((a, b) => (b.Number || '').localeCompare(a.Number || ''));
  return (
    <>
      <div className="top"><h1>הצעות מחיר</h1>
        <select className="f" style={{ maxWidth: 200 }} value={st} onChange={e => setSt(e.target.value)}><option value="">כל הסטטוסים</option>{QUOTE_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <a className="btn" href="#/quotes/new?type=service">+ הצעה לבדיקות</a><a className="btn w" href="#/quotes/new?type=project">+ הצעה לפרויקט הקמה</a>
      </div>
      <div className="card">
        {list.length ? <table className="t"><thead><tr><th>מספר</th><th>תאריך</th><th>לקוח</th><th>נושא</th><th>סוג</th><th>לפני מע״מ</th><th>Hyp</th><th>סטטוס</th></tr></thead><tbody>
          {list.map(q => <tr key={q.id} className="click" onClick={() => (location.hash = '#/quotes/' + q.id)}>
            <td className="ltr"><b>{q.Number || '—'}</b></td><td className="ltr">{fmtDate(q.QuoteDate)}</td><td>{clientName(db, q.ClientId)}</td><td>{q.Title}</td>
            <td>{q.Kind === 'project' ? 'פרויקט הקמה' : 'בדיקות'}</td><td>{ils(totals(q.Lines || [], q.Discount).net || q.Amount)}</td>
            <td>{q.HypInvoice ? <span className="pill pg">חשבונית {q.HypInvoice}</span> : q.HypQuote ? <span className="pill pb">נשמרה</span> : '—'}</td>
            <td><span className={'pill ' + statusCls(q.Status || 'טיוטה')}>{q.Status || 'טיוטה'}</span></td></tr>)}
        </tbody></table> : <div className="empty">עוד אין הצעות מחיר. התחילו מהכפתורים למעלה.</div>}
      </div>
    </>
  );
}
