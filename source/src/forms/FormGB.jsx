// טופס תא כפפות / איזולטור סגור — ISO 14644-7 או EU GMP Annex 1 (Grade A)
import { Section, F, Choice, Result, CheckList, DetailsSection, ConclusionSection, GRADE_LIMITS, avg, fmt } from './common.jsx';

export const GENERAL_GB = ['מצב כללי של התא והחלונות', 'כפפות – בדיקה חזותית', 'דלתות תא המעבר ונעילה הדדית', 'מערכת ההתרעה'];
export const SMOKE_GB = ['זרימה אחידה כלפי מטה באזור העבודה', 'ללא מערבולות ואזורים מתים ליד פתחי הכפפות', 'זרימה תקינה בתא המעבר'];
export const KEEP_GB = ['Std', 'Grade', 'WorkW', 'WorkD', 'Gloves', 'PressReq', 'LeakReq', 'BreachReq', 'Model', 'Maker'];
const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
export const gbReq = d => ({ press: num(d.PressReq) ?? 30, leak: num(d.LeakReq) ?? 0.0025, breach: num(d.BreachReq) ?? 0.7 });
export const gloves = d => Math.min(12, Math.max(1, +d.Gloves || 4));

export function evaluateGB(d) {
  const annex = d.Std === 'ANNEX', R = gbReq(d), n = gloves(d);
  const sv = Array.from({ length: 6 }, (_, i) => num(d['sv' + i]));
  const a = avg(sv); const vOk = annex && a !== null ? a >= 0.36 && a <= 0.54 : null;
  const hepa = ['HepaSupPen', 'HepaExhPen'].map(k => (num(d[k]) === null ? null : +d[k] <= 0.01));
  const pOk = num(d.Press) === null ? null : +d.Press >= R.press;
  const lOk = num(d.Leak) === null ? null : +d.Leak < R.leak;
  const bv = annex ? [] : Array.from({ length: n }, (_, i) => num(d['bv' + i])).filter(x => x !== null);
  const bOk = bv.length ? bv.every(x => x >= R.breach) : null;
  let partOk = null;
  if (annex) { const A = GRADE_LIMITS.A, v = []; [['pr', A.rest], ['po', A.op]].forEach(([k, L]) => ['05', '50'].forEach(sz => { const x = num(d[k + sz]); if (x !== null) v.push(x <= L[sz === '05' ? '0.5' : '5.0']); })); partOk = v.length ? v.every(Boolean) : null; }
  else { const v = [[num(d.p05), 3520], [num(d.p03), 10200]].filter(([x]) => x !== null); partOk = v.length ? v.every(([x, l]) => x <= l) : null; }
  const checks = [...GENERAL_GB.map((_, i) => d['g' + i]), ...Array.from({ length: n }, (_, i) => d['gl' + i]), ...SMOKE_GB.map((_, i) => d['s' + i])].filter(Boolean);
  const parts = [vOk, ...hepa, pOk, lOk, bOk, partOk].filter(x => x !== null);
  return { annex, R, n, a, vOk, hepa, pOk, lOk, bOk, partOk, overall: parts.length ? parts.every(Boolean) && !checks.includes('לא תקין') : null };
}

