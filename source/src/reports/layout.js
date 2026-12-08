// Rebuilds the "results" pages of a report template with any number of table rows.
// Rows are cloned from prototype rows of the same template (styles, merges, colours, number formats kept),
// then laid out on A4 pages exactly like the template: logo row, content, filler row, footer row, page break.

const rowNum = xml => +xml.match(/<row r="(\d+)"/)[1];
const height = xml => { const m = xml.match(/ ht="([\d.]+)"/); return m ? +m[1] : 15; };
const colNum = c => c.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
const parseRef = ref => { const m = ref.match(/^\$?([A-Z]+)\$?(\d+)$/); return { c: m[1], r: +m[2] }; };
const cellsOf = sqref => sqref.split(' ').flatMap(part => {
  const [a, b = a] = part.split(':').map(parseRef); const out = [];
  for (let r = a.r; r <= b.r; r++) for (let c = colNum(a.c); c <= colNum(b.c); c++) out.push({ c: String.fromCharCode(64 + c), r });
  return out;
});

export function cloneRow(xml, to, ht) {
  const from = rowNum(xml);
  let x = xml.replace(`<row r="${from}"`, `<row r="${to}"`).replace(new RegExp(`(<c r="[A-Z]+)${from}"`, 'g'), `$1${to}"`);
  // prototype values/formulas are dropped; the caller fills the row
  x = x.replace(/<c r="([A-Z]+\d+)"((?: s="\d+")?)[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g, (m, r, s) => `<c r="${r}"${s}/>`);
  if (ht !== undefined) x = x.replace(/ ht="[\d.]+"/, ` ht="${ht.toFixed(2)}"`);
  return x;
}

// Keeps a copy of rows (with merges) before the results area is rebuilt.
export function protoRows(s, from, to) {
  const merges = [...s.x.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/g)].map(m => ({ c1: m[1], r1: +m[2], c2: m[3], r2: +m[4] }));
  const out = {};
  for (let r = from; r <= to; r++) { const xml = s.row(r); if (xml) out[r] = { xml, ht: height(xml), merges: merges.filter(m => m.r1 === r && m.r2 === r).map(m => [m.c1, m.c2]) }; }
  return out;
}

// Finds the first row (from `from`) whose B cell text starts with `text`.
export function findRow(s, text, from = 1) {
  const re = /<row r="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g; let m;
  while ((m = re.exec(s.x))) {
    const r = +m[1]; if (r < from) continue;
    if (!m[2]) continue; const t = m[2].match(new RegExp(`<c r="B${r}"[^>]*><is><t[^>]*>([\\s\\S]*?)</t>`));
    if (t && t[1].replace(/&quot;/g, '"').startsWith(text)) return r;
  }
  return null;
}

/**
 * blocks: [{ rows: [{ p: protoRow, fill?: (r) => void, ht?: number }], head: n }]
 *   head = how many leading rows (title + column headers) to repeat when a long table continues on a new page
 * ctx: { drawing, wb } strings from the template (updated in place)
 * P0: first row of the first results page (the logo row). Returns { rows: placed rows by block }.
 */
