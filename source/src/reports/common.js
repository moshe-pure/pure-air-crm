// Shared parts of every company report: cover, detail boxes, notes.
import { dmy, my } from './excel.js';

export const ok = v => (v === 'תקין' ? 1 : v === 'לא תקין' ? -1 : '');
export const NA = v => (v === undefined || v === null || String(v).trim() === '' ? 'N/A' : v);
export const blank = v => (v === undefined || v === null || String(v).trim() === '' ? '' : v);
export const worst = (...v) => (v.includes('לא תקין') ? -1 : v.includes('תקין') ? 1 : '');

export function cover(s, job, unitLabel) {
  const d = job.Data || {};
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';
  s.text('C9', `מס"ד ${d.UnitNo || ''}`);
  s.text('C11', d.Client || '');
  s.text('C12', loc);
  s.text('D15', d.TechName || '');
  s.text('H15', dmy(d.TestDate));
  s.text('H16', dmy(job.IssuedAt || d.TestDate));
  s.text('H17', dmy(job.QaAt || job.IssuedAt || d.TestDate));
  s.text('C21', `תאריך הבדיקה: ${dmy(d.TestDate)}`);
  s.text('C22', `תאריך הבדיקה הבאה: ${my(d.ValidUntil)}`);
  s.text('C24', `מספר דו"ח: ${job.ReportNo || ''}`);
}

export function boxes(b, job, model) {
  const d = job.Data || {};
  const pass = d.Conclusion === 'שמיש';
  Object.assign(b, {
    'שם הלקוח / החברה': d.Client, 'כתובת למשלוח דואר': [d.Address, d.City].filter(Boolean).join(', '), 'איש קשר': d.Contact, 'טלפון': d.Phone,
    'דואר אלקטרוני (משלוח הדו"ח)': d.Email, 'סוג ציוד / דגם': d.Model || model, 'תוצרת': d.Maker, "מס' סידורי": d.UnitNo,
    'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'בניין': d.Building, 'קומה': d.Floor, 'מחלקה': d.Dept, 'חדר': d.Room, "מס' לקוח": d.ClientNo,
    'יחידה פעילה': 'כן', 'תאריך הבדיקה': dmy(d.TestDate), 'מבצע הבדיקה': d.TechName,
    // failed unit: red boxes and "פסול" (never green)
    'בתוקף עד': pass ? my(d.ValidUntil) : { v: 'פסול', fill: 'FFC7CE', line: 'C00000' },
    'תוצאת הבדיקה': pass ? 'תקין' : { v: 'לא תקין', fill: 'FFC7CE', line: 'C00000' },
  });
  return pass;
}

export const recommendation = (pass, d, what) => (pass ? `בדיקה תקופתית חוזרת אחת לשנה – עד ${my(d.ValidUntil)}.` : `יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש ב${what}.`);
export const fileName = (title, d) => `${title} ${d.UnitNo || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' ');

// ISO 14644-1, formula A.2: V = 20 / (class limit of the largest particle size tested) × 1000 litres, at least 2 litres
export function sampleVol(limit) { if (!limit) return null; const v = Math.max(2, (20 / limit) * 1000); return v >= 100 ? Math.ceil(v) : Math.ceil(v * 10) / 10; }
export const volText = v => (v >= 1000 ? `${v.toLocaleString('en-US')} ליטר (${(v / 1000).toLocaleString('en-US')} מ"ק)` : `${v.toLocaleString('en-US')} ליטר`);
