// Form AC-01 → hospital room report "בדיקת ספיקות אוויר לפי נוהל AC-01"
// Template: דוח לדוגמה - חדר ניתוח בבית חולים - נוהל AC-01.xlsx
// Report content follows AC-01 section 22.6 ד (the 18 items a validation report must hold).
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, overall, kit, growRow } from './layout.js';
import { boxes, sampleVol, volText } from './common.js';
import { evaluateAC, pressText, zoneText, freqText, needParticles, ISO_L, FT3 } from '../forms/FormAC.jsx';
import { mapImage } from './cleanroom.js';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const n0 = v => Math.round(v).toLocaleString('en-US');

export const acProblem = job => { const d = job.Data || {}; return !d.AcRoom ? 'יש לבחור סוג חדר לפי נוהל AC-01 (סעיף 2 בטופס)' : !d.Conclusion ? 'חסרה מסקנה בטופס' : null; };
export const acFileName = job => { const d = job.Data || {}; return `דוח AC-01 ${d.RoomName || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

export async function buildAC(job) {
  const d = job.Data || {};
  const E = evaluateAC(d), R = E.R;
  const { sec, t: title, ach: achReq, oa: oaReq, p: P, p2: P2, iso, isoOp } = R;
  const name = d.RoomName || title;
  const pass = d.Conclusion === 'שמיש';
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Dept].filter(Boolean).join(' · ') || d.City || '';
  const media = typeof document === 'undefined' ? {} : { 'xl/media/image1.png': await mapImage(d.DrawingFinal) };
  const part = needParticles(R) || E.a05.length > 0;
  const src = `נוהל AC-01, סעיף ${sec}`, srcS = `AC-01 סעיף ${sec}`;
  const pLine = (p, who) => `${who} ביחס ל${p.vs}: ${pressText(p)}`;
  const state = isoOp && num(d.Op05) !== null ? 'מנוחה ועבודה' : 'מנוחה';

  return fillTemplate('/templates/ac01.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const PR = protoRows(s, P0, last);
    const K = kit(s, PR, P0); const { at, keep } = K;
    const hide = r => { s.x = s.x.replace(new RegExp(`<row r="${r}"( [^>]*?)?(/?)>`), (m, a = '', sl) => `<row r="${r}"${a.replace(' hidden="1"', '')} hidden="1"${sl}>`); };
    const T = (ref, v) => s.text(ref, v);

    // cover
    T('C8', name); T('C9', `${title.split(' / ')[0].replace(/ \(.*\)$/, '')}${iso ? ` · ISO ${iso}` : ''}`);
    T('C11', d.Client || ''); T('C12', loc); T('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    T('F21', dmy(d.TestDate)); T('F22', pass ? my(d.ValidUntil) : 'פסול'); T('F24', job.ReportNo || '');

    // specification
    if (!part) {
      for (let r = 84; r <= 116; r++) hide(r);
      T('C124', 'הדו"ח כולל מפרט טכני, אפיון החדר, מיפוי החדר, ממצאים והשוואתם לדרישות, מסקנות והמלצות. מצורפות לו תעודות הסמכה של הטכנאי ותעודות כיול של המכשירים.');
      // the rest of that page (sections 6-7) moves up to the previous page: drop the page break, its footer and the next logo
      const foot = 88, logo = 89; // template page 4 starts at row 89
      [foot, logo].forEach(hide);
      s.x = s.x.replace(new RegExp(`<brk id="${foot}"[^>]*/>`), '').replace(/<rowBreaks count="(\d+)" manualBreakCount="(\d+)">/, (m, a, b2) => `<rowBreaks count="${a - 1}" manualBreakCount="${b2 - 1}">`);
      ctx.drawing = ctx.drawing.replace(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g, a => (/name="(לוגו|פרטי החברה)/.test(a) && [foot - 1, logo - 1].includes(+a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1]) ? '' : a));
      [['B117', '5.'], ['B119', '5.1'], ['B120', '5.2'], ['B124', '5.3'], ['B126', '6.'], ['B128', '6.1'], ['B129', '6.2'], ['B130', '6.3']].forEach(([r, v]) => T(r, v));
    }
    T('B37', `מטרת הנוהל לתאר את תהליך הבדיקה של ${name}: מדידת ספיקות האוויר והמהירויות בפתחי האספקה, ספיקות האוויר החוזר, היניקה והאוויר הצח, חישוב מספר החלפות האוויר בשעה, בדיקת הפרשי הלחצים, מדידת טמפרטורה ולחות${part ? ' וספירת חלקיקים באוויר' : ''} – והשוואת התוצאות לדרישות נוהל AC-01 של משרד הבריאות (סעיף 22.6 – בדיקות ולידציה).`);
    if (!part) { hide(46); T('C54', 'סדר ביצוע הבדיקות: בדיקת הפרשי לחצים, בדיקת ספיקות ומהירויות אוויר, ולסיום בדיקת טמפרטורה ולחות.'); }
    else T('C54', 'סדר ביצוע הבדיקות: בדיקת הפרשי לחצים, בדיקת ספיקות ומהירויות אוויר, בדיקת טמפרטורה ולחות, ולסיום ספירת חלקיקים במצב מנוחה.');
    T('C58', `דרישות נוהל AC-01 לחדר זה – ${freqText(R)}:`);
    if (achReq != null) { T('B61', 'החלפות אוויר בשעה – כלליות / אוויר צח'); T('F61', `≥ ${achReq} / ≥ ${oaReq}`); T('H61', srcS); } else hide(61);
    if (P) { T('B62', [`הפרש לחצים – החדר ביחס ל${P.vs}`, P2 && `הפרש לחצים – המבואה ביחס ל${P2.vs}`].filter(Boolean).join('\n')); T('F62', [pressText(P), P2 && pressText(P2)].filter(Boolean).join('\n')); }
    else { T('B62', 'הפרש לחצים'); T('F62', 'לא נקבע – לתיעוד'); }
    T('H62', srcS); if (P2) growRow(s, ctx, 62, 40);
    T('B63', 'רמת ניקיון (ISO 14644-1)'); T('F63', iso ? `ISO ${iso} (At rest)${isoOp ? `\nISO ${isoOp} (Operational)` : ''}` : 'לתיעוד'); T('H63', srcS);
    if (isoOp) growRow(s, ctx, 63, 37);
    T('B64', 'לחות יחסית'); T('F64', R.rh ? `${R.rh[0]}-${R.rh[1]}%` : 'לא מבוקרת – לתיעוד'); T('H64', srcS);
    T('C70', P ? `קריטריון קבלה (${src}): ${[pLine(P, 'החדר'), P2 && pLine(P2, 'המבואה')].filter(Boolean).join('; ')}.` : 'קריטריון קבלה: הנוהל אינו קובע ערך להפרש הלחצים בחדר זה – התוצאה מתועדת.');
    if (P2) growRow(s, ctx, 70, 36.2);
    T('C74', 'בכל פתח אספקה נמדדות ספיקת האוויר (מ"ק לשעה) ומהירות היציאה (מ\' לשנייה).');
    T('C75', 'סך ספיקת האספקה = סכום כל פתחי האספקה. האוויר החוזר והיניקה נמדדים בתריסים.');
    T('C78', achReq != null
      ? `סיווג החדר: ${title} (סעיף ${sec}). קריטריון קבלה: לפחות ${achReq} החלפות אוויר כלליות ולפחות ${oaReq} החלפות אוויר צח בשעה.`
      : `סיווג החדר לפי נוהל AC-01: ${title} (סעיף ${sec}). הנוהל אינו קובע מספר החלפות אוויר – הספיקות מתועדות.`);
    growRow(s, ctx, 69, 36.2);
    T('C82', `הטמפרטורה והלחות היחסית נמדדות במרכז החדר במכשיר מכויל. טמפ' התכנון לפי הנוהל: ${R.temp}°C (קיץ / חורף)${R.rh ? `; לחות מבוקרת – קריטריון קבלה ${R.rh[0]}-${R.rh[1]}%` : '; הלחות אינה מבוקרת בחדר זה – לתיעוד'}.`);
    if (part) {
      const L5 = (iso ? ISO_L[iso] : ISO_L[8])['5.0'];
      T('C86', `ריכוז החלקיקים (0.5 ו-5 מיקרון) נמדד במנוחה במונה מכויל: בנקודות הדגימה, בכניסת האוויר לחדר ובתריס החוזר. ${iso ? `קריטריון קבלה: ISO ${iso} במנוחה${isoOp ? `, ISO ${isoOp} בעבודה` : ''}.` : 'מתועדת הרמה שנמדדה.'}`);
      T('C90', `נקודות הדגימה נקבעות לכל חלל בנפרד לפי שטחו (טבלה A.1 בתקן ISO 14644-1). בחדר: ${E.NP} נקודות${E.NA && E.b05.length ? `; במבואה: ${E.NA} נקודות` : ''}.`);
      T('C101', `נפח הדגימה בכל נקודה – לפחות ${volText(sampleVol(L5))}: נוסחה A.2 בתקן ISO 14644-1 – 20 חלקיקים חלקי הגבול בגודל 5 מיקרון (${L5.toLocaleString('en-US')}), כפול 1,000 ליטר; לא פחות מ-2 ליטר ודקה אחת.`);
      growRow(s, ctx, 90, 36.2); growRow(s, ctx, 101, 34); growRow(s, ctx, 115, 36.2);
      T('C115', 'תוצאות ספירת החלקיקים מוצגות בפרק תוצאות הבדיקה – בחלקיקים למ"ק (ISO 14644-1) ובחלקיקים לרגל מעוקב (כנדרש בנוהל).');
    }
    T('B132', `אפיון החדר: ${name}`); T('B177', `מיפוי החדר: ${name}`);

    // room characterisation
    const mr = findRow(s, 'מידות החדר') + 3;
    T('B' + mr, name); s.set('E' + mr, E.area === null ? '' : Math.round(E.area * 100) / 100); s.set('G' + mr, num(d.RH) ?? '');
    const fr = findRow(s, 'פתחי אוויר ומסננים') + 3;
    T('B' + fr, 'מפזר אספקה'); T('F' + fr, d.DiffDim || 'N/A'); s.set('H' + fr, E.n || 'N/A');
    if (!part) { const ir = findRow(s, 'מכשירי בדיקה'); for (let r = ir; r < ir + 15; r++) if (/מונה חלקיקים/.test(s.row(r) || '')) hide(r); }
    if (d.RetDim || d.RetQty) { T('B' + (fr + 1), 'תריס אוויר חוזר / יניקה'); T('F' + (fr + 1), d.RetDim || 'N/A'); s.set('H' + (fr + 1), num(d.RetQty) ?? 'N/A'); } else hide(fr + 1);

    // boxes
    boxes(b, job, name); delete b['תוצאה לפי נוהל AC-01'];
    Object.assign(b, { 'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'דואר אלקטרוני': d.Email, 'קומה': d.Floor, 'חדר': name, 'הגדרת החדר לפי נוהל AC-01': `${title} – סעיף ${sec}`, 'מצב הבדיקה': state, 'רמת ניקיון מוגדרת': iso ? `ISO Class ${iso}` : 'N/A', 'תאריך הבדיקה': dmy(d.TestDate) + (d.TestTime ? ` ${d.TestTime}` : '') });
    ctx.styles = ctx.styles.replace(/חדר ניתוח 1 נבדק ונמצא/g, `${name.replace(/&/g, '&amp;').replace(/"/g, '&quot;')} נבדק ונמצא`);

    // results
    const blocks = [];
    const head = (blk, cells) => { const h = blk.rows[2]; const f0 = h.fill; h.fill = h.refill = r => { f0(r); Object.entries(cells).forEach(([c, v]) => T(c + r, v)); }; return blk; };
    const titled = (blk, text) => { blk.rows[0].fill = blk.rows[0].refill = r => T('B' + r, text); return blk; };
    const rTitle = K.t('תוצאות הבדיקה');
    blocks.push(K.withText({ head: 0, rows: [{ p: rTitle }, { p: rTitle + 1 }] }));

    // pressure differences
    const pr = [r => { T('B' + r, name); T('D' + r, P?.vs || 'חלל סמוך'); T('F' + r, P ? pressText(P).replace(' Pa', '') : 'לתיעוד'); s.set('H' + r, num(d.Press) ?? ''); keep('press', r); }];
    if (P2) pr.push(r => { T('B' + r, 'מבואה'); T('D' + r, P2.vs); T('F' + r, pressText(P2).replace(' Pa', '')); s.set('H' + r, num(d.Press2) ?? ''); keep('press2', r); });
    blocks.push(titled(K.rows(K.table('בדיקת הפרש לחצים'), pr), 'בדיקת הפרשי לחצים'));

    // supply openings: flow + outlet velocity
    const st = K.table('ספיקת אוויר אספקה');
    const sb = K.rows(st, [...Array.from({ length: Math.max(1, E.n) }, (_, i) => r => { T('B' + r, String(i + 1)); s.set('E' + r, num(d['df' + i]) ?? ''); const v = num(d['dv' + i]); if (v === null) T('G' + r, 'N/A'); else s.set('G' + r, v); keep('diff', r); }),
      { o: st.last - st.data, f: r => { T('B' + r, 'סה"כ'); s.formula('E' + r, `SUM(E${at.diff[0]}:E${at.diff[at.diff.length - 1]})`); keep('tot', r); } }]);
    head(titled(sb, `ספיקות ומהירויות בפתחי האספקה – ${name}`), { G: 'מהירות ביציאה [m/s]' });
    blocks.push(sb);

    // room airflows (22.6 ד, items 7-10)
    const tt = K.table('בדיקת טמפרטורה ולחות');
    const flow = (l, key, val, how) => r => { T('B' + r, l); if (key === 'sup') s.formula('E' + r, `E${at.tot[0]}`); else if (val === null) T('E' + r, 'לא נמדד'); else s.set('E' + r, val); T('G' + r, how); keep(key, r); };
    blocks.push(head(titled(K.rows(tt, [
      flow('אוויר אספקה (סה"כ)', 'sup', null, 'סכום פתחי האספקה'),
      flow('אוויר צח', 'oa', num(d.OaFlow), d.OaMethod || 'N/A'),
      flow('אוויר חוזר', 'ret', num(d.RetFlow), 'נמדדה בתריסים'),
      flow('יניקה אל החוץ', 'exh', num(d.ExhFlow), 'נמדדה בתריסים / בתעלה'),
    ]), `ספיקות האוויר בחדר – ${name}`), { B: 'ספיקה', E: 'ערך [m³/h]', G: 'אופן הקביעה' }));

    // temperature and humidity
    blocks.push(K.rows(K.table('בדיקת טמפרטורה ולחות'), [r => { T('B' + r, name); s.set('E' + r, num(d.Temp) ?? ''); s.set('G' + r, num(d.RHum) ?? ''); keep('th', r); }]));

    // air velocity at the working zone
    if (R.zone) blocks.push(head(titled(K.rows(K.table('בדיקת הפרש לחצים'), [r => { T('B' + r, R.zone.at); T('D' + r, zoneText(R.zone).replace(' m/s', '')); T('F' + r, `${src} (${R.zone.src})`); T('H' + r, num(d.VZone) === null ? '' : String(+d.VZone)); keep('zone', r); }]), 'מהירות אוויר באזור הטיפול'), { B: 'מיקום המדידה', D: 'דרישה [m/s]', F: 'מקור', H: 'מהירות [m/s]' }));

    // particle counts (22.6 ד, items 14-17)
    if (part) {
      const pt = K.table('ספיקת אוויר אספקה'), sumO = 0; // plain data rows: the template's total row merges the size columns
      const rng = c => `${c}${at.pt[0]}:${c}${at.pt[at.pt.length - 1]}`;
      const L = iso ? ISO_L[iso] : null;
      const rows = Array.from({ length: Math.max(1, E.NP) }, (_, i) => r => { T('B' + r, String(i + 1)); const x = num(d['pa' + i]) ?? (i === 0 ? num(d.Pm05) : null), y = num(d['pb' + i]) ?? (i === 0 ? num(d.Pm50) : null); s.set('E' + r, x ?? ''); s.set('G' + r, y ?? ''); keep('pt', r); });
      const sum = (l, fe, fg) => ({ o: sumO, f: r => { T('B' + r, l); [['E', fe], ['G', fg]].forEach(([c, v]) => (typeof v === 'function' ? s.formula(c + r, v()) : v === null ? T(c + r, 'N/A') : s.set(c + r, v))); } });
      rows.push(sum('ממוצע [למ"ק]', () => `IF(COUNT(${rng('E')})=0,"",ROUND(AVERAGE(${rng('E')}),0))`, () => `IF(COUNT(${rng('G')})=0,"",ROUND(AVERAGE(${rng('G')}),0))`));
      rows.push(sum('מרבי [למ"ק]', () => `IF(COUNT(${rng('E')})=0,"",MAX(${rng('E')}))`, () => `IF(COUNT(${rng('G')})=0,"",MAX(${rng('G')}))`));
      rows.push(sum('ממוצע [לרגל מעוקב]', () => `IF(COUNT(${rng('E')})=0,"",ROUND(AVERAGE(${rng('E')})/${FT3},0))`, () => `IF(COUNT(${rng('G')})=0,"",ROUND(AVERAGE(${rng('G')})/${FT3},0))`));
      if (L) rows.push(sum(`גבול ISO Class ${iso} [למ"ק]`, L['0.5'], L['5.0']));
      rows.push(sum('בכניסת האוויר לחדר (מפזר)', num(d.SupP05), num(d.SupP50)));
      rows.push(sum('בתריס האוויר החוזר', num(d.RetP05), num(d.RetP50)));
      if (isoOp && num(d.Op05) !== null) rows.push(sum(`מצב עבודה – מרבי (גבול ISO ${isoOp})`, num(d.Op05), num(d.Op50)));
      blocks.push(head(titled(K.rows(pt, rows), `ספירת חלקיקים במצב מנוחה – ${name}`), { B: 'נקודת דגימה', E: '≥0.5 µm [חלקיקים/מ"ק]', G: '≥5 µm [חלקיקים/מ"ק]' }));
      if (P2 && E.NA && E.b05.length) {
        const at2 = K.table('ספיקת אוויר אספקה');
        const rq = c => `${c}${at.ant[0]}:${c}${at.ant[at.ant.length - 1]}`;
        const ar = Array.from({ length: E.NA }, (_, i) => r => { T('B' + r, String(i + 1)); s.set('E' + r, num(d['qa' + i]) ?? ''); s.set('G' + r, num(d['qb' + i]) ?? ''); keep('ant', r); });
        const sm = (l, fe, fg) => r => { T('B' + r, l); s.formula('E' + r, fe()); s.formula('G' + r, fg()); };
        ar.push(sm('ממוצע [למ"ק]', () => `IF(COUNT(${rq('E')})=0,"",ROUND(AVERAGE(${rq('E')}),0))`, () => `IF(COUNT(${rq('G')})=0,"",ROUND(AVERAGE(${rq('G')}),0))`));
        ar.push(sm('מרבי [למ"ק]', () => `IF(COUNT(${rq('E')})=0,"",MAX(${rq('E')}))`, () => `IF(COUNT(${rq('G')})=0,"",MAX(${rq('G')}))`));
        ar.push(sm('ממוצע [לרגל מעוקב]', () => `IF(COUNT(${rq('E')})=0,"",ROUND(AVERAGE(${rq('E')})/${FT3},0))`, () => `IF(COUNT(${rq('G')})=0,"",ROUND(AVERAGE(${rq('G')})/${FT3},0))`));
        blocks.push(head(titled(K.rows(at2, ar), `ספירת חלקיקים במצב מנוחה – מבואה${E.anteArea ? ` (${E.anteArea} מ"ר)` : ''}`), { B: 'נקודת דגימה', E: '≥0.5 µm [חלקיקים/מ"ק]', G: '≥5 µm [חלקיקים/מ"ק]' }));
      }
      blocks.push(K.rows(K.table('רמת ניקיון'), [
        r => { T('B' + r, `${name} – מנוחה`); T('D' + r, iso ? `ISO Class ${iso} (At rest)` : 'לתיעוד'); T('F' + r, E.got ? `ISO Class ${E.got} (At rest)` : 'לא נמדד'); },
        ...(P2 && E.b05.length ? [r => { T('B' + r, 'מבואה – מנוחה'); T('D' + r, 'לתיעוד'); T('F' + r, E.gotA ? `ISO Class ${E.gotA} (At rest)` : 'לא נמדד'); }] : []),
        ...(isoOp ? [r => { T('B' + r, `${name} – עבודה`); T('D' + r, `ISO Class ${isoOp} (Operational)`); T('F' + r, num(d.Op05) === null ? 'לא נמדד' : E.opOk ? `עומד ב-ISO Class ${isoOp}` : `לא עומד ב-ISO Class ${isoOp}`); }] : []),
      ]));
    }

    // findings
    const vr = findRow(s, 'מידות החדר') + 3;
    const F = [];
    const pFind = (p, key, who, v) => r => { const g = at[key][0]; T('C' + r, `הפרש לחצים: ${who} ביחס ל${p?.vs || 'חלל סמוך'}`); T('F' + r, p ? pressText(p) : 'לתיעוד'); s.formula('H' + r, `IF(H${g}="","",H${g})`);
      if (!p) { T('I' + r, 'לתיעוד'); return; }
      const c = p.sign > 0 ? (p.min != null ? `AND(H${r}>=${p.min},H${r}<=${p.max})` : `H${r}>0`) : (p.min != null ? `AND(H${r}<=-${p.min},H${r}>=-${p.max})` : `H${r}<0`);
      s.formula('I' + r, `IF(H${r}="","",IF(${c},1,-1))`); keep('res', r); };
    F.push([0, pFind(P, 'press', name)]);
    if (P2) F.push([0, pFind(P2, 'press2', 'המבואה')]);
    if (achReq != null) {
      F.push([1, r => { const t = at.tot[0]; T('C' + r, 'החלפות אוויר כלליות בשעה'); T('F' + r, `≥ ${achReq}`); s.formula('H' + r, `IFERROR(IF(N(E${t})=0,"",E${t}/H${vr}),"")`); s.formula('I' + r, `IF(N(H${r})=0,"",IF(H${r}>=${achReq},1,-1))`); keep('res', r); }]);
      F.push([2, r => { const o = at.oa[0]; T('C' + r, 'החלפות אוויר צח בשעה'); T('F' + r, `≥ ${oaReq}`); s.formula('H' + r, `IFERROR(IF(N(E${o})=0,"",E${o}/H${vr}),"")`); s.formula('I' + r, `IF(N(H${r})=0,"",IF(H${r}>=${oaReq},1,-1))`); keep('res', r); }]);
    }
    if (R.rh) F.push([0, r => { const g = at.th[0]; T('C' + r, 'לחות יחסית [%]'); T('F' + r, `${R.rh[0]}-${R.rh[1]}`); s.formula('H' + r, `IF(G${g}="","",TEXT(G${g},"0"))`); s.formula('I' + r, `IF(G${g}="","",IF(AND(G${g}>=${R.rh[0]},G${g}<=${R.rh[1]}),1,-1))`); keep('res', r); }]);
    if (R.vDiff && E.vMax !== null) F.push([0, r => { const g = `MAX(G${at.diff[0]}:G${at.diff[at.diff.length - 1]})`; T('C' + r, 'מהירות מרבית ביציאה ממפזר [m/s]'); T('F' + r, `≤ ${R.vDiff}`); s.formula('H' + r, `TEXT(${g},"0.00")`); s.formula('I' + r, `IF(${g}<=${R.vDiff},1,-1)`); keep('res', r); }]);
    if (R.zone && num(d.VZone) !== null) F.push([0, r => { const g = at.zone[0]; const z = +d.VZone; T('C' + r, 'מהירות אוויר באזור הטיפול [m/s]'); T('F' + r, zoneText(R.zone)); T('H' + r, z.toFixed(2)); s.set('I' + r, E.zoneOk ? 1 : -1); keep('res', r); }]);
    if (part && iso && E.a05.length) F.push([0, r => { const L = ISO_L[iso]; const a = `E${at.pt[0]}:E${at.pt[at.pt.length - 1]}`, g = `G${at.pt[0]}:G${at.pt[at.pt.length - 1]}`; T('C' + r, 'רמת ניקיון במנוחה (ISO 14644-1)'); T('F' + r, `ISO ${iso}`); T('H' + r, E.got ? `ISO ${E.got}` : 'N/A'); s.formula('I' + r, `IF(COUNT(${a})=0,"",IF(AND(MAX(${a})<=${L['0.5']},N(MAX(${g}))<=${L['5.0']}),1,-1))`); keep('res', r); }]);
    if (isoOp && E.opOk !== null) F.push([0, r => { T('C' + r, 'רמת ניקיון במצב עבודה'); T('F' + r, `ISO ${isoOp}`); T('H' + r, E.opOk ? `ISO ${isoOp}` : `מעל ISO ${isoOp}`); s.set('I' + r, E.opOk ? 1 : -1); keep('res', r); }]);
    const fb = K.rows(K.table('ריכוז ממצאים'), F.map(([o, f], i) => ({ o, f: r => { T('B' + r, String(i + 1)); f(r); } })));
    fb.rows.slice(3, 3 + (P2 ? 2 : 1)).forEach(x => { x.ht = 34; }); // the pressure lines run to two lines
    blocks.push(fb);

    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = [
      ...String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean),
      d.Adjacent && `החללים הסמוכים לחדר: ${d.Adjacent}.`,
      `לפי נוהל AC-01 נדרשת לחדר זה ${freqText(R).replace(/^ולידציה /, 'בדיקת ולידציה ')}.`,
      R.k === 'pharm' && 'לפי סעיף 19.21 בנוהל נדרשות גם בדיקות מיקרואורגניזמים באוויר האספקה – לפני אכלוס ובכל חודש (הערכים המותרים נקבעים על ידי אפידמיולוג המוסד).',
      R.k === 'or2' && 'הבדיקה בוצעה במצב העבודה ההגנתי (לחץ חיובי). רמת הניקיון הנדרשת חלה על מצב זה בלבד (סעיף 19.4 בנוהל).',
    ].filter(Boolean);
    blocks.push(K.simple(tN, notes.map((x, i) => ({ p: tN + 2, fill: r => T('B' + r, `${i + 1}. ${x}`) }))));
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [
      { p: tR + 2, fill: r => T('B' + r, pass ? `בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}.` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת.') },
      { p: tR + 3, fill: r => { at.rec = r; } }]));
    blocks.push(K.withText({ head: 0, rows: [{ p: tA, fill: r => T('B' + r, '** נספחים: תעודות הסמכה ותעודות כיול מכשירים.') }] }));

    const tplConc = s.getFormula('B' + (tC + 2)), tplRec = s.getFormula('B' + (tR + 3));
    const unesc = x => x.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const upper = [...s.x.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*><f>(IF\(COUNT\(I\d+[\s\S]*?)<\/f>/g)].filter(m => +m[2] < P0).map(m => [m[1] + m[2], unesc(m[3])]);
    layoutPages(s, ctx, P0, blocks, PR);
    const res = (at.res || []).map(r => 'I' + r);
    s.formula('B' + at.conc, overall(tplConc, res)); s.formula('B' + at.rec, overall(tplRec, res));
    upper.forEach(([ref, f]) => s.formula(ref, overall(f, res)));
  }, media);
}