export function layoutPages(s, ctx, P0, blocks, P) {
  const anchors = [...ctx.drawing.matchAll(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g)].map(m => m[0]);
  const fromRow = a => +a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1];
  const footerRows = anchors.filter(a => /name="פרטי החברה/.test(a)).map(a => fromRow(a) + 1);
  const F0 = Math.min(...footerRows.filter(r => r > P0));
  const logo = P[P0], footer = P[F0], filler = P[F0 - 1];
  let budget = 0; for (let r = P0; r <= F0; r++) budget += P[r] ? P[r].ht : 15;
  const cap = budget - logo.ht - footer.ht - 0.5;

  // 1. place rows
  const out = []; const pageStarts = []; const placed = [];
  let r = P0, used = 0;
  const newPage = () => { pageStarts.push(r); out.push({ xml: cloneRow(logo.xml, r), p: P0 }); r++; used = 0; };
  const endPage = () => { const rest = Math.max(1, cap - used); out.push({ xml: cloneRow(filler.xml, r, rest), p: F0 - 1 }); r++; out.push({ xml: cloneRow(footer.xml, r), p: F0 }); r++; };
  const put = row => { const pr = P[row.p]; if (!pr) throw new Error('שורת תבנית חסרה: ' + row.p); const ht = row.ht ?? pr.ht; out.push({ xml: cloneRow(pr.xml, r, row.ht), p: row.p }); placed.push({ r, row }); used += ht; r++; };
  newPage();
  for (const b of blocks) {
    const hts = b.rows.map(x => x.ht ?? P[x.p].ht); const total = hts.reduce((a, c) => a + c, 0);
    const first = hts.slice(0, Math.min(b.rows.length, b.head + 1)).reduce((a, c) => a + c, 0); // never leave a title/header alone at the bottom
    if (used > 0 && ((used + total > cap && total <= cap) || used + first > cap)) { endPage(); newPage(); }
    b.rows.forEach((row, i) => {
      if (used + hts[i] > cap) { endPage(); newPage(); if (i >= b.head) b.rows.slice(0, b.head).filter(h => !h.noRepeat).forEach(h => put({ ...h, fill: h.refill })); }
      put(row);
    });
  }
  endPage();
  const last = r - 1;

  // 2. rows: drop everything from P0, append the new rows
  s.x = s.x.replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, (m, n) => (+n >= P0 ? '' : m));
  s.x = s.x.replace('</sheetData>', out.map(o => o.xml).join('') + '</sheetData>');
  s.x = s.x.replace(/<dimension ref="A1:([A-Z]+)\d+"\/>/, `<dimension ref="A1:$1${last}"/>`);

  // 3. merges
  const add = []; out.forEach((o, i) => { const rr = P0 + i; (P[o.p]?.merges || []).forEach(([c1, c2]) => add.push(`${c1}${rr}:${c2}${rr}`)); });
  const keep = [...s.x.matchAll(/<mergeCell ref="([A-Z]+\d+:[A-Z]+(\d+))"\/>/g)].filter(m => +m[2] < P0).map(m => m[1]);
  s.x = s.x.replace(/<mergeCells[^>]*>[\s\S]*?<\/mergeCells>/, `<mergeCells count="${keep.length + add.length}">${[...keep, ...add].map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`);

  // 4. conditional formats and drop-down lists follow their prototype cells
  const remap = (tag, attrRe) => {
    s.x = s.x.replace(new RegExp(`<${tag} sqref="([^"]+)"([\\s\\S]*?)</${tag}>`, 'g'), (m, sq, body) => {
      const cells = cellsOf(sq); if (cells.every(c => c.r < P0)) return m;
      const mine = []; cells.filter(c => c.r < P0).forEach(c => mine.push(c.c + c.r));
      out.forEach((o, i) => cells.filter(c => c.r >= P0 && c.r === o.p).forEach(c => mine.push(c.c + (P0 + i))));
      return mine.length ? `<${tag} sqref="${mine.join(' ')}"${body}</${tag}>` : '';
    });
  };
  remap('conditionalFormatting'); remap('dataValidation');
  s.x = s.x.replace(/<dataValidations count="\d+">/, () => `<dataValidations count="${(s.x.match(/<dataValidation /g) || []).length}">`).replace(/<dataValidations count="0"><\/dataValidations>/, '');

  // 5. page breaks and print area
  const breaks = [...s.x.matchAll(/<brk id="(\d+)"[^>]*\/>/g)].map(m => +m[1]).filter(id => id < P0);
  pageStarts.slice(1).forEach(p => breaks.push(p - 1));
  s.x = s.x.replace(/<rowBreaks[^>]*>[\s\S]*?<\/rowBreaks>/, `<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map(b => `<brk id="${b}" max="16383" man="1"/>`).join('')}</rowBreaks>`);
  ctx.wb = ctx.wb.replace(/(_xlnm\.Print_Area"[^>]*>[^<]*\$)(\d+)(<\/definedName>)/, `$1${last}$3`);

  // 6. logo and footer pictures on every new page
  const logoA = anchors.find(a => /name="לוגו/.test(a) && fromRow(a) === P0 - 1);
  const footA = anchors.find(a => /name="פרטי החברה/.test(a) && fromRow(a) === F0 - 1);
  ctx.drawing = ctx.drawing.replace(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g, a => ((/name="(לוגו|פרטי החברה)/.test(a) && fromRow(a) >= P0 - 1) ? '' : a));
  let id = Math.max(...[...ctx.drawing.matchAll(/cNvPr id="(\d+)"/g)].map(m => +m[1]), ...[...logoA.matchAll(/cNvPr id="(\d+)"/g)].map(m => +m[1])) + 1;
  const shift = (a, d) => a.replace(/<xdr:row>(\d+)<\/xdr:row>/g, (m, n) => `<xdr:row>${+n + d}</xdr:row>`).replace(/cNvPr id="\d+" name="([^"\d]*)\d*"/, (m, nm) => `cNvPr id="${id}" name="${nm}${id++}"`);
  const pics = []; pageStarts.forEach((p, i) => { const f = (pageStarts[i + 1] || last + 1) - 1; pics.push(shift(logoA, p - P0), shift(footA, f - F0)); });
  ctx.drawing = ctx.drawing.replace('</xdr:wsDr>', pics.join('') + '</xdr:wsDr>');

  // 6b. other pictures in the results area (e.g. a points diagram) move with their rows
  ctx.drawing = ctx.drawing.replace(/<xdr:(oneCellAnchor|twoCellAnchor)[^>]*>[\s\S]*?<\/xdr:\1>/g, a => {
    if (/name="(לוגו|פרטי החברה)/.test(a)) return a;
    const old = +a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1] + 1;
    if (old < P0) return a;
    const i = out.findIndex(o => o.p === old); if (i < 0) return '';
    const dlt = P0 + i - old;
    return a.replace(/<xdr:row>(\d+)<\/xdr:row>/g, (m, n) => `<xdr:row>${+n + dlt}</xdr:row>`);
  });

  // 7. fill values now that the rows exist
  placed.forEach(({ r: rr, row }) => row.fill && row.fill(rr));
  return { last, pages: pageStarts.length };
}

// =IF(COUNT(list)<n,EMPTY,IF(COUNTIF(..,-1)+...>0,FAIL,OK)) for a new list of result cells
export function overall(tplFormula, cells) {
  const m = tplFormula.match(/^IF\(COUNT\([^)]*\)<\d+,([^,]*),IF\((?:COUNTIF\([^)]*\)\+?)+>0,([^,]*),([\s\S]*)\)\)$/);
  if (!m) throw new Error('נוסחת סיכום לא מזוהה');
  if (!cells.length) return `IF(TRUE,${m[3]})`;
  return `IF(COUNT(${cells.join(',')})<${cells.length},${m[1]},IF(${cells.map(c => `COUNTIF(${c},-1)`).join('+')}>0,${m[2]},${m[3]}))`;
}

// Helpers for building result blocks from the template's own tables
export function kit(s, P, P0) {
  const unesc = x => x.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const t = text => { const r = findRow(s, text, P0); if (!r) throw new Error('תבנית: חסר ' + text); return r; };
  const isSp = r => P[r] && P[r].ht > 3.5 && P[r].ht <= 15; // spacer rows are 6–12 pt; table rows are 20 pt and up
  // title, gap, header, data rows…, tail rows up to the 9pt spacer
  const table = text => { const r = t(text); let e = r + 3; while (P[e + 1] && P[e + 1].ht > 15) e++; let sp = e + 1; while (P[sp] && !isSp(sp)) sp++; return { t: r, data: r + 3, last: e, head: [r, r + 1, r + 2], tail: Array.from({ length: sp - e }, (_, k) => e + 1 + k) }; };
  const copyText = (p, r) => [...P[p].xml.matchAll(/<c r="([A-Z]+)\d+"[^>]*><is><t[^>]*>([\s\S]*?)<\/t>/g)].forEach(m => s.text(m[1] + r, unesc(m[2])));
  const withText = blk => { blk.rows.forEach(x => { if (!x.fill) x.fill = r => copyText(x.p, r); x.refill = x.fill; }); return blk; };
  const rows = (tb, list) => withText({ head: 3, rows: [...tb.head.map(p => ({ p })), ...list.map(f => (typeof f === 'function' ? { p: tb.data, fill: f } : { p: tb.data + (f.o || 0), fill: f.f })), ...tb.tail.map(p => ({ p }))] });
  const spAfter = tt => { let r = tt + 2; while (P[r] && !isSp(r)) r++; return r; };
  const simple = (tt, lines) => withText({ head: 0, rows: [{ p: tt }, { p: tt + 1 }, ...lines, { p: spAfter(tt) }] });
  const at = {}; const keep = (k, r) => { (at[k] = at[k] || []).push(r); };
  return { t, table, copyText, withText, rows, simple, at, keep };
}

// Make row r taller without pushing the page footer onto a new sheet: the empty row just above the footer gives up the same height.
export function growRow(s, ctx, r, ht) {
  const rowTag = n => s.x.match(new RegExp(`<row r="${n}"[^>]*?>|<row r="${n}"[^>]*?/>`));
  const hOf = n => { const m = rowTag(n); const h = m && m[0].match(/ ht="([\d.]+)"/); return h ? +h[1] : 15; };
  const setH = (n, h) => { s.x = s.x.replace(new RegExp(`(<row r="${n}"[^>]*?) ht="[\\d.]+"`), `$1 ht="${h.toFixed(2)}"`); };
  const delta = ht - hOf(r); if (delta <= 0) return;
  const anchors = [...ctx.drawing.matchAll(/<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>/g)].map(m => m[0]).filter(a => /name="פרטי החברה/.test(a));
  const foot = Math.min(...anchors.map(a => +a.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/)[1] + 1).filter(f => f > r));
  // the tallest empty row on this page (usually the filler above the footer)
  let best = null;
  for (let n = r + 1; n < foot; n++) { const m = s.row(n); if (m && !/^<row[^>]* hidden="1"/.test(m) && !/<c [^>]*>(<is>|<f>|<v>)/.test(m) && hOf(n) - delta >= 2 && (!best || hOf(n) > hOf(best))) best = n; }
  if (!best) return; // no room: leave the row as it is
  setH(best, hOf(best) - delta); setH(r, ht);
}
