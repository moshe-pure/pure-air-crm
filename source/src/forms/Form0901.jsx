// טופס 09-01 — יחידה למינרית (same sections as the paper form, version 2.0)
import { Section, F, Choice, Result, CheckList, DetailsSection, ConclusionSection, GRADE_LIMITS, avg, fmt } from './common.jsx';

export const KEEP0901 = ['SpeedA', 'SpeedB', 'Gauge', 'GaugeUnit', 'HepaSku', 'pfSku', 'pfW', 'pfL', 'pfQty', 'pfEff', 'sfSku', 'sfW', 'sfL', 'sfQty', 'sfEff', 'SupplyReq', 'PartDone', 'IsoClass', 'Grade', 'PartState', 'WorkW', 'WorkD', 'WorkH'];
const REQ = { ANNEX: [0.36, 0.54, '0.36–0.54 · ANNEX 1'], ISO: [0.25, 0.5, '0.25–0.50 · ISO 14644'] };
const PART = { ISO5: { '0.3': 10200, '0.5': 3520 }, A: { '0.3': null, '0.5': 3520 } };
const GENERAL = ['שלמות היחידה', 'מפוחים', 'מסננים', 'יציבות', 'מנגנון התראה'];
export const SMOKE0901 = ['ברוחב היחידה בגובה 15 ס"מ', 'מאחורי מסך חזיתי בגובה 15 ס"מ', 'כל קצות הפתח החזיתי', 'מאחורי המסך החזיתי'];

export function evaluate0901(d) {
  const req = REQ[d.SupplyReq || 'ISO'];
  const pts = Array.from({ length: 8 }, (_, i) => d['sv' + i]);
  const a = avg(pts);
  const filled = pts.filter(x => String(x ?? '').trim() !== '');
  const supplyOk = a === null ? null : d.SupplyReq === 'ANNEX' ? filled.every(x => +x >= req[0] && +x <= req[1]) : a >= req[0] && a <= req[1];
  const hepaOk = String(d.HepaPen ?? '').trim() === '' ? null : +d.HepaPen <= 0.01;
  let partOk = null;
  if (d.SupplyReq === 'ANNEX' && d.PartDone === 'כן') {
    const A = GRADE_LIMITS.A, v = [];
    [['pr', A.rest], ['po', A.op]].forEach(([k, L]) => ['05', '50'].forEach(sz => { const x = d[k + sz]; if (String(x ?? '').trim() !== '') v.push(+x <= L[sz === '05' ? '0.5' : '5.0']); }));
    partOk = v.length ? v.every(Boolean) : null;
  } else if (d.PartDone === 'כן') {
    const L = d.Grade === 'A' ? PART.A : PART.ISO5; const v = [];
    ['0.3', '0.5'].forEach(s => { if (L[s] === null) return; [0, 1, 2].forEach(p => { const x = d[`p${s}_${p}`]; if (String(x ?? '').trim() !== '') v.push(+x <= L[s]); }); });
    partOk = v.length ? v.every(Boolean) : null;
  }
  const checks = [...GENERAL.map((_, i) => d['g' + i]), ...SMOKE0901.map((_, i) => d['s' + i])].filter(Boolean);
  const parts = [supplyOk, hepaOk, partOk].filter(x => x !== null);
  return { req, a, supplyOk, hepaOk, partOk, overall: parts.length ? parts.every(Boolean) && !checks.includes('לא תקין') : null };
}

