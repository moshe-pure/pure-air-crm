// Form AC-01 → hospital room report "בדיקת ספיקות אוויר לפי נוהל AC-01"
// Template: דוח לדוגמה - חדר ניתוח בבית חולים - נוהל AC-01.xlsx
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, overall, kit, growRow } from './layout.js';
import { boxes, sampleVol, volText } from './common.js';
import { evaluateAC, pressText } from '../forms/FormAC.jsx';
import { mapImage } from './cleanroom.js';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);

export const acProblem = job => { const d = job.Data || {}; return !d.AcRoom ? 'יש לבחור סוג חדר לפי נוהל AC-01 (סעיף 2 בטופס)' : !d.Conclusion ? 'חסרה מסקנה בטופס' : null; };
export const acFileName = job => { const d = job.Data || {}; return `דוח AC-01 ${d.RoomName || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

export async function buildAC(job) {
  const d = job.Data || {};
  const E = evaluateAC(d), R = E.R;
  const [, sec, title, achReq, oaReq, P, iso] = R;
  const name = d.RoomName || title;
  const pass = d.Conclusion === 'שמיש';
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Dept].filter(Boolean).join(' · ') || d.City || '';
  const media = typeof document === 'undefined' ? {} : { 'xl/media/image1.png': await mapImage(d.DrawingFinal) };
  const pReq = P ? `${pressText(P)}` : 'לתיעוד';

  return fillTemplate('/templates/ac01.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const PR = protoRows(s, P0, last);
    const K = kit(s, PR, P0); const { at, keep } = K;
    const hide = r => { s.x = s.x.replace(new RegExp(`<row r="${r}"( [^>]*?)?(/?)>`), (m, a = '', sl) => `<row r="${r}"${a.replace(' hidden="1"', '')} hidden="1"${sl}>`); };
    const T = (ref, v) => s.text(ref, v);

    // cover
    T('C8', name); T('C9', `${title}${iso ? ` · רמת ניקיון ISO ${iso}` : ''}`);
    T('C11', d.Client || ''); T('C12', loc); T('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    T('F21', dmy(d.TestDate)); T('F22', pass ? my(d.ValidUntil) : 'פסול'); T('F24', job.ReportNo || '');

    // specification
    T('B37', `מטרת הנוהל לתאר את תהליך הבדיקה של ${name}: מדידת ספיקות האוויר בפתחי האספקה, חישוב מספר החלפות האוויר בשעה, קביעת ספיקת האוויר הצח, בדיקת הפרש הלחצים ומדידת טמפרטורה ולחות${iso ? ', ולסיום סיווג רמת הניקיון' : ''} – והשוואת התוצאות לדרישות נוהל AC-01 של משרד הבריאות.`);
    if (!iso) { hide(46); T('C54', 'סדר ביצוע הבדיקות: בדיקת הפרשי לחצים, בדיקת ספיקות אוויר, ולסיום בדיקת טמפרטורה ולחות.'); }
    T('C58', 'דרישות נוהל AC-01 לחדר זה:');
    T('B61', `החלפות אוויר כלליות בשעה`); T('F61', `≥ ${achReq}`); T('H61', `נוהל AC-01, סעיף ${sec}`);
    T('B62', `החלפות אוויר צח בשעה`); T('F62', `≥ ${oaReq}`); T('H62', `נוהל AC-01, סעיף ${sec}`);
    if (P) { T('B63', `הפרש לחצים: ביחס ל${P.vs}`); T('F63', pressText(P)); T('H63', `נוהל AC-01, סעיף ${sec}`); } else hide(63);
    if (iso) { T('B64', 'רמת ניקיון'); T('F64', `ISO Class ${iso} (At rest)`); T('H64', `נוהל AC-01, סעיף ${sec}`); } else hide(64);
    T('C70', P ? `קריטריון קבלה (נוהל AC-01, סעיף ${sec}): לחץ ${pressText(P)} ביחס ל${P.vs}.` : 'קריטריון קבלה: הנוהל אינו קובע ערך להפרש הלחצים בחדר זה – התוצאה מתועדת.');
    T('C78', `סיווג החדר לפי נוהל AC-01: ${title} (סעיף ${sec}). קריטריון קבלה: לפחות ${achReq} החלפות אוויר כלליות ולפחות ${oaReq} החלפות אוויר צח בשעה.`);
    if (iso) {
      const L5 = iso === '7' ? 2930 : 29300;
      T('C86', `ריכוז החלקיקים באוויר נמדד במונה חלקיקים מכויל בנקודות הדגימה המסומנות בשרטוט, לפי ISO 14644-1, במצב At rest, בגדלים 0.5 ו-5 מיקרון. קריטריון קבלה: ISO Class ${iso} (At rest).`);
      T('C101', `נפח הדגימה בכל נקודה – לפחות ${volText(sampleVol(L5))}: נוסחה A.2 בתקן ISO 14644-1 – 20 חלקיקים חלקי הגבול בגודל 5 מיקרון (${L5.toLocaleString('en-US')}), כפול 1,000 ליטר; לא פחות מ-2 ליטר ודקה אחת.`);
      growRow(s, ctx, 101, 34);
    } else {
      for (let r = 84; r <= 116; r++) hide(r);
      T('C124', 'הדו"ח כולל מפרט טכני, אפיון החדר, מיפוי החדר, ממצאים והשוואתם לדרישות, מסקנות והמלצות. מצורפות לו תעודות הסמכה של הטכנאי ותעודות כיול של המכשירים.');
      // the rest of that page (sections 6-7) moves up to the previous page: drop the page break, its footer and the next logo
      const foot = 88, logo = 89; // template page 4 starts at row 89
      [foot, logo].forEach(hide);
      s.x = s.x.replace(new RegExp(`<brk id="${foot}"[^>]*/>`), '').replace(/<rowBreaks count="(\d+)" manualBreakCount="(\d+)">/, (m, a, b2) => `<rowBreaks count="${a - 1}" manualBreakCount="${b2 - 1}">`);
      ctx.drawing = ctx.drawing.replace(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g, a => (/name="(לוגו|פרטי החברה)/.test(a) && [foot - 1, logo - 1].includes(+a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1]) ? '' : a));
      [['B117', '5.'], ['B119', '5.1'], ['B120', '5.2'], ['B124', '5.3'], ['B126', '6.'], ['B128', '6.1'], ['B129', '6.2'], ['B130', '6.3']].forEach(([r, v]) => T(r, v));
    }
    T('B132', `אפיון החדר: ${name}`); T('B177', `מיפוי החדר: ${name}`);

    // room characterisation
    const mr = findRow(s, 'מידות החדר') + 3;
    T('B' + mr, name); s.set('E' + mr, E.area === null ? '' : Math.round(E.area * 100) / 100); s.set('G' + mr, num(d.RH) ?? '');
    const fr = findRow(s, 'פתחי אוויר ומסננים') + 3;
    T('B' + fr, 'מפזר אספקה'); T('F' + fr, d.DiffDim || 'N/A'); s.set('H' + fr, E.n || 'N/A');
    if (d.RetDim || d.RetQty) { T('B' + (fr + 1), 'גריל אוויר חוזר'); T('F' + (fr + 1), d.RetDim || 'N/A'); s.set('H' + (fr + 1), num(d.RetQty) ?? 'N/A'); } else hide(fr + 1);

    // boxes
    boxes(b, job, name); delete b['תוצאה לפי נוהל AC-01'];
    Object.assign(b, { 'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'דואר אלקטרוני': d.Email, 'קומה': d.Floor, 'חדר': name, 'הגדרת החדר לפי נוהל AC-01': `${title} – סעיף ${sec}`, 'מצב הבדיקה': 'At rest', 'רמת ניקיון מוגדרת': iso ? `ISO Class ${iso}` : 'N/A' });
    ctx.styles = ctx.styles.replace(/חדר ניתוח 1 נבדק ונמצא/g, `${name.replace(/&/g, '&amp;').replace(/"/g, '&quot;')} נבדק ונמצא`);

    // results
    const blocks = [];
    const rTitle = K.t('תוצאות הבדיקה');
    blocks.push(K.withText({ head: 0, rows: [{ p: rTitle }, { p: rTitle + 1 }] }));
    blocks.push(K.rows(K.table('בדיקת הפרש לחצים'), [r => { T('B' + r, name); T('D' + r, P?.vs || 'חלל סמוך'); T('F' + r, P ? pressText(P).replace(' Pa', '') : 'לתיעוד'); s.set('H' + r, num(d.Press) ?? ''); keep('press', r); }]));
    const st = K.table('ספיקת אוויר אספקה');
    const sb = K.rows(st, [...Array.from({ length: Math.max(1, E.n) }, (_, i) => r => { T('B' + r, String(i + 1)); s.set('E' + r, num(d['df' + i]) ?? ''); T('G' + r, 'N/A'); keep('diff', r); }),
      { o: st.last - st.data, f: r => { T('B' + r, 'סה"כ'); s.formula('E' + r, `SUM(E${at.diff[0]}:E${at.diff[at.diff.length - 1]})`); keep('tot', r); } }]);
    sb.rows[0].fill = sb.rows[0].refill = r => T('B' + r, `ספיקת אוויר אספקה – ${name}`);
    blocks.push(sb);
    const ob = K.rows(K.table('ספיקת אוויר צח'), [r => { s.set('B' + r, num(d.OaFlow) ?? ''); T('E' + r, d.OaMethod || 'N/A'); keep('oa', r); }]);
    ob.rows[0].fill = ob.rows[0].refill = r => T('B' + r, `ספיקת אוויר צח – ${name}`);
    blocks.push(ob);
    if (num(d.Temp) !== null || num(d.RHum) !== null) blocks.push(K.rows(K.table('בדיקת טמפרטורה ולחות'), [r => { T('B' + r, name); s.set('E' + r, num(d.Temp) ?? ''); s.set('G' + r, num(d.RHum) ?? ''); }]));
    const hasPart = iso && (num(d.Pm05) !== null || num(d.Pm50) !== null);
    if (iso) blocks.push(K.rows(K.table('רמת ניקיון'), [r => { T('B' + r, name); T('D' + r, `ISO Class ${iso} (At rest)`); T('F' + r, hasPart ? `מרבי: ${num(d.Pm05)?.toLocaleString('en-US') ?? 'N/A'} (0.5) / ${num(d.Pm50)?.toLocaleString('en-US') ?? 'N/A'} (5) חלקיקים למ"ק` : 'ראה דו"ח ספירת החלקיקים המצורף'); }]));

    // findings
    const vr = findRow(s, 'מידות החדר') + 3;
    const F = [];
    F.push([0, r => { const g = at.press[0]; T('C' + r, `הפרש לחצים: ${name} ביחס ל${P?.vs || 'חלל סמוך'}`); T('F' + r, pReq); s.formula('H' + r, `IF(H${g}="","",H${g})`);
      if (!P) { T('I' + r, 'לתיעוד'); return; }
      const c = P.sign > 0 ? (P.min != null ? `AND(H${r}>=${P.min},H${r}<=${P.max})` : `H${r}>0`) : (P.min != null ? `AND(H${r}<=-${P.min},H${r}>=-${P.max})` : `H${r}<0`);
      s.formula('I' + r, `IF(H${r}="","",IF(${c},1,-1))`); keep('res', r); }]);
    F.push([1, r => { const t = at.tot[0]; T('C' + r, 'החלפות אוויר כלליות בשעה'); T('F' + r, `≥ ${achReq}`); s.formula('H' + r, `IFERROR(IF(N(E${t})=0,"",E${t}/H${vr}),"")`); s.formula('I' + r, `IF(N(H${r})=0,"",IF(H${r}>=${achReq},1,-1))`); keep('res', r); }]);
    F.push([2, r => { const o = at.oa[0]; T('C' + r, 'החלפות אוויר צח בשעה'); T('F' + r, `≥ ${oaReq}`); s.formula('H' + r, `IFERROR(IF(N(B${o})=0,"",B${o}/H${vr}),"")`); s.formula('I' + r, `IF(N(H${r})=0,"",IF(H${r}>=${oaReq},1,-1))`); keep('res', r); }]);
    if (hasPart) F.push([0, r => { T('C' + r, 'רמת ניקיון (ISO 14644-1)'); T('F' + r, `ISO ${iso}`); T('H' + r, E.partOk ? `ISO ${iso}` : `לא עומד ב-ISO ${iso}`); s.set('I' + r, E.partOk ? 1 : -1); keep('res', r); }]);
    blocks.push(K.rows(K.table('ריכוז ממצאים'), F.map(([o, f], i) => ({ o, f: r => { T('B' + r, String(i + 1)); f(r); } }))));

    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = [...String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean), ...(iso ? ['דו"ח בדיקת ספירת חלקיקים מצורף לדו"ח זה.'] : [])];
    if (!notes.length) notes.push('N/A');
    blocks.push(K.simple(tN, notes.map((x, i) => ({ p: tN + 2, fill: r => T('B' + r, x === 'N/A' ? x : `${i + 1}. ${x}`) }))));
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [
      { p: tR + 2, fill: r => T('B' + r, pass ? `בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}.` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת.') },
      { p: tR + 3, fill: r => { at.rec = r; } }]));
    blocks.push(K.withText({ head: 0, rows: [{ p: tA, fill: r => { K.copyText(tA, r); if (!iso) T('B' + r, '** נספחים: תעודות הסמכה ותעודות כיול מכשירים.'); } }] }));

    const tplConc = s.getFormula('B' + (tC + 2)), tplRec = s.getFormula('B' + (tR + 3));
    const unesc = x => x.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const upper = [...s.x.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*><f>(IF\(COUNT\(I\d+[\s\S]*?)<\/f>/g)].filter(m => +m[2] < P0).map(m => [m[1] + m[2], unesc(m[3])]);
    layoutPages(s, ctx, P0, blocks, PR);
    const res = (at.res || []).map(r => 'I' + r);
    s.formula('B' + at.conc, overall(tplConc, res)); s.formula('B' + at.rec, overall(tplRec, res));
    upper.forEach(([ref, f]) => s.formula(ref, overall(f, res)));
  }, media);
}