export default function FormGB({ d, set }) {
  const E = evaluateGB(d);
  return (
    <>
      <DetailsSection d={d} set={set} unitWord="התא" numLabel="מס' סידורי" />
      <Section n="2" title="תקן ונתוני התא">
        <div className="ff-f"><span>הבדיקה לפי</span><Choice options={[['ISO', 'ISO 14644-7 · ISO 5'], ['ANNEX', 'EU GMP Annex 1 · Grade A']]} value={d.Std || 'ISO'} onChange={v => { set('Std', v || 'ISO'); set('Grade', v === 'ANNEX' ? 'A' : ''); }} /></div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <F label="אזור העבודה – רוחב (מ׳)" inputMode="decimal" value={d.WorkW} onChange={v => set('WorkW', v)} />
          <F label="אזור העבודה – עומק (מ׳)" inputMode="decimal" value={d.WorkD} onChange={v => set('WorkD', v)} />
          <F label="מספר פתחי כפפות" inputMode="numeric" value={d.Gloves ?? ''} placeholder="4" onChange={v => set('Gloves', v)} />
        </div>
      </Section>
      <Section n="3" title="בדיקה כללית"><CheckList items={GENERAL_GB} data={d} set={set} prefix="g" /></Section>
      <Section n="4" title="מהירות זרימה כלפי מטה (m/s)" note={E.annex ? 'דרישה: ממוצע 0.36–0.54 (Annex 1, 4.30)' : 'לתיעוד והשוואה למפרט היצרן'}>
        <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
          {Array.from({ length: 6 }, (_, i) => <label key={i} className="ff-pt"><small>{i + 1}</small><input className="f v" inputMode="decimal" value={d['sv' + i] || ''} onChange={e => set('sv' + i, e.target.value)} /></label>)}
        </div>
        <div className="ff-res">ממוצע: <b>{fmt(E.a)}</b> m/s {E.annex && <Result ok={E.vOk} />}</div>
      </Section>
      <Section n="5" title="חדירות מסנני HEPA (%)" note="עד 0.01%">
        <div className="ff-grid">{[['HepaSupPen', 'אספקה'], ['HepaExhPen', 'פליטה']].map(([k, l], i) => <div key={k} className="ff-f"><span>{l}</span><div className="row" style={{ gap: 8 }}><input className="f" inputMode="decimal" value={d[k] || ''} onChange={e => set(k, e.target.value)} /><Result ok={E.hepa[i]} /></div></div>)}</div>
      </Section>
      <Section n="6" title="הפרש לחץ ואטימות התא" note="ISO 14644-7 · לפי מפרט היצרן">
        <div className="ff-grid">
          <F label="דרישה – הפרש לחץ מינימלי (Pa)" inputMode="decimal" value={d.PressReq ?? ''} placeholder="30" onChange={v => set('PressReq', v)} />
          <F label="הפרש לחץ שנמדד (Pa)" inputMode="decimal" value={d.Press} onChange={v => set('Press', v)} />
          <div className="ff-f"><span>לחץ</span><Result ok={E.pOk} /></div>
          <F label="דרישה – שיעור דליפה בשעה, פחות מ" inputMode="decimal" value={d.LeakReq ?? ''} placeholder="0.0025" onChange={v => set('LeakReq', v)} />
          <F label="שיעור דליפה שנמדד (לשעה)" inputMode="decimal" value={d.Leak} onChange={v => set('Leak', v)} />
          <div className="ff-f"><span>אטימות</span><Result ok={E.lOk} /></div>
        </div>
      </Section>
      <Section n="7" title="בדיקת אטימות הכפפות"><CheckList items={Array.from({ length: E.n }, (_, i) => `כפפה ${i + 1}`)} data={d} set={set} prefix="gl" /></Section>
      {!E.annex && <Section n="8" title="בדיקת פריצה בפתח כפפה (m/s)" note={`דרישה: לפחות ${E.R.breach}`}>
        <div className="ff-grid" style={{ marginBottom: 8 }}><F label="דרישה (m/s)" inputMode="decimal" value={d.BreachReq ?? ''} placeholder="0.7" onChange={v => set('BreachReq', v)} /></div>
        <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>{Array.from({ length: E.n }, (_, i) => <label key={i} className="ff-pt"><small>פתח {i + 1}</small><input className="f" inputMode="decimal" value={d['bv' + i] || ''} onChange={e => set('bv' + i, e.target.value)} /></label>)}</div>
        <div className="ff-res">פריצה: <Result ok={E.bOk} /></div>
      </Section>}
      <Section n="9" title="בדיקת עשן – כיווני זרימה"><CheckList items={SMOKE_GB} data={d} set={set} prefix="s" /></Section>
      <Section n="10" title="ספירת חלקיקים" note={E.annex ? 'Grade A · 0.5 ו-5 מיקרון' : 'ISO 5 · 0.3 ו-0.5 מיקרון'}>
        {E.annex ? <table className="t ff-t"><thead><tr><th></th><th>≥0.5 µm (מרבי)</th><th>≥5.0 µm (מרבי)</th><th>גבול</th></tr></thead><tbody>
          {[['pr', 'מנוחה'], ['po', 'עבודה']].map(([k, l]) => <tr key={k}><td><b>{l}</b></td>{['05', '50'].map(sz => <td key={sz}><input className="f" inputMode="numeric" value={d[k + sz] || ''} onChange={e => set(k + sz, e.target.value)} /></td>)}<td>3,520 / 20</td></tr>)}
        </tbody></table>
          : <div className="ff-grid"><F label="ריכוז מרבי ≥0.5 µm" inputMode="numeric" value={d.p05} onChange={v => set('p05', v)} /><F label="ריכוז מרבי ≥0.3 µm" inputMode="numeric" value={d.p03} onChange={v => set('p03', v)} /><F label="מספר נקודות" inputMode="numeric" value={d.pN} placeholder="1" onChange={v => set('pN', v)} /></div>}
        <div className="ff-res">תוצאה: <Result ok={E.partOk} /></div>
      </Section>
      <ConclusionSection n="11" d={d} set={set} suggested={E.overall} word="התא" />
    </>
  );
}
