// טופס 08-01 — חדר נקי / חופה למינרית / מכונת מילוי (same sections as the paper form, version 2.0)
import { Section, F, Choice, Result, DetailsSection, ConclusionSection, Photo, AnnexTable, ISO_LIMITS, GRADE_LIMITS, samplePoints, avg, fmt } from './common.jsx';

export const KEEP0801 = ['RoomType', 'IsoClass', 'Grade', 'State', 'RW', 'RL', 'RH', 'AW', 'AL', 'AH', 'pf0Sku', 'pf0Dim', 'pf0Qty', 'pf1Sku', 'pf1Dim', 'pf1Qty', 'hf0Sku', 'hf0Dim', 'hf0Qty', 'hf1Sku', 'hf1Dim', 'hf1Qty', 'Instrument', 'SampleL', 'FilterCount', 'Drawing'];
const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);

export function limits0801(d) {
  if (d.Grade) { const g = GRADE_LIMITS[d.Grade]; return d.State === 'OPERATIONAL' ? g.op : g.rest; }
  return d.IsoClass ? ISO_LIMITS[d.IsoClass] : null;
}

export function evaluate0801(d) {
  const area = num(d.RW) && num(d.RL) ? +d.RW * +d.RL : null;
  const vol = area && num(d.RH) ? area * +d.RH : null;
  const aArea = num(d.AW) && num(d.AL) ? +d.AW * +d.AL : null;
  const aVol = aArea && num(d.AH) ? aArea * +d.AH : null;
  const NL = samplePoints(area);
  const rows = Math.min(28, NL || 1);
  const max = s => { const v = Array.from({ length: rows }, (_, i) => num(d[`pc${s}_${i}`])).filter(x => x !== null); return v.length ? Math.max(...v) : null; };
  const m05 = max('05'), m50 = max('50');
  const L = limits0801(d);
  const ok = (m, lim) => (m === null || lim === null || lim === undefined ? null : m <= lim);
  const r05 = L ? ok(m05, L['0.5']) : null, r50 = L ? ok(m50, L['5.0']) : null;
  const partOk = [r05, r50].some(x => x !== null) ? [r05, r50].filter(x => x !== null).every(Boolean) : null;
  const fc = Math.min(80, Math.max(0, +d.FilterCount || 0));
  const pens = Array.from({ length: fc }, (_, i) => num(d[`fp${i}`])).filter(x => x !== null);
  const penOk = pens.length ? pens.every(p => p <= 0.01) : null;
  const parts = [partOk, penOk].filter(x => x !== null);
  return { area, vol, aArea, aVol, NL, rows, m05, m50, L, r05, r50, fc, penOk, overall: parts.length ? parts.every(Boolean) : null };
}

const lim = v => (v === null || v === undefined ? 'N/A' : v.toLocaleString('en-US'));

