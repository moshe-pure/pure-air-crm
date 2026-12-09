// איכות — הכנה למבדק ISO 9001: אי-התאמות ופעולות מתקנות, תלונות לקוחות, הסמכות צוות, מבדקים פנימיים,
// ומדדים שנאספים לבד מהמערכת (כיולים, דוחות שהוחזרו לתיקון, תוקפי הסמכות).
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { ask } from '../lib/dialog.jsx';
import { clientName, fmtDate, today, daysTo } from '../lib/util.js';
import { TECHS } from './Jobs.jsx';

const STAFF = [...TECHS, 'אסתי נפתליאב', 'חנה אברמוב'];
const ST = ['פתוח', 'בטיפול', 'סגור'];
const SOURCES = ['בדיקה פנימית', 'תלונת לקוח', 'ספק', 'מבדק פנימי', 'מבדק חיצוני', 'דוח שהוחזר לתיקון'];
const CERTS = ['הסמכת בודק – חדרים נקיים', 'הסמכת בודק – מנדפים', 'עבודה בגובה', 'רענון בטיחות', 'עזרה ראשונה', 'נוהל AC-01'];
const TYPES = { ncr: 'אי-התאמה', complaint: 'תלונת לקוח', cert: 'הסמכה', audit: 'מבדק' };
const due = r => (r.Status !== 'סגור' && r.DueDate && daysTo(r.DueDate) < 0);
const certState = r => { const n = daysTo(r.ValidUntil); return n === null ? ['ללא תוקף', 'pn'] : n < 0 ? ['פג', 'pr'] : n <= 60 ? [`פג בעוד ${n} ימים`, 'po'] : ['בתוקף', 'pg']; };
const PFX = { ncr: 'NC', complaint: 'CC', audit: 'IA', cert: '' };
const nextNo = (list, type) => { const y = new Date().getFullYear(); const n = list.filter(r => r.Type === type && String(r.No || '').includes(String(y))).length + 1; return `${PFX[type]}-${y}-${String(n).padStart(3, '0')}`; };

