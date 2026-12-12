import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { clientName, fmtDate, today } from '../lib/util.js';
import { ask, askText } from '../lib/dialog.jsx';
import Form1001, { evaluate1001, KEEP1001 } from '../forms/Form1001.jsx';
import Form1101, { evaluate1101, KEEP1101 } from '../forms/Form1101.jsx';
import Form0801, { evaluate0801, KEEP0801 } from '../forms/Form0801.jsx';
import Form0901, { evaluate0901, KEEP0901 } from '../forms/Form0901.jsx';
import { FormWO, Form1201, Form1401 } from '../forms/FormOther.jsx';
import { addYear, addMonths } from '../forms/common.jsx';
import FormCA, { evaluateCA, KEEP_CA } from '../forms/FormCA.jsx';
import FormGB, { evaluateGB, KEEP_GB } from '../forms/FormGB.jsx';
import FormAC, { evaluateAC, KEEP_AC, acRoom } from '../forms/FormAC.jsx';
import { download } from '../reports/excel.js';

// Company Excel report per form (more forms get templates step by step)
import { REPORTS } from '../reports/index.js';
import { publishReport } from '../lib/portal.js';
import { DEMO } from '../lib/api.js';
const ST = s => (s === 'ממתין לאישור' ? 'ממתין להפקה' : s || 'טיוטה');
const STEPS = ['טיוטה', 'ממתין להפקה', 'ממתין ל-QA', 'אושר'];
const stCls = s => ({ 'ממתין להפקה': 'po', 'ממתין ל-QA': 'pb', 'אושר': 'pg' }[ST(s)] || 'pn');

const testCheck = d => (!d.Conclusion ? 'יש לסמן מסקנה' : !d.TechSig ? 'חסרה חתימת הבודק' : null);
export const FORMS = {
  'WO': { title: 'הוראת עבודה', short: 'הוראת עבודה', C: FormWO, keep: [], check: () => null },
  '08-01': { title: 'חדר נקי / חופה למינרית / מכונת מילוי', short: 'חדר נקי', C: Form0801, ev: evaluate0801, keep: KEEP0801, check: testCheck, test: true },
  '09-01': { title: 'יחידה למינרית', short: 'יחידה למינרית', C: Form0901, ev: evaluate0901, keep: KEEP0901, check: testCheck, test: true },
  '10-01': { title: 'מנדף ביולוגי', short: 'מנדף ביולוגי', C: Form1001, ev: evaluate1001, keep: KEEP1001, check: testCheck, test: true },
  '11-01': { title: 'מנדף כימי / פחם פעיל / עמדת שאיבה / זרוע יניקה', short: 'מנדף כימי', C: Form1101, ev: evaluate1101, keep: KEEP1101, check: testCheck, test: true },
  'AC': { title: 'חדר בבית חולים – נוהל AC-01', short: 'בית חולים AC-01', C: FormAC, ev: evaluateAC, keep: KEEP_AC, check: testCheck, test: true },
  'GB': { title: 'תא כפפות / איזולטור סגור', short: 'תא כפפות', C: FormGB, ev: evaluateGB, keep: KEEP_GB, check: testCheck, test: true },
  'CA': { title: 'אוויר דחוס – ISO 8573-1', short: 'אוויר דחוס', C: FormCA, ev: evaluateCA, keep: KEEP_CA, check: testCheck, test: true },
  '12-01': { title: 'ביצוע חיטוי במי חמצן', short: 'חיטוי במי חמצן', C: Form1201, keep: [], check: d => (!d.ApproverSig ? 'חסרה חתימת המאשר' : null) },
  '14-01': { title: 'אישור ביצוע עבודה', short: 'אישור ביצוע עבודה', C: Form1401, keep: [], check: d => (!d.ClientSig ? 'חסרה חתימת הלקוח' : null) },
};
const isForm = j => j.Type === 'fieldform';
const mySig = () => { try { return JSON.parse(localStorage.getItem('pa_tech') || '{}'); } catch { return {}; } };

