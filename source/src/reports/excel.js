// Fill the company's Excel report templates (public/templates) with field-form data.
// Works directly on the XML inside the .xlsx so the template keeps every style, picture, formula and print setting.
import JSZip from 'jszip';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const isNum = v => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && /^-?\d+(\.\d+)?$/.test(v.trim()));

export const dmy = s => (s ? s.split('-').reverse().join('/') : '');
export const my = s => (s ? `${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export const serial = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000; };

export class Sheet {
  constructor(xml) { this.x = xml; }
  cellRe(ref) { return new RegExp(`<c r="${ref}"((?: [^>]*?)?)(?:/>|>[\\s\\S]*?</c>)`); }
  // value: number → number cell; string → text; '' / null → empty cell (style kept)
  text(ref, v) { this.set(ref, v, true); }
  set(ref, v, asText = false) {
    const re = this.cellRe(ref); const m = this.x.match(re);
    if (!m) throw new Error('תא לא נמצא בתבנית: ' + ref);
    const s = (m[1].match(/ s="\d+"/) || [''])[0];
    let c;
    if (v === '' || v === null || v === undefined) c = `<c r="${ref}"${s}/>`;
    else if (!asText && isNum(v)) c = `<c r="${ref}"${s} t="n"><v>${Number(v)}</v></c>`;
    else c = `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    this.x = this.x.replace(re, c);
  }
  formula(ref, f) {
    const re = this.cellRe(ref); const m = this.x.match(re);
    const s = (m[1].match(/ s="\d+"/) || [''])[0];
    this.x = this.x.replace(re, `<c r="${ref}"${s}><f>${esc(f)}</f></c>`);
  }
  getFormula(ref) { const m = this.x.match(new RegExp(`<c r="${ref}"[^>]*><f>([\\s\\S]*?)</f>`)); return m ? unesc(m[1]) : null; }
  row(n) { const m = this.x.match(new RegExp(`<row r="${n}"[^>]*?(?:/>|>[\\s\\S]*?</row>)`)); return m ? m[0] : null; }
  setRow(n, xml) { this.x = this.x.replace(this.row(n), xml); }
  setMerges(remove, add) {
    remove.forEach(r => { this.x = this.x.replace(`<mergeCell ref="${r}"/>`, ''); });
    this.x = this.x.replace(/<mergeCells count="\d+">/, '<mergeCells>').replace('</mergeCells>', add.map(r => `<mergeCell ref="${r}"/>`).join('') + '</mergeCells>');
    const n = (this.x.match(/<mergeCell ref=/g) || []).length;
    this.x = this.x.replace('<mergeCells>', `<mergeCells count="${n}">`);
  }
}

// Text boxes in the drawing: label line, then the value line
export function setBoxes(xml, map) {
  return xml.replace(/<xdr:sp>[\s\S]*?<\/xdr:sp>|<xdr:sp [\s\S]*?<\/xdr:sp>/g, sp => {
    const ts = [...sp.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)];
    if (ts.length < 2) return sp;
    const label = unesc(ts[0][1]);
    if (!(label in map)) return sp;
    const e = map[label] && typeof map[label] === 'object' ? map[label] : { v: map[label] };
    const v = e.v === '' || e.v === null || e.v === undefined ? 'N/A' : String(e.v);
    const t = ts[1]; const at = t.index;
    let out = sp.slice(0, at) + `<a:t>${esc(v)}</a:t>` + sp.slice(at + t[0].length);
    // optional colours: first srgbClr = box fill, second = box outline
    if (e.fill) { let k = 0; out = out.replace(/<a:srgbClr val="\w+"/g, m => (k++ === 0 ? `<a:srgbClr val="${e.fill}"` : k === 2 && e.line ? `<a:srgbClr val="${e.line}"` : m)); }
    return out;
  });
}

export async function fillTemplate(url, fn, media = {}) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('תבנית הדוח לא נמצאה');
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const sp = 'xl/worksheets/sheet1.xml', dp = 'xl/drawings/drawing1.xml';
  const sh = new Sheet(await zip.file(sp).async('string'));
  const ctx = { drawing: zip.file(dp) ? await zip.file(dp).async('string') : null, wb: await zip.file('xl/workbook.xml').async('string'), styles: await zip.file('xl/styles.xml').async('string'), media: {} };
  const boxes = {};
  await fn(sh, boxes, ctx);
  zip.file(sp, sh.x, { createFolders: false });
  zip.file('xl/workbook.xml', ctx.wb, { createFolders: false });
  zip.file('xl/styles.xml', ctx.styles, { createFolders: false });
  Object.assign(media, ctx.media);
  if (ctx.drawing) zip.file(dp, setBoxes(ctx.drawing, boxes), { createFolders: false });
  for (const [part, src] of Object.entries(media)) { if (src instanceof Blob || src instanceof ArrayBuffer) { zip.file(part, src, { createFolders: false }); continue; } const r = await fetch(src, { cache: 'no-store' }); if (!r.ok) throw new Error('תמונה חסרה: ' + src); zip.file(part, await r.arrayBuffer(), { createFolders: false }); }
  // a stale calculation chain makes Excel ask to repair the file
  if (zip.file('xl/calcChain.xml')) {
    zip.remove('xl/calcChain.xml');
    const ct = await zip.file('[Content_Types].xml').async('string'); zip.file('[Content_Types].xml', ct.replace(/<Override PartName="\/xl\/calcChain.xml"[^>]*\/>/, ''), { createFolders: false });
    const wr = await zip.file('xl/_rels/workbook.xml.rels').async('string'); zip.file('xl/_rels/workbook.xml.rels', wr.replace(/<Relationship [^>]*calcChain[^>]*\/>/, ''), { createFolders: false });
  }
  Object.keys(zip.files).forEach(k => { if (zip.files[k] && zip.files[k].dir) delete zip.files[k]; }); // drop folder entries only (zip.remove would delete their contents)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