export default function Quality() {
  const { db, add, update, remove, toast } = useStore();
  const all = db.quality || [];
  const [tab, setTab] = useState('סקירה');
  const [ed, setEd] = useState(null);
  const open = (type, r) => setEd(r ? { ...r } : { Type: type, No: nextNo(all, type), Date: today(), Status: type === 'audit' ? 'מתוכנן' : 'פתוח', Source: type === 'complaint' ? 'תלונת לקוח' : 'בדיקה פנימית', Title: '', Details: '', Cause: '', Action: '', Owner: '', DueDate: '', Verified: '', ClientId: '', Person: '', Cert: CERTS[0], ValidUntil: '', Scope: '', Auditor: '', Findings: '' });
  const save = async () => {
    const t = ed.Type === 'cert' ? ed.Person : ed.Title || ed.Scope;
    if (!t) { toast(ed.Type === 'cert' ? 'יש לבחור עובד' : 'יש למלא תיאור'); return; }
    const { id, ...rec } = ed; if (rec.Status === 'סגור' && !rec.ClosedAt) rec.ClosedAt = today();
    if (id) await update('quality', id, rec); else await add('quality', rec);
    setEd(null); toast('נשמר');
  };
  const del = async () => { if (await ask('למחוק את הרשומה?')) { await remove('quality', ed.id); setEd(null); } };

  // KPIs gathered from the rest of the system
  const ins = db.instruments || [];
  const insBad = ins.filter(i => { const n = daysTo(i.CalibUntil); return n === null || n <= 0; });
  const insSoon = ins.filter(i => { const n = daysTo(i.CalibUntil); return n !== null && n > 0 && n <= 60; });
  const forms = db.jobs.filter(j => j.Type === 'fieldform');
  const year = String(new Date().getFullYear());
  const approved = forms.filter(j => j.Status === 'אושר' && (j.QaAt || '').startsWith(year)).length;
  const returned = forms.filter(j => j.ReturnNote).length;
  const ncrOpen = all.filter(r => ['ncr', 'complaint'].includes(r.Type) && r.Status !== 'סגור');
  const overdue = all.filter(due);
  const certs = all.filter(r => r.Type === 'cert');
  const certBad = certs.filter(r => { const n = daysTo(r.ValidUntil); return n !== null && n <= 60; });
  const K = ({ n, l, c, go }) => <div className="card click" style={{ cursor: go ? 'pointer' : 'default' }} onClick={() => go && setTab(go)}><div className="lbl">{l}</div><b style={{ fontSize: 28, color: c ? `var(--${c})` : 'inherit' }}>{n}</b></div>;

  const F = (k, l, type = 'text') => <label className="ff-f"><span>{l}</span><input className="f" type={type} value={ed[k] || ''} onChange={e => setEd({ ...ed, [k]: e.target.value })} /></label>;
  const S = (k, l, opts) => <label className="ff-f"><span>{l}</span><select className="f" value={ed[k] || ''} onChange={e => setEd({ ...ed, [k]: e.target.value })}><option value="">—</option>{opts.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}</select></label>;
  const A = (k, l) => <label className="ff-f" style={{ gridColumn: '1/-1' }}><span>{l}</span><textarea className="f" rows={3} value={ed[k] || ''} onChange={e => setEd({ ...ed, [k]: e.target.value })} /></label>;

  const list = (types) => all.filter(r => types.includes(r.Type)).sort((a, b) => (b.Date || '').localeCompare(a.Date || ''));
  const stCls = s => ({ 'פתוח': 'pr', 'בטיפול': 'po', 'סגור': 'pg' }[s] || 'pn');

  return (
    <>
      <div className="top"><h1>איכות – ISO 9001</h1><span className="sp" />
        <button className="btn" onClick={() => open('ncr')}>+ אי-התאמה</button>
        <button className="btn w" onClick={() => open('complaint')}>+ תלונת לקוח</button>
      </div>
      <div className="ff-choice" style={{ marginBottom: 12 }}>{['סקירה', 'אי-התאמות ותלונות', 'הסמכות צוות', 'מבדקים פנימיים'].map(t => <button key={t} type="button" className={'sm ' + (tab === t ? 'on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>

      {ed && <div className="card" style={{ marginBottom: 12, border: '1.5px solid var(--b)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><b>{ed.id ? 'עריכה' : 'חדש'} – {TYPES[ed.Type]}{ed.No && ed.Type !== 'cert' ? ' ' + ed.No : ''}</b></div>
        <div className="ff-grid" style={{ marginTop: 8 }}>
          {ed.Type === 'cert' ? <>
            {S('Person', 'עובד', STAFF)}{S('Cert', 'הסמכה / הדרכה', CERTS)}{F('Date', 'תאריך', 'date')}{F('ValidUntil', 'בתוקף עד', 'date')}{F('Issuer', 'גוף מסמיך')}{A('Details', 'הערות')}
          </> : ed.Type === 'audit' ? <>
            {F('Date', 'תאריך', 'date')}{F('Scope', 'נושא / תהליך שנבדק')}{S('Auditor', 'מבקר', STAFF)}{S('Status', 'סטטוס', ['מתוכנן', 'בוצע'])}{A('Findings', 'ממצאים (כל ממצא שדורש תיקון – לפתוח כאי-התאמה)')}
          </> : <>
            {F('Date', 'תאריך', 'date')}{S('Source', 'מקור', SOURCES)}
            {ed.Type === 'complaint' && S('ClientId', 'לקוח', db.clients.map(c => [c.id, c.Title]))}
            {F('Title', 'תיאור קצר')}{A('Details', 'פירוט')}{A('Cause', 'שורש הבעיה (למה זה קרה)')}{A('Action', 'פעולה מתקנת')}
            {S('Owner', 'אחראי', STAFF)}{F('DueDate', 'תאריך יעד', 'date')}{S('Status', 'סטטוס', ST)}{F('Verified', 'אימות יעילות (מי ומתי)')}
          </>}
        </div>
        <div className="row" style={{ marginTop: 10, gap: 8 }}><button className="btn" onClick={save}>שמירה</button><button className="btn w" onClick={() => setEd(null)}>ביטול</button>{ed.id && <button className="btn r" onClick={del}>מחיקה</button>}</div>
      </div>}

      {tab === 'סקירה' && <>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 10, marginBottom: 12 }}>
          <K n={ncrOpen.length} l="אי-התאמות ותלונות פתוחות" c={ncrOpen.length ? 'r' : 'g'} go="אי-התאמות ותלונות" />
          <K n={overdue.length} l="פעולות מתקנות באיחור" c={overdue.length ? 'r' : 'g'} go="אי-התאמות ותלונות" />
          <K n={insBad.length} l="מכשירים בלי כיול בתוקף" c={insBad.length ? 'r' : 'g'} />
          <K n={insSoon.length} l="כיולים שפגים ב־60 יום" c={insSoon.length ? 'o' : 'g'} />
          <K n={certBad.length} l="הסמכות צוות שפגות / פגו" c={certBad.length ? 'o' : 'g'} go="הסמכות צוות" />
          <K n={approved} l={`דוחות שאושרו ב־${year}`} />
          <K n={returned} l="דוחות שהוחזרו לתיקון" c={returned ? 'o' : 'g'} />
        </div>
        <div className="card" style={{ marginBottom: 12 }}>
          <b>מכשירי מדידה</b>
          {!ins.length ? <div className="muted" style={{ marginTop: 6 }}>אין מכשירים רשומים. <a href="#/instruments">למסך המכשירים</a></div> :
            <table className="t" style={{ marginTop: 6 }}><thead><tr><th>מכשיר</th><th>מס׳ סידורי</th><th>כיול בתוקף עד</th><th>מצב</th></tr></thead>
              <tbody>{ins.map(i => { const n = daysTo(i.CalibUntil); const [l, c] = n === null ? ['אין תאריך כיול', 'po'] : n <= 0 ? ['כיול פג', 'pr'] : n <= 60 ? [`פג בעוד ${n} ימים`, 'po'] : ['בתוקף', 'pg'];
                return <tr key={i.id} className="click" onClick={() => (location.hash = '#/instruments')}><td>{i.Title} {i.Maker ? '· ' + i.Maker : ''}</td><td className="ltr">{i.Serial || '—'}</td><td>{fmtDate(i.CalibUntil)}</td><td><span className={'pill ' + c}>{l}</span></td></tr>; })}</tbody></table>}
        </div>
        <div className="card">
          <b>דוחות שהוחזרו לתיקון (לניתוח מגמות)</b>
          {!returned ? <div className="muted" style={{ marginTop: 6 }}>אין.</div> :
            <table className="t" style={{ marginTop: 6 }}><thead><tr><th>טופס</th><th>לקוח</th><th>סיבה</th><th /></tr></thead>
              <tbody>{forms.filter(j => j.ReturnNote).map(j => <tr key={j.id}><td>{j.FormType}</td><td>{clientName(db, j.ClientId)}</td><td>{j.ReturnNote}</td><td style={{ textAlign: 'left' }}><button className="btn sm w" onClick={() => { open('ncr'); setEd(e => ({ ...e, Source: 'דוח שהוחזר לתיקון', Title: `טופס ${j.FormType} – ${clientName(db, j.ClientId)}`, Details: j.ReturnNote })); }}>פתח אי-התאמה</button></td></tr>)}</tbody></table>}
        </div>
      </>}

      {tab === 'אי-התאמות ותלונות' && <div className="card">
        {!list(['ncr', 'complaint']).length ? <div className="empty">אין אי-התאמות או תלונות. כל בעיה בבדיקה, בדוח, אצל ספק או בתלונת לקוח – נרשמת כאן עם שורש הבעיה והפעולה המתקנת.</div> :
          <table className="t"><thead><tr><th>מס׳</th><th>תאריך</th><th>סוג</th><th>תיאור</th><th>אחראי</th><th>יעד</th><th>סטטוס</th></tr></thead>
            <tbody>{list(['ncr', 'complaint']).map(r => <tr key={r.id} className="click" onClick={() => setEd({ ...r })}><td className="ltr">{r.No}</td><td>{fmtDate(r.Date)}</td><td>{TYPES[r.Type]}{r.ClientId ? ' · ' + clientName(db, r.ClientId) : ''}</td><td><b>{r.Title}</b></td><td>{r.Owner || '—'}</td><td style={due(r) ? { color: 'var(--r)', fontWeight: 700 } : null}>{fmtDate(r.DueDate)}</td><td><span className={'pill ' + stCls(r.Status)}>{due(r) ? 'באיחור' : r.Status}</span></td></tr>)}</tbody></table>}
      </div>}

      {tab === 'הסמכות צוות' && <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><b>הסמכות והדרכות</b><button className="btn sm" onClick={() => open('cert')}>+ הסמכה</button></div>
        {!certs.length ? <div className="empty">אין הסמכות רשומות. כדאי לרשום לכל עובד את ההסמכות וההדרכות עם תאריך התוקף – המערכת תתריע חודשיים לפני שפג.</div> :
          <table className="t"><thead><tr><th>עובד</th><th>הסמכה</th><th>תאריך</th><th>בתוקף עד</th><th>מצב</th></tr></thead>
            <tbody>{[...certs].sort((a, b) => (a.Person || '').localeCompare(b.Person || '')).map(r => { const [l, c] = certState(r); return <tr key={r.id} className="click" onClick={() => setEd({ ...r })}><td><b>{r.Person}</b></td><td>{r.Cert}</td><td>{fmtDate(r.Date)}</td><td>{fmtDate(r.ValidUntil)}</td><td><span className={'pill ' + c}>{l}</span></td></tr>; })}</tbody></table>}
      </div>}

      {tab === 'מבדקים פנימיים' && <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><b>תוכנית מבדקים פנימיים</b><button className="btn sm" onClick={() => open('audit')}>+ מבדק</button></div>
        {!list(['audit']).length ? <div className="empty">אין מבדקים רשומים. ISO 9001 דורש מבדק פנימי מתוכנן לכל תהליך לפחות פעם בשנה.</div> :
          <table className="t"><thead><tr><th>תאריך</th><th>נושא</th><th>מבקר</th><th>סטטוס</th><th>ממצאים</th></tr></thead>
            <tbody>{list(['audit']).map(r => <tr key={r.id} className="click" onClick={() => setEd({ ...r })}><td>{fmtDate(r.Date)}</td><td><b>{r.Scope}</b></td><td>{r.Auditor || '—'}</td><td><span className={'pill ' + (r.Status === 'בוצע' ? 'pg' : 'pb')}>{r.Status || 'מתוכנן'}</span></td><td>{(r.Findings || '').slice(0, 60)}</td></tr>)}</tbody></table>}
      </div>}
    </>
  );
}
