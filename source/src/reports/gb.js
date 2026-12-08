// Glove box / closed isolator report — ISO 14644-7 (ISO 5) or EU GMP Annex 1 (Grade A)
// Templates: דוח לדוגמה - תא כפפות - ISO 14644-7.xlsx / ... Grade A - EU GMP Annex 1.xlsx
import { fillTemplate, dmy, my, serial } from './excel.js';
import { protoRows, findRow, layoutPages, kit, growRow } from './layout.js';
import { boxes, volText } from './common.js';
import { evaluateGB, GENERAL_GB, SMOKE_GB } from '../forms/FormGB.jsx';

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const ok = v => (v === 'תקין' ? 1 : v === 'לא תקין' ? -1 : '');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export const gbProblem = job => (!job.Data?.Conclusion ? 'חסרה מסקנה בטופס' : null);
export const gbFileName = job => { const d = job.Data || {}; return `דוח תא כפפות ${d.UnitNo || ''} ${dmy(d.TestDate).replace(/\//g, '.')}.xlsx`.replace(/\s+/g, ' '); };

export async function buildGB(job) {
  const d = job.Data || {};
  const E = evaluateGB(d), annex = E.annex, R = E.R, n = E.n;
  const pass = d.Conclusion === 'שמיש';
  const cls = annex ? 'Grade A' : 'ISO 5';
  const loc = [d.Building && `בניין ${d.Building}`, d.Floor && `קומה ${d.Floor}`, d.Room && `חדר ${d.Room}`].filter(Boolean).join(' · ') || d.City || '';

  return fillTemplate(annex ? '/templates/gb-annex1.xlsx' : '/templates/gb-iso14644-7.xlsx', (s, b, ctx) => {
    const P0 = findRow(s, 'תוצאות הבדיקה') - 1;
    const last = +ctx.wb.match(/_xlnm\.Print_Area"[^>]*>[^<]*\$(\d+)</)[1];
    const P = protoRows(s, P0, last);
    const K = kit(s, P, P0);
    const T = (ref, v) => s.text(ref, v);
    const texts = fn => { s.x = s.x.replace(/<c r="([A-Z]+)(\d+)"([^>]*)><is><t([^>]*)>([\s\S]*?)<\/t><\/is><\/c>/g, (m, c, r, a, ta, t) => { if (+r >= P0) return m; const o = unesc(t), nn = fn(o, +r); return nn === o ? m : `<c r="${c}${r}"${a}><is><t xml:space="preserve">${esc(nn)}</t></is></c>`; }); };

    // cover
    T('C9', `איזולטור סגור – ${cls}${d.UnitNo ? ` · מס"ד ${d.UnitNo}` : ''}`);
    T('C11', d.Client || ''); T('C12', loc); T('D15', d.TechName || '');
    s.set('H15', serial(d.TestDate)); s.set('H16', serial(job.IssuedAt || d.TestDate)); s.set('H17', serial(job.QaAt || job.IssuedAt || d.TestDate));
    T('C21', `תאריך הבדיקה: ${dmy(d.TestDate)}`); T('C22', `תאריך הבדיקה הבאה: ${pass ? my(d.ValidUntil) : 'פסול'}`); T('C24', `מספר דו"ח: ${job.ReportNo || ''}`);

    // specification: requirements entered in the form, ISO 5 sizes, Grade A sample volume
    let volRow = null;
    texts((t, r) => {
      if (t.startsWith('אפיון תא הכפפות:')) return `אפיון תא הכפפות: איזולטור סגור${d.UnitNo ? ` מס"ד ${d.UnitNo}` : ''}`;
      if (t.startsWith('דרישה: לחץ חיובי של')) return `דרישה: לחץ חיובי של ${R.press} Pa לפחות, לפי מפרט היצרן.`;
      if (t.startsWith('דרישה: שיעור דליפה בשעה')) return t.replace('0.0025', String(R.leak));
      if (t.startsWith('דרישה: 0.7 m/s')) return t.replace('0.7', String(R.breach));
      if (!annex && t.startsWith('דרישה: ISO 5')) return 'דרישה: ISO 5 – עד 10,200 חלקיקים למ"ק בגודל 0.3 מיקרון ומעלה ועד 3,520 בגודל 0.5 מיקרון ומעלה (טבלה 1).';
      if (annex && t.startsWith('הספירה מבוצעת במצב מנוחה ובמצב עבודה')) { volRow = r; return `הספירה מבוצעת במצב מנוחה ובמצב עבודה, בנפח דגימה של ${volText(1000)} לפחות בכל ספירה: נוסחה A.2 בתקן ISO 14644-1 – 20 חלקיקים חלקי הגבול בגודל 5 מיקרון (20 חלקיקים למ"ק).`; }
      if (t.startsWith('מהירות הזרימה נמדדת מתחת למסנן האספקה')) return t;
      return t;
    });
    if (volRow) growRow(s, ctx, volRow, 34);
    const B = r => s.x.match(new RegExp(`<row r="${r}"[^>]*?(?:/>|>[\\s\\S]*?</row>)`))?.[0];

    // general checks (upper page)
    const gr = findRow(s, 'בדיקה כללית – תוצאות') + 3;
    const genCells = GENERAL_GB.map((_, i) => { s.set('G' + (gr + i), ok(d['g' + i])); return 'G' + (gr + i); });

    // boxes
    boxes(b, job, 'תא כפפות – איזולטור סגור');
    Object.assign(b, { 'סוג ציוד': d.Model || 'תא כפפות – איזולטור סגור', 'חדר': d.Room, 'קומה': d.Floor, 'רמת ניקיון נדרשת בתא': cls, 'אזור העבודה': num(d.WorkW) && num(d.WorkD) ? `${(+d.WorkW).toFixed(2)} × ${(+d.WorkD).toFixed(2)} m` : 'N/A', 'פתחי כפפות': String(n) });

    // ---------- results: each test section is rebuilt from its own template rows ----------
    const anchors = [...ctx.drawing.matchAll(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g)].map(m => m[0]);
    const aRow = re => anchors.filter(a => re.test(a)).map(a => +a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1] + 1);
    const foot = aRow(/name="פרטי החברה/), skip = new Set([...aRow(/name="לוגו/), ...foot, ...foot.map(f => f - 1)]);
    const titles = ['מהירות זרימה כלפי מטה', 'בדיקת שלמות מסנני', 'הפרש לחץ ואטימות', 'בדיקת אטימות הכפפות', 'בדיקת פריצה', 'בדיקת עשן', 'ספירת חלקיקים', 'הערות:'];
    const tRow = Object.fromEntries(titles.map(t => [t, findRow(s, t, P0)]).filter(([, r]) => r));
    const order = titles.filter(t => tRow[t]).map(t => tRow[t]).sort((x, y) => x - y);
    const seg = t => { const a = tRow[t], z = order.find(r => r > a); const out = []; for (let r = a; r < z; r++) if (!skip.has(r) && P[r]) out.push(r); return out; };
    const pos = {}; const res = [...genCells];
    // a row: copy its words, remember where it landed, then fill
    const row = (p, f) => ({ p, fill: r => { K.copyText(p, r); pos[p] = r; if (f) f(r); } });
    const block = (rows, head = 3) => { rows.forEach(x => { x.refill = x.fill; }); return { head, rows }; };
    const blocks = [];
    const rT = K.t('תוצאות הבדיקה');
    for (let r = rT; r < order[0]; r++) if (!skip.has(r) && P[r]) blocks.push(block([row(r)], 0));

    // downflow
    { const t = tRow['מהירות זרימה כלפי מטה'];
      blocks.push(block(seg('מהירות זרימה כלפי מטה').map(p => row(p, r => {
        if (p === t + 13) ['B', 'E', 'G'].forEach((c, k) => s.set(c + r, num(d['sv' + k]) ?? ''));
        if (p === t + 16) ['B', 'E', 'G'].forEach((c, k) => s.set(c + r, num(d['sv' + (k + 3)]) ?? ''));
        if (p === t + 19) {
          const a = pos[t + 13], z = pos[t + 16]; s.formula('B' + r, `IF(COUNT(B${a}:I${a},B${z}:I${z})=0,"",AVERAGE(B${a}:I${a},B${z}:I${z}))`);
          if (annex) { s.formula('D' + r, `IF(COUNT(B${a}:I${a},B${z}:I${z})<6,"",IF(AND(B${r}>=0.36,B${r}<=0.54),1,-1))`); res.push('D' + r); }
        }
      })), 0)); }
    // HEPA
    { const t = tRow['בדיקת שלמות מסנני'];
      blocks.push(block(seg('בדיקת שלמות מסנני').map(p => row(p, r => {
        const k = p === t + 3 ? 'HepaSupPen' : p === t + 4 ? 'HepaExhPen' : null; if (!k) return;
        s.set('D' + r, 0.01); s.set('F' + r, num(d[k]) ?? ''); s.formula('H' + r, `IF(F${r}="","",IF(F${r}<=D${r},1,-1))`); res.push('H' + r);
      })), 0)); }
    // pressure and leak
    { const t = tRow['הפרש לחץ ואטימות'];
      blocks.push(block(seg('הפרש לחץ ואטימות').map(p => row(p, r => {
        if (p === t + 3) { s.set('E' + r, R.press); s.set('G' + r, num(d.Press) ?? ''); s.formula('I' + r, `IF(G${r}="","",IF(G${r}>=E${r},1,-1))`); res.push('I' + r); }
        if (p === t + 4) { s.set('E' + r, R.leak); s.set('G' + r, num(d.Leak) ?? ''); s.formula('I' + r, `IF(G${r}="","",IF(G${r}<E${r},1,-1))`); res.push('I' + r); }
      })), 0)); }
    // gloves: one row per glove port
    { const t = tRow['בדיקת אטימות הכפפות']; const rows = seg('בדיקת אטימות הכפפות');
      const head = rows.filter(p => p < t + 3), tail = rows.filter(p => p > t + 6);
      blocks.push(block([...head.map(p => row(p)), ...Array.from({ length: n }, (_, i) => row(t + 3, r => { T('B' + r, `כפפה ${i + 1}`); s.set('G' + r, ok(d['gl' + i])); res.push('G' + r); })), ...tail.map(p => row(p))])); }
    // breach (ISO 14644-7 only)
    if (tRow['בדיקת פריצה']) { const t = tRow['בדיקת פריצה']; const rows = seg('בדיקת פריצה');
      const head = rows.filter(p => p < t + 3), tail = rows.filter(p => p > t + 6);
      blocks.push(block([...head.map(p => row(p)), ...Array.from({ length: n }, (_, i) => row(t + 3, r => { T('B' + r, `פתח ${i + 1}`); s.set('D' + r, R.breach); s.set('F' + r, num(d['bv' + i]) ?? ''); s.formula('H' + r, `IF(F${r}="","",IF(F${r}>=D${r},1,-1))`); res.push('H' + r); })), ...tail.map(p => row(p))])); }
    // smoke
    { const t = tRow['בדיקת עשן'];
      blocks.push(block(seg('בדיקת עשן').map(p => row(p, r => { const i = p - (t + 3); if (i >= 0 && i < SMOKE_GB.length) { s.set('G' + r, ok(d['s' + i])); res.push('G' + r); } })), 0)); }
    // particles
    { const t = tRow['ספירת חלקיקים'];
      blocks.push(block(seg('ספירת חלקיקים').map(p => row(p, r => {
        if (!annex && p === t + 2) { T('G' + r, 'מרבי 0.3 מיקרון ומעלה'); T('H' + r, 'מותר 0.3 מיקרון ומעלה'); }
        if (!annex && p === t + 3) { T('B' + r, 'מנוחה – ISO 5'); s.set('D' + r, num(d.pN) ?? 1); s.set('E' + r, num(d.p05) ?? ''); s.set('F' + r, 3520); s.set('G' + r, num(d.p03) ?? ''); s.set('H' + r, 10200); s.formula('I' + r, `IF(E${r}="","",IF(AND(E${r}<=F${r},N(G${r})<=H${r}),1,-1))`); res.push('I' + r); }
        if (annex && (p === t + 3 || p === t + 4)) { const k = p === t + 3 ? 'pr' : 'po'; s.set('D' + r, 1); s.set('E' + r, num(d[k + '05']) ?? ''); s.set('F' + r, 3520); s.set('G' + r, num(d[k + '50']) ?? ''); s.set('H' + r, 20); s.formula('I' + r, `IF(E${r}="","",IF(AND(E${r}<=F${r},N(G${r})<=H${r}),1,-1))`); res.push('I' + r); }
        if (!annex && p === t + 5) T('B' + r, 'ריכוזים בחלקיקים למ"ק. תוצאות הספירה המלאות – בדו"ח החלקיקים המצורף.');
      })), 0)); }

    // notes / conclusion / recommendation
    const tN = K.t('הערות:'), tC = K.t('מסקנות:'), tR = K.t('המלצות:'), tA = K.t('** נספחים');
    const notes = String(d.Notes || '').split('\n').map(x => x.trim()).filter(Boolean);
    blocks.push(K.simple(tN, (notes.length ? notes : ['N/A']).map((x, i) => ({ p: tN + 2, fill: r => T('B' + r, notes.length ? `${i + 1}. ${x}` : x) }))));
    const at = {};
    blocks.push(K.simple(tC, [{ p: tC + 2, fill: r => { at.conc = r; } }]));
    blocks.push(K.simple(tR, [{ p: tR + 2, fill: r => T('B' + r, pass ? (annex ? `הסמכה חוזרת עד ${my(d.ValidUntil)} (Annex 1, סעיף 4.32 – לפחות אחת ל-6 חודשים).` : `בדיקה תקופתית חוזרת אחת לשנה – עד ${my(d.ValidUntil)}.`) : 'יש לתקן את הליקויים ולבצע בדיקה חוזרת לפני השימוש בתא.') }, { p: tR + 3, fill: r => { at.rec = r; } }]));
    blocks.push(K.withText({ head: 0, rows: [{ p: tA }] }));

    layoutPages(s, ctx, P0, blocks, P);
    const chain = res.map(c => `COUNTIF(${c},-1)`).join('+');
    s.formula('B' + at.conc, `IF(${chain}>0,-1,1)`); s.formula('B' + at.rec, `IF(${chain}>0,-1,"")`);
    void B;
  });
}
