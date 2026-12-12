import { useEffect, useState } from 'react';
import { useStore } from './store.jsx';
import { DEMO, resetDemo } from './lib/api.js';
import { signOut } from './lib/auth.js';
import Dashboard from './pages/Dashboard.jsx';
import Clients from './pages/Clients.jsx';
import ClientCard from './pages/ClientCard.jsx';
import Units from './pages/Units.jsx';
import Quotes from './pages/Quotes.jsx';
import QuoteEditor from './pages/QuoteEditor.jsx';
import QuoteDoc from './pages/QuoteDoc.jsx';
import Catalog from './pages/Catalog.jsx';
import Soon from './pages/Soon.jsx';
import { ReportsList, ReportEditor } from './pages/Reports.jsx';
import { JobsList, JobEditor, Schedule } from './pages/Jobs.jsx';
import Instruments from './pages/Instruments.jsx';
import { ProjectsList, ProjectEditor } from './pages/Projects.jsx';
import Quality from './pages/Quality.jsx';
import Stock, { PoDoc } from './pages/Stock.jsx';
import Tenders from './pages/Tenders.jsx';
import Portal from './pages/Portal.jsx';
import { runReminders } from './lib/portal.js';
import { Dialogs } from './lib/dialog.jsx';

const NAV = [
  ['#/', 'לוח בקרה'], ['#/clients', 'לקוחות'], ['#/units', 'יחידות ותוקפים'], ['#/quotes', 'הצעות מחיר'],
  ['#/jobs', 'הזמנות ועבודות'], ['#/schedule', 'יומן שיבוץ'], ['#/reports', 'דוחות בדיקה'], ['#/projects', 'פרויקטים'],
  ['#/stock', 'רכש ומלאי'], ['#/finance', 'כספים וגבייה', 1], ['#/instruments', 'מכשירים וכיולים'], ['#/quality', 'איכות'],
  ['#/portal', 'פורטל לקוח'], ['#/tenders', 'מכרזים'], ['#/ai', 'עוזר חכם', 1], ['#/catalog', 'קטלוג ומחירון'],
];

function useHash() {
  const [h, setH] = useState(location.hash || '#/');
  useEffect(() => { const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

export default function App() {
  const { db, status, error, user, toastMsg, update, add } = useStore();
  const hash = useHash();
  useEffect(() => { if (db && !DEMO) setTimeout(() => runReminders(db, update, add).catch(e => console.warn('reminders', e)), 4000); }, [!!db]);
  if (error) return <div className="loading"><div className="card" style={{ maxWidth: 520 }}><b>שגיאה בחיבור</b><p className="muted">{error}</p><button className="btn" onClick={() => location.reload()}>נסה שוב</button></div></div>;
  if (status || !db) return <div className="loading">{status || 'טוען…'}</div>;

  const [path, query = ''] = hash.slice(1).split('?');
  const parts = path.split('/').filter(Boolean);
  const q = new URLSearchParams(query);
  let page;
  if (!parts.length) page = <Dashboard />;
  else if (parts[0] === 'clients' && parts[1]) page = <ClientCard id={parts[1]} />;
  else if (parts[0] === 'clients') page = <Clients />;
  else if (parts[0] === 'units') page = <Units />;
  else if (parts[0] === 'quotes' && parts[1] === 'new') page = <QuoteEditor key={'new' + q.get('type')} type={q.get('type') || 'service'} clientId={q.get('client')} />;
  else if (parts[0] === 'quotes' && parts[2] === 'print') page = <QuoteDoc id={parts[1]} />;
  else if (parts[0] === 'quotes' && parts[1]) page = <QuoteEditor key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'quotes') page = <Quotes />;
  else if (parts[0] === 'reports' && parts[1] === 'new') page = <ReportEditor key={'new' + query} form={q.get('form')} clientId={q.get('client')} unitId={q.get('unit')} jobId={q.get('job')} />;
  else if (parts[0] === 'jobs' && parts[1]) page = <JobEditor key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'jobs') page = <JobsList />;
  else if (parts[0] === 'schedule') page = <Schedule />;
  else if (parts[0] === 'instruments') page = <Instruments />;
  else if (parts[0] === 'reports' && parts[1]) page = <ReportEditor key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'reports') page = <ReportsList />;
  else if (parts[0] === 'catalog') page = <Catalog />;
  else if (parts[0] === 'projects' && parts[1]) page = <ProjectEditor key={parts[1]} id={parts[1]} />;
  else if (parts[0] === 'projects') page = <ProjectsList />;
  else if (parts[0] === 'quality') page = <Quality />;
  else if (parts[0] === 'stock' && parts[1] === 'po') page = <PoDoc id={parts[2]} />;
  else if (parts[0] === 'stock') page = <Stock />;
  else if (parts[0] === 'tenders') page = <Tenders />;
  else if (parts[0] === 'portal') page = <Portal />;
  else page = <Soon title={(NAV.find(n => n[0] === '#/' + parts[0]) || [, 'בקרוב'])[1]} />;

  const active = '#/' + (parts[0] || '');
  const initials = (user?.name || '?').trim().charAt(0);
  return (
    <div className="layout">
      <aside className="side">
        <div className="logo">PURE-AIR CRM<small>מערכת הניהול של החברה</small></div>
        <nav className="nav">
          {NAV.map(([href, label, soon]) => (
            <a key={href} href={href} className={active === href ? 'on' : ''} title={label}>
              <span className="txt">{label}</span>{soon ? <span className="soon">בקרוב</span> : null}
            </a>
          ))}
        </nav>
      </aside>
      <main className="main">
        <div className="top noprint">
          {DEMO && <span className="pill po">מצב הדגמה — הנתונים נשמרים רק בדפדפן הזה <button className="btn sm w" style={{ marginInlineStart: 8 }} onClick={resetDemo}>איפוס</button></span>}
          <div className="user"><span>{user?.name}</span><span className="av">{initials}</span>{!DEMO && <button className="btn sm w" onClick={signOut}>יציאה</button>}</div>
        </div>
        {page}
      </main>
      {toastMsg && <div className="toast">{toastMsg}</div>}
      <Dialogs />
    </div>
  );
}
