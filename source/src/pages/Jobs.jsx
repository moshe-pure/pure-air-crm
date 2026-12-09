// הזמנות ועבודות + יומן שיבוץ
// A work job (kind 'jobs', Type 'work') links: client → quote / purchase order → date & technician → units to test → field forms → work-completion approval → invoice.
import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { clientName, fmtDate, today, localYmd } from '../lib/util.js';
import { ask } from '../lib/dialog.jsx';

export const TECHS = ['משה נפתליאב', 'ולרי אברמוב', 'גל נסימי', 'שליו אשטימקר'];
export const JOB_STATUSES = ['ממתינה לשיבוץ', 'משובצת', 'בביצוע', 'הושלמה', 'בוטלה'];
const jobCls = s => ({ 'ממתינה לשיבוץ': 'po', 'משובצת': 'pb', 'בביצוע': 'po', 'הושלמה': 'pg', 'בוטלה': 'pn' }[s] || 'pn');
const isWork = j => j.Type === 'work';
const isForm = j => j.Type === 'fieldform';

// Which field form tests which unit
export function formFor(u) {
  const t = `${u.UnitType || ''} ${u.Title || ''}`;
  if (/AC-01/.test(u.Standard || '') || /ניתוח|בידוד|טיפול נמרץ|אשפוז|IVF|התאוששות|ברונכו|אנדוסקו|כוויות|הכנת תרופות|ציטו|חדר חיות|רדיו|נתיחה|הקפאה/.test(t)) return 'AC';
  if (/כפפות|איזולטור/.test(t)) return 'GB';
  if (/אוויר דחוס|חנקן|8573/.test(t + (u.Standard || ''))) return 'CA';
  if (/ביולוג/.test(t)) return '10-01';
  if (/כימי|פחם|שאיבה|יניקה|זרוע/.test(t)) return '11-01';
  if (/למינר/.test(t) && !/חופה/.test(t)) return '09-01';
  if (/חדר|חופה|מילוי|נקי/.test(t)) return '08-01';
  return '';
}

const unitForms = (db, jobId, unitId) => db.jobs.filter(j => isForm(j) && j.JobId === jobId && j.UnitId === unitId);
export function progress(db, job) {
  const units = job.UnitIds || [];
  const done = units.filter(uid => unitForms(db, job.id, uid).some(f => (f.Status || 'טיוטה') !== 'טיוטה')).length;
  return { done, total: units.length };
}

function newJob(db, from = {}) {
  const q = from.QuoteId ? db.quotes.find(x => x.id === from.QuoteId) : null;
  const clientId = from.ClientId || q?.ClientId || '';
  return {
    Type: 'work', Title: q?.Title || 'בדיקות תקופתיות', ClientId: clientId, QuoteId: q?.id || '', PoNumber: q?.PoNumber || '',
    Date: '', Time: '08:00', Tech: '', Tech2: '', Status: 'ממתינה לשיבוץ', Notes: '',
    UnitIds: db.units.filter(u => u.ClientId === clientId).map(u => u.id),
  };
}

