// Client portal – staff side. Approved reports are saved to the company file library (SharePoint/OneDrive),
// converted to PDF by Microsoft, copied to the private portal storage, and the client is e-mailed a personal link.
// Mail goes out from the signed-in employee's Outlook. Nothing here runs in demo mode.
import { idToken, graphToken } from './auth.js';
import { DEMO } from './api.js';
import { REPORTS } from '../reports/index.js';

export const PORTAL_URL = `${location.origin}/portal`;
const G = 'https://graph.microsoft.com/v1.0';

export async function portalApi(a, body) {
  const r = await fetch(`/api/portal?a=${a}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await idToken()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'storage full' ? 'אחסון הפורטל מלא' : `שגיאת פורטל ${r.status}: ${j.error || ''}`);
  return j;
}

async function graph(path, { method = 'GET', body, raw, type, interactive } = {}) {
  const tok = await graphToken(interactive);
  const r = await fetch(path.startsWith('http') ? path : G + path, { method, headers: { Authorization: `Bearer ${tok}`, ...(type ? { 'Content-Type': type } : body && !raw ? { 'Content-Type': 'application/json' } : {}) }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  if (!r.ok) throw new Error(`מיקרוסופט ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r;
}

export const connectMicrosoft = () => graphToken(true);
export async function msConnected() { try { await graphToken(false); return true; } catch { return false; } }

// All document libraries the employee can reach, as "Site – Library"
export async function listLibraries() {
  const sites = (await (await graph('/sites?search=*&$top=50')).json()).value || [];
  const out = [];
  for (const s of sites) {
    try { for (const d of (await (await graph(`/sites/${s.id}/drives`)).json()).value || []) out.push({ id: d.id, name: `${s.displayName} – ${d.name}`, web: d.webUrl }); } catch {}
  }
  try { const d = await (await graph('/me/drive')).json(); out.push({ id: d.id, name: 'OneDrive האישי שלי', web: d.webUrl }); } catch {}
  return out;
}
export const guessFs = libs => libs.find(l => /fs/i.test(l.name) && /pure/i.test(l.name)) || libs.find(l => /fs/i.test(l.name)) || null;

const safe = s => String(s || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'ללא שם';
const encPath = p => p.split('/').map(encodeURIComponent).join('/');
async function saveFile(driveId, path, blob, type) {
  const r = await graph(`/drives/${driveId}/root:/${encPath(path)}:/content?@microsoft.graph.conflictBehavior=replace`, { method: 'PUT', raw: blob, type });
  return r.json();
}
async function toPdf(driveId, itemId) {
  const r = await graph(`/drives/${driveId}/items/${itemId}/content?format=pdf`);
  return r.blob();
}
const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

export async function sendMail(to, subject, html) {
  await graph('/me/sendMail', { method: 'POST', body: { message: { subject, body: { contentType: 'HTML', content: html }, toRecipients: to.map(a => ({ emailAddress: { address: a } })), replyTo: [{ emailAddress: { address: 'office@pure-air-projects.co.il' } }] }, saveToSentItems: true } });
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mailHtml = (hello, lines, link) => `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;color:#0f1e33;line-height:1.6;max-width:560px">
<p>${esc(hello)}</p>${lines.map(l => `<p>${l}</p>`).join('')}
<p style="margin:22px 0"><a href="${link}" style="background:#0b5cab;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">כניסה לפורטל הלקוחות</a></p>
<p style="font-size:13px;color:#5b6b80">הקישור אישי עבורך – נא לא להעביר אותו לאחרים. הוא בתוקף 180 יום, וכל מייל חדש מאיתנו מכיל קישור מעודכן.</p>
<p>בברכה,<br>פיור-אייר פרוג׳קטס בע״מ<br>04-600-1112 · office@pure-air-projects.co.il</p></div>`;

const portalContacts = (db, clientId) => (db.contacts || []).filter(c => c.ClientId === clientId && c.PortalAccess && c.Email);

export async function sendLink(contact, kind = 'invite', extra = []) {
  const { token } = await portalApi('token', { contactId: contact.id });
  const link = `${PORTAL_URL}?t=${token}`;
  const subj = { invite: 'פורטל הלקוחות של פיור-אייר פרוג׳קטס', report: 'דוח בדיקה חדש זמין בפורטל', reminder: 'תזכורת: מועד בדיקה תקופתית מתקרב' }[kind];
  const lines = { invite: ['פתחנו עבורך גישה לפורטל הלקוחות שלנו. בפורטל אפשר לראות ולהוריד את כל דוחות הבדיקה של החברה שלכם, ולראות מתי כל יחידה צריכה את הבדיקה הבאה.'], report: extra, reminder: extra }[kind];
  await sendMail([contact.Email], subj, mailHtml(`שלום ${contact.Title || ''},`, lines, link));
}

// Full publish of one approved report. Returns a short summary for the toast.
export async function publishReport(job, db, update, setting) {
  if (DEMO) return 'במצב הדגמה לא מפרסמים לפורטל';
  const R = REPORTS[job.FormType]; if (!R) throw new Error('אין תבנית דוח לטופס הזה');
  if (!setting?.DriveId) throw new Error('לא נבחרה תיקיית הדוחות במסך פורטל לקוח');
  const d = job.Data || {};
  const client = db.clients.find(c => c.id === job.ClientId);
  const unit = db.units.find(u => u.id === job.UnitId);
  const year = (d.TestDate || job.QaAt || '').slice(0, 4) || String(new Date().getFullYear());
  const folder = `${setting.Folder || 'דוחות מאושרים'}/${year}/${safe(client?.Title)}`;
  const base = safe(R.name(job).replace(/\.xlsx$/i, ''));
  const xlsx = await R.build(job);
  const item = await saveFile(setting.DriveId, `${folder}/${base}.xlsx`, xlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const pdf = await toPdf(setting.DriveId, item.id);
  await saveFile(setting.DriveId, `${folder}/${base}.pdf`, pdf, 'application/pdf');
  const title = `${unit?.Title || d.UnitType || ''} ${unit?.Serial || d.Serial || ''}`.trim();
  await portalApi('upload', { clientId: job.ClientId, jobId: job.id, pdf: await b64(pdf), title: R.title?.(job) || base, unit: title, reportNo: job.ReportNo || '', testDate: d.TestDate || '', validUntil: d.ValidUntil || '', result: d.Conclusion || '' });
  const to = portalContacts(db, job.ClientId);
  for (const c of to) await sendLink(c, 'report', [`דוח בדיקה חדש עבור <b>${esc(title || 'היחידה שלכם')}</b> אושר ומחכה לך בפורטל.`, d.ValidUntil ? `הבדיקה הבאה נדרשת עד ${esc(d.ValidUntil.split('-').reverse().join('/'))}.` : '']);
  await update('jobs', job.id, { PortalAt: new Date().toISOString().slice(0, 10), FsPath: `${folder}/${base}.pdf`, PortalError: '' });
  return to.length ? `הדוח נשמר ב־FS, עלה לפורטל ונשלח ל־${to.length} אנשי קשר` : 'הדוח נשמר ב־FS ועלה לפורטל (ללקוח אין עדיין איש קשר עם גישה לפורטל)';
}

// Once a day (when any employee opens the system): remind clients 30 days before a unit's test is due.
export async function runReminders(db, update, add) {
  if (DEMO) return;
  const today = new Date().toISOString().slice(0, 10);
  const st = (db.settings || []).find(s => s.Key === 'portal');
  if (!st || st.LastReminders === today || !(await msConnected())) return;
  await update('settings', st.id, { LastReminders: today });
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const due = (db.units || []).filter(u => u.ValidUntil && u.ValidUntil <= soon && u.ValidUntil >= today && u.RemindedFor !== u.ValidUntil);
  const byClient = {};
  for (const u of due) (byClient[u.ClientId] ||= []).push(u);
  for (const [cid, units] of Object.entries(byClient)) {
    const to = portalContacts(db, cid); if (!to.length) continue;
    const list = units.map(u => `• ${esc(u.Title)}${u.Serial ? ' ' + esc(u.Serial) : ''}${u.Room ? ' – ' + esc(u.Room) : ''}: בתוקף עד ${esc(u.ValidUntil.split('-').reverse().join('/'))}`).join('<br>');
    try {
      for (const c of to) await sendLink(c, 'reminder', ['תוקף הבדיקה התקופתית של היחידות הבאות מסתיים בחודש הקרוב:', list, 'לתיאום מועד בדיקה אפשר להשיב למייל הזה או להתקשר 04-600-1112.']);
      for (const u of units) await update('units', u.id, { RemindedFor: u.ValidUntil });
    } catch (e) { console.warn('reminder', e); }
  }
}
