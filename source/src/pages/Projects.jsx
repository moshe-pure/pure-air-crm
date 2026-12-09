// פרויקטים — הקמת חדרים נקיים: מהצעה שאושרה ועד מסירה.
// שלבים עם משימות, תקציב מול ביצוע לפי פרקי ההצעה, הוצאות בפועל ובדיקות מסירה.
import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store.jsx';
import { ask } from '../lib/dialog.jsx';
import { clientName, fmtDate, today, daysTo } from '../lib/util.js';
import { totals, ils } from '../lib/stencils.js';
import { CHAPTERS } from '../lib/catalog.js';
import { TECHS } from './Jobs.jsx';

export const P_STATUSES = ['תכנון', 'רכש', 'ביצוע', 'בדיקות ומסירה', 'הושלם'];
const STAGES = [
  ['תכנון', ['מדידות וסקר באתר', 'תכנון ושרטוטים', 'אישור התכנון על ידי הלקוח', 'לוח זמנים מאושר']],
  ['רכש', ['הזמנת יחידת טיפול באוויר (יט"א)', 'הזמנת FFU ומסננים', 'הזמנת קירות, תקרה ורצפה', 'הזמנת בקרה, דלתות ותאי העברה', 'אישור מועדי אספקה']],
  ['ביצוע', ['הכנת האתר ופירוק', 'קירות ותקרה', 'רצפת PVC', 'יט"א ותעלות', 'FFU ומסננים', 'חשמל, תאורה ובקרה', 'ניקיון סופי']],
  ['בדיקות ומסירה', ['בדיקת שלמות מסננים (HEPA)', 'הפרשי לחצים, ספיקות ומהירויות', 'ספירת חלקיקים', 'דוח בדיקה והסמכה', 'מסירה ללקוח וחתימה']],
];
export const newStages = () => STAGES.map(([name, items]) => ({ name, items: items.map(text => ({ text, done: false, owner: '', date: '' })) }));
const progress = p => { const all = (p.Stages || []).flatMap(s => s.items); return all.length ? Math.round((all.filter(i => i.done).length / all.length) * 100) : 0; };
const spent = p => (p.Expenses || []).reduce((a, e) => a + (+e.amount || 0), 0);
const budget = (db, p) => { const q = db.quotes.find(x => x.id === p.QuoteId); return q ? totals(q.Lines || [], 0).cost : 0; };
const Bar = ({ v, warn }) => <div style={{ background: '#e8eef6', borderRadius: 6, height: 8, overflow: 'hidden' }}><div style={{ width: Math.min(100, v) + '%', height: '100%', background: warn ? 'var(--r)' : 'var(--g)' }} /></div>;

export function ProjectsList() {
  const { db, add } = useStore();
  const projects = db.projects || [];
  const waiting = db.quotes.filter(q => q.Kind === 'project' && ['הזמנה התקבלה', 'אושרה'].includes(q.Status) && !projects.some(p => p.QuoteId === q.id));
  const open = async q => {
    const n = await add('projects', { QuoteId: q?.id || '', ClientId: q?.ClientId || '', Title: q?.Title || 'הקמת חדר נקי', Site: q?.Site || '', Status: 'תכנון', StartDate: today(), DueDate: '', Manager: '', Stages: newStages(), Expenses: [], Notes: '' });
    location.hash = '#/projects/' + n.id;
  };
  const [tab, setTab] = useState('פעילים');
  const list = projects.filter(p => tab === 'הכל' || (tab === 'פעילים' ? p.Status !== 'הושלם' : p.Status === 'הושלם'));
  return (
    <>
      <div className="top"><h1>פרויקטים</h1><button className="btn" onClick={() => open(null)}>+ פרויקט חדש</button><a className="btn w" href="#/quotes/new?type=project">+ הצעה לפרויקט</a></div>
      {waiting.length > 0 && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--o)' }}>
        <b>הצעות לפרויקט שאושרו וממתינות לפתיחה ({waiting.length})</b>
        <table className="t"><tbody>{waiting.map(q => <tr key={q.id}><td className="ltr">{q.Number || '—'}</td><td>{clientName(db, q.ClientId)}</td><td>{q.Title}</td><td>{ils(totals(q.Lines || [], q.Discount).net)}</td><td style={{ textAlign: 'left' }}><button className="btn sm" onClick={() => open(q)}>פתח פרויקט</button></td></tr>)}</tbody></table>
      </div>}
      <div className="ff-choice" style={{ marginBottom: 10 }}>{['פעילים', 'הושלם', 'הכל'].map(t => <button key={t} type="button" className={'sm ' + (tab === t ? 'on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>
      {!list.length ? <div className="card empty">אין פרויקטים {tab === 'פעילים' ? 'פעילים' : ''}. פרויקט נפתח מהצעה לפרויקט שאושרה, או בכפתור "פרויקט חדש".</div> :
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 12 }}>
          {list.map(p => { const pr = progress(p), b = budget(db, p), s = spent(p), late = p.DueDate && p.Status !== 'הושלם' && daysTo(p.DueDate) < 0;
            return <a key={p.id} className="card" href={'#/projects/' + p.id} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 17 }}>{p.Title}</b><span className={'pill ' + (p.Status === 'הושלם' ? 'pg' : late ? 'pr' : 'pb')}>{late ? 'באיחור' : p.Status}</span></div>
              <div className="muted" style={{ margin: '4px 0 10px' }}>{clientName(db, p.ClientId)}{p.Site ? ' · ' + p.Site : ''}</div>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 13 }}><span>התקדמות</span><b>{pr}%</b></div><Bar v={pr} />
              {b > 0 && <><div className="row" style={{ justifyContent: 'space-between', fontSize: 13, marginTop: 8 }}><span>הוצאות מול תקציב עלות</span><b>{ils(s)} / {ils(b)}</b></div><Bar v={(s / b) * 100} warn={s > b} /></>}
              <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>יעד מסירה: {fmtDate(p.DueDate)}{p.Manager ? ' · מנהל: ' + p.Manager : ''}</div>
            </a>; })}
        </div>}
    </>
  );
}

