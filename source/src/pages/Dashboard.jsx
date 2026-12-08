import { useStore } from '../store.jsx';
import { validity, daysTo, clientName, fmtDate, statusCls } from '../lib/util.js';
import { totals, ils } from '../lib/stencils.js';
import { TodayJobs } from './Jobs.jsx';

export default function Dashboard() {
  const { db } = useStore();
  const open = db.quotes.filter(q => ['טיוטה', 'נשלחה'].includes(q.Status || 'טיוטה'));
  const openSum = open.reduce((a, q) => a + (Number(q.Amount) || 0), 0);
  const approved = db.quotes.filter(q => ['אושרה', 'הזמנה התקבלה', 'בביצוע', 'הושלמה'].includes(q.Status));
  const expiring = db.units.filter(u => { const n = daysTo(u.ValidUntil); return n !== null && n <= 60; }).sort((a, b) => (a.ValidUntil || '').localeCompare(b.ValidUntil || ''));
  const calib = db.instruments.filter(i => { const n = daysTo(i.CalibUntil); return n !== null && n <= 60; });
  const recent = [...db.quotes].sort((a, b) => (b.QuoteDate || '').localeCompare(a.QuoteDate || '')).slice(0, 6);
  const K = [
    ['הצעות מחיר פתוחות', open.length, ils(openSum) + ' בהמתנה', 'pb'],
    ['הצעות שאושרו', approved.length, 'ממתינות לביצוע או לחשבונית', 'pg'],
    ['תוקפים שפגים ב־60 יום', expiring.length, 'כולל יחידות שכבר פגו', expiring.length ? 'pr' : 'pg'],
    ['כיולים שפגים ב־60 יום', calib.length, 'מכשירי מדידה', calib.length ? 'po' : 'pg'],
  ];
  return (
    <>
      <div className="top"><h1>לוח בקרה</h1><a className="btn" href="#/quotes/new?type=service">+ הצעת מחיר לבדיקות</a><a className="btn w" href="#/quotes/new?type=project">+ הצעה לפרויקט הקמה</a></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        {K.map(k => <div className="card" key={k[0]}><div className="k">{k[0]}</div><div className="v">{k[1]}</div><span className={'pill ' + k[3]}>{k[2]}</span></div>)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(380px,1fr))', marginTop: 14 }}>
        <TodayJobs />
        <div className="card"><b>תוקפים קרובים</b>
          {expiring.length ? <table className="t"><tbody>{expiring.slice(0, 8).map(u => { const v = validity(u); return <tr key={u.id} className="click" onClick={() => (location.hash = '#/clients/' + u.ClientId)}><td>{clientName(db, u.ClientId)}</td><td>{u.Title}</td><td className="ltr">{fmtDate(u.ValidUntil)}</td><td><span className={'pill ' + v.cls}>{v.label}</span></td></tr>; })}</tbody></table> : <div className="empty">אין תוקפים קרובים</div>}
        </div>
        <div className="card"><b>הצעות מחיר אחרונות</b>
          {recent.length ? <table className="t"><tbody>{recent.map(q => <tr key={q.id} className="click" onClick={() => (location.hash = '#/quotes/' + q.id)}><td className="ltr">{q.Number || '—'}</td><td>{clientName(db, q.ClientId)}</td><td>{ils(totals(q.Lines || [], q.Discount).net || q.Amount)}</td><td><span className={'pill ' + statusCls(q.Status || 'טיוטה')}>{q.Status || 'טיוטה'}</span></td></tr>)}</tbody></table> : <div className="empty">עוד אין הצעות מחיר</div>}
        </div>
      </div>
    </>
  );
}