export function JobsList() {
  const { db, add, user } = useStore();
  const [tab, setTab] = useState('פתוחות');
  const [mine, setMine] = useState(false);
  const all = db.jobs.filter(isWork);
  const waiting = db.quotes.filter(q => q.Kind !== 'project' && ['הזמנה התקבלה', 'אושרה'].includes(q.Status) && !all.some(j => j.QuoteId === q.id));
  const list = all
    .filter(j => tab === 'הכל' || (tab === 'פתוחות' ? !['הושלמה', 'בוטלה'].includes(j.Status) : j.Status === tab))
    .filter(j => !mine || [j.Tech, j.Tech2].includes(user?.name))
    .sort((a, b) => (a.Date || '9').localeCompare(b.Date || '9'));
  const create = async from => { const n = await add('jobs', newJob(db, from)); location.hash = '#/jobs/' + n.id; };
  return (
    <>
      <div className="top"><h1>הזמנות ועבודות</h1><button className="btn" onClick={() => create({})}>+ עבודה חדשה</button><a className="btn w" href="#/schedule">יומן שיבוץ</a></div>
      {waiting.length > 0 && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--o)' }}>
        <b>הזמנות שהתקבלו וממתינות לפתיחת עבודה ({waiting.length})</b>
        <table className="t"><tbody>{waiting.map(q => <tr key={q.id}><td className="ltr">{q.Number || 'טיוטה'}</td><td>{clientName(db, q.ClientId)}</td><td>{q.Title}</td><td>{q.PoNumber ? <span className="pill pg">הזמנה {q.PoNumber}</span> : <span className="pill po">{q.Status}</span>}</td><td style={{ textAlign: 'left' }}><button className="btn sm" onClick={() => create({ QuoteId: q.id })}>פתח עבודה</button></td></tr>)}</tbody></table>
      </div>}
      <div className="row" style={{ gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <div className="ff-choice">{['פתוחות', ...JOB_STATUSES, 'הכל'].map(t => <button key={t} type="button" className={'sm ' + (tab === t ? 'on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> רק העבודות שלי</label>
      </div>
      <div className="card">
        {list.length ? <table className="t"><thead><tr><th>תאריך</th><th>לקוח</th><th>עבודה</th><th>טכנאי</th><th>התקדמות</th><th>סטטוס</th></tr></thead><tbody>
          {list.map(j => { const p = progress(db, j); return <tr key={j.id} className="click" onClick={() => (location.hash = '#/jobs/' + j.id)}>
            <td className="ltr">{j.Date ? `${fmtDate(j.Date)} ${j.Time || ''}` : '—'}</td><td>{clientName(db, j.ClientId)}</td><td><b>{j.Title}</b></td><td>{[j.Tech, j.Tech2].filter(Boolean).join(', ') || '—'}</td>
            <td>{p.total ? `${p.done}/${p.total} טפסים` : '—'}</td><td><span className={'pill ' + jobCls(j.Status)}>{j.Status}</span></td></tr>; })}
        </tbody></table> : <div className="empty">אין עבודות כאן</div>}
      </div>
    </>
  );
}

export function JobEditor({ id }) {
  const { db, update, remove, toast } = useStore();
  const job = db.jobs.find(j => j.id === id);
  if (!job) return <div className="card empty">העבודה לא נמצאה</div>;
  const set = patch => update('jobs', job.id, patch);
  const client = db.clients.find(c => c.id === job.ClientId);
  const units = db.units.filter(u => u.ClientId === job.ClientId);
  const quotes = db.quotes.filter(q => q.ClientId === job.ClientId);
  const sel = job.UnitIds || [];
  const p = progress(db, job);
  const forms = db.jobs.filter(j => isForm(j) && j.JobId === job.id);
  const wo = forms.find(f => f.FormType === 'WO');
  const wc = forms.find(f => f.FormType === '14-01');
  const toggle = uid => set({ UnitIds: sel.includes(uid) ? sel.filter(x => x !== uid) : [...sel, uid] });
  const schedule = patch => { const n = { ...job, ...patch }; set({ ...patch, Status: n.Status === 'ממתינה לשיבוץ' && n.Date && n.Tech ? 'משובצת' : n.Status }); };
  const open = (form, unitId = '') => (location.hash = `#/reports/new?form=${form}&client=${job.ClientId}&unit=${unitId}&job=${job.id}`);

  return (
    <>
      <div className="top"><h1>{job.Title || 'עבודה'}</h1><span className={'pill ' + jobCls(job.Status)}>{job.Status}</span><span className="sp" />
        <a className="btn w" href="#/jobs">לכל העבודות</a>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))' }}>
        <div className="card">
          <b>פרטי העבודה</b>
          <div className="ff-grid" style={{ marginTop: 10 }}>
            <label className="ff-f"><span>לקוח</span><select className="f" value={job.ClientId} onChange={e => set({ ClientId: e.target.value, UnitIds: db.units.filter(u => u.ClientId === e.target.value).map(u => u.id), QuoteId: '' })}><option value="">בחירת לקוח…</option>{[...db.clients].sort((a, b) => a.Title.localeCompare(b.Title)).map(c => <option key={c.id} value={c.id}>{c.Title}</option>)}</select></label>
            <label className="ff-f"><span>שם העבודה</span><input className="f" value={job.Title || ''} onChange={e => set({ Title: e.target.value })} /></label>
            <label className="ff-f"><span>הצעת מחיר</span><select className="f" value={job.QuoteId || ''} onChange={e => { const q = db.quotes.find(x => x.id === e.target.value); set({ QuoteId: e.target.value, PoNumber: q?.PoNumber || job.PoNumber || '' }); }}><option value="">ללא</option>{quotes.map(q => <option key={q.id} value={q.id}>{q.Number || 'טיוטה'} · {q.Title} · {q.Status}</option>)}</select></label>
            <label className="ff-f"><span>מספר הזמנת רכש</span><input className="f ltr" value={job.PoNumber || ''} onChange={e => set({ PoNumber: e.target.value })} /></label>
            <label className="ff-f"><span>סטטוס</span><select className="f" value={job.Status} onChange={e => set({ Status: e.target.value })}>{JOB_STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
          </div>
          {client && <div className="muted" style={{ marginTop: 10 }}>{[client.Address, client.City].filter(Boolean).join(', ') || 'אין כתובת בכרטיס הלקוח'} · <a href={'#/clients/' + client.id}>כרטיס לקוח</a>{job.QuoteId && <> · <a href={'#/quotes/' + job.QuoteId}>הצעת המחיר והחשבונית</a></>}</div>}
        </div>
        <div className="card">
          <b>שיבוץ</b>
          <div className="ff-grid" style={{ marginTop: 10 }}>
            <label className="ff-f"><span>תאריך</span><input className="f" type="date" value={job.Date || ''} onChange={e => schedule({ Date: e.target.value })} /></label>
            <label className="ff-f"><span>שעה</span><input className="f" type="time" value={job.Time || ''} onChange={e => set({ Time: e.target.value })} /></label>
            <label className="ff-f"><span>טכנאי</span><select className="f" value={job.Tech || ''} onChange={e => schedule({ Tech: e.target.value })}><option value="">בחירה…</option>{TECHS.map(t => <option key={t}>{t}</option>)}</select></label>
            <label className="ff-f"><span>טכנאי נוסף</span><select className="f" value={job.Tech2 || ''} onChange={e => set({ Tech2: e.target.value })}><option value="">אין</option>{TECHS.filter(t => t !== job.Tech).map(t => <option key={t}>{t}</option>)}</select></label>
          </div>
          <label className="ff-f" style={{ marginTop: 10 }}><span>הערות לטכנאי</span><textarea className="f" rows={2} value={job.Notes || ''} onChange={e => set({ Notes: e.target.value })} /></label>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row"><b>יחידות לבדיקה וטפסי שטח</b><span className="sp" />{p.total > 0 && <span className={'pill ' + (p.done === p.total ? 'pg' : 'po')}>{p.done}/{p.total} טפסים הושלמו</span>}</div>
        {!job.ClientId ? <div className="empty">בחרו לקוח</div> : units.length === 0 ? <div className="empty">ללקוח אין יחידות. מוסיפים יחידות בכרטיס הלקוח.</div> :
          <table className="t" style={{ marginTop: 8 }}><thead><tr><th></th><th>יחידה</th><th>מיקום</th><th>טופס</th><th>מצב</th><th></th></tr></thead><tbody>
            {units.map(u => { const fs = unitForms(db, job.id, u.id); const f = fs[0]; const ft = formFor(u); return <tr key={u.id}>
              <td><input type="checkbox" checked={sel.includes(u.id)} onChange={() => toggle(u.id)} /></td>
              <td><b>{u.Title}</b> <span className="muted ltr">{u.Serial}</span></td><td>{[u.Building, u.Room].filter(Boolean).join(' · ') || '—'}</td><td>{ft || '—'}</td>
              <td>{f ? <span className="pill pb">{f.Status || 'טיוטה'}</span> : sel.includes(u.id) ? <span className="pill pn">לא התחיל</span> : '—'}</td>
              <td style={{ textAlign: 'left' }}>{sel.includes(u.id) && (f ? <a className="btn sm w" href={'#/reports/' + f.id}>פתח טופס</a> : ft ? <button className="btn sm" onClick={() => open(ft, u.id)}>מלא טופס</button> : <span className="muted">אין טופס מתאים</span>)}</td>
            </tr>; })}
          </tbody></table>}
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <b>מסמכי העבודה</b>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {wo ? <a className="btn w" href={'#/reports/' + wo.id}>הוראת עבודה ✓</a> : <button className="btn w" disabled={!job.ClientId} onClick={() => open('WO')}>הוראת עבודה</button>}
          {wc ? <a className="btn w" href={'#/reports/' + wc.id}>אישור ביצוע 14-01 ✓</a> : <button className="btn w" disabled={!job.ClientId} onClick={() => open('14-01')}>אישור ביצוע עבודה 14-01</button>}
          {p.total > 0 && p.done === p.total && job.Status !== 'הושלמה' && <button className="btn g" onClick={async () => { await set({ Status: 'הושלמה' }); toast('העבודה סומנה כהושלמה'); }}>סמן שהעבודה הושלמה</button>}
          {job.Status === 'הושלמה' && job.QuoteId && <a className="btn g" href={'#/quotes/' + job.QuoteId}>להפקת חשבונית</a>}
          <span className="sp" />
          <button className="btn r" onClick={async () => { if (await ask('למחוק את העבודה? הטפסים שכבר מולאו יישארו.')) { await remove('jobs', job.id); location.hash = '#/jobs'; } }}>מחיקה</button>
        </div>
      </div>
    </>
  );
}

// Week calendar: technicians × days. Drag a job onto a day/technician to schedule it.
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];
const startOfWeek = d => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() - x.getDay()); return x; };
export function Schedule() {
  const { db, update, add } = useStore();
  const [base, setBase] = useState(() => localYmd(startOfWeek(today())));
  const days = useMemo(() => DAYS.map((n, i) => { const x = new Date(base + 'T00:00:00'); x.setDate(x.getDate() + i); return [n, localYmd(x)]; }), [base]);
  const shift = n => { const x = new Date(base + 'T00:00:00'); x.setDate(x.getDate() + 7 * n); setBase(localYmd(x)); };
  const jobs = db.jobs.filter(isWork).filter(j => j.Status !== 'בוטלה');
  const unscheduled = jobs.filter(j => !j.Date || !j.Tech);
  const cell = (tech, day) => jobs.filter(j => j.Date === day && (j.Tech === tech || j.Tech2 === tech)).sort((a, b) => (a.Time || '').localeCompare(b.Time || ''));
  const drop = async (e, tech, day) => {
    e.preventDefault(); const jid = e.dataTransfer.getData('text/job'); const j = db.jobs.find(x => x.id === jid); if (!j) return;
    await update('jobs', jid, { Date: day, Tech: tech, Status: ['ממתינה לשיבוץ', 'משובצת'].includes(j.Status) ? 'משובצת' : j.Status });
  };
  const Card = ({ j }) => <div className="sch-job" draggable onDragStart={e => e.dataTransfer.setData('text/job', j.id)} onClick={() => (location.hash = '#/jobs/' + j.id)}>
    <b>{clientName(db, j.ClientId)}</b><small>{j.Time ? j.Time + ' · ' : ''}{j.Title}</small></div>;
  const newOn = async (tech, day) => { const n = await add('jobs', { ...newJob(db), Date: day, Tech: tech, Status: 'משובצת', UnitIds: [] }); location.hash = '#/jobs/' + n.id; };
  return (
    <>
      <div className="top"><h1>יומן שיבוץ</h1><span className="sp" />
        <button className="btn w" onClick={() => shift(-1)}>שבוע קודם</button><button className="btn w" onClick={() => setBase(localYmd(startOfWeek(today())))}>השבוע</button><button className="btn w" onClick={() => shift(1)}>שבוע הבא</button>
      </div>
      {unscheduled.length > 0 && <div className="card" style={{ marginBottom: 12 }}><b>לא משובצות – גוררים ליום ולטכנאי</b><div className="sch-pool">{unscheduled.map(j => <Card key={j.id} j={j} />)}</div></div>}
      <div className="card sch-wrap">
        <table className="sch"><thead><tr><th>טכנאי</th>{days.map(([n, d]) => <th key={d} className={d === today() ? 'now' : ''}>{n}<small>{fmtDate(d).slice(0, 5)}</small></th>)}</tr></thead><tbody>
          {TECHS.map(t => <tr key={t}><th>{t}</th>{days.map(([, d]) => <td key={d} className={d === today() ? 'now' : ''} onDragOver={e => e.preventDefault()} onDrop={e => drop(e, t, d)} onDoubleClick={() => newOn(t, d)}>
            {cell(t, d).map(j => <Card key={j.id} j={j} />)}</td>)}</tr>)}
        </tbody></table>
        <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>לחיצה כפולה על משבצת ריקה פותחת עבודה חדשה באותו יום ולאותו טכנאי.</div>
      </div>
    </>
  );
}

// "Today" card for the dashboard
export function TodayJobs() {
  const { db } = useStore();
  const list = db.jobs.filter(j => isWork(j) && j.Date === today() && j.Status !== 'בוטלה').sort((a, b) => (a.Time || '').localeCompare(b.Time || ''));
  return <div className="card"><b>העבודות של היום</b>
    {list.length ? <table className="t"><tbody>{list.map(j => { const p = progress(db, j); return <tr key={j.id} className="click" onClick={() => (location.hash = '#/jobs/' + j.id)}><td className="ltr">{j.Time || ''}</td><td>{clientName(db, j.ClientId)}</td><td>{j.Tech || '—'}</td><td>{p.total ? `${p.done}/${p.total}` : ''}</td><td><span className={'pill ' + jobCls(j.Status)}>{j.Status}</span></td></tr>; })}</tbody></table> : <div className="empty">אין עבודות היום</div>}
  </div>;
}
