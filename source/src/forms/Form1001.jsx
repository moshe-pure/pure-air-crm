// טופס 10-01 — מנדף ביולוגי (same sections as the paper form, version 2.0)
import { Section, F, Choice, OkBad, Result, CheckList, DetailsSection, ConclusionSection, AnnexTable, GRADE_LIMITS, avg, fmt } from './common.jsx';

const WIDTHS = [['0.9–1.2', 'מנדף ברוחב 0.9–1.2 מ׳', 6], ['1.5', 'מנדף 1.5 מ׳', 10], ['1.8', 'מנדף 1.8 מ׳', 12]];
const SUPPLY_REQ = { EN: [0.25, 0.5, '0.25–0.50 · EN 12469'], ANNEX: [0.36, 0.54, '0.36–0.54 · ANNEX 1'] };
const PART_LIMITS = { '0.3': 10200, '0.5': 3520 }; // ISO 5 (particles/m³); ≥5.0 µm — N/A
const GENERAL = ['שלמות המנדף', 'מפתח חזיתי', 'מפוחים', 'מסננים', 'יציבות', 'מנגנון התראה'];
export const SMOKE1001 = ['ברוחב המנדף בגובה 15 ס"מ', 'מאחורי מסך חזיתי בגובה 15 ס"מ', 'כל קצות הפתח החזיתי', 'מאחורי המסך החזיתי'];

export const KEEP1001 = ['SpeedA', 'SpeedB', 'Gauge', 'GaugeUnit', 'UvLen', 'UvQty', 'hepaSupSku', 'hepaSupQty', 'hepaExhSku', 'hepaExhQty', 'Width', 'SupplyReq', 'PartDone', 'Grade', 'PartState', 'hepaSupDim', 'hepaExhDim', 'WorkW', 'WorkD', 'WorkH'];

export function evaluate1001(d) {
  const n = (WIDTHS.find(w => w[0] === d.Width) || WIDTHS[0])[2];
  const sp = Array.from({ length: n }, (_, i) => d['sv' + i]);
  const req = SUPPLY_REQ[d.SupplyReq || 'EN'];
  const sAvg = avg(sp);
  const filled = sp.filter(x => String(x ?? '').trim() !== '');
  // EN 12469: average within range. Annex 1 (Grade A): every point within range.
  const supplyOk = sAvg === null ? null : d.SupplyReq === 'ANNEX' ? (filled.length === n && filled.every(x => +x >= req[0] && +x <= req[1])) : sAvg >= req[0] && sAvg <= req[1] && filled.every(x => +x >= sAvg * 0.8 && +x <= sAvg * 1.2);
  const iAvg = avg([0, 1, 2, 3].map(i => d['iv' + i]));
  const inflowOk = iAvg === null ? null : iAvg >= 0.4;
  const hepa = ['Sup', 'Exh'].map(k => (String(d['hepa' + k + 'Pen'] ?? '').trim() === '' ? null : +d['hepa' + k + 'Pen'] <= 0.01));
  let partOk = null;
  if (d.SupplyReq === 'ANNEX' && d.PartDone === 'כן') {
    const A = GRADE_LIMITS.A, v = [];
    [['pr', A.rest], ['po', A.op]].forEach(([k, L]) => ['05', '50'].forEach(sz => { const x = d[k + sz]; if (String(x ?? '').trim() !== '') v.push(+x <= L[sz === '05' ? '0.5' : '5.0']); }));
    partOk = v.length ? v.every(Boolean) : null;
  } else if (d.PartDone === 'כן') {
    const vals = []; ['0.3', '0.5'].forEach(s => [0, 1, 2].forEach(p => { const v = d[`p${s}_${p}`]; if (String(v ?? '').trim() !== '') vals.push(+v <= PART_LIMITS[s]); }));
    partOk = vals.length ? vals.every(Boolean) : null;
  }
  const checks = [...GENERAL.map((_, i) => d['g' + i]), ...SMOKE1001.map((_, i) => d['s' + i])].filter(Boolean);
  const parts = [supplyOk, inflowOk, ...hepa, partOk].filter(x => x !== null);
  const overall = parts.length ? parts.every(Boolean) && !checks.includes('לא תקין') : null;
  return { n, req, sAvg, supplyOk, iAvg, inflowOk, hepa, partOk, overall };
}

