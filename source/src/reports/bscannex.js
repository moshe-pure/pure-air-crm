// Form 10-01 with the EU GMP Annex 1 requirement → "מנדף ביולוגי – אזור עבודה Grade A"
// Template: דוח לדוגמה - מנדף ביולוגי Grade A - EU GMP Annex 1.xlsx
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, overall, kit } from './layout.js';
import { boxes, volText } from './common.js';
import { SMOKE1001 } from '../forms/Form1001.jsx';
import { drawMap } from './drawing.js';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const COLS = ['C', 'D', 'E', 'F', 'G', 'H'];
const SMOKE_OK = ['זרימה אחידה כלפי מטה, ללא מערבולות', 'העשן אינו חוזר החוצה', 'העשן נשאב פנימה, ללא יציאה מהמנדף', 'העשן אינו חוזר החוצה'];
const WIDTH_N = { '1.5': 10, '1.8': 12 };

export async function buildBscAnnex(job) {
  const d = job.Data || {};
  const pass = d.Conclusion === 'שמיש';
  const n = WIDTH_N[d.Width] || 6, half = n / 2;
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';
  const hasOp = num(d.po05) !== null || num(d.po50) !== null;
  const part = d.PartDone === 'כן';

  // form numbering: column by column, rear row first (1 rear, 2 front, 3 rear …)
  const media = typeof document === 'undefined' ? {} : { 'xl/media/image1.png': await drawMap({ d, title: 'מנדף ביולוגי – אזור עבודה Grade A', pts: Array.from({ length: n }, (_, i) => [i % 2, Math.floor(i / 2), i + 1]), cols: half, parts: 1, inflow: 4, filter: `מסנן אספקה HEPA${d.hepaSupDim ? ` ${d.hepaSupDim}` : ''}`, front: 'פתח העבודה – חלון חזיתי', note2: 'מדידת המהירות כ-100 מ"מ מתחת לקצה החלון.' }) };
  return fillTemplate('/templates/bsc-annex1.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const P = protoRows(s, P0, last);
    const K = kit(s, P, P0); const { at, keep } = K;

    // cover
    s.text('C9', `מנדף ביולוגי Class II${d.UnitNo ? ` · מס"ד ${d.UnitNo}` : ''}`);
    s.text('C11', d.Client || ''); s.text('C12', loc); s.text('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    s.text('F21', dmy(d.TestDate)); s.text('F22', pass ? my(d.ValidUntil) : 'פסול'); s.text('F24', job.ReportNo || '');

    s.text('C100', `נפח הדגימה בכל נקודה – לפחות ${volText(1000)}: לפי נוסחה A.2 בתקן ISO 14644-1, 20 חלקיקים חלקי הגבול של הגודל הגדול שנבדק – 20 חלקיקים למ"ק בגודל 5 מיקרון ומעלה (Grade A), ולא פחות מ-2 ליטר ודקה אחת.`);
    // boxes
    boxes(b, job, 'מנדף ביולוגי'); delete b['תוצאת הבדיקה'];
    Object.assign(b, { 'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'דואר אלקטרוני': d.Email, 'קומה': d.Floor, 'מצב הבדיקה': hasOp ? 'שניהם' : 'מנוחה', 'רמת ניקיון מוגדרת': hasOp ? 'Grade A (מנוחה ועבודה)' : 'Grade A (מנוחה)', 'מנדף': `מנדף ביולוגי${d.UnitNo ? ` מס"ד ${d.UnitNo}` : ''} – אזור עבודה Grade A` });

    // work zone and filters
    const wr = findRow(s, 'מידות אזור העבודה') + 3;
    const area = num(d.WorkW) && num(d.WorkD) ? Math.round(d.WorkW * d.WorkD * 100) / 100 : '';
    s.set('E' + wr, area); s.set('G' + wr, num(d.WorkH) ?? '');
    const hr = findRow(s, 'מסנני HEPA') + 3;
    [['Sup', 'אספקה'], ['Exh', 'פליטה']].forEach(([k, l], i) => { s.text('B' + (hr + i), `${d['hepa' + k + 'Sku'] || 'מסנן HEPA H14'} – ${l}`); s.text('F' + (hr + i), d['hepa' + k + 'Dim'] || 'N/A'); s.set('H' + (hr + i), num(d['hepa' + k + 'Qty']) ?? 'N/A'); });

    // results
    const blocks = [];
    const rTitle = K.t('תוצאות הבדיקה');
    blocks.push(K.withText({ head: 0, rows: [{ p: rTitle }, { p: rTitle + 1 }] }));
    // downflow: the form numbers points column by column (1 rear, 2 front, 3 rear …)
    blocks.push(K.rows(K.table('מהירות זרימה כלפי מטה'), [0, 1].map(row => r => {
      s.text('B' + r, row ? 'קדמית' : 'אחורית');
      COLS.forEach((c, k) => s.set(c + r, k < half ? (num(d['sv' + (k * 2 + row)]) ?? '') : 'N/A'));
      s.formula('I' + r, `IF(COUNT(C${r}:H${r})=0,"",AVERAGE(C${r}:H${r}))`); keep('down', r);
    })));
    blocks.push(K.rows(K.table('מהירות כניסת אוויר'), [r => {
      s.text('B' + r, 'פתח חזיתי'); ['C', 'D', 'E', 'F'].forEach((c, k) => s.set(c + r, num(d['iv' + k]) ?? '')); s.text('G' + r, 'N/A');
      s.formula('H' + r, `IF(COUNT(C${r}:G${r})=0,"",AVERAGE(C${r}:G${r}))`); keep('in', r);
    }]));
    blocks.push(K.rows(K.table('שלמות (חדירות) מסנני'), [['Sup', 'מסנן אספקה'], ['Exh', 'מסנן פליטה']].map(([k, l]) => r => {
      s.text('B' + r, l); s.text('E' + r, d['hepa' + k + 'Dim'] || 'N/A'); s.set('G' + r, num(d['hepa' + k + 'Pen']) ?? '');
      s.formula('I' + r, `IF(G${r}="","",IF(G${r}<=0.01,1,-1))`); keep('hepa', r);
    })));
    const smoke = SMOKE1001.map((l, i) => [l, d['s' + i], d[`s${i}n`], SMOKE_OK[i]]).filter(x => x[1]);
    if (smoke.length) blocks.push(K.rows(K.table('בדיקת כיווני זרימת האוויר'), smoke.map(([l, v, nn, o]) => r => { s.text('B' + r, l); s.text('E' + r, nn || (v === 'תקין' ? o : 'יציאת עשן / זרימה לא תקינה')); s.set('H' + r, v === 'תקין' ? 1 : -1); keep('smoke', r); })));
    if (part) {
      const pr = (k, l, key) => r => { s.text('B' + r, `${l} – Grade A`); s.set('D' + r, 1); s.set('E' + r, num(d[k + '05']) ?? ''); s.text('F' + r, '3,520'); s.set('G' + r, num(d[k + '50']) ?? ''); s.text('H' + r, '20'); s.formula('I' + r, `IF(E${r}="","",IF(AND(E${r}<=3520,N(G${r})<=20),1,-1))`); keep(key, r); };
      blocks.push(K.rows(K.table('ספירת חלקיקים'), [pr('pr', 'מנוחה', 'pr'), ...(hasOp ? [{ o: 1, f: pr('po', 'עבודה', 'po') }] : [])]));
    }
    const ti = K.table('מכשירי בדיקה');
    let ni = 0; while (/<c r="B\d+"[^>]*><is>/.test(P[ti.data + ni]?.xml || '')) ni++; // rows that list an instrument
    blocks.push(K.withText({ head: 3, rows: [...ti.head.map(p => ({ p })), ...Array.from({ length: ni }, (_, k) => ({ p: ti.data + k })), { p: ti.data + ni }] }));

    // findings
    const F = [];
    const dr = () => `C${at.down[0]}:H${at.down[at.down.length - 1]}`;
    F.push([0, r => { const g = dr(); s.text('C' + r, 'מהירות כלפי מטה – ממוצע [m/s]'); s.text('F' + r, '0.25-0.50 (EN 12469)'); s.formula('H' + r, `IF(COUNT(${g})=0,"",ROUND(AVERAGE(${g}),2))`); s.formula('I' + r, `IF(H${r}="","",IF(AND(H${r}>=0.25,H${r}<=0.5),1,-1))`); keep('res', r); }]);
    F.push([1, r => { const g = dr(); s.text('C' + r, 'מהירות כלפי מטה – כל נקודה [m/s]'); s.text('F' + r, '0.36-0.54 (Annex 1)'); s.formula('H' + r, `IF(COUNT(${g})=0,"",_xlfn.UNICHAR(8206)&TEXT(MIN(${g}),"0.00")&"-"&TEXT(MAX(${g}),"0.00"))`); s.formula('I' + r, `IF(COUNT(${g})=0,"",IF(AND(MIN(${g})>=0.36,MAX(${g})<=0.54),1,-1))`); keep('res', r); }]);
    F.push([2, r => { const i = at.in[0]; s.text('C' + r, 'מהירות כניסה בפתח – ממוצע [m/s]'); s.text('F' + r, 'לפחות 0.40'); s.formula('H' + r, `IF(H${i}="","",ROUND(H${i},2))`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}>=0.4,1,-1))`); keep('res', r); }]);
    ['אספקה', 'פליטה'].forEach((l, k) => F.push([3 + k, r => { const g = at.hepa[k]; s.text('C' + r, `חדירות מסנן HEPA – ${l} [%]`); s.text('F' + r, 'עד 0.01'); s.formula('H' + r, `IF(G${g}="","",G${g})`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}<=0.01,1,-1))`); keep('res', r); }]));
    if (smoke.length) F.push([5, r => { const a = at.smoke[0], z = at.smoke[at.smoke.length - 1]; s.text('C' + r, 'כיווני זרימת האוויר (עשן)'); s.text('F' + r, 'ללא יציאת עשן'); s.formula('H' + r, `IF(COUNT(H${a}:H${z})=0,"",IF(COUNTIF(H${a}:H${z},-1)>0,-1,1))`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
    if (part) {
      F.push([6, r => { const g = at.pr[0]; s.text('C' + r, 'רמת ניקיון – מצב מנוחה'); s.text('F' + r, 'Grade A'); s.formula('H' + r, `I${g}`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
      if (hasOp) F.push([7, r => { const g = at.po[0]; s.text('C' + r, 'רמת ניקיון – מצב עבודה'); s.text('F' + r, 'Grade A'); s.formula('H' + r, `I${g}`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
    }
    blocks.push(K.rows(K.table('ריכוז ממצאים'), F.map(([o, f], i) => ({ o, f: r => { s.text('B' + r, String(i + 1)); f(r); } }))));

    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = [...String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean), 'בדיקת העשן תועדה בצילום וידאו המצורף לדו"ח.', ...(part ? ['דו"ח בדיקת ספירת חלקיקים מצורף לדו"ח זה.'] : [])];
    blocks.push(K.simple(tN, notes.map((x, i) => ({ p: tN + 2, fill: r => s.text('B' + r, `${i + 1}. ${x}`) }))));
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [
      { p: tR + 2, fill: r => s.text('B' + r, pass ? `הסמכה חוזרת עד ${my(d.ValidUntil)} (Annex 1, סעיף 4.32 – לפחות אחת ל-6 חודשים).` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש במנדף.') },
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