export function ReportsList() {
  const { db } = useStore();
  const [tab, setTab] = useState('הכל');
  const all = db.jobs.filter(isForm);
  const list = all.filter(j => tab === 'הכל' || ST(j.Status) === tab).sort((a, b) => (b.Data?.TestDate || '').localeCompare(a.Data?.TestDate || ''));
  return (
    <>
      <div className="top"><h1>דוחות בדיקה – טפסי שטח</h1></div>
      <div className="ff-pick">{Object.entries(FORMS).map(([k, f]) => <a key={k} className="ff-card" href={`#/reports/new?form=${k}`}><small>{k === 'WO' ? 'טופס' : 'טופס ' + k}</small><b>{f.short}</b></a>)}</div>
      <div className="ff-choice" style={{ marginBottom: 10 }}>{['הכל', ...STEPS].map(t => { const c = t === 'הכל' ? all.length : all.filter(j => ST(j.Status) === t).length; return <button key={t} type="button" className={'sm ' + (tab === t ? 'on' : '')} onClick={() => setTab(t)}>{t} ({c})</button>; })}</div>
      <div className="card">
        {list.length ? <table className="t"><thead><tr><th>תאריך</th><th>טופס</th><th>לקוח</th><th>יחידה</th><th>בודק</th><th>מסקנה</th><th>סטטוס</th></tr></thead><tbody>
          {list.map(j => <tr key={j.id} className="click" onClick={() => (location.hash = '#/reports/' + j.id)}>
            <td className="ltr">{fmtDate(j.Data?.TestDate)}</td><td>{j.FormType === 'WO' ? '' : j.FormType + ' · '}{FORMS[j.FormType]?.short}</td><td>{clientName(db, j.ClientId)}</td><td>{j.Data?.UnitNo || '—'}</td><td>{j.Data?.TechName || '—'}</td>
            <td>{j.Data?.Conclusion ? <span className={'pill ' + (j.Data.Conclusion === 'שמיש' ? 'pg' : 'pr')}>{j.Data.Conclusion}</span> : '—'}</td>
            <td><span className={'pill ' + stCls(j.Status)}>{ST(j.Status)}</span></td></tr>)}
        </tbody></table> : <div className="empty">עוד אין טפסים. בחרו טופס למעלה כדי להתחיל.</div>}
      </div>
    </>
  );
}

function prefill(db, clientId, unitId) {
  const c = db.clients.find(x => x.id === clientId) || {};
  const u = db.units.find(x => x.id === unitId) || {};
  const p = db.contacts.find(x => x.ClientId === clientId && x.IsPrimary) || db.contacts.find(x => x.ClientId === clientId) || {};
  return { Client: c.Title || '', Address: c.Address || '', City: c.City || '', Phone: p.Phone || c.Phone || '', Email: p.Email || c.Email || '', Contact: p.Title || '', Dept: u.Dept || '', Building: u.Building || '', Floor: u.Floor || '', Room: u.Room || '', UnitNo: u.Serial || u.Title || '', ClientNo: u.ClientNo || '', Model: u.Model || '', Maker: u.Maker || '', ...(u.Title && /AC-01/.test(u.Standard || '') ? { RoomName: u.Title } : {}) };
}

