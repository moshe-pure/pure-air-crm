import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { clientName, fmtDate, today } from '../lib/util.js';
import { ask } from '../lib/dialog.jsx';
import Form1001, { evaluate1001, KEEP1001 } from '../forms/Form1001.jsx';
import Form1101, { evaluate1101, KEEP1101 } from '../forms/Form1101.jsx';
import { addYear } from '../forms/common.jsx';

export const FORMS = {
  '10-01': { title: 'מנדף ביולוגי', C: Form1001, ev: evaluate1001, keep: KEEP1001, unitMatch: /ביולוג/ },
  '11-01': { title: 'מנדף כימי / פחם פעיל / עמדת שאיבה / זרוע יניקה', C: Form1101, ev: evaluate1101, keep: KEEP1101, unitMatch: /כימי|פחם|שאיבה|יניקה/ },
};
const isForm = j => j.Type === 'fieldform';
const mySig = () => { try { return JSON.parse(localStorage.getItem('pa_tech') || '{}'); } catch { return {}; } };

export function ReportsList() {
  const { db } = useStore();
  const list = db.jobs.filter(isForm).sort((a, b) => (b.Data?.TestDate || '').localeCompare(a.Data?.TestDate || ''));
  return (
    <>
      <div className="top"><h1>דוחות בדיקה – טפסי שטח</h1>{Object.entries(FORMS).map(([k, f]) => <a key={k} className="btn" href={`#/reports/new?form=${k}`}>+ טופס {k} · {f.title.split(' / ')[0]}</a>)}</div>
      <div className="card">
        {list.length ? <table className="t"><thead><tr><th>תאריך</th><th>טופס</th><th>לקוח</th><th>יחידה</th><th>בודק</th><th>מסקנה</th><th>סטטוס</th></tr></thead><tbody>
          {list.map(j => <tr key={j.id} className="click" onClick={() => (location.hash = '#/reports/' + j.id)}>
            <td className="ltr">{fmtDate(j.Data?.TestDate)}</td><td>{j.FormType} · {FORMS[j.FormType]?.title.split(' / ')[0]}</td><td>{clientName(db, j.ClientId)}</td><td>{j.Data?.UnitNo || '—'}</td><td>{j.Data?.TechName || '—'}</td>
            <td>{j.Data?.Conclusion ? <span className={'pill ' + (j.Data.Conclusion === 'שמיש' ? 'pg' : 'pr')}>{j.Data.Conclusion}</span> : '—'}</td>
            <td><span className={'pill ' + (j.Status === 'ממתין לאישור' ? 'po' : j.Status === 'אושר' ? 'pg' : 'pn')}>{j.Status || 'טיוטה'}</span></td></tr>)}
        </tbody></table> : <div className="empty">עוד אין טפסים. בחרו טופס למעלה כדי להתחיל.</div>}
      </div>
    </>
  );
}

function prefill(db, clientId, unitId) {
  const c = db.clients.find(x => x.id === clientId) || {};
  const u = db.units.find(x => x.id === unitId) || {};
  const p = db.contacts.find(x => x.ClientId === clientId && x.IsPrimary) || db.contacts.find(x => x.ClientId === clientId) || {};
  return { Client: c.Title || '', Address: c.Address || '', City: c.City || '', Phone: p.Phone || c.Phone || '', Contact: p.Title || '', Dept: u.Dept || '', Building: u.Building || '', Floor: u.Floor || '', Room: u.Room || '', UnitNo: u.Serial || u.Title || '', ClientNo: u.ClientNo || '', Model: u.Model || '', Maker: u.Maker || '' };
}