export function ProjectEditor({ id }) {
  const { db, update, remove, add, toast } = useStore();
  const saved = (db.projects || []).find(x => x.id === id);
  const [p, setP] = useState(saved || null);
  const pending = useRef({}), timer = useRef(null);
  const flush = () => { clearTimeout(timer.current); const f = pending.current; pending.current = {}; if (Object.keys(f).length) update('projects', id, f); };
  useEffect(() => flush, []); // eslint-disable-line
  const [exp, setExp] = useState({ date: today(), supplier: '', chapter: CHAPTERS[0], desc: '', amount: '' });
  if (!p) return <div className="card empty">הפרויקט לא נמצא. <a href="#/projects">לרשימת הפרויקטים</a></div>;
  // local first, saved to the server half a second after the last change (one request, not one per keystroke)
  const set = f => { setP(x => ({ ...x, ...f })); pending.current = { ...pending.current, ...f }; clearTimeout(timer.current); timer.current = setTimeout(flush, 600); };
  const q = db.quotes.find(x => x.id === p.QuoteId);
  const lines = q?.Lines || [];
  const plan = ch => lines.filter(l => (l.chapter || 'ללא פרק') === ch).reduce((a, l) => a + (+l.cost || 0) * (+l.qty || 0), 0);
  const act = ch => (p.Expenses || []).filter(e => e.chapter === ch).reduce((a, e) => a + (+e.amount || 0), 0);
  const chapters = [...new Set([...CHAPTERS.filter(c => plan(c) || act(c)), ...(p.Expenses || []).map(e => e.chapter)])];
  const B = budget(db, p), S = spent(p), sale = q ? totals(lines, q.Discount).net : 0;
  const setItem = (si, ii, patch) => set({ Stages: p.Stages.map((s, a) => (a !== si ? s : { ...s, items: s.items.map((it, b) => (b === ii ? { ...it, ...patch } : it)) })) });
  const addItem = si => set({ Stages: p.Stages.map((s, a) => (a !== si ? s : { ...s, items: [...s.items, { text: 'משימה חדשה', done: false, owner: '', date: '' }] })) });
  const delItem = (si, ii) => set({ Stages: p.Stages.map((s, a) => (a !== si ? s : { ...s, items: s.items.filter((_, b) => b !== ii) })) });
  const addExp = e => { e.preventDefault(); if (!(+exp.amount)) { toast('יש להזין סכום'); return; } set({ Expenses: [...(p.Expenses || []), { ...exp, amount: +exp.amount }] }); setExp({ ...exp, supplier: '', desc: '', amount: '' }); };
  const handover = async () => {
    const n = await add('jobs', { Type: 'work', Title: 'בדיקות מסירה – ' + p.Title, ClientId: p.ClientId, QuoteId: '', ProjectId: p.id, PoNumber: q?.PoNumber || '', Date: '', Time: '08:00', Tech: '', Tech2: '', Status: 'ממתינה לשיבוץ', Notes: 'בדיקות מסירה של פרויקט הקמה', UnitIds: db.units.filter(u => u.ClientId === p.ClientId).map(u => u.id) });
    location.hash = '#/jobs/' + n.id;
  };
  const job = db.jobs.find(j => j.ProjectId === p.id);
  const si = P_STATUSES.indexOf(p.Status);
  const F = (k, l, type = 'text') => <div><div className="lbl">{l}</div><input className="f" type={type} value={p[k] || ''} onChange={e => set({ [k]: e.target.value })} /></div>;

  return (
    <>
      <div className="top"><h1>{p.Title}</h1><span className="pill pb">{p.Status}</span><span className="sp" /><a className="btn w" href="#/projects" onClick={flush}>← לכל הפרויקטים</a></div>
      <div className="pipe">{P_STATUSES.map((s, i) => <span key={s} className={i < si ? 'done' : i === si ? 'cur' : ''} style={{ cursor: 'pointer' }} onClick={() => set({ Status: s })}>{i < si ? '✓ ' : ''}{s}</span>)}</div>
      <div className="grid pgrid" style={{ gap: 12, alignItems: 'start' }}>
        <div>
          {p.Stages.map((s, a) => { const d = s.items.filter(i => i.done).length;
            return <div key={s.name} className="card" style={{ marginBottom: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 16 }}>{a + 1}. {s.name}</b><span className="muted">{d}/{s.items.length}</span></div>
              <table className="t" style={{ marginTop: 6 }}><thead><tr><th style={{ width: 34 }}>✓</th><th>משימה</th><th style={{ width: 140 }}>אחראי</th><th style={{ width: 140 }}>תאריך יעד</th><th style={{ width: 30 }} /></tr></thead>
                <tbody>{s.items.map((it, b) => <tr key={b} style={it.done ? { opacity: 0.6 } : null}>
                  <td><input type="checkbox" checked={it.done} onChange={e => setItem(a, b, { done: e.target.checked })} style={{ width: 20, height: 20 }} /></td>
                  <td><input className="f" value={it.text} onChange={e => setItem(a, b, { text: e.target.value })} style={it.done ? { textDecoration: 'line-through' } : null} /></td>
                  <td><select className="f" value={it.owner} onChange={e => setItem(a, b, { owner: e.target.value })}><option value="">—</option>{[...TECHS, 'קבלן משנה', 'ספק'].map(t => <option key={t}>{t}</option>)}</select></td>
                  <td><input className="f" type="date" value={it.date} onChange={e => setItem(a, b, { date: e.target.value })} /></td>
                  <td><button className="btn sm w" title="מחיקה" onClick={() => delItem(a, b)}>×</button></td>
                </tr>)}</tbody></table>
              <button className="btn sm w" style={{ marginTop: 6 }} onClick={() => addItem(a)}>+ משימה</button>
            </div>; })}

          <div className="card">
            <b style={{ fontSize: 16 }}>תקציב מול ביצוע</b>
            {!q && <div className="muted" style={{ marginTop: 6 }}>הפרויקט לא מקושר להצעת מחיר, לכן אין תקציב עלות לפי פרקים. ההוצאות נרשמות בכל זאת.</div>}
            <table className="t" style={{ marginTop: 8 }}><thead><tr><th>פרק</th><th>עלות מתוכננת</th><th>הוצאות בפועל</th><th>יתרה</th></tr></thead>
              <tbody>{chapters.map(c => { const pl = plan(c), ac = act(c); return <tr key={c}><td>{c}</td><td>{ils(pl)}</td><td>{ils(ac)}</td><td style={{ color: pl - ac < 0 ? 'var(--r)' : 'var(--g)', fontWeight: 700 }}>{ils(pl - ac)}</td></tr>; })}
                <tr style={{ fontWeight: 800 }}><td>סה״כ</td><td>{ils(B)}</td><td>{ils(S)}</td><td style={{ color: B - S < 0 ? 'var(--r)' : 'var(--g)' }}>{ils(B - S)}</td></tr></tbody></table>
            <form onSubmit={addExp} className="grid pexp" style={{ gap: 6, marginTop: 10, alignItems: 'end' }}>
              <div><div className="lbl">תאריך</div><input className="f" type="date" value={exp.date} onChange={e => setExp({ ...exp, date: e.target.value })} /></div>
              <div><div className="lbl">ספק</div><input className="f" value={exp.supplier} onChange={e => setExp({ ...exp, supplier: e.target.value })} /></div>
              <div><div className="lbl">פרק</div><select className="f" value={exp.chapter} onChange={e => setExp({ ...exp, chapter: e.target.value })}>{CHAPTERS.map(c => <option key={c}>{c}</option>)}</select></div>
              <div><div className="lbl">תיאור</div><input className="f" value={exp.desc} onChange={e => setExp({ ...exp, desc: e.target.value })} /></div>
              <div><div className="lbl">סכום ₪</div><input className="f" type="number" value={exp.amount} onChange={e => setExp({ ...exp, amount: e.target.value })} /></div>
              <button className="btn">+ הוצאה</button>
            </form>
            {(p.Expenses || []).length > 0 && <table className="t" style={{ marginTop: 10 }}><thead><tr><th>תאריך</th><th>ספק</th><th>פרק</th><th>תיאור</th><th>סכום</th><th /></tr></thead>
              <tbody>{p.Expenses.map((e, i) => <tr key={i}><td>{fmtDate(e.date)}</td><td>{e.supplier}</td><td>{e.chapter}</td><td>{e.desc}</td><td>{ils(e.amount)}</td><td><button className="btn sm w" onClick={async () => { if (await ask('למחוק את ההוצאה?')) set({ Expenses: p.Expenses.filter((_, j) => j !== i) }); }}>×</button></td></tr>)}</tbody></table>}
          </div>
        </div>

        <div className="pside">
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="lbl">לקוח</div><b>{clientName(db, p.ClientId) || '—'}</b>
            {!p.ClientId && <select className="f" style={{ marginTop: 6 }} value="" onChange={e => set({ ClientId: e.target.value })}><option value="">בחירת לקוח…</option>{db.clients.map(c => <option key={c.id} value={c.id}>{c.Title}</option>)}</select>}
            <div style={{ marginTop: 8 }}>{F('Title', 'שם הפרויקט')}</div>
            <div style={{ marginTop: 8 }}>{F('Site', 'אתר / מיקום')}</div>
            <div style={{ marginTop: 8 }}><div className="lbl">מנהל הפרויקט</div><select className="f" value={p.Manager || ''} onChange={e => set({ Manager: e.target.value })}><option value="">—</option>{TECHS.map(t => <option key={t}>{t}</option>)}</select></div>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>{F('StartDate', 'התחלה', 'date')}{F('DueDate', 'יעד מסירה', 'date')}</div>
          </div>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="lbl">התקדמות</div><b style={{ fontSize: 22 }}>{progress(p)}%</b><Bar v={progress(p)} />
            {q && <><div className="lbl" style={{ marginTop: 10 }}>מחיר ללקוח (לפני מע״מ)</div><b>{ils(sale)}</b>
              <div className="lbl" style={{ marginTop: 6 }}>רווח צפוי לפי ההוצאות עד עכשיו</div><b style={{ color: sale - Math.max(S, B) < 0 ? 'var(--r)' : 'var(--g)' }}>{ils(sale - Math.max(S, B))}</b>
              <div style={{ marginTop: 8 }}><a className="btn sm w" href={'#/quotes/' + q.id}>להצעת המחיר {q.Number || ''}</a></div></>}
          </div>
          <div className="card" style={{ marginBottom: 12 }}>
            <b>בדיקות מסירה</b>
            <div className="muted" style={{ fontSize: 13, margin: '4px 0 8px' }}>פותח עבודה ביומן השיבוץ, והטכנאי ממלא את טופסי הבדיקה מתוכה.</div>
            {job ? <a className="btn sm" href={'#/jobs/' + job.id}>לעבודת המסירה ({job.Status})</a> : <button className="btn sm" onClick={handover}>פתח עבודת בדיקות מסירה</button>}
          </div>
          <div className="card" style={{ marginBottom: 12 }}><div className="lbl">הערות</div><textarea className="f" rows={4} value={p.Notes || ''} onChange={e => set({ Notes: e.target.value })} /></div>
          <button className="btn r" onClick={async () => { if (await ask('למחוק את הפרויקט?')) { await remove('projects', id); location.hash = '#/projects'; } }}>מחיקת הפרויקט</button>
        </div>
      </div>
    </>
  );
}