export default function Form0801({ d, set }) {
  const E = evaluate0801(d);
  const word = d.RoomType === 'חופה למינרית' ? 'החופה' : d.RoomType === 'מכונת מילוי' ? 'המכונה' : 'החדר';
  return (
    <>
      <Section n="" title="סוג"><Choice options={['חדר נקי', 'חופה למינרית', 'מכונת מילוי']} value={d.RoomType || 'חדר נקי'} onChange={v => set('RoomType', v || 'חדר נקי')} /></Section>
      <DetailsSection d={d} set={set} title="פרטי הלקוח והחדר" fields={[['Client', 'שם הלקוח / החברה'], ['Address', 'כתובת'], ['City', 'עיר'], ['Dept', 'מחלקה'], ['Contact', 'שם האחראי'], ['Phone', 'טלפון'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Room', 'חדר'], ['UnitNo', 'מס"ד']]} />

      <Section n="2" title="הגדרת החדר">
        <div className="ff-grid">
          <div className="ff-f"><span>רמת ניקיון – ISO CLASS</span><Choice small options={[['5', 'ISO 5'], ['6', 'ISO 6'], ['7', 'ISO 7'], ['8', 'ISO 8']]} value={d.IsoClass} onChange={v => set('IsoClass', v)} /></div>
          <div className="ff-f"><span>דרגה לפי EU GMP ANNEX 1</span><Choice small options={['A', 'B', 'C', 'D'].map(g => [g, 'Grade ' + g])} value={d.Grade} onChange={v => set('Grade', v)} /></div>
          <div className="ff-f"><span>הבדיקה בוצעה במצב</span><Choice small options={['AS BUILT', 'AT REST', 'OPERATIONAL']} value={d.State} onChange={v => set('State', v)} /></div>
          <F label="נוכחים בבדיקה" value={d.Present} onChange={v => set('Present', v)} />
        </div>
      </Section>

      <Section n="3" title="מידות החדר ותא המעבר" note="השטח והנפח מחושבים לבד">
        {[['R', 'חדר', E.area, E.vol], ['A', 'תא מעבר (AL)', E.aArea, E.aVol]].map(([k, l, a, v]) => (
          <div key={k} className="ff-grid" style={{ marginBottom: 8, alignItems: 'end' }}>
            <b style={{ alignSelf: 'center' }}>{l}</b>
            <F label="רוחב (מ׳)" inputMode="decimal" value={d[k + 'W']} onChange={x => set(k + 'W', x)} />
            <F label="אורך (מ׳)" inputMode="decimal" value={d[k + 'L']} onChange={x => set(k + 'L', x)} />
            <F label="גובה (מ׳)" inputMode="decimal" value={d[k + 'H']} onChange={x => set(k + 'H', x)} />
            <div className="ff-f"><span>שטח (m²) · נפח (m³)</span><b style={{ fontSize: 18 }}>{fmt(a)} · {fmt(v)}</b></div>
          </div>
        ))}
      </Section>

      <Section n="4" title="מסננים">
        {[['pf', 'ראשוניים / משניים'], ['hf', 'אבסולוטיים (HEPA)']].map(([k, l]) => (
          <table key={k} className="t ff-t" style={{ marginBottom: 8 }}><thead><tr><th>{l}</th><th>מק״ט</th><th>מידות</th><th>כמות</th><th>הערה</th></tr></thead><tbody>
            {[0, 1].map(i => <tr key={i}><td>{i + 1}</td>{['Sku', 'Dim', 'Qty', 'Note'].map(f => <td key={f}><input className="f" inputMode={f === 'Qty' ? 'numeric' : undefined} value={d[`${k}${i}${f}`] || ''} onChange={e => set(`${k}${i}${f}`, e.target.value)} /></td>)}</tr>)}
          </tbody></table>
        ))}
      </Section>

      <Section n="5" title="תנאי סביבה">
        <table className="t ff-t"><thead><tr><th></th><th>לחץ (Pa)</th><th>תאורה (Lux)</th><th>טמפרטורה (°C)</th><th>לחות (RH%)</th><th>רעש (dB)</th></tr></thead><tbody>
          {[['R', 'חדר'], ['A', 'תא מעבר (AL)']].map(([k, l]) => <tr key={k}><td><b>{l}</b></td>{['Pa', 'Lux', 'T', 'RH', 'dB'].map(f => <td key={f}><input className="f" inputMode="decimal" value={d[`env${k}${f}`] || ''} onChange={e => set(`env${k}${f}`, e.target.value)} /></td>)}</tr>)}
        </tbody></table>
        <div className="ff-li" style={{ marginTop: 8 }}><span className="ff-lbl">בדיקת כיווני עשן + צילומי וידאו</span><Choice small options={['בוצע', 'לא בוצע']} value={d.Smoke} onChange={v => set('Smoke', v)} /><input className="f" placeholder="הערה" value={d.SmokeN || ''} onChange={e => set('SmokeN', e.target.value)} /></div>
      </Section>

      <Section n="7" title="מספר נקודות דגימה מינימלי" note="ISO 14644-1:2015 · Table A.1">
        <div className="ff-res">שטח החדר: <b>{fmt(E.area)}</b> m² · נקודות נדרשות: <b style={{ fontSize: 22 }}>{E.NL ?? '—'}</b> <span className="muted">(מחושב לבד מהמידות בסעיף 3)</span></div>
      </Section>

      <Section n="8" title="ספירת חלקיקים בחדר" note="חלקיקים למ״ק · לפי ISO 14644-1">
        <div className="ff-grid" style={{ marginBottom: 10 }}>
          <F label="מכשיר מדידה (מס׳ סידורי)" value={d.Instrument} onChange={v => set('Instrument', v)} />
          <F label="נפח דגימה לנקודה (ליטר)" inputMode="decimal" value={d.SampleL} onChange={v => set('SampleL', v)} />
        </div>
        <table className="t ff-t"><thead><tr><th>נקודה</th><th>≥0.5 µm</th><th>≥5.0 µm</th><th>הערה</th></tr></thead><tbody>
          {Array.from({ length: E.rows }, (_, i) => <tr key={i}><td><b>{i + 1}</b></td><td><input className="f" inputMode="numeric" value={d[`pc05_${i}`] || ''} onChange={e => set(`pc05_${i}`, e.target.value)} /></td><td><input className="f" inputMode="numeric" value={d[`pc50_${i}`] || ''} onChange={e => set(`pc50_${i}`, e.target.value)} /></td><td><input className="f" value={d[`pcn_${i}`] || ''} onChange={e => set(`pcn_${i}`, e.target.value)} /></td></tr>)}
        </tbody></table>
      </Section>

      <Section n="9" title="סיכום מול דרישות הסיווג" note={d.Grade ? `Grade ${d.Grade} · ${d.State === 'OPERATIONAL' ? 'בפעולה' : 'מנוחה'}` : d.IsoClass ? `ISO ${d.IsoClass}` : 'יש לבחור דרגה או ISO בסעיף 2'}>
        <table className="t ff-t ref"><thead><tr><th></th><th>≥0.5 µm</th><th>≥5.0 µm</th></tr></thead><tbody>
          <tr><td><b>ערך מרבי שנמדד</b></td><td>{E.m05?.toLocaleString('en-US') ?? '—'}</td><td>{E.m50?.toLocaleString('en-US') ?? '—'}</td></tr>
          <tr><td><b>גבול הדרגה / המחלקה</b></td><td>{E.L ? lim(E.L['0.5']) : '—'}</td><td>{E.L ? lim(E.L['5.0']) : '—'}</td></tr>
          <tr><td><b>תוצאה</b></td><td><Result ok={E.r05} /></td><td><Result ok={E.r50} /></td></tr>
        </tbody></table>
      </Section>

      <Section n="10" title="גבולות חלקיקים לפי EU GMP ANNEX 1 (לעיון)" note="Table 1 · חלקיקים למ״ק"><AnnexTable /></Section>

      <Section n="11" title="מיפוי מהירות הזרימה וחדירות המסננים" note="חדירות מותרת עד 0.01%">
        <div style={{ maxWidth: 260, marginBottom: 10 }}><F label="מספר מסננים" inputMode="numeric" value={d.FilterCount} onChange={v => set('FilterCount', v)} /></div>
        {E.fc > 0 && <table className="t ff-t"><thead><tr><th>מסנן</th>{[1, 2, 3, 4].map(i => <th key={i}>{i}</th>)}<th>ממוצע (m/s)</th><th>חדירות %</th></tr></thead><tbody>
          {Array.from({ length: E.fc }, (_, i) => <tr key={i}><td><b>F{i + 1}</b></td>{[0, 1, 2, 3].map(p => <td key={p}><input className="f v" inputMode="decimal" value={d[`fv${i}_${p}`] || ''} onChange={e => set(`fv${i}_${p}`, e.target.value)} /></td>)}<td><b>{fmt(avg([0, 1, 2, 3].map(p => d[`fv${i}_${p}`])))}</b></td><td><input className="f" inputMode="decimal" value={d[`fp${i}`] || ''} onChange={e => set(`fp${i}`, e.target.value)} /></td></tr>)}
        </tbody></table>}
        {E.fc > 0 && <div className="ff-res">חדירות המסננים: <Result ok={E.penOk} /></div>}
        <label className="ff-f" style={{ marginTop: 10 }}><span>הערות</span><textarea className="f" rows={2} value={d.FilterNotes || ''} onChange={e => set('FilterNotes', e.target.value)} /></label>
      </Section>

      <Section n="12" title="שרטוט החדר ונקודות הדגימה" note="מקרא: מסנן אבסולוטי F1, F2… · נקודת דגימה 1, 2… · דלת">
        <Photo label="צילום של הסקיצה מהשטח (המשרד משרטט ממנה שרטוט מסודר)" value={d.Drawing} onChange={v => set('Drawing', v)} />
      </Section>

      <ConclusionSection n="6" d={d} set={set} suggested={E.overall} word={word} />
    </>
  );
}