export function ReportEditor({ id, form }) {
  const { db, add, update, remove, user, toast } = useStore();
  const ex = id ? db.jobs.find(j => j.id === id) : null;
  const [job, setJob] = useState(() => ex || { Type: 'fieldform', FormType: form || '10-01', ClientId: '', UnitId: '', Status: 'טיוטה', Data: { TestDate: today(), ValidUntil: addYear(today()), TechName: mySig().name || user?.name || '', TechSig: mySig().sig || '' } });
  const [saved, setSaved] = useState(true);
  const [copied, setCopied] = useState('');
  const timer = useRef(null);
  const F = FORMS[job.FormType];
  const d = job.Data || {};
  const set = (k, v) => { setJob(j => ({ ...j, Data: { ...j.Data, [k]: v } })); setSaved(false); };

  // autosave existing forms a moment after each change (good for tablets in the field)
  useEffect(() => {
    if (!ex || saved) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => { const { id: _, ...rest } = job; await update('jobs', ex.id, rest); setSaved(true); }, 1200);
    return () => clearTimeout(timer.current);
  }, [job]); // eslint-disable-line

  const sug = F ? F.ev(d).overall : null;
  useEffect(() => {
    if (d.ConcManual || sug === null) return;
    const v = sug ? 'שמיש' : 'אינו שמיש';
    if (d.Conclusion !== v) set('Conclusion', v);
  }, [sug]); // eslint-disable-line
  useEffect(() => { if (d.TechSig) try { localStorage.setItem('pa_tech', JSON.stringify({ name: d.TechName || '', sig: d.TechSig })); } catch {} }, [d.TechSig]);

  // After typing a velocity like 0.45 — jump to the next point; Enter also jumps
  const nextInput = el => { const all = [...document.querySelectorAll('.ff input.f:not([type=date])')]; const i = all.indexOf(el); if (i >= 0 && all[i + 1]) { all[i + 1].focus(); all[i + 1].select?.(); } };
  const onInput = e => { const t = e.target; if (t.classList?.contains('v') && /^\d\.\d\d$/.test(t.value)) nextInput(t); };
  const onKey = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); nextInput(e.target); } };

  if (id && !ex) return <div className="card empty">הטופס לא נמצא</div>;
  if (!F) return <div className="card empty">טופס לא מוכר</div>;

  const units = db.units.filter(u => u.ClientId === job.ClientId);
  const pick = (clientId, unitId) => {
    const last = unitId ? db.jobs.filter(j => isForm(j) && j.UnitId === unitId && j.FormType === job.FormType).sort((a, b) => (b.Data?.TestDate || '').localeCompare(a.Data?.TestDate || ''))[0] : null;
    const carry = {}; if (last) F.keep.forEach(k => { if (last.Data?.[k] !== undefined) carry[k] = last.Data[k]; });
    setCopied(last ? fmtDate(last.Data?.TestDate) : '');
    setJob(j => ({ ...j, ClientId: clientId, UnitId: unitId, Data: { ...j.Data, ...prefill(db, clientId, unitId), ...carry } }));
  };
  const saveNow = async (extra = {}) => {
    const rec = { ...job, ...extra }; delete rec.id;
    if (!rec.ClientId) { toast('יש לבחור לקוח'); return; }
    if (ex) { await update('jobs', ex.id, rec); setJob(j => ({ ...j, ...extra })); setSaved(true); }
    else { const n = await add('jobs', rec); location.hash = '#/reports/' + n.id; }
  };
  const finish = async () => {
    if (!d.Conclusion) { toast('יש לסמן מסקנה'); return; }
    if (!d.TechSig) { toast('חסרה חתימת הבודק'); return; }
    await saveNow({ Status: 'ממתין לאישור' }); toast('הטופס נשלח לאישור');
  };

  return (
    <div className="ff" onInput={onInput} onKeyDown={onKey}>
      <div className="top noprint">
        <h1>טופס {job.FormType} · {F.title}</h1><span className="sp" />
        <span className="muted">{ex ? (saved ? 'נשמר ✓' : 'שומר…') : ''}</span>
        <button className="btn w" onClick={() => saveNow()}>שמירה</button>
        <button className="btn w" onClick={() => window.print()}>הדפסה / PDF</button>
        <button className="btn g" onClick={finish}>סיום ושליחה לאישור</button>
      </div>
      <div className="ff-print-h"><b>PURE-AIR PROJECTS</b> · דו״ח בדיקה – {F.title} · טופס {job.FormType}</div>
      {!ex && (
        <div className="card noprint" style={{ marginBottom: 12 }}>
          <div className="ff-grid">
            <label className="ff-f"><span>לקוח</span><select className="f" value={job.ClientId} onChange={e => pick(e.target.value, '')}><option value="">בחירת לקוח…</option>{[...db.clients].sort((a, b) => a.Title.localeCompare(b.Title)).map(c => <option key={c.id} value={c.id}>{c.Title}</option>)}</select></label>
            <label className="ff-f"><span>יחידה (ממלא את הפרטים לבד)</span><select className="f" value={job.UnitId} onChange={e => pick(job.ClientId, e.target.value)} disabled={!job.ClientId}><option value="">יחידה חדשה / לא ברשימה</option>{units.map(u => <option key={u.id} value={u.id}>{[u.Title, u.Serial, u.Room].filter(Boolean).join(' · ')}</option>)}</select></label>
          </div>
        </div>
      )}
      {copied && <div className="banner noprint">נתוני המכשיר הועתקו מהבדיקה הקודמת ({copied}). נשאר רק למדוד.</div>}
      {job.Status === 'ממתין לאישור' && <div className="banner noprint">הטופס נשלח לאישור. אפשר עדיין לתקן אותו.</div>}
      <F.C d={d} set={set} />
      {ex && <div className="noprint" style={{ marginTop: 16 }}><button className="btn r" onClick={async () => { if (await ask('למחוק את הטופס?')) { await remove('jobs', ex.id); location.hash = '#/reports'; } }}>מחיקת הטופס</button></div>}
    </div>
  );
}
