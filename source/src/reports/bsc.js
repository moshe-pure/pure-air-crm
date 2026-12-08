// Form 10-01 → company report "מנדף ביולוגי – EN 12469" (template: דוח לדוגמה - מנדף ביולוגי - EN 12469.xlsx)
import { fillTemplate, dmy, my } from './excel.js';

const ok = v => (v === 'תקין' ? 1 : v === 'לא תקין' ? -1 : '');
const NA = v => (v === undefined || v === null || String(v).trim() === '' ? 'N/A' : v);
const blank = v => (v === undefined || v === null || String(v).trim() === '' ? '' : v);
const WIDTH_MM = { '1.5': 1500, '1.8': 1800 };
const PTS = ['B', 'D', 'F', 'H'];

export function bscProblem(job) {
  const d = job.Data || {};
  if (d.SupplyReq === 'ANNEX') return 'דוח לפי EU GMP Annex 1 (Grade A) – יתווסף בשלב הבא. כרגע יש תבנית EN 12469.';
  if (!d.Conclusion) return 'חסרה מסקנה בטופס';
  return null;
}

export function bscFileName(job) {
  const d = job.Data || {};
  return `דוח מנדף ביולוגי ${d.UnitNo || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' ');
}

export function buildBsc(job) {
  const d = job.Data || {};
  const n = d.Width === '1.5' ? 10 : d.Width === '1.8' ? 12 : 6;
  const pts = Array.from({ length: n }, (_, i) => blank(d['sv' + i]));
  const place = [...pts, ...Array(Math.max(0, (n > 8 ? 12 : 8) - n)).fill('N/A')];
  const pass = d.Conclusion === 'שמיש';
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';

  return fillTemplate('/templates/bsc-en12469.xlsx', (s, b) => {
    // Cover
    s.text('C9', `מס"ד ${d.UnitNo || ''}`);
    s.text('C11', d.Client || '');
    s.text('C12', loc);
    s.text('D15', d.TechName || '');
    // dates as text so they never turn into ### in the narrow cover column
    s.text('H15', dmy(d.TestDate));
    s.text('H16', dmy(job.IssuedAt || d.TestDate));
    s.text('H17', dmy(job.QaAt || job.IssuedAt || d.TestDate));
    s.text('C21', `תאריך הבדיקה: ${dmy(d.TestDate)}`);
    s.text('C22', `תאריך הבדיקה הבאה: ${my(d.ValidUntil)}`);
    s.text('C24', `מספר דו"ח: ${job.ReportNo || ''}`);
    s.text('B89', `אפיון המנדף: מנדף ביולוגי מס"ד ${d.UnitNo || ''}`);

    // Detail boxes
    Object.assign(b, {
      'שם הלקוח / החברה': d.Client, 'כתובת למשלוח דואר': [d.Address, d.City].filter(Boolean).join(', '), 'איש קשר': d.Contact, 'טלפון': d.Phone,
      'דואר אלקטרוני (משלוח הדו"ח)': d.Email, 'סוג ציוד / דגם': d.Model || 'מנדף ביולוגי', 'תוצרת': d.Maker, "מס' סידורי": d.UnitNo,
      'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'בניין': d.Building, 'קומה': d.Floor, 'מחלקה': d.Dept, 'חדר': d.Room, "מס' לקוח": d.ClientNo,
      'יחידה פעילה': 'כן', 'תאריך הבדיקה': dmy(d.TestDate), 'מבצע הבדיקה': d.TechName,
      // failed unit: red boxes and "פסול" (never green)
      'בתוקף עד': pass ? my(d.ValidUntil) : { v: 'פסול', fill: 'FFC7CE', line: 'C00000' },
      'תוצאת הבדיקה': pass ? 'תקין' : { v: 'לא תקין', fill: 'FFC7CE', line: 'C00000' },
    });

    // Filters
    s.text('D112', NA(d.hepaSupSku)); s.set('I112', NA(d.hepaSupQty)); s.text('D113', NA(d.hepaExhSku)); s.set('I113', NA(d.hepaExhQty));
    ['F', 'G', 'H'].forEach(c => { s.set(c + '112', 'N/A'); s.set(c + '113', 'N/A'); });
    s.set('D118', WIDTH_MM[d.Width] || 'N/A'); s.set('D119', 'N/A');
    s.text('D120', d.SpeedA && d.SpeedB ? `${d.SpeedA} מתוך ${d.SpeedB}` : 'N/A');
    s.text('H118', +d.UvQty > 0 ? 'קיימת' : 'N/A');
    s.text('H119', d.g5 ? 'קיימת' : 'N/A');
    s.text('H120', d.Gauge ? `\u200E${d.Gauge}${d.GaugeUnit ? ' ' + d.GaugeUnit : ''}` : 'N/A'); // LRM keeps "250 PA" in the right order in an RTL cell

    // General check: שלמות, מפוחים, מסננים, פתח חזיתי, UV, התרעה
    s.set('G129', ok(d.g0)); s.set('G130', ok(d.g2)); s.set('G131', ok(d.g3)); s.set('G132', ok(d.g1));
    s.set('G133', +d.UvQty > 0 ? 1 : 'N/A'); s.set('G134', ok(d.g5));

    // Downflow velocity
    place.slice(0, 4).forEach((v, i) => s.set(PTS[i] + '150', v));
    place.slice(4, 8).forEach((v, i) => s.set(PTS[i] + '153', v));
    if (n <= 8) {
      s.formula('D156', s.getFormula('D156').replace('<8', `<${n}`));
    } else {
      const r152 = s.row(152), r153 = s.row(153), r155 = s.row(155), r156 = s.row(156);
      const avg = s.getFormula('B156').replace('B153:I153)', 'B153:I153,B156:I156)');
      const res = s.getFormula('D156').replace(/B153:I153\)/g, 'B153:I153,B156:I156)').replace(/B156\*/g, 'B158*').replace(/B156>=/g, 'B158>=').replace(/B156<=/g, 'B158<=').replace('<8', `<${n}`);
      const ren = (xml, from, to) => xml.replace(new RegExp(`r="([A-Z])${from}"`, 'g'), `r="$1${to}"`).replace(`<row r="${from}"`, `<row r="${to}"`);
      // rows 155-158 sit above the page footer (row 159), so the table stays on the same page
      let a = ren(r152, 152, 155); [9, 10, 11, 12].forEach(k => { a = a.replace(`<t>נקודה ${k - 4}</t>`, `<t>נקודה ${k}</t>`); });
      s.setRow(158, ren(r156, 156, 158).replace(/ht="[\d.]+"/, 'ht="24"'));
      s.setRow(157, ren(r155, 155, 157).replace(/ht="[\d.]+"/, 'ht="28"'));
      s.setRow(156, ren(r153, 153, 156));
      s.setRow(155, a);
      place.slice(8, 12).forEach((v, i) => s.set(PTS[i] + '156', v));
      s.formula('B158', avg); s.formula('D158', res);
      s.setMerges(['B155:C155', 'D155:E155', 'F155:I155', 'B156:C156', 'D156:E156', 'F156:I156'],
        ['B155:C155', 'D155:E155', 'F155:G155', 'H155:I155', 'B156:C156', 'D156:E156', 'F156:G156', 'H156:I156', 'B157:C157', 'D157:E157', 'F157:I157', 'B158:C158', 'D158:E158', 'F158:I158']);
      ['B208', 'B213'].forEach(r => s.formula(r, s.getFormula(r).replace('COUNTIF(D156,-1)', 'COUNTIF(D158,-1)')));
      s.x = s.x.replace('<conditionalFormatting sqref="D156">', '<conditionalFormatting sqref="D158">'); // green/red result colour follows the moved result cell
    }

    // Inflow
    [0, 1, 2, 3].forEach(i => s.set(PTS[i] + '171', blank(d['iv' + i])));
    // HEPA penetration
    s.set('F182', blank(d.hepaSupPen)); s.set('F183', blank(d.hepaExhPen));
    // Smoke
    [0, 1, 2, 3].forEach(i => s.set('G' + (194 + i), ok(d['s' + i])));
    // Notes and recommendation
    s.text('B204', d.Notes || 'N/A');
    s.text('B212', pass ? `בדיקה תקופתית חוזרת אחת לשנה – עד ${my(d.ValidUntil)}.` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש במנדף.');
  });
}
