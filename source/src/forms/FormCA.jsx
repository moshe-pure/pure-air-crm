// טופס אוויר דחוס — ISO 8573-1:2010 (חלקיקים, לחות – נקודת טל בלחץ, שמן)
import { Section, F, Choice, Result, DetailsSection, ConclusionSection } from './common.jsx';

// ISO 8573-1:2010 limits — Table 1 (particles per m³ by size range), Table 2 (pressure dew point), Table 4 (total oil)
export const P_CLASS = { 1: [20000, 400, 10], 2: [400000, 6000, 100], 3: [null, 90000, 1000], 4: [null, null, 10000], 5: [null, null, 100000] };
export const W_CLASS = { 1: -70, 2: -40, 3: -20, 4: 3, 5: 7, 6: 10 };
export const O_CLASS = { 1: 0.01, 2: 0.1, 3: 1, 4: 5 };
export const KEEP_CA = ['SysType', 'Compressor', 'WorkPress', 'ClsP', 'ClsW', 'ClsO', 'Points', 'InstP', 'InstW', 'InstO', ...Array.from({ length: 10 }, (_, i) => ['loc' + i, 'pr' + i]).flat()];
const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
export const caPoints = d => Math.min(10, Math.max(1, +d.Points || 2));
export const caClass = d => `[${d.ClsP || '-'}:${d.ClsW || '-'}:${d.ClsO || '-'}]`;

export function evaluateCA(d) {
  const n = caPoints(d), PL = P_CLASS[d.ClsP], WL = W_CLASS[d.ClsW], OL = O_CLASS[d.ClsO];
  const pts = Array.from({ length: n }, (_, i) => {
    const p = [num(d[`a${i}`]), num(d[`b${i}`]), num(d[`c${i}`])];
    const pOk = PL && p.some(x => x !== null) ? p.every((x, k) => x === null || PL[k] === null || x <= PL[k]) : null;
    const w = num(d['dp' + i]); const wOk = WL !== undefined && w !== null ? w <= WL : null;
    const oa = num(d['oa' + i]), ov = num(d['ov' + i]); const o = oa !== null || ov !== null ? (oa || 0) + (ov || 0) : null;
    const oOk = OL !== undefined && o !== null ? o <= OL : null;
    return { pOk, wOk, oOk, o };
  });
  const all = pts.flatMap(p => [p.pOk, p.wOk, p.oOk]).filter(x => x !== null);
  return { n, PL, WL, OL, pts, overall: all.length ? all.every(Boolean) : null };
}

const lim = v => (v === null || v === undefined ? 'N/A' : v.toLocaleString('en-US'));

export default function FormCA({ d, set }) {
  const E = evaluateCA(d);
  return (
    <>
      <DetailsSection d={d} set={set} unitWord="המערכת" numLabel="מס' מערכת" fields={[['Client', 'שם הלקוח / החברה'], ['Address', 'כתובת'], ['City', 'עיר'], ['Contact', 'איש קשר'], ['Phone', 'טלפון'], ['Email', 'דואר אלקטרוני'], ['Building', 'בניין'], ['UnitNo', "מס' מערכת"]]} />
      <Section n="2" title="נתוני המערכת ודרגת הניקיון הנדרשת" note="ISO 8573-1:2010 · [חלקיקים : לחות : שמן]">
        <div className="ff-grid">
          <div className="ff-f"><span>סוג המערכת</span><Choice small options={['אוויר דחוס', 'חנקן']} value={d.SysType || 'אוויר דחוס'} onChange={v => set('SysType', v || 'אוויר דחוס')} /></div>
          <div className="ff-f"><span>סוג המדחס</span><Choice small options={['מדחס ללא שמן', 'מדחס משומן']} value={d.Compressor} onChange={v => set('Compressor', v)} /></div>
          <F label="לחץ עבודה (bar)" inputMode="decimal" value={d.WorkPress} onChange={v => set('WorkPress', v)} />
        </div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <div className="ff-f"><span>חלקיקים – דרגה</span><Choice small options={['1', '2', '3', '4', '5']} value={d.ClsP} onChange={v => set('ClsP', v)} /></div>
          <div className="ff-f"><span>לחות – דרגה</span><Choice small options={['1', '2', '3', '4', '5', '6']} value={d.ClsW} onChange={v => set('ClsW', v)} /></div>
          <div className="ff-f"><span>שמן – דרגה</span><Choice small options={['1', '2', '3', '4']} value={d.ClsO} onChange={v => set('ClsO', v)} /></div>
        </div>
        <div className="ff-res">דרגה נדרשת: <b className="ltr">ISO 8573-1:2010 {caClass(d)}</b>{E.PL && <> · חלקיקים: {lim(E.PL[0])} / {lim(E.PL[1])} / {lim(E.PL[2])}</>}{E.WL !== undefined && <> · נקודת טל ≤ {E.WL}°C</>}{E.OL !== undefined && <> · שמן ≤ {E.OL} מ״ג/מ״ק</>}</div>
      </Section>
      <Section n="3" title="נקודות דגימה ותוצאות" note="חלקיקים למ״ק · נקודת טל בלחץ °C · שמן מ״ג/מ״ק">
        <div className="ff-grid" style={{ marginBottom: 10 }}><F label="מספר נקודות דגימה" inputMode="numeric" value={d.Points ?? ''} placeholder="2" onChange={v => set('Points', v)} /></div>
        {Array.from({ length: E.n }, (_, i) => { const p = E.pts[i]; return (
          <div key={i} className="card" style={{ marginBottom: 10, padding: 10 }}>
            <b>נקודה {i + 1}</b>
            <div className="ff-grid" style={{ marginTop: 6 }}>
              <F label="מיקום" value={d['loc' + i]} onChange={v => set('loc' + i, v)} />
              <F label="לחץ בנקודה (bar)" inputMode="decimal" value={d['pr' + i]} onChange={v => set('pr' + i, v)} />
              {(d.ClsP === '1' || d.ClsP === '2') && <F label="חלקיקים 0.1–0.5 µm" inputMode="numeric" value={d['a' + i]} onChange={v => set('a' + i, v)} />}
              <F label="חלקיקים 0.5–1.0 µm" inputMode="numeric" value={d['b' + i]} onChange={v => set('b' + i, v)} />
              <F label="חלקיקים 1.0–5.0 µm" inputMode="numeric" value={d['c' + i]} onChange={v => set('c' + i, v)} />
              <F label="נקודת טל בלחץ (°C)" inputMode="decimal" value={d['dp' + i]} onChange={v => set('dp' + i, v)} />
              <F label="שמן – תרסיס ונוזל" inputMode="decimal" value={d['oa' + i]} onChange={v => set('oa' + i, v)} />
              <F label="שמן – אדים" inputMode="decimal" value={d['ov' + i]} onChange={v => set('ov' + i, v)} />
            </div>
            <div className="ff-res">חלקיקים <Result ok={p.pOk} /> · לחות <Result ok={p.wOk} /> · שמן <Result ok={p.oOk} /></div>
          </div>); })}
      </Section>
      <Section n="4" title="מכשירי בדיקה (מס׳ סידורי)">
        <div className="ff-grid"><F label="מונה חלקיקים" value={d.InstP} onChange={v => set('InstP', v)} /><F label="מד נקודת טל" value={d.InstW} onChange={v => set('InstW', v)} /><F label="ערכת מדידת שמן" value={d.InstO} onChange={v => set('InstO', v)} /></div>
      </Section>
      <ConclusionSection n="5" d={d} set={set} suggested={E.overall} word="האוויר" />
    </>
  );
}