export function ReportEditor({ id, form, clientId, unitId, jobId }) {
  const { db, add, update, remove, user, toast } = useStore();
  const ex = id ? db.jobs.find(j => j.id === id) : null;
  const [job, setJob] = useState(() => ex || { Type: 'fieldform', FormType: form || '10-01', ClientId: clientId || '', UnitId: unitId || '', JobId: jobId || '', Status: 'טיוטה', Data: { ...(clientId ? prefill(db, clientId, unitId) : {}), ...(form === 'WO' ? { WoNo: String(1000 + db.jobs.filter(j => j.FormType === 'WO').length + 1), ExecDate: today() } : {}), ...(form === '14-01' ? { ExecDate: today() } : {}), TestDate: today(), ValidUntil: addYear(today()), TechName: mySig().name || user?.name || '', TechSig: mySig().sig || '' } });
  const [saved, setSaved] = useState(true);
  const [copied, setCopied] = useState('');
  useEffect(() => { if (!ex && clientId && unitId) pick(clientId, unitId); }, []); // eslint-disable-line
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

  const sug = F?.ev ? F.ev(d).overall : null;
  useEffect(() => {
    if (d.ConcManual || sug === null) return;
    const v = sug ? 'שמיש' : 'אינו שמיש';
    if (d.Conclusion !== v) set('Conclusion', v);
  }, [sug]); // eslint-disable-line
  useEffect(() => { if (F?.test && d.TestDate) { const semi = /^[AB]$/.test(d.Grade || '') || (job.FormType === 'AC' && acRoom(d)?.freq === 'semi'); const v = semi ? addMonths(d.TestDate, 6) : addYear(d.TestDate); if (d.ValidUntil !== v) set('ValidUntil', v); } }, [d.Grade, d.AcRoom, d.TestDate]); // eslint-disable-line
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
    if (rec.JobId && extra.Status && extra.Status !== 'טיוטה') { const w = db.jobs.find(j => j.id === rec.JobId); if (w && ['ממתינה לשיבוץ', 'משובצת'].includes(w.Status)) await update('jobs', w.id, { Status: 'בביצוע' }); }
  };
  const finish = async () => {
    const err = F.check(d) || REPORTS[job.FormType]?.problem({ ...job, Data: d }); if (err) { toast(err); return; }
    await saveNow({ Status: 'ממתין להפקה' }); toast('הטופס נשלח להפקת דוח');
  };

  return (
    <div className="ff" onInput={onInput} onKeyDown={onKey}>
      <div className="top noprint">
        <h1>{job.FormType === 'WO' ? '' : `טופס ${job.FormType} · `}{F.title}</h1><span className="sp" />
        <span className="muted">{ex ? (saved ? 'נשמר ✓' : 'שומר…') : ''}</span>
        <button className="btn w" onClick={() => saveNow()}>שמירה</button>
        <button className="btn w" onClick={() => window.print()}>הדפסה / PDF</button>
        <button className="btn g" onClick={finish}>סיום ושליחה לאישור</button>
      </div>
      <div className="ff-print-h"><b>PURE-AIR PROJECTS</b> · {F.test ? 'דו״ח בדיקה – ' : ''}{F.title}{job.FormType === 'WO' ? '' : ' · טופס ' + job.FormType} · גרסה 2.0</div>
      {!ex && (
        <div className="card noprint" style={{ marginBottom: 12 }}>
          <div className="ff-grid">
            <label className="ff-f"><span>לקוח</span><select className="f" value={job.ClientId} onChange={e => pick(e.target.value, '')}><option value="">בחירת לקוח…</option>{[...db.clients].sort((a, b) => a.Title.localeCompare(b.Title)).map(c => <option key={c.id} value={c.id}>{c.Title}</option>)}</select></label>
            <label className="ff-f"><span>יחידה (ממלא את הפרטים לבד)</span><select className="f" value={job.UnitId} onChange={e => pick(job.ClientId, e.target.value)} disabled={!job.ClientId}><option value="">יחידה חדשה / לא ברשימה</option>{units.map(u => <option key={u.id} value={u.id}>{[u.Title, u.Serial, u.Room].filter(Boolean).join(' · ')}</option>)}</select></label>
          </div>
        </div>
      )}
      {copied && <div className="banner noprint">נתוני המכשיר הועתקו מהבדיקה הקודמת ({copied}). נשאר רק למדוד.</div>}
      {ex && ST(job.Status) !== 'טיוטה' && <Approval job={job} setJob={setJob} saveNow={saveNow} F={F} />}
      {job.JobId && db.jobs.some(j => j.id === job.JobId) && <div className="noprint" style={{ marginBottom: 8 }}><a className="btn sm w" href={'#/jobs/' + job.JobId}>← חזרה לעבודה</a></div>}
      {job.ReturnNote && ST(job.Status) === 'טיוטה' && <div className="banner noprint" style={{ background: 'var(--r2)', color: 'var(--r)' }}>הוחזר לתיקון: {job.ReturnNote}</div>}
      <F.C d={d} set={set} db={db} job={job} />
      {ex && <div className="noprint" style={{ marginTop: 16 }}><button className="btn r" onClick={async () => { if (await ask('למחוק את הטופס?')) { await remove('jobs', ex.id); location.hash = '#/reports'; } }}>מחיקת הטופס</button></div>}
    </div>
  );
}

