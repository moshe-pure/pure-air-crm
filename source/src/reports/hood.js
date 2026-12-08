// Form 11-01 → company report: chemical hood (ת"י 1839) or activated-carbon hood (NF X 15-211)
import { fillTemplate } from './excel.js';
import { cover, boxes, ok, NA, blank, worst, recommendation, fileName } from './common.js';
import { buildArm } from './arm.js';

const COLS = ['C', 'D', 'E', 'F', 'G']; // A, C, H, M, O = form points 1..5 (4 corners + centre)
const isCarbon = d => d.DevType === 'מנדף פחם פעיל';

export function hoodProblem(job) {
  const d = job.Data || {};
  if (!d.Conclusion) return 'חסרה מסקנה בטופס';
  return null;
}
export const hoodFileName = job => { const d = job.Data || {}; return fileName(d.DevType === 'זרוע יניקה' ? 'דוח זרוע יניקה' : d.DevType === 'עמדת שאיבה' ? 'דוח עמדת שאיבה' : isCarbon(d) ? 'דוח מנדף פחם פעיל' : 'דוח מנדף כימי', d); };

const ctl = d => (d.Control === 'אין בקרה' ? 'אין בקרה' : d.Control ? `אלקטרוני – ${d.Control}` : 'N/A');
const speed = d => (d.SpeedA && d.SpeedB ? `${d.SpeedA} מתוך ${d.SpeedB}` : 'N/A');
const gauge = d => (d.Gauge ? `‎${d.Gauge}${d.GaugeUnit ? ' ' + d.GaugeUnit : ''}` : 'N/A');
const filtersNote = d => ['קדם מסנן', 'מסנן פחם', 'מסנן HEPA'].map((f, i) => (['יש צורך', 'מומלץ'].includes(d['fl' + i]) ? `${f}: ${d['fl' + i] === 'יש צורך' ? 'יש צורך בהחלפה' : 'מומלץ להחליף'}` : '')).filter(Boolean).join('; ');
const notes = d => [d.Notes, filtersNote(d)].filter(Boolean).join(' · ') || 'N/A';

export function buildHood(job) {
  const d = job.Data || {};
  if (d.DevType === 'עמדת שאיבה' || d.DevType === 'זרוע יניקה') return buildArm(job, notes);
  if (isCarbon(d)) {
    return fillTemplate('/templates/carbon-nfx15211.xlsx', (s, b) => {
      cover(s, job);
      s.text('B88', `אפיון המנדף: מנדף עם פחם פעיל מס"ד ${d.UnitNo || ''}`);
      const pass = boxes(b, job, 'מנדף עם פחם פעיל');
      Object.assign(b, { 'סוג בקרה': ctl(d), 'ווסת מהירות': speed(d), 'מונה שעות': d.Hours ? `${d.Hours} שעות` : 'N/A', 'שעון לחץ': gauge(d) });
      s.text('D114', NA(d.CarbonSku)); ['F', 'G', 'H', 'I'].forEach(c => s.set(c + '114', 'N/A'));
      ['G123', 'G124', 'G125', 'G126'].forEach((r, i) => s.set(r, ok(d['g' + i])));
      s.set('G125', worst(d.g2, d.f0));
      COLS.forEach((c, i) => { s.set(c + '139', blank(d['fullH' + i])); s.set(c + '140', blank(d['fullL' + i])); });
      [0, 1, 2, 3, 4, 5, 6].forEach(i => s.set('G' + (154 + i), ok(d['s' + i])));
      s.text('B159', 'מערבולות כשהחלון במצב עבודה');
      [0, 1, 2].forEach(i => s.set('G' + (167 + i), ok(d['e' + i])));
      s.text('B179', notes(d));
      s.text('B187', recommendation(pass, d, 'מנדף'));
    });
  }
  return fillTemplate('/templates/chem-1839.xlsx', (s, b) => {
    cover(s, job);
    s.text('B89', `אפיון המנדף: מנדף כימי מס"ד ${d.UnitNo || ''}`);
    const pass = boxes(b, job, 'מנדף כימי');
    Object.assign(b, { 'סוג בקרה': ctl(d), 'ווסת מהירות': speed(d), 'מונה שעות': d.Hours ? `${d.Hours} שעות` : 'N/A', 'שעון לחץ': gauge(d) });
    ['G117', 'G118', 'G119'].forEach((r, i) => s.set(r, ok(d['g' + i])));
    s.set('G120', worst(d.g3, d.f0));
    COLS.forEach((c, i) => {
      s.set(c + '137', blank(d['fullH' + i])); s.set(c + '138', blank(d['fullL' + i]));
      s.set(c + '146', blank(d['c30H' + i])); s.set(c + '147', blank(d['c30L' + i]));
    });
    // 30 cm opening: 0.75 m/s, or 0.50 m/s with electronic flow control (as written in the report)
    if (d.Control === 'אוטומטי' || d.Control === 'ידני') s.formula('H146', s.getFormula('H146').replace('>=0.75', '>=0.5'));
    [0, 1, 2, 3, 4, 5, 6].forEach(i => s.set('G' + (161 + i), ok(d['s' + i])));
    s.text('B166', 'מערבולות כשהחלון במצב עבודה');
    [0, 1, 2].forEach(i => s.set('G' + (174 + i), ok(d['e' + i])));
    s.text('B186', notes(d));
    s.text('B194', recommendation(pass, d, 'מנדף'));
  });
}
