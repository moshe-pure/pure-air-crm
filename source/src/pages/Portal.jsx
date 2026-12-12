// פורטל לקוח – מסך ההגדרות והמעקב לצוות: חיבור חד-פעמי למיקרוסופט, בחירת תיקיית הדוחות ב־FS,
// מד אחסון, דוחות שפורסמו, אנשי קשר עם גישה, ויומן כניסות של לקוחות.
import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { ask } from '../lib/dialog.jsx';
import { DEMO } from '../lib/api.js';
import { fmtDate } from '../lib/util.js';
import { portalApi, connectMicrosoft, msConnected, listLibraries, guessFs, sendLink, PORTAL_URL } from '../lib/portal.js';

const mb = n => (n / 1024 / 1024).toFixed(1) + ' MB';

export default function Portal() {
  const { db, add, update, toast } = useStore();
  const st = (db.settings || []).find(s => s.Key === 'portal');
  const [ms, setMs] = useState(null), [libs, setLibs] = useState(null), [stat, setStat] = useState(null), [busy, setBusy] = useState('');
  const clientName = id => db.clients.find(c => c.id === id)?.Title || '—';
  const contact = id => db.contacts.find(c => c.id === id);
  const access = db.contacts.filter(c => c.PortalAccess);

  const loadStat = async () => { try { setStat(await portalApi('status')); } catch (e) { setStat({ error: e.message }); } };
  useEffect(() => { if (DEMO) return; msConnected().then(setMs); loadStat(); }, []);

  const connect = async () => {
    setBusy('ms');
    try { await connectMicrosoft(); setMs(true); toast('החיבור למיקרוסופט הצליח'); const l = await listLibraries(); setLibs(l); const g = guessFs(l); if (g && !st?.DriveId) await saveLib(g); }
    catch (e) { toast('החיבור נכשל: ' + e.message); }
    setBusy('');
  };
  const loadLibs = async () => { setBusy('libs'); try { setLibs(await listLibraries()); } catch (e) { toast(e.message); } setBusy(''); };
  const saveLib = async l => {
    const rec = { Key: 'portal', DriveId: l.id, DriveName: l.name, DriveWeb: l.web, Folder: st?.Folder || 'דוחות מאושרים' };
    if (st) await update('settings', st.id, rec); else await add('settings', rec);
    toast('תיקיית הדוחות נשמרה: ' + l.name);
  };

  if (DEMO) return <><div className="top"><h1>פורטל לקוח</h1></div><div className="card empty">הפורטל עובד רק במערכת האמיתית, לא במצב הדגמה.</div></>;

  const ready = ms && st?.DriveId && stat?.blob;
  const pct = stat?.quota ? Math.min(100, (stat.used / stat.quota) * 100) : 0;
  return (
    <>
      <div className="top"><h1>פורטל לקוח</h1><span className="sp" /><a className="btn w" href={PORTAL_URL} target="_blank" rel="noreferrer">פתיחת הפורטל</a></div>
      <div className={'banner'} style={{ background: ready ? 'var(--g2)' : 'var(--o2)', color: ready ? 'var(--g)' : 'var(--o)', marginBottom: 12 }}>
        {ready ? 'הפורטל פעיל: כל דוח שמאושר ב־QA נשמר ב־FS, הופך ל־PDF, עולה לפורטל ונשלח ללקוח במייל – אוטומטית.' : 'כדי שהפורטל יעבוד אוטומטית צריך להשלים את השלבים שמסומנים למטה (פעם אחת בלבד).'}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 12 }}>
        <div className="card"><div className="lbl">1. חיבור למיקרוסופט</div>
          {ms === null ? <div className="muted">בודק…</div> : ms ? <b style={{ color: 'var(--g)' }}>✓ מחובר</b> : <>
            <div className="muted" style={{ margin: '6px 0' }}>פעם אחת: יקפוץ חלון של מיקרוסופט – לוחצים "אישור". זה מאפשר למערכת לשלוח מיילים מה־Outlook שלך ולשמור דוחות ב־FS.</div>
            <button className="btn" disabled={busy === 'ms'} onClick={connect}>{busy === 'ms' ? 'מתחבר…' : 'חיבור למיקרוסופט'}</button></>}
        </div>
        <div className="card"><div className="lbl">2. תיקיית הדוחות ב־FS</div>
          {st?.DriveId ? <><b>✓ {st.DriveName}</b><div className="muted">{st.Folder} › שנה › שם הלקוח</div></> : <div className="muted">עדיין לא נבחרה</div>}
          {ms && <button className="btn sm w" style={{ marginTop: 6 }} disabled={busy === 'libs'} onClick={loadLibs}>{busy === 'libs' ? 'טוען…' : st?.DriveId ? 'שינוי' : 'בחירת תיקייה'}</button>}
          {libs && <select className="f" style={{ marginTop: 6 }} value={st?.DriveId || ''} onChange={e => { const l = libs.find(x => x.id === e.target.value); if (l) saveLib(l); }}><option value="">בחירה…</option>{libs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}
        </div>
        <div className="card"><div className="lbl">3. אחסון הפורטל</div>
          {!stat ? <div className="muted">בודק…</div> : stat.error ? <div style={{ color: 'var(--r)' }}>{stat.error}</div> : !stat.blob ? <div style={{ color: 'var(--o)' }}>האחסון עוד לא חובר לשרת</div> : <>
            <b>{mb(stat.used)} מתוך {mb(stat.quota)}</b>
            <div style={{ height: 8, background: 'var(--line)', borderRadius: 4, marginTop: 6 }}><div style={{ width: pct + '%', height: 8, borderRadius: 4, background: pct > 80 ? 'var(--r)' : pct > 60 ? 'var(--o)' : 'var(--g)' }} /></div>
            {pct > 70 && <div style={{ color: 'var(--r)', marginTop: 6 }}>האחסון מתמלא – כדאי לעבור לתוכנית Pro של Vercel.</div>}</>}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
        <div className="card"><b>אנשי קשר עם גישה לפורטל ({access.length})</b>
          <div className="muted" style={{ margin: '4px 0 8px' }}>נותנים גישה בכרטיס הלקוח: לוחצים על איש הקשר ומסמנים "גישה לפורטל". הוא מקבל מייל עם קישור אישי.</div>
          {!access.length ? <div className="empty">אין עדיין.</div> :
            <table className="t"><thead><tr><th>איש קשר</th><th>לקוח</th><th>כניסה אחרונה</th><th /></tr></thead>
              <tbody>{access.map(c => { const t = (stat?.tokens || []).find(x => x.contact_id === c.id); return <tr key={c.id}>
                <td><b>{c.Title}</b><div className="muted ltr" style={{ fontSize: 12 }}>{c.Email}</div></td><td>{clientName(c.ClientId)}</td>
                <td>{t?.last_used ? fmtDate(String(t.last_used).slice(0, 10)) : t ? 'עוד לא נכנס' : 'אין קישור פעיל'}</td>
                <td><button className="btn sm w" disabled={!ms} onClick={async () => { try { await sendLink(c, 'invite'); toast('נשלח קישור חדש ל־' + c.Email); loadStat(); } catch (e) { toast(e.message); } }}>שליחת קישור</button></td></tr>; })}</tbody></table>}
        </div>
        <div className="card"><b>דוחות בפורטל ({stat?.files?.length || 0})</b>
          {!stat?.files?.length ? <div className="empty">עוד לא פורסמו דוחות. דוח עולה לפורטל אוטומטית כשחנה מאשרת אותו ב־QA.</div> :
            <table className="t" style={{ marginTop: 8 }}><thead><tr><th>לקוח</th><th>דוח</th><th>תאריך</th><th>גודל</th><th /></tr></thead>
              <tbody>{stat.files.slice(0, 100).map(f => <tr key={f.id}><td>{clientName(f.client_id)}</td><td>{f.unit || f.title}<div className="muted" style={{ fontSize: 12 }}>{f.report_no}</div></td><td>{fmtDate(f.test_date)}</td><td>{mb(f.size)}</td>
                <td><button className="btn sm r" onClick={async () => { if (await ask('להסיר את הדוח מהפורטל? (הקובץ ב־FS נשאר)')) { await portalApi('delete', { id: f.id }); loadStat(); } }}>הסרה</button></td></tr>)}</tbody></table>}
        </div>
      </div>
      {stat?.log?.length > 0 && <div className="card" style={{ marginTop: 12 }}><b>פעילות לקוחות אחרונה</b>
        <table className="t" style={{ marginTop: 8 }}><tbody>{stat.log.slice(0, 15).map((l, i) => <tr key={i}><td>{fmtDate(String(l.at).slice(0, 10))} {String(l.at).slice(11, 16)}</td><td>{l.event === 'login' ? 'כניסה' : 'הורדת דוח'}</td><td>{contact(l.contact_id)?.Title || '—'}</td><td>{clientName(l.client_id)}</td></tr>)}</tbody></table></div>}
    </>
  );
}
