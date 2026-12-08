// Measurement-point map for hood / laminar reports: black & white CAD style
// (double frame, numbered crosshair points, particle points, legend, notes, Pure Air title block)
import { dmy, my } from './excel.js';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);

/**
 * pts: [row, colFromRight, label][]   cols: points per row   parts: particle points   inflow: points along the front opening
 */
export async function drawMap({ d, title, pts, cols, parts = 1, inflow = 0, filter, front, note2 }) {
  const W = 3000, H = 3540, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#000'; g.fillStyle = '#000';
  g.lineWidth = 10; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 3; g.strokeRect(70, 70, W - 140, H - 140);
  const font = (px, b) => { g.font = `${b ? 'bold ' : ''}${px}px David, Arial`; };
  g.textAlign = 'center'; g.direction = 'rtl'; font(76, true); g.fillText(`${title} – מיפוי נקודות המדידה`, W / 2, 190);
  const x0 = 420, y0 = 420, w = 2160, h = 1180;
  g.lineWidth = 8; g.strokeRect(x0, y0, w, h);
  g.save(); g.setLineDash([30, 20]); g.lineWidth = 4; g.strokeRect(x0 + 80, y0 + 80, w - 160, h - 160); g.restore();
  font(54); g.fillText(filter, W / 2, y0 + 150);
  const step = cols > 1 ? (w - 600) / (cols - 1) : 0;
  pts.forEach(([row, col, label]) => {
    const x = x0 + w - 300 - col * step, y = y0 + 400 + row * 420;
    g.lineWidth = 5; g.beginPath(); g.arc(x, y, 46, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - 70, y); g.lineTo(x + 70, y); g.moveTo(x, y - 70); g.lineTo(x, y + 70); g.stroke();
    font(60, true); g.fillText(String(label), x + 95, y - 55);
  });
  const pp = parts === 1 ? [[W / 2, y0 + h / 2 + 10]] : Array.from({ length: parts }, (_, i) => [x0 + 420 + i * ((w - 840) / Math.max(1, parts - 1)), y0 + h / 2 + 10]);
  pp.forEach(([x, y], i) => { g.lineWidth = 5; g.beginPath(); g.moveTo(x, y - 55); g.lineTo(x + 50, y + 35); g.lineTo(x - 50, y + 35); g.closePath(); g.stroke(); font(52, true); g.fillText(`P${i + 1}`, x, y + 110); });
  // front opening (and inflow points along it)
  const fy = y0 + h + 40; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, fy); g.lineTo(x0 + w, fy); g.stroke();
  for (let i = 0; i < inflow; i++) { const x = x0 + w - 300 - i * ((w - 600) / Math.max(1, inflow - 1)); g.lineWidth = 5; g.beginPath(); g.moveTo(x - 40, fy + 20); g.lineTo(x + 40, fy + 20); g.lineTo(x, fy + 90); g.closePath(); g.stroke(); font(48, true); g.fillText(`I${i + 1}`, x, fy + 160); }
  font(56); g.fillText(front, W / 2, fy + (inflow ? 260 : 80));
  if (num(d.WorkW)) { g.strokeStyle = '#1f4e9c'; g.fillStyle = '#1f4e9c'; g.lineWidth = 4; const yy = y0 - 70; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + w, yy); [x0, x0 + w].forEach(x => { g.moveTo(x - 25, yy + 25); g.lineTo(x + 25, yy - 25); }); g.stroke(); font(56); g.fillText(`${(+d.WorkW).toFixed(2)}`, W / 2, yy - 30); g.strokeStyle = '#000'; g.fillStyle = '#000'; }
  // legend + notes
  const ly = 2050, bx = (x, y, ww, hh, t) => { g.lineWidth = 4; g.strokeRect(x, y, ww, hh); g.beginPath(); g.moveTo(x, y + 110); g.lineTo(x + ww, y + 110); g.stroke(); font(58, true); g.fillText(t, x + ww / 2, y + 78); };
  bx(1560, ly, 1300, 820, 'מקרא'); bx(140, ly, 1340, 820, 'הערות');
  g.textAlign = 'right'; font(46);
  const leg = [['cross', `נקודת מדידת מהירות – ${pts.length} נקודות`], ...(inflow ? [['inv', `נקודת מדידת כניסה בפתח – ${inflow}`]] : []), ['tri', `נקודת דגימת חלקיקים – ${parts}`], ['dash', 'גבול מסנן האספקה'], ['line', 'פתח העבודה']];
  const gap = Math.min(150, 620 / leg.length);
  leg.forEach(([k, t], i) => { const y = ly + 200 + i * gap, x = 1700; g.lineWidth = 5; g.beginPath();
    if (k === 'cross') { g.arc(x, y, 30, 0, 7); g.moveTo(x - 50, y); g.lineTo(x + 50, y); g.moveTo(x, y - 50); g.lineTo(x, y + 50); }
    if (k === 'tri') { g.moveTo(x, y - 40); g.lineTo(x + 36, y + 25); g.lineTo(x - 36, y + 25); g.closePath(); }
    if (k === 'inv') { g.moveTo(x - 36, y - 25); g.lineTo(x + 36, y - 25); g.lineTo(x, y + 35); g.closePath(); }
    if (k === 'dash') { g.setLineDash([20, 14]); g.moveTo(x - 60, y); g.lineTo(x + 60, y); }
    if (k === 'line') { g.moveTo(x - 60, y); g.lineTo(x + 60, y); }
    g.stroke(); g.setLineDash([]); g.fillText(t, 2800, y + 16); });
  ['1. מידות במטרים; שרטוט סכמטי ללא קנה מידה.', `2. ${note2}`, '3. נקודות הדגימה לפי ISO 14644-1, טבלה A.1.', `4. בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}.`].forEach((t, i) => g.fillText(t, 1420, ly + 220 + i * 140));
  // title block
  const ty = 3000; g.lineWidth = 5; g.strokeRect(140, ty, 2720, 400); g.textAlign = 'center';
  font(64, true); g.fillText('PURE AIR PROJECTS', 2300, ty + 110); font(48); g.fillText('www.pure-air-projects.co.il', 2300, ty + 200);
  g.fillText(`${title}${d.UnitNo ? ` · מס"ד ${d.UnitNo}` : ''}`, 970, ty + 110); font(42); g.fillText(`תאריך: ${dmy(d.TestDate)} · קנה מידה: ללא`, 970, ty + 210); g.fillText('גיליון 1 מתוך 1 · מהדורה 0', 970, ty + 290);
  g.beginPath(); g.moveTo(1800, ty); g.lineTo(1800, ty + 400); g.stroke();
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
