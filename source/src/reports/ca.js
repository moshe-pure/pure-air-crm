// Compressed air report — ISO 8573-1:2010 (template: דוח לדוגמה - אוויר דחוס - ISO 8573-1.xlsx)
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, kit } from './layout.js';
import { boxes } from './common.js';
import { evaluateCA, caClass } from '../forms/FormCA.jsx';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const L = v => (v === null || v === undefined ? 'N/A' : v.toLocaleString('en-US'));

export const caProblem = job => { const d = job.Data || {}; return !d.ClsP || !d.ClsW || !d.ClsO ? 'יש לבחור את דרגת הניקיון הנדרשת (חלקיקים, לחות ושמן) בסעיף 2' : !d.Conclusion ? 'חסרה מסקנה בטופס' : null; };
export const caFileName = job => { const d = job.Data || {}; return `דוח אוויר דחוס ${d.UnitNo || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

export async function buildCA(job) {
  const d = job.Data || {};
  const E = evaluateCA(d), n = E.n, cls = caClass(d), PL = E.PL, WL = E.WL, OL = E.OL;
  const pass = d.Conclusion === 'שמיש';
  const sys = d.SysType || 'אוויר דחוס';
  const fine = d.ClsP === '1' || d.ClsP === '2'; // classes 1–2 also limit 0.1–0.5 µm
  const loc = [d.Building && `בניין ${d.Building}`, d.City].filter(Boolean).join(' · ');

  return fillTemplate('/templates/ca-iso8573.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const tPts = findRow(s, 'נקודות הדגימה');
    const P = { ...protoRows(s, P0, last), ...protoRows(s, tPts, tPts + 5) };
    const K = kit(s, P, P0); const at = {}; const res = [];
    const T = (ref, v) => s.text(ref, v);
    const hide = r => { s.x = s.x.replace(new RegExp(`<row r="${r}"( [^>]*?)?(/?)>`), (m, a = '', sl) => `<row r="${r}"${a.replace(' hidden="1"', '')} hidden="1"${sl}>`); };

    // cover
    T('C5', sys); T('C9', `מערכת ${d.UnitNo || ''}`.trim());
    T('C11', d.Client || ''); T('C12', loc); T('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    T('C21', `תאריך הבדיקה: ${dmy(d.TestDate)}`); T('C22', `תאריך הבדיקה הבאה: ${pass ? my(d.ValidUntil) : 'פסול'}`); T('C24', `מספר דו"ח: ${job.ReportNo || ''}`);
    T('B102', `אפיון המערכת: מערכת ${sys} ${d.UnitNo || ''}`.trim());

    // the sampling-points table moves to the results pages (it grows with the number of points)
    for (let r = tPts - 1; r <= tPts + 4; r++) hide(r);
    ctx.drawing = ctx.drawing.replace(/<xdr:oneCellAnchor>(?:(?!<\/xdr:oneCellAnchor>)[\s\S])*?<xdr:row>(\d+)<\/xdr:row>[\s\S]*?<\/xdr:oneCellAnchor>/g, (a, r0) => (+r0 + 1 === tPts && /name="מספר/.test(a) ? '' : a));

    // boxes and the conclusion words
    boxes(b, job, sys);
    Object.assign(b, { 'סוג המערכת': sys, 'סוג המדחס': d.Compressor, "מס' מערכת": d.UnitNo, 'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'לחץ עבודה': num(d.WorkPress) !== null ? `‎${d.WorkPress} bar` : 'N/A', 'נקודות דגימה': String(n), 'דרגת הניקיון הנדרשת (לפי הלקוח)': `ISO 8573-1:2010 ${cls}` });
    ctx.styles = ctx.styles.replace('[3:4:2]', cls).replace('האוויר הדחוס נבדק', `ה${sys} נבדק`);

    // results
    const blocks = [];
    const rT = K.t('תוצאות הבדיקה');
    blocks.push(K.withText({ head: 0, rows: [{ p: rT }, { p: rT + 1 }] }));
    const rq = K.t('דרגת הניקיון הנדרשת');
    const pDesc = PL ? `חלקיקים – דרגה ${d.ClsP}: ${[PL[0] != null && `עד ${L(PL[0])} בגודל 0.1-0.5 מיקרון`, PL[1] != null && `עד ${L(PL[1])} בגודל 0.5-1.0 מיקרון`, `עד ${L(PL[2])} בגודל 1.0-5.0 מיקרון`].filter(Boolean).join(', ')} (חלקיקים למ"ק).` : '';
    blocks.push(K.withText({ head: 0, rows: [{ p: rq, fill: r => T('B' + r, `דרגת הניקיון הנדרשת: ISO 8573-1:2010 ${cls}`) }, { p: rq + 1 }, { p: rq + 2, fill: r => T('B' + r, `${pDesc} לחות – דרגה ${d.ClsW}: נקודת טל בלחץ של ${WL} מעלות צלזיוס לכל היותר. שמן כולל – דרגה ${d.ClsO}: עד ${OL} מיליגרם למ"ק.`) }, { p: rq + 3 }] }));
    // sampling points
    blocks.push(K.withText({ head: 3, rows: [{ p: tPts }, { p: tPts + 1 }, { p: tPts + 2 }, ...Array.from({ length: n }, (_, i) => ({ p: tPts + 3, fill: r => { T('B' + r, String(i + 1)); T('C' + r, d['loc' + i] || 'N/A'); s.set('G' + r, num(d['pr' + i]) ?? ''); } })), { p: tPts + 1 }] }));
    // particles
    const tp = K.table('ספירת חלקיקים מוצקים');
    const pb = K.rows(tp, Array.from({ length: n }, (_, i) => r => {
      T('B' + r, String(i + 1)); s.set('C' + r, num(d['b' + i]) ?? ''); s.set('D' + r, PL?.[1] ?? 'N/A'); s.set('E' + r, num(d['c' + i]) ?? ''); s.set('F' + r, PL?.[2] ?? 'N/A');
      const c = [PL?.[1] != null && `N(C${r})<=D${r}`, `N(E${r})<=F${r}`];
      if (fine) { s.set('G' + r, num(d['a' + i]) ?? ''); c.push(`N(G${r})<=${PL[0]}`); } else T('G' + r, `דרגה ${d.ClsP}`);
      s.formula('I' + r, `IF(AND(C${r}="",E${r}=""${fine ? `,G${r}=""` : ''}),"",IF(AND(${c.filter(Boolean).join(',')}),1,-1))`); res.push('I' + r);
    }));
    if (fine) { const hp = pb.rows[2], base = hp.fill; hp.fill = hp.refill = r => { base(r); T('G' + r, `0.1-0.5 מיקרון (מותר ${L(PL[0])})`); }; }
    const note = pb.rows.find(x => x.p === tp.last + 2);
    if (note) note.fill = note.refill = r => T('B' + r, `הריכוזים מחושבים בתנאי הייחוס של התקן.${PL?.[0] == null ? ` בדרגה ${d.ClsP} אין גבול לחלקיקים בגודל 0.1-0.5 מיקרון.` : ''}${PL?.[1] == null ? ` בדרגה ${d.ClsP} אין גבול לחלקיקים בגודל 0.5-1.0 מיקרון.` : ''}`);
    blocks.push(pb);
    // dew point
    blocks.push(K.rows(K.table('לחות – נקודת טל בלחץ'), Array.from({ length: n }, (_, i) => r => {
      T('B' + r, String(i + 1)); s.set('C' + r, num(d['dp' + i]) ?? ''); s.set('E' + r, WL); T('G' + r, `דרגה ${d.ClsW}`); s.formula('I' + r, `IF(C${r}="","",IF(C${r}<=E${r},1,-1))`); res.push('I' + r);
    })));
    // oil
    blocks.push(K.rows(K.table('תכולת שמן כוללת'), Array.from({ length: n }, (_, i) => r => {
      T('B' + r, String(i + 1)); s.set('C' + r, num(d['oa' + i]) ?? ''); s.set('D' + r, num(d['ov' + i]) ?? ''); s.formula('E' + r, `IF(AND(C${r}="",D${r}=""),"",N(C${r})+N(D${r}))`); s.set('F' + r, OL); T('G' + r, `דרגה ${d.ClsO}`);
      const st = (s.x.match(new RegExp(`<c r="C${r}"( s="\\d+")`)) || [])[1] || ''; ['E', 'F'].forEach(c => { s.x = s.x.replace(new RegExp(`<c r="${c}${r}"( s="\\d+")?`), `<c r="${c}${r}"${st}`); }); // three decimals, like the oil readings s.formula('I' + r, `IF(E${r}="","",IF(E${r}<=F${r},1,-1))`); res.push('I' + r);
    })));
    // instruments
    const ti = K.table('מכשיר בדיקה');
    const inst = [['InstP', 'מונה חלקיקים עם מפזר לחץ גבוה', 'TSI'], ['InstW', 'מד נקודת טל', d.InstW ? 'SUTO' : 'N/A'], ['InstO', 'ערכת מדידת שמן', d.InstO ? 'SUTO' : 'N/A']];
    blocks.push(K.withText({ head: 1, rows: [{ p: ti.t }, ...inst.map(([k, l, m], i) => ({ p: ti.t + 1 + i, fill: r => { T('B' + r, l); T('E' + r, d[k] ? m : (i ? 'N/A' : m)); T('G' + r, d[k] || (i ? 'N/A' : '95101643006')); } })), { p: ti.t + 4 }] }));

    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean);
    blocks.push(K.simple(tN, (notes.length ? notes : ['N/A']).map((x, i) => ({ p: tN + 2, fill: r => T('B' + r, notes.length ? `${i + 1}. ${x}` : x) }))));
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [{ p: tR + 2, fill: r => T('B' + r, pass ? `בדיקה תקופתית חוזרת אחת לשנה – עד ${my(d.ValidUntil)}.` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת.') }, { p: tR + 3, fill: r => { at.rec = r; } }]));
    blocks.push(K.withText({ head: 0, rows: [{ p: tA }] }));

    layoutPages(s, ctx, P0, blocks, P);
    const chain = res.map(c => `COUNTIF(${c},-1)`).join('+');
    s.formula('B' + at.conc, `IF(${chain}>0,-1,1)`); s.formula('B' + at.rec, `IF(${chain}>0,-1,"")`);
  });
}