export default function Form0901({ d, set }) {
  const E = evaluate0901(d);
  const L = d.Grade === 'A' ? PART.A : PART.ISO5;
  return (
    <>
      <DetailsSection d={d} set={set} unitWord="היחידה" numLabel="מס' היחידה" />

      <Section n="2" title="נתוני היחידה">
        <table className="t ff-t"><thead><tr><th>מסנן</th><th>סוג המסנן – מק״ט</th><th>רוחב (מ״מ)</th><th>אורך (מ״מ)</th><th>כמות</th><th>יעילות</th></tr></thead><tbody>
          {[['pf', 'ראשוני'], ['sf', 'אספקה']].map(([k, l]) => <tr key={k}><td><b>{l}</b></td>{['Sku', 'W', 'L', 'Qty', 'Eff'].map(f => <td key={f}><input className="f" inputMode={f === 'Sku' || f === 'Eff' ? undefined : 'numeric'} value={d[k + f] || ''} onChange={e => set(k + f, e.target.value)} /></td>)}</tr>)}
        </tbody></table>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <div className="ff-f"><span>ווסת מהירות</span><div className="row" style={{ gap: 6 }}><input className="f" inputMode="decimal" value={d.SpeedA || ''} onChange={e => set('SpeedA', e.target.value)} /><span>מתוך</span><input className="f" inputMode="decimal" value={d.SpeedB || ''} onChange={e => set('SpeedB', e.target.value)} /></div></div>
          <F label="שעון לחץ" value={d.Gauge} onChange={v => set('Gauge', v)} />
          <div className="ff-f"><span>היקף</span><Choice small options={['PA', 'INCH', 'MM']} value={d.GaugeUnit} onChange={v => set('GaugeUnit', v)} /></div>
          <F label="מסנן HEPA (מק״ט)" value={d.HepaSku} onChange={v => set('HepaSku', v)} />
          <div className="ff-f"><span>חדירות (%) · עד 0.01%</span><div className="row" style={{ gap: 8 }}><input className="f" inputMode="decimal" value={d.HepaPen || ''} onChange={e => set('HepaPen', e.target.value)} /><Result ok={E.hepaOk} /></div></div>
        </div>
      </Section>

      <Section n="3" title="מהירות זרימת אוויר – מסנן אספקה (m/s)">
        <div className="ff-f" style={{ marginBottom: 10 }}><span>דרישה</span><Choice options={[['ISO', 'ISO 14644 · 0.25–0.50'], ['ANNEX', 'ANNEX 1 · 0.36–0.54']]} value={d.SupplyReq || 'ISO'} onChange={v => { set('SupplyReq', v || 'ISO'); if (v === 'ANNEX') { set('Grade', 'A'); set('PartDone', 'כן'); } }} /></div>
        <div className="ff-grid" style={{ marginBottom: 10 }}><F label="אזור העבודה – רוחב (מ׳)" inputMode="decimal" value={d.WorkW} onChange={v => set('WorkW', v)} /><F label="אזור העבודה – עומק (מ׳)" inputMode="decimal" value={d.WorkD} onChange={v => set('WorkD', v)} /><F label="גובה אזור העבודה (מ׳)" inputMode="decimal" value={d.WorkH} onChange={v => set('WorkH', v)} /></div>
        <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
          {Array.from({ length: 8 }, (_, i) => <label key={i} className="ff-pt"><small>{i + 1}</small><input className="f v" inputMode="decimal" value={d['sv' + i] || ''} onChange={e => set('sv' + i, e.target.value)} /></label>)}
        </div>
        <div className="ff-res">ממוצע: <b>{fmt(E.a)}</b> m/s · דרישה: {E.req[2]} {d.SupplyReq === 'ANNEX' ? '(בכל נקודה)' : '(ממוצע)'} <Result ok={E.supplyOk} /></div>
      </Section>

      <Section n="4" title="בדיקת חלקיקים בפילטר האספקה" note="לפי ISO 14644-1 ו-EU GMP ANNEX 1">
        <div className="ff-f"><span>בוצעה בדיקת חלקיקים?</span><Choice options={['כן', 'לא']} value={d.PartDone} onChange={v => set('PartDone', v)} /></div>
        {d.PartDone === 'כן' && d.SupplyReq === 'ANNEX' && <>
          <table className="t ff-t" style={{ marginTop: 10 }}><thead><tr><th>Grade A</th><th>≥0.5 µm (מרבי)</th><th>≥5.0 µm (מרבי)</th><th>גבול</th></tr></thead><tbody>
            {[['pr', 'מנוחה', GRADE_LIMITS.A.rest], ['po', 'עבודה', GRADE_LIMITS.A.op]].map(([k, l, L2]) => <tr key={k}><td><b>{l}</b></td>{['05', '50'].map(sz => <td key={sz}><input className="f" inputMode="numeric" value={d[k + sz] || ''} onChange={e => set(k + sz, e.target.value)} /></td>)}<td>{L2['0.5'].toLocaleString('en-US')} / {L2['5.0']}</td></tr>)}
          </tbody></table>
          <div className="ff-res">תוצאה (Grade A): <Result ok={E.partOk} /></div>
        </>}
        {d.PartDone === 'כן' && d.SupplyReq !== 'ANNEX' && <>
          <div className="row" style={{ flexWrap: 'wrap', gap: 14, margin: '10px 0' }}>
            <F label="רמת ניקיון – ISO CLASS" value={d.IsoClass ?? '5'} onChange={v => set('IsoClass', v)} />
            <div className="ff-f"><span>דרגה לפי EU GMP ANNEX 1</span><Choice small options={['A', 'B', 'C', 'D']} value={d.Grade} onChange={v => set('Grade', v)} /></div>
            <div className="ff-f"><span>מצב הבדיקה</span><Choice small options={['AT REST', 'IN OPERATION']} value={d.PartState} onChange={v => set('PartState', v)} /></div>
          </div>
          <table className="t ff-t"><thead><tr><th>גודל חלקיק</th><th>נקודה 1</th><th>נקודה 2</th><th>נקודה 3</th><th>גבול (חלקיקים/מ״ק)</th></tr></thead><tbody>
            {[['0.3', '≥0.3 µm'], ['0.5', '≥0.5 µm']].map(([s, l]) => <tr key={s}><td className="ltr"><b>{l}</b></td>{[0, 1, 2].map(p => <td key={p}><input className="f" inputMode="numeric" value={d[`p${s}_${p}`] || ''} onChange={e => set(`p${s}_${p}`, e.target.value)} /></td>)}<td>{L[s] === null ? 'N/A' : L[s].toLocaleString('en-US')}</td></tr>)}
          </tbody></table>
          <div className="ff-res">תוצאה ({d.Grade === 'A' ? 'Grade A' : 'ISO 5'}): <Result ok={E.partOk} /> <span className="muted">· ≥5.0 µm: N/A</span></div>
        </>}
      </Section>

      <Section n="5" title="בדיקה כללית"><CheckList items={GENERAL} data={d} set={set} prefix="g" /></Section>
      <Section n="6" title="בדיקת עשן – בדיקה ויזואלית"><CheckList items={SMOKE0901} data={d} set={set} prefix="s" /></Section>
      <Section n="7" title="בדיקות רשות">
        <div className="ff-grid"><F label="טמפרטורה" unit="°C" inputMode="decimal" value={d.Temp} onChange={v => set('Temp', v)} /><F label="רעש" unit="dB" value={d.Noise} onChange={v => set('Noise', v)} /><F label="תאורה" unit="Lux" value={d.Lux} onChange={v => set('Lux', v)} /></div>
      </Section>
      <ConclusionSection n="8" d={d} set={set} suggested={E.overall} word="המכשיר" />
    </>
  );
}
