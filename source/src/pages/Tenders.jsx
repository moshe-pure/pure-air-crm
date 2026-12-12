// מכרזים — מעקב אחרי מכרזים מהרגע שמתפרסמים ועד הזכייה: החלטת ניגשים / לא ניגשים, מועדים (שאלות הבהרה,
// כנס מציעים, הגשה, ערבות), תנאי סף, רשימת מסמכים להגשה, הצעת המחיר שהוגשה, ותוצאה (מי זכה ובכמה) – כדי ללמוד.
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { ask } from '../lib/dialog.jsx';
import { fmtDate, today, daysTo } from '../lib/util.js';
import { ils } from '../lib/stencils.js';
import { TECHS } from './Jobs.jsx';

export const T_ST = ['חדש – לבדיקה', 'ניגשים', 'בהכנה', 'הוגש', 'זכינו', 'הפסדנו', 'לא ניגשים'];
const OPEN = ['חדש – לבדיקה', 'ניגשים', 'בהכנה'];
const SOURCES = ['יפעת מכרזים', 'אתר המזמין', 'פנייה ישירה', 'מנהל הרכש הממשלתי', 'אחר'];
const OWNERS = [...TECHS, 'אסתי נפתליאב', 'חנה אברמוב'];
// מסמכים שנדרשים כמעט בכל מכרז ציבורי – אפשר להוסיף ולמחוק לכל מכרז
const DOCS = ['אישור ניהול ספרים', 'אישור ניכוי מס במקור', 'תעודת התאגדות ותדפיס רשם החברות', 'אישור מורשי חתימה (עו״ד / רו״ח)', 'תעודת ISO 9001:2015',
  'תצהיר לפי חוק עסקאות גופים ציבוריים', 'תצהיר שכר מינימום והעסקת עובדים', 'ערבות בנקאית להגשה', 'רשימת ניסיון קודם וממליצים', 'קורות חיים והסמכות הבודקים',
  'תעודות כיול למכשירי המדידה', 'מסמכי המכרז חתומים בכל עמוד', 'הצעת המחיר בטופס המזמין'];
const stCls = s => ({ 'חדש – לבדיקה': 'pb', 'ניגשים': 'po', 'בהכנה': 'po', 'הוגש': 'pn', 'זכינו': 'pg', 'הפסדנו': 'pr', 'לא ניגשים': 'pn' }[s] || 'pn');
const left = d => { const n = daysTo(d); return n === null ? null : n; };
const leftTxt = n => n === null ? '' : n < 0 ? 'עבר' : n === 0 ? 'היום!' : n === 1 ? 'מחר' : `עוד ${n} ימים`;
const leftCls = n => n === null ? 'pn' : n < 0 ? 'pn' : n <= 3 ? 'pr' : n <= 7 ? 'po' : 'pg';
const nextDeadline = t => [['QuestionsDue', 'שאלות הבהרה'], ['BriefingDate', 'כנס מציעים'], ['SubmitDue', 'הגשה']]
  .map(([k, l]) => ({ k, l, d: t[k], n: left(t[k]) })).filter(x => x.d && x.n !== null && x.n >= 0).sort((a, b) => a.n - b.n)[0];

const blank = () => ({ Title: '', Number: '', Body: '', ClientId: '', Source: SOURCES[0], Status: T_ST[0], Owner: '', PublishDate: today(), QuestionsDue: '', BriefingDate: '', BriefingMandatory: false,
  SubmitDue: '', SubmitTime: '12:00', SubmitWhere: '', Guarantee: '', GuaranteeUntil: '', EstValue: '', Url: '', Scope: '',
  Reqs: [], Docs: DOCS.map(t => ({ t, done: false })), OurBid: '', QuoteId: '', Winner: '', WinBid: '', Reason: '', Notes: '' });