export default function Form1001({ d, set }) {
  const E = evaluate1001(d);
  return (
    <>
      <DetailsSection d={d} set={set} unitWord="המנדף" numLabel="מס' המנדף" />

      <Section n="2" title="נתוני המנדף">
        <div className="ff-grid">
          <div className="ff-f"><span>ווסת מהירות</span><div className="row" style={{ gap: 6 }}><input className="f" inputMode="decimal" value={d.SpeedA || ''} onChange={e => set('SpeedA', e.target.value)} /><span>מתוך</span><input className="f" inputMode="decimal" value={d.SpeedB || ''} onChange={e => set('SpeedB', e.target.value)} /></div></div>
          <F label="שעון לחץ" value={d.Gauge} onChange={v => set('Gauge', v)} />
          <div className="ff-f"><span>היקף</span><Choice small options={['PA', 'INCH', 'MM']} value={d.GaugeUnit} onChange={v => set('GaugeUnit', v)} /></div>
          <F label="נורת UV – אורך" value={d.UvLen} onChange={v => set('UvLen', v)} />
          <F label="נורת UV – כמות" type="number" value={d.UvQty} onChange={v => set('UvQty', v)} />
        </div>
        <table className="t ff-t"><thead><tr><th>מסנן HEPA</th><th>מק״ט</th><th>מידות (מ״מ)</th><th>כמות</th><th>חדירות (%)</th><th>דרישה</th><th>תוצאה</th></tr></thead><tbody>
          {[['Sup', 'אספקה'], ['Exh', 'פליטה']].map(([k, l], i) => <tr key={k}><td><b>{l}</b></td><td><input className="f" value={d['hepa' + k + 'Sku'] || ''} onChange={e => set('hepa' + k + 'Sku', e.target.value)} /></td><td><input className="f" placeholder="1150X550" value={d['hepa' + k + 'Dim'] || ''} onChange={e => set('hepa' + k + 'Dim', e.target.value)} /></td><td><input className="f" inputMode="decimal" value={d['hepa' + k + 'Qty'] || ''} onChange={e => set('hepa' + k + 'Qty', e.target.value)} /></td><td><input className="f" inputMode="decimal" value={d['hepa' + k + 'Pen'] || ''} onChange={e => set('hepa' + k + 'Pen', e.target.value)} /></td><td>עד 0.01%</td><td><Result ok={E.hepa[i]} /></td></tr>)}
        </tbody></table>
      </Section>

      <Section n="3" title="מהירות זרימת אוויר – מסנן אספקה (m/s)" note="מספר הנקודה בפינת התא · ממלאים לפי רוחב המנדף">
        <div className="row" style={{ flexWrap: 'wrap', gap: 14, marginBottom: 10 }}>
          <div className="ff-f"><span>רוחב המנדף</span><Choice options={WIDTHS.map(w => [w[0], w[1]])} value={d.Width || '0.9–1.2'} onChange={v => set('Width', v || '0.9–1.2')} /></div>
          <div className="ff-f"><span>דרישה</span><Choice options={[['EN', 'EN 12469 · 0.25–0.50'], ['ANNEX', 'ANNEX 1 · 0.36–0.54']]} value={d.SupplyReq || 'EN'} onChange={v => { set('SupplyReq', v || 'EN'); if (v === 'ANNEX') { set('Grade', 'A'); set('PartDone', 'כן'); } }} /></div>
        </div>
        <div className="ff-pts" style={{ gridTemplateColumns: `repeat(${E.n / 2}, 1fr)` }}>
          {Array.from({ length: E.n }, (_, i) => { const idx = (i % (E.n / 2)) * 2 + Math.floor(i / (E.n / 2)); return <label key={idx} className="ff-pt"><small>{idx + 1}</small><input className="f v" inputMode="decimal" value={d['sv' + idx] || ''} onChange={e => set('sv' + idx, e.target.value)} /></label>; })}
        </div>
        {d.SupplyReq === 'ANNEX' && <div className="ff-grid" style={{ marginBottom: 10 }}><F label="אזור העבודה – רוחב (מ׳)" inputMode="decimal" value={d.WorkW} onChange={v => set('WorkW', v)} /><F label="אזור העבודה – עומק (מ׳)" inputMode="decimal" value={d.WorkD} onChange={v => set('WorkD', v)} /><F label="גובה הפתח (מ׳)" inputMode="decimal" value={d.WorkH} onChange={v => set('WorkH', v)} /></div>}
        <div className="ff-res">ממוצע: <b>{fmt(E.sAvg)}</b> m/s · דרישה: {E.req[2]} {d.SupplyReq === 'ANNEX' ? '(בכל נקודה)' : '(ממוצע; כל נקודה עד 20% מהממוצע)'} <Result ok={E.supplyOk} /></div>
      </Section>

      <Section n="4" title="מהירות זרימת אוויר חזיתית (יניקה) (m/s)" note="מדידה ישירה בפתח העבודה">
        <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
          {[0, 1, 2, 3].map(i => <label key={i} className="ff-pt"><small>נקודה {i + 1}</small><input className="f v" inputMode="decimal" value={d['iv' + i] || ''} onChange={e => set('iv' + i, e.target.value)} /></label>)}
        </div>
        <div className="ff-res">ממוצע: <b>{fmt(E.iAvg)}</b> m/s · דרישה: EN 12469 מינימום 0.40 <Result ok={E.inflowOk} /></div>
      </Section>

      <Section n="5" title="בדיקת חלקיקים באזור העבודה" note="לפי ISO 14644-1 ו-EU GMP ANNEX 1 · רק אם הלקוח דורש">
        <div className="ff-f"><span>בוצעה בדיקת חלקיקים?</span><Choice options={['כן', 'לא']} value={d.PartDone} onChange={v => set('PartDone', v)} /></div>
        {d.PartDone === 'כן' && d.SupplyReq === 'ANNEX' && <>
          <table className="t ff-t" style={{ marginTop: 10 }}><thead><tr><th>Grade A</th><th>≥0.5 µm (מרבי)</th><th>≥5.0 µm (מרבי)</th><th>גבול</th></tr></thead><tbody>
            {[['pr', 'מנוחה', GRADE_LIMITS.A.rest], ['po', 'עבודה', GRADE_LIMITS.A.op]].map(([k, l, L]) => <tr key={k}><td><b>{l}</b></td>{['05', '50'].map(sz => <td key={sz}><input className="f" inputMode="numeric" value={d[k + sz] || ''} onChange={e => set(k + sz, e.target.value)} /></td>)}<td>{L['0.5'].toLocaleString('en-US')} / {L['5.0']}</td></tr>)}
          </tbody></table>
          <div className="ff-res">תוצאה (Grade A): <Result ok={E.partOk} /></div>
        </>}
        {d.PartDone === 'כן' && d.SupplyReq !== 'ANNEX' && <>
          <div className="row" style={{ flexWrap: 'wrap', gap: 14, margin: '10px 0' }}>
            <div className="ff-f"><span>דרגה לפי EU GMP ANNEX 1</span><Choice small options={['A', 'B', 'C', 'D']} value={d.Grade} onChange={v => set('Grade', v)} /></div>
            <div className="ff-f"><span>מצב הבדיקה</span><Choice small options={['AT REST', 'IN OPERATION']} value={d.PartState} onChange={v => set('PartState', v)} /></div>
          </div>
          <table className="t ff-t"><thead><tr><th>גודל חלקיק</th><th>נקודה 1</th><th>נקודה 2</th><th>נקודה 3</th><th>גבול ISO 5 (חלקיקים/מ״ק)</th></tr></thead><tbody>
            {[['0.3', '≥0.3 µm'], ['0.5', '≥0.5 µm']].map(([s, l]) => <tr key={s}><td className="ltr"><b>{l}</b></td>{[0, 1, 2].map(p => <td key={p}><input className="f" inputMode="numeric" value={d[`p${s}_${p}`] || ''} onChange={e => set(`p${s}_${p}`, e.target.value)} /></td>)}<td>{PART_LIMITS[s].toLocaleString('en-US')}</td></tr>)}
          </tbody></table>
          <div className="ff-res">תוצאה: <Result ok={E.partOk} /> <span className="muted">· ≥5.0 µm: N/A</span></div>
        </>}
      </Section>

      <Section n="6" title="בדיקה כללית"><CheckList items={GENERAL} data={d} set={set} prefix="g" /></Section>
      <Section n="7" title="בדיקת עשן – בדיקה ויזואלית"><CheckList items={SMOKE1001} data={d} set={set} prefix="s" /></Section>

      <Section n="8" title="בדיקות רשות">
        <div className="ff-grid"><F label="טמפרטורה" unit="°C" inputMode="decimal" value={d.Temp} onChange={v => set('Temp', v)} /><F label="רעש" unit="dB" value={d.Noise} onChange={v => set('Noise', v)} /><F label="תאורה" unit="Lux" value={d.Lux} onChange={v => set('Lux', v)} /></div>
      </Section>

      <Section n="9" title="גבולות חלקיקים לפי EU GMP ANNEX 1 (לעיון)" note="חלקיקים למ״ק"><AnnexTable /></Section>

      <ConclusionSection n="10" d={d} set={set} suggested={E.overall} word="המכשיר" />
    </>
  );
}
