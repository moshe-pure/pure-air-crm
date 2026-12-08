// Form 11-01 (suction arm / suction station) → company report built from the Rambam X025097 report (ת"י 1839)
import { fillTemplate, my } from './excel.js';
import { cover, boxes, ok, NA, blank, recommendation } from './common.js';
import { MAINT } from '../forms/Form1101.jsx';
import { avg } from '../forms/common.jsx';

const okText = v => (v === 'תקין' ? 1 : v === 'לא תקין' ? -1 : v ? v : 'N/A'); // בוצע / לא בוצע / לא נדרש stay as text

export function buildArm(job, notes) {
  const d = job.Data || {};
  const arm = d.DevType === 'זרוע יניקה';
  const hepa = !!(d.HepaSku || String(d.HepaPen ?? '').trim());
  const title = (arm ? 'זרוע יניקה' : 'עמדת שאיבה') + (hepa ? ' עם מסנן HEPA' : '');
  const opening = arm ? 'הזרוע' : 'העמדה';
  const pass = d.Conclusion === 'שמיש';
  const pts = [0, 1, 2, 3, 4].filter(i => String(d['fullH' + i] ?? '').trim() !== '' || String(d['fullL' + i] ?? '').trim() !== '');
  const img = `/templates/img/${arm ? 'arm' : 'station'}-${pass ? 'pass' : 'fail'}.png`;

  return fillTemplate('/templates/arm-1839.xlsx', (s, b) => {
    cover(s, job);
    s.text('C5', title);
    s.text('B178', `אפיון היחידה: ${title} מס"ד ${d.UnitNo || ''}`);
    boxes(b, job, title);
    Object.assign(b, {
      'דואר אלקטרוני': d.Email,
      'סוג בקרה': d.Control === 'אין בקרה' || !d.Control ? 'N/A' : `אלקטרוני – ${d.Control}`,
      'ווסת מהירות': d.SpeedA && d.SpeedB ? `${d.SpeedA} מתוך ${d.SpeedB}` : 'N/A',
      'מונה שעות': d.Hours ? `${d.Hours} שעות` : 'N/A',
      'שעון לחץ': d.Gauge ? `‎${d.Gauge}${d.GaugeUnit ? ' ' + d.GaugeUnit : ''}` : 'N/A',
    });
    // filters
    s.text('D204', 'N/A'); ['F', 'G', 'H', 'I'].forEach(c => s.text(c + '204', 'N/A'));
    s.text('D205', NA(d.HepaSku)); ['F', 'G', 'H', 'I'].forEach(c => s.text(c + '205', 'N/A'));
    // general check and maintenance
    [0, 1, 2, 3].forEach(i => s.set('G' + (214 + i), okText(d['g' + i])));
    s.text('B217', arm ? 'מערכת זרוע היניקה' : 'מערכת עמדת השאיבה');
    MAINT.forEach(([m], i) => { s.text('B' + (222 + i), m); s.set('G' + (222 + i), okText(d['m' + i])); });
    // HEPA penetration
    if (String(d.HepaPen ?? '').trim() !== '') s.set('F239', d.HepaPen);
    else { s.text('F239', 'N/A'); s.text('H239', 'N/A'); }
    // air velocity at the opening
    if (pts.length <= 1) {
      const i = pts[0] ?? 0;
      s.text('B257', `1 – מרכז פתח ${opening}`); s.set('D257', blank(d['fullH' + i])); s.set('E257', blank(d['fullL' + i]));
    } else {
      s.text('B257', `ממוצע ${pts.length} נקודות בפתח ${opening}`);
      s.set('D257', +avg(pts.map(i => d['fullH' + i])).toFixed(3)); s.set('E257', +avg(pts.map(i => d['fullL' + i])).toFixed(3));
    }
    s.text('B244', `תוצאות בדיקת מהירות זרימת אוויר בפתח ${opening} [m/s]${d.ClientReq ? '' : ' (ACGIH)'}`);
    if (d.ClientReq) {
      s.text('B259', `דרישה: מהירות של ${d.ClientReq} m/s לפחות – לפי דרישת הלקוח`);
      s.formula('H257', `IF(COUNT(D257:E257)=0,"",IF(F257>=${+d.ClientReq},1,-1))`);
    }
    // smoke and environment
    [0, 1, 2].forEach(i => s.set('G' + (270 + i), ok(d['s' + i])));
    s.text('B270', `מערבולות בחדר מול פתח ${opening} – במרחק 300 מ"מ`); s.text('B271', `לכידת העשן בפתח ${opening} – במרחק 100 מ"מ`);
    [0, 1, 2].forEach(i => s.set('G' + (277 + i), ok(d['e' + i])));
    s.text('B286', notes(d));
    s.text('B294', recommendation(pass, d, arm ? 'זרוע' : 'עמדה'));
  }, { 'xl/media/image1.png': img });
}