export default function Tenders() {
  const { db, add, update, remove, toast } = useStore();
  const all = db.tenders || [];
  const [ed, setEd] = useState(null);
  const [f, setF] = useState('פתוחים');
  const [newReq, setNewReq] = useState(''), [newDoc, setNewDoc] = useState('');

  const save = async (close = true) => {
    if (!ed.Title) { toast('יש למלא שם מכרז'); return; }
    const { id, ...rec } = ed;
    if (id) await update('tenders', id, rec); else { const n = await add('tenders', rec); setEd({ id: n.id, ...rec }); }
    toast('נשמר'); if (close) setEd(null);
  };
  const del = async () => { if (await ask('למחוק את המכרז?')) { await remove('tenders', ed.id); setEd(null); } };
  const set = (k, v) => setEd({ ...ed, [k]: v });

  const year = String(new Date().getFullYear());
  const open = all.filter(t => OPEN.includes(t.Status));
  const week = open.filter(t => { const n = left(t.SubmitDue); return n !== null && n >= 0 && n <= 7; });
  const decided = all.filter(t => ['זכינו', 'הפסדנו'].includes(t.Status) && (t.SubmitDue || t.PublishDate || '').startsWith(year));
  const won = decided.filter(t => t.Status === 'זכינו');
  const shown = all.filter(t => f === 'הכל' ? true : f === 'פתוחים' ? OPEN.includes(t.Status) : f === 'הוגשו' ? t.Status === 'הוגש' : ['זכינו', 'הפסדנו', 'לא ניגשים'].includes(t.Status))
    .sort((a, b) => (a.SubmitDue || '9999').localeCompare(b.SubmitDue || '9999'));

  const F = (k, l, type = 'text', extra = {}) => <label className="ff-f" {...extra}><span>{l}</span><input className="f" type={type} value={ed[k] ?? ''} onChange={e => set(k, e.target.value)} /></label>;
  const S = (k, l, opts) => <label className="ff-f"><span>{l}</span><select className="f" value={ed[k] || ''} onChange={e => set(k, e.target.value)}><option value="">—</option>{opts.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}</select></label>;
  const K = ({ n, l, c }) => <div className="card"><div className="lbl">{l}</div><b style={{ fontSize: 28, color: c ? `var(--${c})` : 'inherit' }}>{n}</b></div>;

  if (ed) {
    const docsDone = ed.Docs.filter(d => d.done).length, reqsOk = ed.Reqs.filter(r => r.ok === 'כן').length, reqsNo = ed.Reqs.filter(r => r.ok === 'לא').length;
    const q = (db.quotes || []).find(x => x.id === ed.QuoteId);
    return (
      <>
        <div className="top"><button className="btn w" onClick={async () => { if (!ed.id || await ask('לצאת בלי לשמור את השינויים האחרונים?')) setEd(null); }}>← לכל המכרזים</button>
          <h1 style={{ marginInlineStart: 10 }}>{ed.Title || 'מכרז חדש'}</h1><span className="sp" />
          <button className="btn" onClick={() => save(false)}>שמירה</button>
          {ed.id && <button className="btn r" onClick={del}>מחיקה</button>}
        </div>
        <div className="pipe" style={{ marginBottom: 12 }}>{T_ST.map(s => <span key={s} className={ed.Status === s ? 'on' : ''} style={{ cursor: 'pointer' }} onClick={() => set('Status', s)}>{s}</span>)}</div>

        <div className="grid pgrid" style={{ gap: 12, alignItems: 'start' }}>
          <div>
            <div className="card" style={{ marginBottom: 12 }}><b>פרטי המכרז</b>
              <div className="ff-grid" style={{ marginTop: 8 }}>
                {F('Title', 'שם המכרז')}{F('Number', 'מספר מכרז')}{F('Body', 'הגוף המזמין')}
                {S('ClientId', 'לקוח במערכת (אם קיים)', db.clients.map(c => [c.id, c.Title]))}
                {S('Source', 'מקור', SOURCES)}{S('Owner', 'אחראי הגשה', OWNERS)}{F('EstValue', 'היקף משוער ₪', 'number')}{F('Url', 'קישור למסמכי המכרז')}
                <label className="ff-f" style={{ gridColumn: '1/-1' }}><span>מה מבקשים (בקצרה)</span><textarea className="f" rows={2} value={ed.Scope} onChange={e => set('Scope', e.target.value)} /></label>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 12 }}><div className="row" style={{ justifyContent: 'space-between' }}><b>תנאי סף</b><span className="muted">{ed.Reqs.length ? `${reqsOk} מתוך ${ed.Reqs.length} עומדים` : ''}{reqsNo ? ` · ${reqsNo} לא עומדים` : ''}</span></div>
              {reqsNo > 0 && <div className="banner" style={{ background: 'var(--r2)', color: 'var(--r)', marginTop: 8 }}>יש תנאי סף שאנחנו לא עומדים בהם – בדרך כלל זה אומר לא לגשת, או לגשת עם שותף.</div>}
              <table className="t" style={{ marginTop: 8 }}><tbody>{ed.Reqs.map((r, i) => <tr key={i}>
                <td>{r.t}</td>
                <td style={{ width: 240 }}><div className="ff-choice" style={{ flexWrap: 'nowrap' }}>{['כן', 'לא', 'לבדוק'].map(o => <button key={o} type="button" className={'sm ' + (r.ok === o ? 'on' : '')} onClick={() => set('Reqs', ed.Reqs.map((x, j) => (j === i ? { ...x, ok: o } : x)))}>{o}</button>)}</div></td>
                <td style={{ width: 34 }}><button className="btn sm w" onClick={() => set('Reqs', ed.Reqs.filter((_, j) => j !== i))}>×</button></td></tr>)}</tbody></table>
              <div className="row" style={{ gap: 6, marginTop: 6 }}><input className="f" placeholder="למשל: ניסיון של 3 שנים בבדיקות חדרים נקיים בבתי חולים" value={newReq} onChange={e => setNewReq(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newReq) { set('Reqs', [...ed.Reqs, { t: newReq, ok: 'לבדוק' }]); setNewReq(''); } }} />
                <button className="btn sm" style={{ whiteSpace: 'nowrap' }} onClick={() => { if (newReq) { set('Reqs', [...ed.Reqs, { t: newReq, ok: 'לבדוק' }]); setNewReq(''); } }}>+ תנאי</button></div>
            </div>

            <div className="card" style={{ marginBottom: 12 }}><div className="row" style={{ justifyContent: 'space-between' }}><b>מסמכים להגשה</b><span className="muted">{docsDone} מתוך {ed.Docs.length} מוכנים</span></div>
              <div style={{ marginTop: 8 }}>{ed.Docs.map((d, i) => <label key={i} className="row" style={{ gap: 8, padding: '5px 0', borderBottom: '1px solid var(--line)' }}>
                <input type="checkbox" checked={d.done} onChange={e => set('Docs', ed.Docs.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))} />
                <span style={{ flex: 1, textDecoration: d.done ? 'line-through' : 'none', color: d.done ? 'var(--mut)' : 'inherit' }}>{d.t}</span>
                <button className="btn sm w" onClick={e => { e.preventDefault(); set('Docs', ed.Docs.filter((_, j) => j !== i)); }}>×</button></label>)}</div>
              <div className="row" style={{ gap: 6, marginTop: 6 }}><input className="f" placeholder="מסמך נוסף שהמכרז דורש" value={newDoc} onChange={e => setNewDoc(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newDoc) { set('Docs', [...ed.Docs, { t: newDoc, done: false }]); setNewDoc(''); } }} />
                <button className="btn sm" style={{ whiteSpace: 'nowrap' }} onClick={() => { if (newDoc) { set('Docs', [...ed.Docs, { t: newDoc, done: false }]); setNewDoc(''); } }}>+ מסמך</button></div>
            </div>

            <div className="card"><b>הערות</b><textarea className="f" rows={3} style={{ marginTop: 8 }} value={ed.Notes} onChange={e => set('Notes', e.target.value)} /></div>
          </div>

          <div className="pside">
            <div className="card" style={{ marginBottom: 12 }}><b>מועדים</b>
              <div className="ff-grid" style={{ marginTop: 8, gridTemplateColumns: '1fr' }}>
                {F('PublishDate', 'תאריך פרסום', 'date')}{F('QuestionsDue', 'מועד אחרון לשאלות הבהרה', 'date')}{F('BriefingDate', 'כנס מציעים', 'date')}
                <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={!!ed.BriefingMandatory} onChange={e => set('BriefingMandatory', e.target.checked)} />הכנס הוא חובה</label>
                {F('SubmitDue', 'מועד הגשה', 'date')}{F('SubmitTime', 'עד שעה', 'time')}{F('SubmitWhere', 'איפה מגישים (תיבת מכרזים / מקוון)')}
              </div>
              {ed.SubmitDue && <div style={{ marginTop: 8 }}><span className={'pill ' + leftCls(left(ed.SubmitDue))}>הגשה: {leftTxt(left(ed.SubmitDue))}</span></div>}
            </div>
            <div className="card" style={{ marginBottom: 12 }}><b>ערבות</b>
              <div className="ff-grid" style={{ marginTop: 8, gridTemplateColumns: '1fr' }}>{F('Guarantee', 'סכום ערבות ₪', 'number')}{F('GuaranteeUntil', 'בתוקף עד', 'date')}</div>
              {+ed.Guarantee > 0 && <div className="muted" style={{ marginTop: 6 }}>ערבות בנקאית לוקחת כמה ימי עבודה – לבקש מהבנק לפחות שבוע לפני ההגשה.</div>}
            </div>
            <div className="card" style={{ marginBottom: 12 }}><b>ההצעה שלנו</b>
              <div className="ff-grid" style={{ marginTop: 8, gridTemplateColumns: '1fr' }}>
                {S('QuoteId', 'הצעת מחיר במערכת', (db.quotes || []).filter(x => !ed.ClientId || x.ClientId === ed.ClientId).map(x => [x.id, `${x.Number || ''} · ${x.Title || ''}`]))}
                {F('OurBid', 'הסכום שהגשנו ₪', 'number')}
              </div>
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {q ? <a className="btn sm w" href={'#/quotes/' + q.id}>פתיחת ההצעה ({ils(q.Amount)})</a> :
                  ed.ClientId && <a className="btn sm w" href={`#/quotes/new?type=service&client=${ed.ClientId}`}>+ הצעת מחיר חדשה ללקוח</a>}
              </div>
            </div>
            {['הוגש', 'זכינו', 'הפסדנו', 'לא ניגשים'].includes(ed.Status) && <div className="card"><b>{ed.Status === 'לא ניגשים' ? 'למה לא ניגשים' : 'תוצאה'}</b>
              <div className="ff-grid" style={{ marginTop: 8, gridTemplateColumns: '1fr' }}>
                {ed.Status !== 'לא ניגשים' && <>{F('Winner', 'מי זכה')}{F('WinBid', 'המחיר הזוכה ₪', 'number')}</>}
                <label className="ff-f"><span>{ed.Status === 'לא ניגשים' ? 'הסיבה' : 'מה למדנו'}</span><textarea className="f" rows={3} value={ed.Reason} onChange={e => set('Reason', e.target.value)} /></label>
              </div>
              {+ed.WinBid > 0 && +ed.OurBid > 0 && ed.Status === 'הפסדנו' && <div className="muted" style={{ marginTop: 6 }}>ההצעה שלנו הייתה גבוהה ב־{Math.round((ed.OurBid / ed.WinBid - 1) * 100)}% מהזוכה.</div>}
            </div>}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="top"><h1>מכרזים</h1><span className="sp" /><button className="btn" onClick={() => setEd(blank())}>+ מכרז חדש</button></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4,1fr)', marginBottom: 12 }}>
        <K n={open.length} l="מכרזים פתוחים" /><K n={week.length} l="הגשות בשבוע הקרוב" c={week.length ? 'r' : ''} />
        <K n={all.filter(t => t.Status === 'הוגש').length} l="הוגשו, מחכים לתוצאה" />
        <K n={decided.length ? `${won.length}/${decided.length}` : '—'} l={`זכיות ב־${year}`} c="g" />
      </div>
      {week.length > 0 && <div className="banner" style={{ background: 'var(--o2)', color: 'var(--o)', marginBottom: 10 }}>הגשות קרובות: {week.map(t => `${t.Title} – ${fmtDate(t.SubmitDue)} ${t.SubmitTime || ''}`).join(' · ')}</div>}
      <div className="ff-choice" style={{ marginBottom: 12 }}>{['פתוחים', 'הוגשו', 'סגורים', 'הכל'].map(t => <button key={t} type="button" className={'sm ' + (f === t ? 'on' : '')} onClick={() => setF(t)}>{t}</button>)}</div>
      <div className="card">{!shown.length ? <div className="empty">{all.length ? 'אין מכרזים ברשימה הזאת.' : 'אין מכרזים עדיין. כל מכרז שמגיע (מיפעת, מאתר המזמין או בפנייה ישירה) – פותחים כאן, מחליטים אם ניגשים, ועוקבים אחרי המועדים והמסמכים עד ההגשה.'}</div> :
        <table className="t"><thead><tr><th>מכרז</th><th>מזמין</th><th>מועד קרוב</th><th>הגשה</th><th>מסמכים</th><th>אחראי</th><th>סטטוס</th></tr></thead>
          <tbody>{shown.map(t => { const nd = nextDeadline(t); const n = left(t.SubmitDue); return <tr key={t.id} className="click" onClick={() => setEd({ ...blank(), ...t })}>
            <td><b>{t.Title}</b>{t.Number ? <span className="muted"> · {t.Number}</span> : null}</td>
            <td>{t.Body || (db.clients.find(c => c.id === t.ClientId)?.Title) || '—'}</td>
            <td>{OPEN.includes(t.Status) && nd ? <span className={'pill ' + leftCls(nd.n)}>{nd.l}: {leftTxt(nd.n)}</span> : '—'}</td>
            <td>{fmtDate(t.SubmitDue)}{OPEN.includes(t.Status) && n !== null && n >= 0 && n <= 3 ? <b style={{ color: 'var(--r)' }}> !</b> : null}</td>
            <td>{(t.Docs || []).filter(d => d.done).length}/{(t.Docs || []).length}</td>
            <td>{t.Owner || '—'}</td>
            <td><span className={'pill ' + stCls(t.Status)}>{t.Status}</span></td></tr>; })}</tbody></table>}</div>
    </>
  );
}
