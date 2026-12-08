// Form 08-01 → company report "חדר נקי ומבואה" (ISO 14644-1 or EU GMP Annex 1)
// Templates: דוח לדוגמה - חדר נקי ומבואה - ISO 14644-1.xlsx / ... Grade B - EU GMP Annex 1.xlsx
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, overall, growRow } from './layout.js';
import { boxes, sampleVol, volText } from './common.js';
import { evaluate0801, hasAl0801, roomWord, classLabel, limits0801, smokeItems, recReq, pressPairs, size2 } from '../forms/Form0801.jsx';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const N = v => (v === null || v === undefined ? 'N/A' : v.toLocaleString('en-US'));
const STATE = { 'AS BUILT': ['בנוי', 'As built'], 'AT REST': ['מנוחה', 'At rest'], OPERATIONAL: ['פעולה', 'Operational'] };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// effective filter area: nominal size minus the frame (610×610 → 0.33 m²)
export const filterArea = dim => { const m = String(dim || '').match(/(\d+)\s*[xX×*]\s*(\d+)/); return m ? Math.round(((+m[1] - 35) / 1000) * ((+m[2] - 35) / 1000) * 100) / 100 : ''; };

export function cleanroomProblem(job) {
  const d = job.Data || {};
  if (!d.Conclusion) return 'חסרה מסקנה בטופס';
  if (!d.Grade && !d.IsoClass) return 'יש לבחור רמת ניקיון (ISO או Grade) בסעיף 2';
  if (!num(d.RW) || !num(d.RL)) return 'חסרות מידות החדר בסעיף 3';
  return null;
}
export const cleanroomFileName = job => { const d = job.Data || {}; return `דוח ${roomWord(d)} ${classLabel(d)} ${d.Room || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

// The finished room drawing, centred on a white page the size of the template picture
export async function mapImage(src) {
  const W = 3000, H = 3540; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  if (src) {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
    const k = Math.min(W / img.width, H / img.height); const w = img.width * k, h = img.height * k;
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  } else {
    g.strokeStyle = '#6AA82A'; g.lineWidth = 8; g.setLineDash([40, 30]); g.strokeRect(150, 150, W - 300, H - 300);
    g.fillStyle = '#333'; g.font = 'bold 110px David, Arial'; g.textAlign = 'center'; g.direction = 'rtl';
    g.fillText('שרטוט מיפוי החדר', W / 2, H / 2 - 80); g.font = '80px David, Arial'; g.fillText('יש להעלות שרטוט מסודר בסעיף 12 בטופס', W / 2, H / 2 + 80);
  }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}

export async function buildCleanroom(job) {
  const d = job.Data || {};
  const E = evaluate0801(d);
  const al = hasAl0801(d), rw = roomWord(d), gmp = !!d.Grade;
  const RL = classLabel(d), AL = al ? classLabel(d, true) : '';
  const L = limits0801(d), LA = al ? limits0801(d, true) : null;
  const [stW, stE] = STATE[d.State] || STATE['AT REST'];
  const title = al ? (gmp && RL === AL ? `${rw} ומבואה – ${RL}` : `${rw} ${RL} ומבואה ${AL}`) : `${rw} ${RL}`;
  const pass = d.Conclusion === 'שמיש';
  const pairs = pressPairs(d);
  const req = recReq(d);
  const fc = E.fc, fAl = al ? Math.min(fc, Math.max(0, +d.FilterAl || 0)) : 0;
  const media = typeof document === 'undefined' ? {} : { 'xl/media/image1.png': await mapImage(d.DrawingFinal) };
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';

  return fillTemplate(gmp ? '/templates/cr-gmp.xlsx' : '/templates/cr-iso14644.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const P = protoRows(s, P0, last);
    const hide = r => { s.x = s.x.replace(new RegExp(`<row r="${r}"( [^>]*?)?(/?)>`), (m, a = '', sl) => `<row r="${r}"${a.replace(' hidden="1"', '')} hidden="1"${sl}>`); };
    const texts = fn => { s.x = s.x.replace(/<c r="([A-Z]+)(\d+)"([^>]*)><is><t([^>]*)>([\s\S]*?)<\/t><\/is><\/c>/g, (m, c, r, a, ta, t) => { if (+r >= P0) return m; const o = unesc(t), n = fn(o, c + r, +r); return n === o ? m : `<c r="${c}${r}"${a}><is><t xml:space="preserve">${esc(n).replace(/&quot;/g, '"')}</t></is></c>`; }); };

    // ---------- cover ----------
    s.text('C8', title);
    s.text('C9', `רמת ניקיון ${al && AL !== RL ? `${RL} / ${AL}` : RL} במצב ${stW}`);
    s.text('C11', d.Client || ''); s.text('C12', loc);
    s.text('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    s.text('F21', dmy(d.TestDate)); s.text('F22', pass ? my(d.ValidUntil) : 'פסול'); s.text('F24', job.ReportNo || '');

    // ---------- specification text ----------
    const szW = sz => (sz === '0.3' ? '0.3' : '5');
    const crit = (w, lab, l, sz) => `${w} – ${lab}${gmp ? ` במצב ${stW}` : ''}: עד ${N(l?.['0.5'])} חלקיקים למ"ק בגודל 0.5 מיקרון ומעלה${l?.[sz] == null ? ` (לחלקיקים בגודל ${szW(sz)} מיקרון ומעלה – N/A)` : ` ועד ${N(l?.[sz])} בגודל ${szW(sz)} מיקרון ומעלה`}`;
    // sample volume: by the largest particle size tested in each space
    const volOf = (l, sz) => (sz === '5.0' && l?.['5.0'] ? [sampleVol(l['5.0']), l['5.0'], '5'] : l?.['0.5'] ? [sampleVol(l['0.5']), l['0.5'], '0.5'] : null);
    const vols = [[rw, RL, volOf(L, E.s2)], ...(al ? [['מבואה', AL, volOf(LA, E.as2)]] : [])].filter(x => x[2]);
    const volLine = vols.length ? `נפח הדגימה בכל נקודה – לפחות ${vols.map(([w, lab, [v]]) => `${volText(v)} (${w}, ${lab})`).join(' ו-')}: נוסחה A.2 בתקן ISO 14644-1 – 20 חלקיקים חלקי הגבול של הגודל הגדול שנבדק, כפול 1,000 ליטר; לא פחות מ-2 ליטר ודקה אחת.` : null;
    let volRow = null;
    const pressText = p => (p[2] ? `חיובי, לפחות ${p[2]} פסקל` : 'חיובי');
    const months = /^[AB]$/.test(d.Grade || '') ? 6 : 12;
    let reqRows = 0; const toHide = [];
    texts((t, ref, r) => {
      if (t.startsWith('נפח הדגימה בכל נקודה') && volLine) { volRow = r; return volLine; }
      if (t.startsWith('אפיון החדר:')) return `אפיון החדר: ${title}`;
      if (t.startsWith('מיפוי החדר:')) return `מיפוי החדר: ${title}`;
      if (t.startsWith('מטרת הנוהל')) return t.replace(/חדר נקי (ISO \d ומבואה ISO \d|ומבואה – Grade [A-D])/, title);
      if (t.startsWith('קריטריון קבלה: חדר נקי –')) return `קריטריון קבלה: ${crit(rw, RL, L, E.s2)}${al ? `; ${crit('מבואה', AL, LA, E.as2)}` : ''}. תוצאות הספירה המלאות – בדו"ח בדיקת החלקיקים המצורף.`;
      if (t.startsWith('קריטריון קבלה: חדר נקי בלחץ')) return `קריטריון קבלה: ${pairs.map(p => `${p[0]} בלחץ ${pressText(p)} ביחס ל${p[1] === 'מסדרון' ? 'מסדרון' : p[1]}`).join('; ')}.`;
      if (t.startsWith('הפרש לחצים: חדר נקי ביחס')) { reqRows++; return `הפרש לחצים: ${pairs[0][0]} ביחס ל${pairs[0][1]}`; }
      if (t.startsWith('הפרש לחצים: מבואה ביחס')) { if (!al) toHide.push(r); return t; }
      if (t.startsWith('חיובי') && /^F/.test(ref)) { const row = s.x.match(new RegExp(`<c r="B${r}"[^>]*><is><t[^>]*>([^<]*)`)); const lbl = row ? unesc(row[1]) : ''; const p = lbl.includes('מבואה ביחס') ? pairs[1] : pairs[0]; return p ? pressText(p) : t; }
      if (t === 'מהחדר הנקי אל המבואה ואל המסדרון') return al ? t : 'מהחדר הנקי אל המסדרון';
      if (t.startsWith('רמת ניקיון – מבואה')) { if (!al) toHide.push(r); return t; }
      if (/^(ISO \d|Grade [A-D]) \((מנוחה|פעולה)\)$/.test(t)) { const row = s.x.match(new RegExp(`<c r="B${r}"[^>]*><is><t[^>]*>([^<]*)`)); return `${row && unesc(row[1]).includes('מבואה') ? AL : RL} (${stW})`; }
      if (t.startsWith('תוצאות הבדיקה מתועדות') && gmp) return t.replace(/אחת ל-\d+ חודשים/, `אחת ל-${months} חודשים`);
      if (t.startsWith('החדר והמבואה נבדקים')) { let x = al ? t : t.replace('החדר והמבואה נבדקים', `ה${rw === 'חדר נקי' ? 'חדר' : rw} נבדק`); if (d.State === 'OPERATIONAL') x = x.replace(/במצב מנוחה \(At rest\):.*/, 'במצב פעולה (Operational): מערכת המיזוג והציוד פועלים והצוות מבצע את עבודתו כרגיל.'); if (d.State === 'AS BUILT') x = x.replace(/במצב מנוחה \(At rest\):.*/, 'במצב בנוי (As built): מערכת המיזוג פועלת, החדר מוכן ללא ציוד ייצור וללא אנשים.'); return x; }
      if (/פחות מ-(15|20)/.test(t)) return t.replace(/פחות מ-(15|20)/g, `פחות מ-${req}`);
      if (d.State && d.State !== 'AT REST' && t.includes('במצב מנוחה')) return t.replace(/במצב מנוחה/g, `במצב ${stW}`);
      return t;
    });
    toHide.forEach(hide);
    if (volRow) growRow(s, ctx, volRow, al ? 48 : 34);
    if (!reqRows) throw new Error('תבנית: לא נמצאה טבלת הדרישות');

    // ---------- room characterisation ----------
    const mr = findRow(s, 'מידות החדר');
    const rRoom = mr + 3, rAl = mr + 4;
    s.text('B' + rRoom, rw); s.set('E' + rRoom, E.area === null ? '' : Math.round(E.area * 100) / 100); s.set('G' + rRoom, num(d.RH) ?? '');
    if (al) { s.text('B' + rAl, 'מבואה'); s.set('E' + rAl, Math.round(E.aArea * 100) / 100); s.set('G' + rAl, num(d.AH) ?? ''); } else hide(rAl);
    const fr = findRow(s, 'פתחי אוויר ומסננים') + 3;
    [['hf', 0, 'מסנן HEPA H14', rw], ['hf', 1, 'מסנן HEPA H14', 'מבואה'], ['pf', 0, 'גריל יניקה תחתון', rw], ['pf', 1, 'גריל יניקה תחתון', 'מבואה']].forEach(([k, i, def, sp], j) => {
      const r = fr + j, sku = d[`${k}${i}Sku`], dim = d[`${k}${i}Dim`], q = d[`${k}${i}Qty`];
      if ((i === 1 && !al) || (!sku && !dim && !q)) { hide(r); return; }
      s.text('B' + r, `${sku || def} – ${sp}`); s.text('F' + r, dim || 'N/A'); s.set('H' + r, num(q) ?? 'N/A');
    });

    // ---------- detail boxes ----------
    boxes(b, job, rw); delete b['תוצאת הבדיקה']; // the result cell under this box shows תקין / לא תקין in colour
    Object.assign(b, {
      'כתובת': [d.Address, d.City].filter(Boolean).join(', '), 'דואר אלקטרוני': d.Email, 'חדר': title, 'קומה': d.Floor,
      'הגדרת החדר לפי ISO 14644-1': title, 'הגדרת החדר לפי EU GMP Annex 1': title, 'מצב הבדיקה': stE,
      [`רמת ניקיון מוגדרת – חדר נקי`]: RL, 'רמת ניקיון מוגדרת – מבואה': al ? AL : 'N/A',
    });

    // ---------- conclusion texts (number formats carry the words) ----------
    ctx.styles = ctx.styles.replace(/formatCode="&quot;([^"]*?) נבדק ונמצא תקין לפי דרישות התקנים&quot;;&quot;[^"]*?&quot;;;@"/, `formatCode="&quot;${esc(title)} נבדק ונמצא תקין לפי דרישות התקנים&quot;;&quot;${esc(title)} נבדק ונמצא לא תקין – ראה ריכוז ממצאים&quot;;;@"`);

    // ---------- results pages ----------
    const t = text => { const r = findRow(s, text, P0); if (!r) throw new Error('תבנית: חסר ' + text); return r; };
    const table = text => { const r = t(text); let e = r + 3; while (P[e + 1] && P[e + 1].ht > 9.5) e++; let sp = e + 1; while (P[sp] && !(P[sp].ht > 3.5 && P[sp].ht <= 9.5)) sp++; return { t: r, data: r + 3, head: [r, r + 1, r + 2], tail: Array.from({ length: sp - e }, (_, k) => e + 1 + k) }; };
    const T = { press: table('בדיקת הפרש לחצים'), vel: table('מהירות זרימה על פני'), flow: table('ספיקת אוויר במסנני'), smoke: table('בדיקת כיווני זרימת האוויר'), rec: table('בדיקת התאוששות'), part: table('ספירת חלקיקים'), temp: table('בדיקת טמפרטורה ולחות'), find: table('ריכוז ממצאים') };
    const rTitle = t('תוצאות הבדיקה');
    const tNotes = t('הערות:'), tConc = t('מסקנות:'), tRec = t('המלצות:'), tAnnex = t('** נספחים');
    const rows = (tb, list) => ({ head: 3, rows: [...tb.head.map(p => ({ p })), ...list.map(f => (typeof f === 'function' ? { p: tb.data, fill: f } : { p: tb.data + f.o, fill: f.f })), ...tb.tail.map(p => ({ p }))] });
    const blocks = [{ head: 0, rows: [{ p: rTitle, fill: r => s.text('B' + r, 'תוצאות הבדיקה') }, { p: rTitle + 1 }] }];
    const at = {}; // where things landed, for the formulas
    const keep = (k, r) => { (at[k] = at[k] || []).push(r); };
    // header/title rows carry their template words
    const copyText = (p, r) => [...P[p].xml.matchAll(/<c r="([A-Z]+)\d+"[^>]*><is><t[^>]*>([\s\S]*?)<\/t>/g)].forEach(m => s.text(m[1] + r, unesc(m[2])));
    blocks[0].rows.forEach(x => (x.fill = x.fill || (r => copyText(x.p, r))));
    const withText = blk => { blk.rows.forEach(x => { if (!x.fill) x.fill = r => copyText(x.p, r); x.refill = x.fill; }); return blk; };

    // pressure
    blocks.push(withText(rows(T.press, pairs.map(p => r => { s.text('B' + r, p[0]); s.text('D' + r, p[1]); s.text('F' + r, pressText(p)); s.set('H' + r, num(p[3]) ?? ''); keep('press', r); }))));
    // filter velocity + penetration
    if (fc) {
      blocks.push(withText(rows(T.vel, Array.from({ length: fc }, (_, i) => r => {
        s.text('B' + r, String(i + 1)); ['C', 'D', 'E', 'F'].forEach((c, k) => s.set(c + r, num(d[`fv${i}_${k}`]) ?? ''));
        s.formula('G' + r, `IF(COUNT(C${r}:F${r})=0,"",AVERAGE(C${r}:F${r}))`); s.set('H' + r, num(d['fp' + i]) ?? ''); s.text('I' + r, 'N/A'); keep('vel', r);
      }))));
      blocks.push(withText(rows(T.flow, Array.from({ length: fc }, (_, i) => r => {
        const inAl = i >= fc - fAl, k = inAl ? 1 : 0, dim = d[`hf${k}Dim`];
        s.text('B' + r, String(i + 1)); s.text('C' + r, `${d[`hf${k}Sku`] || 'HEPA H14'} ${dim || ''}`.trim()); s.set('E' + r, filterArea(dim));
        const vr = at.vel[i]; s.formula('F' + r, `IF(G${vr}="","",ROUND(G${vr},2))`); s.formula('G' + r, `IF(OR(E${r}="",F${r}=""),"",E${r}*F${r}*3600)`); s.text('H' + r, inAl ? 'מבואה' : rw); keep(inAl ? 'flowA' : 'flowR', r);
      }))));
    }
    // smoke
    const OBS = al ? ['זרימה מהחדר הנקי אל המבואה', 'זרימה מהמבואה אל המסדרון', 'זרימה כלפי מטה, ללא אזורים מתים', 'האוויר נשאב אל הגרילים'] : [`זרימה מה${rw === 'חדר נקי' ? 'חדר הנקי' : rw} אל המסדרון`, 'זרימה כלפי מטה, ללא אזורים מתים', 'האוויר נשאב אל הגרילים'];
    const smoke = d.Smoke === 'בוצע' ? smokeItems(d).map((loc2, i) => [loc2, d['sm' + i], d[`sm${i}n`], OBS[i]]).filter(x => x[1]) : [];
    if (smoke.length) blocks.push(withText(rows(T.smoke, smoke.map(([l2, v, n, o]) => r => { s.text('B' + r, l2); s.text('E' + r, n || (v === 'תקין' ? o : 'זרימה הפוכה / לא תקינה')); s.set('H' + r, v === 'תקין' ? 1 : -1); keep('smoke', r); }))));
    // recovery
    if (num(d.RecMin) !== null) blocks.push(withText(rows(T.rec, [r => { s.text('B' + r, rw); s.text('E' + r, `פחות מ-${req}`); s.set('G' + r, +d.RecMin); s.formula('I' + r, `IF(G${r}="","",IF(G${r}<${req},1,-1))`); keep('rec', r); }])));
    // particles
    const mixed = al && E.s2 !== E.as2;
    const partRow = (w, lab, n, m05, m50, l, key, sz) => r => {
      s.text('B' + r, `${w} – ${lab}${mixed ? ` (${szW(sz)})` : ''}`); s.set('D' + r, n ?? ''); s.set('E' + r, m05 ?? ''); s.text('F' + r, N(l?.['0.5'])); s.set('G' + r, m50 ?? ''); s.text('H' + r, N(l?.[sz]));
      const c = [l?.['0.5'] != null && `E${r}<=${l['0.5']}`, l?.[sz] != null && `N(G${r})<=${l[sz]}`].filter(Boolean);
      if (c.length) s.formula('I' + r, `IF(E${r}="","",IF(AND(${c.join(',')}),1,-1))`); else s.text('I' + r, 'N/A');
      keep(key, r);
    };
    const pblk = withText(rows(T.part, [partRow(rw, RL, E.NL, E.m05, E.m50, L, 'partR', E.s2), ...(al ? [partRow('מבואה', AL, E.aNL, E.a05, E.a50, LA, 'partA', E.as2)] : [])]));
    if (E.s2 === '0.3' || (al && E.as2 === '0.3')) { const hp = pblk.rows[2], base = hp.fill; const w2 = mixed ? '0.3 / 5' : '0.3'; hp.fill = hp.refill = r => { base(r); s.text('G' + r, `מרבי ${w2} מיקרון ומעלה`); s.text('H' + r, `מותר ${w2} מיקרון ומעלה`); }; }
    blocks.push(pblk);
    // temperature & humidity
    const env = [[rw, d.envRT, d.envRRH], ...(al ? [['מבואה', d.envAT, d.envARH]] : [])].filter(x => num(x[1]) !== null || num(x[2]) !== null);
    if (env.length) blocks.push(withText(rows(T.temp, env.map(([w, tt, rh]) => r => { s.text('B' + r, w); s.set('E' + r, num(tt) ?? ''); s.set('G' + r, num(rh) ?? ''); }))));

    // findings
    const F = []; const FO = { press: 0, pen: 2, smoke: 3, rec: 4, clsR: 5, clsA: 6, achR: 7, achA: 8 };
    pairs.forEach((p, i) => F.push([FO.press + Math.min(i, 1), r => { s.text('C' + r, `הפרש לחצים: ${p[0]} ביחס ל${p[1]}`); s.text('F' + r, pressText(p)); const src = at.press[i]; s.formula('H' + r, `IF(H${src}="","",H${src})`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}${p[2] ? `>=${p[2]}` : '>0'},1,-1))`); keep('res', r); }]));
    if (fc) F.push([FO.pen, r => { const a = at.vel[0], z = at.vel[at.vel.length - 1]; s.text('C' + r, 'חדירות מרבית במסנני ה-HEPA [%]'); s.text('F' + r, 'עד 0.01'); s.formula('H' + r, `IF(COUNT(H${a}:H${z})=0,"",MAX(H${a}:H${z}))`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}<=0.01,1,-1))`); keep('res', r); }]);
    if (smoke.length) F.push([FO.smoke, r => { const a = at.smoke[0], z = at.smoke[at.smoke.length - 1]; s.text('C' + r, 'כיווני זרימת האוויר (עשן)'); s.text('F' + r, 'ללא זרימה הפוכה'); s.formula('H' + r, `IF(COUNT(H${a}:H${z})=0,"",IF(COUNTIF(H${a}:H${z},-1)>0,-1,1))`); s.formula('I' + r, `IF(H${r}="","",H${r})`); keep('res', r); }]);
    if (num(d.RecMin) !== null) F.push([FO.rec, r => { const g = at.rec[0]; s.text('C' + r, `זמן התאוששות [דקות] – ${rw}`); s.text('F' + r, `פחות מ-${req}`); s.formula('H' + r, `G${g}`); s.formula('I' + r, `IF(H${r}="","",IF(H${r}<${req},1,-1))`); keep('res', r); }]);
    const cls = (w, lab, key, l) => r => { const src = at[key][0];
      if (!l || (l['0.5'] == null && l['5.0'] == null)) { s.text('C' + r, `רמת ניקיון – ${w}`); s.text('F' + r, lab); s.text('H' + r, 'N/A'); s.text('I' + r, 'N/A'); return; } s.text('C' + r, `רמת ניקיון – ${w}`); s.text('F' + r, lab); s.formula('H' + r, `IF(I${src}=1,"${lab}",IF(I${src}=-1,"לא עומד ב${lab.startsWith('Grade') ? '-' : 'רמת '}${lab}",""))`); s.formula('I' + r, `IF(N(I${src})=0,"",I${src})`); keep('res', r); };
    F.push([FO.clsR, cls(rw, RL, 'partR', L)]); if (al) F.push([FO.clsA, cls('מבואה', AL, 'partA', LA)]);
    const ach = (w, key, volRow) => r => { const f = at[key] || []; s.text('C' + r, `החלפות אוויר בשעה – ${w}`); s.text('F' + r, 'לתיעוד'); if (f.length) s.formula('H' + r, `IFERROR(IF(N(SUM(${f.map(x => 'G' + x).join(',')}))=0,"",SUM(${f.map(x => 'G' + x).join(',')})/H${volRow}),"")`); else s.text('H' + r, 'N/A'); s.text('I' + r, 'לתיעוד'); };
    if (fc) { F.push([FO.achR, ach(rw, 'flowR', rRoom)]); if (al) F.push([FO.achA, ach('מבואה', 'flowA', rAl)]); }
    blocks.push(withText(rows(T.find, F.map(([o, f], i) => ({ o, f: r => { s.text('B' + r, String(i + 1)); f(r); } })))));

    // notes, conclusion, recommendations
    const notes = [...String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean), ...(String(d.FilterNotes || '').trim() ? [d.FilterNotes.trim()] : []), 'דו"ח בדיקת ספירת חלקיקים מצורף לדו"ח זה.'];
    const simple = (tt, lines) => ({ head: 0, rows: [{ p: tt, fill: r => copyText(tt, r) }, { p: tt + 1 }, ...lines, { p: findSp(tt) }] });
    const findSp = tt => { let r = tt + 2; while (P[r] && !(P[r].ht > 3.5 && P[r].ht <= 9.5)) r++; return r; };
    blocks.push(simple(tNotes, notes.map((n, i) => ({ p: tNotes + 2, fill: r => s.text('B' + r, `${i + 1}. ${n}`) }))));
    blocks.push(simple(tConc, [{ p: tConc + 2, fill: r => { at.conc = r; } }]));
    blocks.push(simple(tRec, [
      { p: tRec + 2, fill: r => s.text('B' + r, pass ? `בדיקה תקופתית חוזרת עד ${my(d.ValidUntil)}${gmp ? ` (Annex 1, סעיף 4.32 – לפחות אחת ל-${months} חודשים)` : ' (ISO 14644-2).'}` : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש בחדר.') },
      { p: tRec + 3, fill: r => { at.rec2 = r; } }]));
    blocks.push({ head: 0, rows: [{ p: tAnnex, fill: r => copyText(tAnnex, r) }] });

    const tplConc = s.getFormula('B' + (tConc + 2)), tplRec = s.getFormula('B' + (tRec + 3));
    const upper = [...s.x.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*><f>(IF\(COUNT\(I\d+[\s\S]*?)<\/f>/g)].filter(m => +m[2] < P0).map(m => [m[1] + m[2], unesc(m[3])]);
    layoutPages(s, ctx, P0, blocks, P);
    const res = at.res.map(r => 'I' + r);
    s.formula('B' + at.conc, overall(tplConc, res)); s.formula('B' + at.rec2, overall(tplRec, res));
    upper.forEach(([ref, f]) => s.formula(ref, overall(f, res)));
  }, media);
}