// Approval chain: technician → office issues the report (הופק) → QA approves (נבדק QA)
function Approval({ job, setJob, saveNow, F }) {
  const { db, update, user, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const st = ST(job.Status); const d = job.Data || {};
  const R = REPORTS[job.FormType];
  const me = user?.name || '';
  const autoNo = () => { const t = (d.TestDate || today()).split('-'); const base = `PA${t[2]}${t[1]}${t[0]}`; const n = db.jobs.filter(j => (j.ReportNo || '').startsWith(base)).length + 1; return base + String(n).padStart(2, '0'); };
  const excel = async () => {
    const p = R.problem({ ...job, ReportNo: job.ReportNo || autoNo() }); if (p) { toast(p); return; }
    setBusy(true);
    try { download(await R.build({ ...job, ReportNo: job.ReportNo || autoNo() }), R.name(job)); } catch (e) { toast('שגיאה בהפקת הדוח: ' + e.message); }
    setBusy(false);
  };
  const issue = async () => { await saveNow({ Status: 'ממתין ל-QA', IssuedBy: me, IssuedAt: today(), ReportNo: job.ReportNo || autoNo() }); toast('הדוח הופק ועבר לבדיקת QA'); };
  const approve = async () => {
    await saveNow({ Status: 'אושר', QaBy: me, QaAt: today() });
    if (job.UnitId && db.units.find(u => u.id === job.UnitId)) await update('units', job.UnitId, { LastTest: d.TestDate, ValidUntil: d.ValidUntil, Result: d.Conclusion === 'שמיש' ? 'תקין' : 'לא תקין' });
    toast('הדוח אושר. תוקף היחידה עודכן');
    await publish({ ...job, Status: 'אושר', QaBy: me, QaAt: today() });
  };
  const publish = async (j = job) => {
    if (DEMO || !R) return;
    const setting = (db.settings || []).find(s => s.Key === 'portal');
    if (!setting?.DriveId) { toast('הדוח אושר. כדי שיעלה אוטומטית לפורטל ול־FS – יש להשלים פעם אחת את מסך "פורטל לקוח"'); return; }
    setBusy(true);
    try { toast(await publishReport({ ...j, ReportNo: j.ReportNo || autoNo() }, db, update, setting)); setJob(x => ({ ...x, PortalAt: today(), PortalError: '' })); }
    catch (e) { await update('jobs', j.id, { PortalError: e.message }); setJob(x => ({ ...x, PortalError: e.message })); toast('הדוח אושר, אבל הפרסום לפורטל נכשל: ' + e.message); }
    setBusy(false);
  };
  const back = async () => { const why = await askText('מה צריך לתקן?'); if (why === null || why === undefined) return; await saveNow({ Status: 'טיוטה', ReturnNote: why }); toast('הוחזר לטכנאי לתיקון'); };
  return (
    <div className="card noprint ff-appr">
      <div className="ff-steps">{STEPS.map((s, i) => <span key={s} className={STEPS.indexOf(st) >= i ? 'done' : ''}>{i + 1}. {s}</span>)}</div>
      <div className="ff-grid" style={{ marginTop: 10 }}>
        <label className="ff-f"><span>מספר דו״ח</span><input className="f" value={job.ReportNo ?? ''} placeholder={autoNo()} onChange={e => setJob(j => ({ ...j, ReportNo: e.target.value }))} onBlur={() => saveNow({ ReportNo: job.ReportNo })} /></label>
        <div className="ff-f"><span>בוצע</span><b>{d.TechName || '—'} · {fmtDate(d.TestDate)}</b></div>
        <div className="ff-f"><span>הופק</span><b>{job.IssuedBy ? `${job.IssuedBy} · ${fmtDate(job.IssuedAt)}` : '—'}</b></div>
        <div className="ff-f"><span>נבדק QA</span><b>{job.QaBy ? `${job.QaBy} · ${fmtDate(job.QaAt)}` : '—'}</b></div>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        {R && <button className="btn" disabled={busy} onClick={excel}>{busy ? 'מכין…' : '⬇ הורדת הדוח (Excel)'}</button>}
        {!R && F.test && <span className="muted">תבנית Excel לטופס הזה תתווסף בשלב הבא</span>}
        {st === 'ממתין להפקה' && <button className="btn g" onClick={issue}>בדקתי – הדוח הופק, העבר ל־QA</button>}
        {st === 'ממתין ל-QA' && <button className="btn g" onClick={approve}>אישור QA – הדוח מאושר</button>}
        {st !== 'אושר' && <button className="btn r" onClick={back}>החזרה לטכנאי לתיקון</button>}
        {st === 'אושר' && R && !DEMO && <button className="btn w" disabled={busy} onClick={() => publish()}>{job.PortalAt ? 'פרסום מחדש לפורטל' : 'פרסום לפורטל ול־FS'}</button>}
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        {job.PortalAt && <span>✓ עלה לפורטל הלקוח ונשמר ב־FS ב־{fmtDate(job.PortalAt)}{job.FsPath ? ` · ${job.FsPath}` : ''}</span>}
        {job.PortalError && <span style={{ color: 'var(--r)' }}>הפרסום לפורטל נכשל: {job.PortalError}</span>}
      </div>
    </div>
  );
}
