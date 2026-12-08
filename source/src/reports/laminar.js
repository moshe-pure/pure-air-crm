// Form 09-01 → "יחידה למינרית" report (EU GMP Annex 1 – Grade A, or ISO 14644-1 – ISO 5)
// Built on the company's Grade A hood template; every hood-specific line is rewritten for a laminar unit.
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, overall, kit } from './layout.js';
import { boxes, volText } from './common.js';
import { SMOKE0901 } from '../forms/Form0901.jsx';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SMOKE_OK = ['זרימה אחידה כלפי מטה, ללא מערבולות', 'ללא חזרת אוויר אל אזור העבודה', 'האוויר יוצא החוצה לכל אורך הפתח', 'ללא מערבולות וללא חזרת אוויר'];
const maxOf = (d, k) => { const v = [0, 1, 2].map(i => num(d[`${k}_${i}`])).filter(x => x !== null); return v.length ? Math.max(...v) : null; };

export const laminarProblem = job => (!job.Data?.Conclusion ? 'חסרה מסקנה בטופס' : null);
export const laminarFileName = job => { const d = job.Data || {}; return `דוח יחידה למינרית ${d.UnitNo || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

// Measurement map: unit outline, 8 velocity points, particle points, legend and title block (black & white, CAD style)
async function drawMap(d, annex, title) {
  const W = 3000, H = 3540, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#000'; g.fillStyle = '#000';
  g.lineWidth = 10; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 3; g.strokeRect(70, 70, W - 140, H - 140);
  const font = (px, b) => { g.font = `${b ? 'bold ' : ''}${px}px David, Arial`; };
  g.textAlign = 'center'; g.direction = 'rtl'; font(76, true); g.fillText(`${title} – מיפוי נקודות המדידה`, W / 2, 190);
  // unit (plan view)
  const x0 = 420, y0 = 420, w = 2160, h = 1180;
  g.lineWidth = 8; g.strokeRect(x0, y0, w, h);
  g.save(); g.setLineDash([30, 20]); g.lineWidth = 4; g.strokeRect(x0 + 80, y0 + 80, w - 160, h - 160); g.restore();
  font(54); g.fillText(`מסנן אספקה HEPA${d.sfW && d.sfL ? ` ${d.sfW}X${d.sfL}` : ''}`, W / 2, y0 + 150);
  const pts = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) pts.push([x0 + w - 300 - k * ((w - 600) / 3), y0 + 400 + r * 420]);
  pts.forEach(([x, y], i) => { g.lineWidth = 5; g.beginPath(); g.arc(x, y, 46, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - 70, y); g.lineTo(x + 70, y); g.moveTo(x, y - 70); g.lineTo(x, y + 70); g.stroke(); font(60, true); g.fillText(String(i + 1), x + 95, y - 55); });
  const parts = annex ? [[W / 2, y0 + h / 2 + 10]] : [[x0 + 420, y0 + h / 2 + 10], [W / 2, y0 + h / 2 + 10], [x0 + w - 420, y0 + h / 2 + 10]];
  parts.forEach(([x, y], i) => { g.lineWidth = 5; g.beginPath(); g.moveTo(x, y - 55); g.lineTo(x + 50, y + 35); g.lineTo(x - 50, y + 35); g.closePath(); g.stroke(); font(52, true); g.fillText(`P${i + 1}`, x, y + 110); });
  // front opening
  font(56); g.fillText('פתח העבודה (חזית)', W / 2, y0 + h + 120); g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0 + h + 40); g.lineTo(x0 + w, y0 + h + 40); g.stroke();
  // dimensions
  if (num(d.WorkW)) { g.strokeStyle = '#1f4e9c'; g.fillStyle = '#1f4e9c'; g.lineWidth = 4; const yy = y0 - 70; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + w, yy); [x0, x0 + w].forEach(x => { g.moveTo(x - 25, yy + 25); g.lineTo(x + 25, yy - 25); }); g.stroke(); font(56); g.fillText(`${(+d.WorkW).toFixed(2)}`, W / 2, yy - 30); g.strokeStyle = '#000'; g.fillStyle = '#000'; }
  // legend
  const ly = 2050, bx = (x, y, ww, hh, t) => { g.lineWidth = 4; g.strokeRect(x, y, ww, hh); g.beginPath(); g.moveTo(x, y + 110); g.lineTo(x + ww, y + 110); g.stroke(); font(58, true); g.fillText(t, x + ww / 2, y + 78); };
  bx(1560, ly, 1300, 820, 'מקרא'); bx(140, ly, 1340, 820, 'הערות');
  g.textAlign = 'right'; font(50);
  const leg = [['crosshair', `נקודת מדידת מהירות – ${pts.length} נקודות`], ['tri', `נקודת דגימת חלקיקים – ${parts.length}`], ['dash', 'גבול מסנן האספקה'], ['line', 'פתח העבודה']];
  leg.forEach(([k, t], i) => { const y = ly + 210 + i * 150, x = 1700; g.lineWidth = 5; g.beginPath();
    if (k === 'crosshair') { g.arc(x, y, 30, 0, 7); g.moveTo(x - 50, y); g.lineTo(x + 50, y); g.moveTo(x, y - 50); g.lineTo(x, y + 50); }
    if (k === 'tri') { g.moveTo(x, y - 40); g.lineTo(x + 36, y + 25); g.lineTo(x - 36, y + 25); g.closePath(); }
    if (k === 'dash') { g.setLineDash([20, 14]); g.moveTo(x - 60, y); g.lineTo(x + 60, y); }
    if (k === 'line') { g.moveTo(x - 60, y); g.lineTo(x + 60, y); }
    g.stroke(); g.setLineDash([]); g.fillText(t, 2800, y + 18); });
  const notes = ['1. מידות במטרים; שרטוט סכמטי ללא קנה מידה.', '2. מדידת המהירות כ-150 מ"מ מפני המסנן.', `3. נקודות הדגימה לפי ISO 14644-1, טבלה A.1.`, `4. בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}.`];
  notes.forEach((t, i) => g.fillText(t, 1420, ly + 220 + i * 140));
  // title block
  const ty = 3000; g.lineWidth = 5; g.strokeRect(140, ty, 2720, 400); g.textAlign = 'center';
  font(64, true); g.fillText('PURE AIR PROJECTS', 2300, ty + 110); font(48); g.fillText('www.pure-air-projects.co.il', 2300, ty + 200);
  g.fillText(`${title}${d.UnitNo ? ` · מס"ד ${d.UnitNo}` : ''}`, 970, ty + 110); font(42); g.fillText(`תאריך: ${dmy(d.TestDate)} · קנה מידה: ללא`, 970, ty + 210); g.fillText('גיליון 1 מתוך 1 · מהדורה 0', 970, ty + 290);
  g.beginPath(); g.moveTo(1800, ty); g.lineTo(1800, ty + 400); g.stroke();
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}

export async function buildLaminar(job) {
  const d = job.Data || {};
  const annex = d.SupplyReq === 'ANNEX';
  const pass = d.Conclusion === 'שמיש';
  const cls = annex ? 'Grade A' : `ISO ${d.IsoClass || 5}`;
  const std = annex ? 'EU GMP Annex 1' : 'ISO 14644-1';
  const title = `יחידה למינרית – ${annex ? 'אזור עבודה Grade A' : cls}`;
  const part = d.PartDone === 'כן';
  const hasOp = annex && (num(d.po05) !== null || num(d.po50) !== null);
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';
  const media = typeof document === 'undefined' ? {} : { 'xl/media/image1.png': await drawMap(d, annex, title) };

  return fillTemplate('/templates/bsc-annex1.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const P = protoRows(s, P0, last);
    const K = kit(s, P, P0); const { at, keep } = K;
    const hide = r => { s.x = s.x.replace(new RegExp(`<row r="${r}"( [^>]*?)?(/?)>`), (m, a = '', sl) => `<row r="${r}"${a.replace(' hidden="1"', '')} hidden="1"${sl}>`); };
    const T = (ref, v) => s.text(ref, v);

    // ---------- cover ----------
    T('C4', 'דו"ח בדיקת תקינות יחידה למינרית'); T('D6', `לפי ${std}`); T('C8', title);
    T('C9', `יחידת זרימה למינרית (LAF)${d.UnitNo ? ` · מס"ד ${d.UnitNo}` : ''}`);
    T('C11', d.Client || ''); T('C12', loc); T('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    T('F21', dmy(d.TestDate)); T('F22', pass ? my(d.ValidUntil) : 'פסול'); T('F24', job.ReportNo || '');

    // ---------- specification ----------
    T('B33', `מפרט טכני לבדיקת יחידה למינרית לפי ${std}`);
    T('B37', `מטרת הנוהל לתאר את תהליך הבדיקה וההסמכה של היחידה הלמינרית, המשמשת כאזור עבודה ב-${cls}: מדידת מהירות הזרימה החד-כיוונית, בדיקת שלמות (חדירות) מסנן ה-HEPA, בדיקת כיווני זרימת האוויר (עשן) וסיווג רמת הניקיון לפי ריכוז חלקיקים – והשוואת התוצאות לדרישות ${annex ? 'EU GMP Annex 1 ו-ISO 14644' : 'ISO 14644'}.`);
    const refs = annex ? [
      ['EU GMP Annex 1, סעיף 4.4', 'אזור Grade A מוגן בזרימה חד-כיוונית מקומית; חדר הרקע לאזור Grade A פתוח הוא ב-Grade B'],
      ['EU GMP Annex 1, סעיף 4.30', 'מהירות זרימה חד-כיוונית אחידה בתחום 0.36-0.54 מטר לשנייה בעמדת העבודה (ערך מנחה)'],
      ['EU GMP Annex 1, סעיפים 4.15, 4.19', 'הדגמת כיווני זרימת האוויר, במצב מנוחה ובמצב עבודה'],
      ['EU GMP Annex 1, סעיף 4.25', 'בדיקת דליפות ושלמות של מערכת המסננים המותקנת'],
      ['EU GMP Annex 1, סעיפים 4.26-4.29', 'סיווג לפי ריכוז חלקיקים, במצב מנוחה ובמצב עבודה'],
      ['EU GMP Annex 1, סעיף 4.32', 'הסמכה חוזרת ל-Grade A ו-Grade B – לפחות אחת ל-6 חודשים'],
      ['ISO 14644-1:2015', 'שיטת הסיווג וקביעת נקודות הדגימה (טבלה A.1)'],
      ['ISO 14644-3:2019', 'שיטות הבדיקה: מהירות זרימה, חדירות מסננים וכיווני זרימה'],
    ] : [
      ['ISO 14644-1:2015', 'סיווג ניקיון האוויר לפי ריכוז חלקיקים (טבלה 1) וקביעת נקודות הדגימה (טבלה A.1)'],
      ['ISO 14644-2:2015', 'ניטור והוכחת המשך העמידה ברמת הניקיון; מרווחי הזמן המרביים בין בדיקות – טבלה 1'],
      ['ISO 14644-3:2019', 'שיטות הבדיקה: מהירות זרימה, חדירות מסננים מותקנים וכיווני זרימה'],
      ['מפרט היצרן / דרישות הלקוח', 'תחום מהירות הזרימה הנדרש: 0.25-0.50 מטר לשנייה'],
    ];
    for (let i = 0; i < 9; i++) { const r = 42 + i; if (refs[i]) { T('B' + r, refs[i][0]); T('E' + r, refs[i][1]); } else hide(r); }
    T('C57', 'היחידה נבדקת כשהיא פועלת במהירות העבודה הרגילה.');
    T('C58', `סדר ביצוע הבדיקות: מהירות הזרימה, שלמות מסנן ה-HEPA, כיווני זרימה, ולסיום סיווג רמת הניקיון${annex ? ' במצב מנוחה ובמצב עבודה' : ''}.`);
    T('C62', 'הדרישות ליחידה זו:');
    const req = annex ? [
      ['מהירות הזרימה – כל נקודה', '0.36-0.54 m/s (ערך מנחה)', 'Annex 1, סעיף 4.30'],
      ['חדירות מסנן HEPA – אספקה', 'עד 0.01%', 'ISO 14644-3; Annex 1, סעיף 4.25'],
      ['כיווני זרימת האוויר (עשן)', 'זרימה חד-כיוונית, ללא מערבולות', 'Annex 1, סעיף 4.15'],
      ['רמת ניקיון במצב מנוחה', 'Grade A', 'EU GMP Annex 1'],
      ['רמת ניקיון במצב עבודה', 'Grade A', 'EU GMP Annex 1'],
    ] : [
      ['מהירות הזרימה – ממוצע', '0.25-0.50 m/s', 'מפרט היצרן / דרישת הלקוח'],
      ['חדירות מסנן HEPA – אספקה', 'עד 0.01%', 'ISO 14644-3'],
      ['כיווני זרימת האוויר (עשן)', 'זרימה חד-כיוונית, ללא מערבולות', 'ISO 14644-3'],
      ['רמת ניקיון', cls, 'ISO 14644-1, טבלה 1'],
    ];
    for (let i = 0; i < 7; i++) { const r = 65 + i; if (req[i]) { T('B' + r, req[i][0]); T('F' + r, req[i][1]); T('H' + r, req[i][2]); } else hide(r); }
    T('C74', 'מהירות הזרימה החד-כיוונית');
    T('C76', 'מהירות הזרימה נמדדת ב-8 נקודות ברשת על פני מסנן האספקה, במרחק של כ-150 מ"מ מפני המסנן, ומחושבת המהירות הממוצעת.');
    T('C77', annex ? 'קריטריון קבלה: כל נקודה בתחום 0.36-0.54 מטר לשנייה (Annex 1, סעיף 4.30 – ערך מנחה).' : 'קריטריון קבלה: ממוצע בתחום 0.25-0.50 מטר לשנייה (מפרט היצרן / דרישת הלקוח); התקן ISO 14644 אינו קובע ערך מספרי למהירות.');
    [78, 79, 80, 81, 82].forEach(hide); // no inflow on a laminar unit
    [['B84', '3.'], ['B86', '3.1'], ['B87', '3.2'], ['B89', '4.'], ['B91', '4.1'], ['B92', '4.2'], ['B96', '5.'], ['B98', '5.1'], ['B99', '5.2'], ['B100', '5.3'], ['B101', '5.4'], ['B110', '5.5'], ['B112', '6.'], ['B114', '6.1'], ['B115', '6.2'], ['B117', '7.'], ['B119', '7.1'], ['B120', '7.2'], ['B121', '7.3']].forEach(([r, v]) => T(r, v));
    T('C84', 'בדיקת שלמות (חדירות) מסנן ה-HEPA');
    T('C86', 'מזריקים אירוסול לפני מסנן האספקה וסורקים את פני המסנן ואת המסגרת בפוטומטר מכויל.');
    T('C91', 'מפזרים עשן מתחת למסנן האספקה, באזור העבודה ובשולי היחידה, ומתעדים את כיוון הזרימה בצילום וידאו.');
    T('C92', 'קריטריון קבלה: זרימה חד-כיוונית אחידה כלפי מטה באזור העבודה, ללא מערבולות וללא חזרת אוויר אל אזור העבודה.');
    T('C98', `ריכוז החלקיקים נמדד במונה חלקיקים מכויל בנקודות הדגימה המסומנות בשרטוט${annex ? ', במצב מנוחה ובמצב עבודה (Annex 1, סעיף 4.29)' : ''}.`);
    if (annex) s.text('C100', `נפח הדגימה בכל נקודה – לפחות ${volText(1000)}: לפי נוסחה A.2 בתקן ISO 14644-1, 20 חלקיקים חלקי הגבול של הגודל הגדול שנבדק – 20 חלקיקים למ"ק בגודל 5 מיקרון ומעלה (Grade A), ולא פחות מ-2 ליטר ודקה אחת.`);
    T('C99', 'מספר נקודות הדגימה נקבע לפי שטח אזור העבודה, לפי טבלה A.1 בתקן ISO 14644-1:2015.');
    if (!annex) {
      T('C101', `ריכוז החלקיקים המרבי המותר לפי טבלה 1 בתקן ISO 14644-1:2015 [חלקיקים למ"ק]:`);
      T('B103', 'רמת ניקיון'); T('C103', '0.3 מיקרון ומעלה'); T('E103', '0.5 מיקרון ומעלה'); T('G103', '5 מיקרון ומעלה'); T('H103', '');
      T('B104', 'ISO 5'); T('C104', '10,200'); T('E104', '3,520'); T('G104', 'N/A'); T('H104', '');
      [105, 106, 107].forEach(hide);
      T('C109', 'N/A – ב-ISO 5 התקן אינו קובע גבול לחלקיקים בגודל 5 מיקרון ומעלה (טבלה 1).');
      T('C110', 'קריטריון קבלה: ISO 5 – עד 10,200 חלקיקים למ"ק בגודל 0.3 מיקרון ומעלה ועד 3,520 בגודל 0.5 מיקרון ומעלה. תוצאות הספירה המלאות – בדו"ח בדיקת החלקיקים המצורף.');
      T('C114', 'תוצאות הבדיקה מתועדות במערכת הממוחשבת. מרווחי הבדיקה המרביים – לפי ISO 14644-2:2015, טבלה 1; לפני מועד הבדיקה הבאה נשלחת ללקוח הודעה.');
    }
    T('C115', 'הדו"ח כולל מפרט טכני, אפיון היחידה, מיפוי נקודות המדידה, ממצאים והשוואתם לדרישות, מסקנות והמלצות. מצורפים לו דו"ח ספירת חלקיקים, צילום וידאו של בדיקת העשן, תעודות הסמכה ותעודות כיול.');
    T('C119', `טכנאים – ביצוע הבדיקות לפי ${annex ? 'EU GMP Annex 1, ' : ''}ISO 14644-3 ונוהל זה, ותיעוד כל הנדרש.`);
    T('B125', `אפיון היחידה: ${title}`); T('B134', 'פרטי היחידה והבדיקה');
    T('B157', `מיפוי נקודות המדידה: ${title}`);
    T('B159', 'התרשים הבא מתאר את מיקום נקודות מדידת המהירות ונקודות דגימת החלקיקים, להתייחסות בהמשך הדו"ח.');

    // work zone and filters
    const wr = findRow(s, 'מידות אזור העבודה') + 3;
    s.set('E' + wr, num(d.WorkW) && num(d.WorkD) ? Math.round(d.WorkW * d.WorkD * 100) / 100 : ''); s.set('G' + wr, num(d.WorkH) ?? '');
    const hr = findRow(s, 'מסנני HEPA') + 3;
    T('B' + hr, `${d.HepaSku || d.sfSku || 'מסנן HEPA H14'} – אספקה`); T('F' + hr, d.sfW && d.sfL ? `${d.sfW}X${d.sfL}` : 'N/A'); s.set('H' + hr, num(d.sfQty) ?? 1);
    if (d.pfSku || d.pfW || d.pfQty) { T('B' + (hr + 1), `${d.pfSku || 'מסנן'} – ראשוני`); T('F' + (hr + 1), d.pfW && d.pfL ? `${d.pfW}X${d.pfL}` : 'N/A'); s.set('H' + (hr + 1), num(d.pfQty) ?? 'N/A'); } else hide(hr + 1);
    T('B149', 'מסננים');

    // boxes: rename the hood labels, then fill
    ctx.drawing = ctx.drawing.replace('<a:t>מנדף</a:t>', '<a:t>יחידה</a:t>').replace('<a:t>הגדרת המנדף לפי EU GMP Annex 1</a:t>', `<a:t>הגדרת היחידה לפי ${esc(std)}</a:t>`);
    boxes(b, job, 'יחידה למינרית'); delete b['תוצאת הבדיקה'];
    Object.assign(b, { 'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'דואר אלקטרוני': d.Email, 'קומה': d.Floor, 'יחידה': `יחידה למינרית${d.UnitNo ? ` מס"ד ${d.UnitNo}` : ''}`, [`הגדרת היחידה לפי ${std}`]: title,
      'מצב הבדיקה': annex ? (hasOp ? 'שניהם' : 'מנוחה') : (d.PartState === 'IN OPERATION' ? 'עבודה' : 'מנוחה'), 'רמת ניקיון מוגדרת': annex ? (hasOp ? 'Grade A (מנוחה ועבודה)' : 'Grade A (מנוחה)') : cls });

    // number-format words
    ctx.styles = ctx.styles
      .replace(/מנדף ביולוגי – אזור עבודה Grade A נבדק ונמצא תקין/g, `${esc(title)} נבדקה ונמצאה תקינה`).replace(/מנדף ביולוגי – אזור עבודה Grade A נבדק ונמצא לא תקין/g, `${esc(title)} נבדקה ונמצאה לא תקינה`)
      .replace('המנדף נבדק ונמצא תקין', 'היחידה נבדקה ונמצאה תקינה').replace('המנדף נבדק ונמצא לא תקין', 'היחידה נבדקה ונמצאה לא תקינה');
    if (!annex) ctx.styles = ctx.styles.replace('&quot;Grade A&quot;;&quot;לא עומד ב-Grade A&quot;', `&quot;${cls}&quot;;&quot;לא עומד ברמת ${cls}&quot;`);

    // ---------- results ----------
    const blocks = [];
    const rTitle = K.t('תוצאות הבדיקה');
    blocks.push(K.withText({ head: 0, rows: [{ p: rTitle }, { p: rTitle + 1 }] }));
    const vt = K.table('מהירות זרימה כלפי מטה');
    const vb = K.rows(vt, [0, 1].map(row => r => {
      s.text('B' + r, row ? "נק' 5-8" : "נק' 1-4");
      ['C', 'D', 'E', 'F'].forEach((c, k) => s.set(c + r, num(d['sv' + (row * 4 + k)]) ?? '')); s.text('G' + r, 'N/A'); s.text('H' + r, 'N/A');
      s.formula('I' + r, `IF(COUNT(C${r}:H${r})=0,"",AVERAGE(C${r}:H${r}))`); keep('down', r);
    }));
    vb.rows[0].fill = vb.rows[0].refill = r => s.text('B' + r, `מהירות הזרימה החד-כיוונית [m/s] (${annex ? 'Annex 1, סעיף 4.30' : 'ISO 14644-3'})`);
    blocks.push(vb);
    const hb = K.rows(K.table('שלמות (חדירות) מסנני'), [r => {
      s.text('B' + r, 'מסנן אספקה'); s.text('E' + r, d.sfW && d.sfL ? `${d.sfW}X${d.sfL}` : 'N/A'); s.set('G' + r, num(d.HepaPen) ?? '');
      s.formula('I' + r, `IF(G${r}="","",IF(G${r}<=0.01,1,-1))`); keep('hepa', r);
    }]);
    hb.rows[0].fill = hb.rows[0].refill = r => s.text('B' + r, `שלמות (חדירות) מסנן ה-HEPA (${annex ? 'ISO 14644-3; Annex 1, סעיף 4.25' : 'ISO 14644-3'})`);
    blocks.push(hb);
    const smoke = SMOKE0901.map((l, i) => [l, d['s' + i], d[`s${i}n`], SMOKE_OK[i]]).filter(x => x[1]);
    if (smoke.length) {
      const sb = K.rows(K.table('בדיקת כיווני זרימת האוויר'), smoke.map(([l, v, nn, o]) => r => { s.text('B' + r, l); s.text('E' + r, nn || (v === 'תקין' ? o : 'זרימה לא תקינה')); s.set('H' + r, v === 'תקין' ? 1 : -1); keep('smoke', r); }));
      sb.rows[0].fill = sb.rows[0].refill = r => s.text('B' + r, `בדיקת כיווני זרימת האוויר – עשן (${annex ? 'Annex 1, סעיפים 4.15, 4.19' : 'ISO 14644-3'})`);
      blocks.push(sb);
    }
    if (part) {
      const pt = K.table('ספירת חלקיקים');
      let pb;
      if (annex) {
        const pr = (k, l, key) => r => { s.text('B' + r, `${l} – Grade A`); s.set('D' + r, 1); s.set('E' + r, num(d[k + '05']) ?? ''); s.text('F' + r, '3,520'); s.set('G' + r, num(d[k + '50']) ?? ''); s.text('H' + r, '20'); s.formula('I' + r, `IF(E${r}="","",IF(AND(E${r}<=3520,N(G${r})<=20),1,-1))`); keep(key, r); };
        pb = K.rows(pt, [pr('pr', 'מנוחה', 'pr'), ...(hasOp ? [{ o: 1, f: pr('po', 'עבודה', 'po') }] : [])]);
      } else {
        const n3 = [0, 1, 2].filter(i => num(d[`p0.5_${i}`]) !== null || num(d[`p0.3_${i}`]) !== null).length || 1;
        pb = K.rows(pt, [r => { s.text('B' + r, `${d.PartState === 'IN OPERATION' ? 'עבודה' : 'מנוחה'} – ${cls}`); s.set('D' + r, n3); s.set('E' + r, maxOf(d, 'p0.5') ?? ''); s.text('F' + r, '3,520'); s.set('G' + r, maxOf(d, 'p0.3') ?? ''); s.text('H' + r, '10,200'); s.formula('I' + r, `IF(E${r}="","",IF(AND(E${r}<=3520,N(G${r})<=10200),1,-1))`); keep('pr', r); }]);
        pb.rows[0].fill = pb.rows[0].refill = r => s.text('B' + r, 'ספירת חלקיקים – ריכוז מרבי מול טבלה 1 (ISO 14644-1)');
        const hp = pb.rows[2]; const base = hp.fill; hp.fill = hp.refill = r => { base(r); s.text('G' + r, 'מרבי 0.3 מיקרון ומעלה'); s.text('H' + r, 'מותר 0.3 מיקרון ומעלה'); };
      }
      blocks.push(pb);
    }
    const ti = K.table('מכשירי בדיקה');
    let ni = 0; while (/<c r="B\d+"[^>]*><is>/.test(P[ti.data + ni]?.xml || '')) ni++;
    blocks.push(K.withText({ head: 3, rows: [...ti.head.map(p => ({ p })), ...Array.from({ length: ni }, (_, k) => ({ p: ti.data + k })), { p: ti.data + ni }] }));

    // findings
    const F = []; const dr = () => `C${at.down[0]}:H${at.down[at.down.length - 1]}`;
    if (annex) F.push([1, r => { const g = dr(); s.text('C' + r, 'מהירות הזרימה – כל נקודה [m/s]'); s.text('F' + r, '0.36-0.54 (Annex 1)'); s.formula('H' + r, `IF(COUNT(${g})=0,"",_xlfn.UNICHAR(8206)&TEXT(MIN(${g}),"0.00")&"-"&TEXT(MAX(${g}),"0.00"))`); s.formula('I' + r, `IF(COUNT(${g})=0,"",IF(AND(MIN(${g})>=0.36,MAX(${g})<=0.54),1,-1))`); keep('res', r); }]);
    else F.push([0, r => { const g = dr(); s.text('C' + r, 'מהירות הזרימה – ממוצע [m/s]'); s.text('F' + r, '0.25-0.50 (מפרט)'); s.formula('H' + r, `IF(COUNT(${g})=0,"",ROUND(AVERAGE(${g}),2))`); s.formula('I' + r, `IF(H${r}="","",IF(AND(H${r}>=0.25,H${r}<=0.5),1,-1))`); keep('res', r); }]);
    F.push([3, r => { const g = at.hepa[0]; s.text('C' + r, 'חדירות מסנן HEPA – אספקה [%]'); s.text('F' + r, 'עד 0.01'); s.formula('H' + r, `IF(G${g}="","",G${g})`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}<=0.01,1,-1))`); keep('res', r); }]);
    if (smoke.length) F.push([5, r => { const a = at.smoke[0], z = at.smoke[at.smoke.length - 1]; s.text('C' + r, 'כיווני זרימת האוויר (עשן)'); s.text('F' + r, 'ללא מערבולות'); s.formula('H' + r, `IF(COUNT(H${a}:H${z})=0,"",IF(COUNTIF(H${a}:H${z},-1)>0,-1,1))`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
    if (part) {
      F.push([6, r => { const g = at.pr[0]; s.text('C' + r, annex ? 'רמת ניקיון – מצב מנוחה' : 'רמת ניקיון'); s.text('F' + r, cls); s.formula('H' + r, `I${g}`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
      if (hasOp) F.push([7, r => { const g = at.po[0]; s.text('C' + r, 'רמת ניקיון – מצב עבודה'); s.text('F' + r, cls); s.formula('H' + r, `I${g}`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
    }
    blocks.push(K.rows(K.table('ריכוז ממצאים'), F.map(([o, f], i) => ({ o, f: r => { s.text('B' + r, String(i + 1)); f(r); } }))));

    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = [...String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean), ...(smoke.length ? ['בדיקת העשן תועדה בצילום וידאו המצורף לדו"ח.'] : []), ...(part ? ['דו"ח בדיקת ספירת חלקיקים מצורף לדו"ח זה.'] : [])];
    if (!notes.length) notes.push('N/A');
    blocks.push(K.simple(tN, notes.map((x, i) => ({ p: tN + 2, fill: r => s.text('B' + r, x === 'N/A' ? x : `${i + 1}. ${x}`) }))));
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [
      { p: tR + 2, fill: r => s.text('B' + r, pass ? (annex ? `הסמכה חוזרת עד ${my(d.ValidUntil)} (Annex 1, סעיף 4.32 – לפחות אחת ל-6 חודשים).` : `בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}.`) : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש ביחידה.') },
      { p: tR + 3, fill: r => { at.rec = r; } }]));
    blocks.push(K.withText({ head: 0, rows: [{ p: tA }] }));

    const tplConc = s.getFormula('B' + (tC + 2)), tplRec = s.getFormula('B' + (tR + 3));
    const unesc = x => x.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const upper = [...s.x.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*><f>(IF\(COUNT\(I\d+[\s\S]*?)<\/f>/g)].filter(m => +m[2] < P0).map(m => [m[1] + m[2], unesc(m[3])]);
    layoutPages(s, ctx, P0, blocks, P);
    const res = at.res.map(r => 'I' + r);
    s.formula('B' + at.conc, overall(tplConc, res)); s.formula('B' + at.rec, overall(tplRec, res));
    upper.forEach(([ref, f]) => s.formula(ref, overall(f, res)));
  }, media);
}
