// טופס AC-01 — חדר בבית חולים: ספיקות, החלפות אוויר, לחצים, מהירויות, טמפ' ולחות, ספירת חלקיקים
// דרישות: נוהל AC-01 של משרד הבריאות (מהדורה שנייה) – טבלאות פרק 3, פרק 5, הטבלאות המסכמות בפרק 19,
// ותכולת דו"ח הוולידציה לפי סעיף 22.6 ד (18 סעיפים).
import { Section, F, Choice, Result, DetailsSection, ConclusionSection, Photo, samplePoints, fmt } from './common.jsx';

// p: הפרש לחצים של החדר. p2: הפרש לחצים של המבואה (כשיש מבואה).
// sign: 1 חיובי, -1 שלילי, 0 מאוזן; min/max ב-Pa (בלי ערך = "חיובי / שלילי" בלבד).
// iso: רמת ניקיון במנוחה; isoOp: רמת ניקיון במצב עבודה; rh: טווח לחות מבוקרת; temp: טמפ' תכנון קיץ / חורף.
// freq: 'annual' ולידציה שנתית, 'semi' חצי שנתית, 'pre' לפני אכלוס בלבד, null – אין דרישת ולידציה בנוהל.
// vDiff: מהירות מרבית ביציאה ממפזר [m/s] (90 FPM). zone: מהירות באזור העבודה.
const OR_V = { vDiff: 0.46, zone: { max: 0.13, at: 'בסביבת שולחן הניתוחים', src: '25 FPM' } };
export const AC_ROOMS = [
  { k: 'or', sec: '19.3', t: 'חדר ניתוח לכירורגיה גדולה / IVF / לידה ניתוחי', ach: 25, oa: 5, p: { sign: 1, min: 15, max: 25, vs: 'פרוזדור נקי' }, iso: '8', rh: [30, 60], temp: '18 / 24', freq: 'annual', hepa: true, ...OR_V },
  { k: 'orcorr', sec: '19.3', t: 'פרוזדור נקי של מכלול חדרי הניתוח', ach: null, oa: null, p: { sign: 1, min: 15, max: 25, vs: 'חללים סמוכים' }, freq: 'annual' },
  { k: 'or2', sec: '19.4', t: 'חדר ניתוח דו-תכליתי / לחולים מזוהמים (במצב הגנתי)', ach: 25, oa: 5, p: { sign: 1, min: 15, max: 25, vs: 'מבואה' }, p2: { sign: 1, min: 15, max: 25, vs: 'חלל סמוך' }, iso: '8', rh: [30, 60], temp: '18 / 24', freq: 'semi', hepa: true, ...OR_V },
  { k: 'ormid', sec: '19.6', t: 'חדר ניתוח לכירורגיה בינונית / צינטורים', ach: 20, oa: 4, p: { sign: 1, min: 5, max: 15, vs: 'חלל סמוך' }, rh: [30, 60], temp: '18 / 24', freq: 'annual', ...OR_V },
  { k: 'orsmall', sec: '19.8', t: 'חדר ניתוח לכירורגיה קטנה', ach: 15, oa: 3, p: { sign: 1, vs: 'חלל סמוך' }, rh: [30, 60], temp: '18 / 24', freq: 'pre', ...OR_V },
  { k: 'ormin', sec: '19.10', t: 'חדר ניתוח לכירורגיה זעירה', ach: 10, oa: 3, p: null, temp: '18 / 24', freq: 'pre', ...OR_V },
  { k: 'rec', sec: '19.5', t: 'חדר התאוששות – כירורגיה גדולה / IVF / לידה ניתוחי', ach: 10, oa: 2, p: { sign: 1, vs: 'חלל סמוך' }, temp: '22 / 24', freq: 'annual', hepa: true },
  { k: 'recmid', sec: '19.7', t: 'חדר התאוששות – כירורגיה בינונית / צינטורים', ach: 10, oa: 2, p: { sign: 1, vs: 'חלל סמוך' }, temp: '22 / 24', freq: 'pre' },
  { k: 'recsmall', sec: '19.9', t: 'חדר התאוששות – כירורגיה קטנה', ach: 10, oa: 2, p: { sign: 1, vs: 'חלל סמוך' }, temp: '22 / 24', freq: 'pre' },
  { k: 'icu', sec: '19.11', t: 'יחידת טיפול נמרץ (כל הסוגים, כולל פגיה)', ach: 10, oa: 2, p: { sign: 1, min: 5, max: 10, vs: 'חלל סמוך' }, temp: '22 / 24', freq: 'annual', hepa: true },
  { k: 'burn', sec: '19.12', t: 'יחידה לטיפול בכוויות', ach: 20, oa: 5, p: { sign: 1, min: 10, max: 20, vs: 'חלל סמוך' }, iso: '8', rh: [53, 57], temp: '21 / 29', freq: 'annual', hepa: true, vDiff: 0.46, zone: { max: 0.25, at: 'בסביבת החולה', src: '50 FPM' } },
  { k: 'isoinf', sec: '19.13', t: 'חדר בידוד זיהומי', ach: 15, oa: 2, p: { sign: -1, min: 5, max: 15, vs: 'מבואה' }, p2: { sign: -1, min: 5, max: 15, vs: 'פרוזדור' }, temp: '23 / 22', freq: 'annual' },
  { k: 'isoprot', sec: '19.17', t: 'חדר בידוד הגנתי', ach: 10, oa: 2, p: { sign: 1, min: 5, max: 15, vs: 'מבואה' }, p2: { sign: 1, min: 5, max: 15, vs: 'פרוזדור' }, iso: '8', temp: '23 / 24', freq: 'annual', hepa: true, zone: { max: 0.51, at: 'ביציאה מהמפזר שמעל המיטה', src: '100 FPM' } },
  { k: 'bronch', sec: '19.14', t: 'חדר ברונכוסקופיה', ach: 15, oa: 3, p: { sign: -1, min: 5, max: 15, vs: 'מבואה' }, p2: { sign: -1, min: 5, max: 15, vs: 'פרוזדור' }, temp: '23 / 22', freq: 'annual' },
  { k: 'ivflab', sec: '19.18', t: 'מעבדת IVF / PGD', ach: 60, oa: 6, p: { sign: 1, min: 15, max: 25, vs: 'חלל סמוך' }, iso: '7', rh: [40, 60], temp: '20 / 24', freq: 'annual', hepa: true, vDiff: 0.46 },
  { k: 'ivfcryo', sec: '19.18', t: 'חדר הקפאה של מעבדת IVF', ach: 60, oa: 6, p: { sign: 1, min: 10, max: 20, vs: 'חלל סמוך' }, iso: '7', rh: [40, 60], temp: '20 / 24', freq: 'annual', hepa: true },
  { k: 'pharm', sec: '19.21', t: 'חדר הכנת תרופות (כולל ציטוטוקסיקה)', ach: 40, oa: 5, p: { sign: 1, min: 15, max: 25, vs: 'מבואה' }, p2: { sign: 1, min: 10, max: 20, vs: 'חוץ המתחם' }, iso: '7', isoOp: '8', rh: [40, 60], temp: '18 / 22', freq: 'semi', hepa: true, vDiff: 0.46, zone: { max: 0.25, at: 'בפתח המנדף כשהוא כבוי', src: '50 FPM' } },
  { k: 'animal', sec: '19.19', t: 'חדר חיות', ach: 15, oa: 15, p: { sign: -1, min: 15, max: 25, vs: 'פרוזדור נקי' }, iso: '8', rh: [30, 50], temp: '21 / 23', freq: 'annual', hepa: true, vDiff: 0.46 },
  { k: 'radio', sec: '5.3.9', t: 'מעבדת רדיו-איזוטופים', ach: 10, oa: 6, p: { sign: -1, min: 10, max: 20, vs: 'חלל סמוך' }, temp: '20 / 22', freq: 'annual' },
  { k: 'autopsy', sec: '5.4', t: 'חדר נתיחת גופות', ach: 10, oa: 8, p: { sign: -1, min: 10, max: 20, vs: 'חלל סמוך' }, temp: '20 / 22', freq: 'annual', zone: { min: 0.25, max: 0.38, at: 'מעל שולחן הנתיחה', src: '50-75 FPM' } },
  { k: 'gastro', sec: '19.15', t: 'חדר גסטרוסקופיה / קולונוסקופיה', ach: 15, oa: 3, p: { sign: -1, vs: 'חלל סמוך' }, temp: '22 / 22', freq: null },
  { k: 'gastrorec', sec: '19.15', t: 'חדר התאוששות והכנה – גסטרוסקופיה / קולונוסקופיה', ach: 10, oa: 3, p: null, temp: '23 / 22', freq: null },
  { k: 'endo', sec: '19.16', t: 'חדר שטיפת אנדוסקופים', ach: 20, oa: 10, p: { sign: -1, vs: 'חלל סמוך' }, temp: '22 / 22', freq: null },
  { k: 'iod', sec: '19.2', t: 'חדר יוד', ach: 10, oa: 2, p: { sign: -1, vs: 'חלל סמוך' }, temp: '23 / 23', freq: null },
  { k: 'ward', sec: '19.1', t: 'חדר אשפוז', ach: 10, oa: 2, p: null, temp: '23 / 23', freq: null },
];
export const acRoom = d => AC_ROOMS.find(r => r.k === d.AcRoom) || null;
export const FREQ = { annual: 'שנתית', semi: 'חצי שנתית', pre: 'לפני אכלוס' };
export const freqText = R => (!R ? '' : R.freq ? `ולידציה ${FREQ[R.freq]}${R.freq === 'pre' ? ' (הנוהל אינו מחייב בדיקה שנתית)' : ''}` : 'הנוהל אינו מחייב ולידציה לחדר זה');
export const pressText = p => (!p ? 'N/A' : `${p.sign > 0 ? 'חיובי' : p.sign < 0 ? 'שלילי' : 'מאוזן'}${p.min != null ? ` ${p.min}-${p.max} Pa` : ''}`);
export const zoneText = z => (!z ? '' : z.min != null ? `${z.min}-${z.max} m/s` : `≤ ${z.max} m/s`);
export const KEEP_AC = ['AcRoom', 'RoomName', 'RW', 'RL', 'RH', 'RArea', 'DiffCount', 'DiffDim', 'RetDim', 'RetQty', 'OaMethod', 'Adjacent', 'AnteArea', 'Instrument', 'DrawingFinal'];

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
export const ISO_L = { 5: { '0.5': 3520, '5.0': null }, 6: { '0.5': 35200, '5.0': 293 }, 7: { '0.5': 352000, '5.0': 2930 }, 8: { '0.5': 3520000, '5.0': 29300 }, 9: { '0.5': 35200000, '5.0': 293000 } };
export const FT3 = 35.3147; // רגל מעוקב במטר מעוקב – הנוהל מבקש חלקיקים לרגל מעוקב
const pOk = (P, v) => (!P || v === null ? null : P.sign > 0 ? (P.min != null ? v >= P.min && v <= P.max : v > 0) : P.sign < 0 ? (P.min != null ? v <= -P.min && v >= -P.max : v < 0) : null);
// הרמה הנקייה ביותר שכל הנקודות עומדות בה (0.5 ו-5 מיקרון)
export const achievedClass = (a05, a50) => { for (const c of [5, 6, 7, 8, 9]) { const L = ISO_L[c]; if (a05.every(v => v <= L['0.5']) && (L['5.0'] === null ? true : a50.every(v => v <= L['5.0']))) return String(c); } return null; };
export const needParticles = R => !!R && (!!R.iso || !!R.freq);
export const acPoints = (R, area) => samplePoints(area) ?? 0; // לפי טבלה A.1 בתקן ISO 14644-1 (החלטת משה, 08/12/2026)

export function evaluateAC(d) {
  const R = acRoom(d);
  const area = num(d.RArea) ?? (num(d.RW) && num(d.RL) ? +d.RW * +d.RL : null);
  const vol = area && num(d.RH) ? area * +d.RH : null;
  const n = Math.min(40, Math.max(0, +d.DiffCount || 0));
  const flows = Array.from({ length: n }, (_, i) => num(d['df' + i])).filter(x => x !== null);
  const total = flows.length ? flows.reduce((a, b) => a + b, 0) : null;
  const ach = total !== null && vol ? total / vol : null;
  const oach = num(d.OaFlow) !== null && vol ? +d.OaFlow / vol : null;
  const pressOk = pOk(R?.p, num(d.Press)), press2Ok = pOk(R?.p2, num(d.Press2));
  const achOk = R?.ach && ach !== null ? ach >= R.ach : null;
  const oaOk = R?.oa && oach !== null ? oach >= R.oa : null;
  const rhv = num(d.RHum); const rhOk = R?.rh && rhv !== null ? rhv >= R.rh[0] && rhv <= R.rh[1] : null;
  const vels = Array.from({ length: n }, (_, i) => num(d['dv' + i])).filter(x => x !== null);
  const vMax = vels.length ? Math.max(...vels) : null;
  const vDiffOk = R?.vDiff && vMax !== null ? vMax <= R.vDiff : null;
  const vz = num(d.VZone); const zoneOk = R?.zone && vz !== null ? vz <= R.zone.max && (R.zone.min == null || vz >= R.zone.min) : null;
  // particles – per point, per m³
  const NP = acPoints(R, area);
  const a05 = [], a50 = [];
  for (let i = 0; i < NP; i++) { const x = num(d['pa' + i]), y = num(d['pb' + i]); if (x !== null) a05.push(x); if (y !== null) a50.push(y); }
  if (!a05.length && num(d.Pm05) !== null) a05.push(+d.Pm05); // טפסים ישנים: ריכוז מרבי בלבד
  if (!a50.length && num(d.Pm50) !== null) a50.push(+d.Pm50);
  const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const got = a05.length ? achievedClass(a05, a50) : null;
  const L = R?.iso ? ISO_L[R.iso] : null;
  const partOk = L && a05.length ? a05.every(v => v <= L['0.5']) && a50.every(v => v <= L['5.0']) : null;
  const o05 = num(d.Op05), o50 = num(d.Op50);
  const LO = R?.isoOp ? ISO_L[R.isoOp] : null;
  const opOk = LO && o05 !== null ? o05 <= LO['0.5'] && (o50 === null || o50 <= LO['5.0']) : null;
  // anteroom: a room in its own right – points by its own area (ISO 14644-1 table A.1), numbered from 1
  const anteArea = num(d.AnteArea), NA = R?.p2 ? (samplePoints(anteArea) ?? 0) : 0;
  const b05 = [], b50 = [];
  for (let i = 0; i < NA; i++) { const x = num(d['qa' + i]), y = num(d['qb' + i]); if (x !== null) b05.push(x); if (y !== null) b50.push(y); }
  const gotA = b05.length ? achievedClass(b05, b50) : null;
  const parts = [pressOk, press2Ok, achOk, oaOk, rhOk, vDiffOk, zoneOk, partOk, opOk].filter(x => x !== null);
  return { R, area, vol, n, total, ach, oach, pressOk, press2Ok, achOk, oaOk, rhOk, vMax, vDiffOk, zoneOk, NP, a05, a50, m05: mean(a05), m50: mean(a50), got, L, partOk, LO, opOk, anteArea, NA, b05, b50, gotA, overall: parts.length ? parts.every(Boolean) : null };
}

const Req = ({ R }) => {
  const L = [
    R.ach != null && `החלפות אוויר בשעה: לפחות ${R.ach} (אוויר צח: לפחות ${R.oa})`,
    `לחץ החדר ביחס ל${R.p?.vs || 'חלל סמוך'}: ${R.p ? pressText(R.p) : 'לא נקבע'}`,
    R.p2 && `לחץ המבואה ביחס ל${R.p2.vs}: ${pressText(R.p2)}`,
    `רמת ניקיון: ${R.iso ? `ISO ${R.iso} במנוחה${R.isoOp ? `, ISO ${R.isoOp} בעבודה` : ''}` : 'לתיעוד בלבד'}`,
    `טמפ' תכנון קיץ / חורף: ${R.temp}°C${R.rh ? ` · לחות מבוקרת ${R.rh[0]}-${R.rh[1]}%` : ''}`,
    R.vDiff && `מהירות ביציאה ממפזר: עד ${R.vDiff} m/s`,
    R.zone && `מהירות ${R.zone.at}: ${zoneText(R.zone)}`,
    freqText(R) + (R.k === 'pharm' ? ' · בדיקת מיקרואורגניזמים באוויר בכל חודש' : ''),
  ].filter(Boolean);
  return <ol style={{ display: "block", margin: "8px 0 0", lineHeight: 1.8, paddingInlineStart: 22, fontSize: 15 }}>{L.map((x, i) => <li key={i}>{x}</li>)}</ol>;
};

export default function FormAC({ d, set }) {
  const E = evaluateAC(d), R = E.R;
  const part = needParticles(R) || E.a05.length > 0;
  return (
    <>
      <DetailsSection d={d} set={set} title="פרטי בית החולים והחדר" fields={[['Client', 'בית החולים'], ['Address', 'כתובת'], ['City', 'עיר'], ['Dept', 'מחלקה'], ['Contact', 'איש קשר'], ['Phone', 'טלפון'], ['Email', 'דואר אלקטרוני'], ['Building', 'בניין'], ['Floor', 'קומה'], ['RoomName', 'שם / מספר החדר'], ['TestTime', 'שעת הבדיקה']]} />

      <Section n="2" title="סוג החדר לפי נוהל AC-01" note="הדרישות נטענות לבד">
        <select className="f" value={d.AcRoom || ''} onChange={e => set('AcRoom', e.target.value)}>
          <option value="">בחירת סוג חדר…</option>
          {AC_ROOMS.map(r => <option key={r.k} value={r.k}>{r.t} – סעיף {r.sec}</option>)}
        </select>
        {R && <Req R={R} />}
        <div style={{ marginTop: 10 }}><F label="החללים הסמוכים לחדר (מה יש מכל צד)" value={d.Adjacent} placeholder="פרוזדור נקי, מבואת צוות, חדר שטיפה…" onChange={v => set('Adjacent', v)} /></div>
      </Section>

      <Section n="3" title="מידות החדר" note="הנפח – מהרצפה עד התקרה האטומה">
        <div className="ff-grid" style={{ alignItems: 'end' }}>
          <F label="רוחב (מ׳)" inputMode="decimal" value={d.RW} onChange={v => set('RW', v)} />
          <F label="אורך (מ׳)" inputMode="decimal" value={d.RL} onChange={v => set('RL', v)} />
          <F label="או: שטח (מ״ר)" inputMode="decimal" value={d.RArea} onChange={v => set('RArea', v)} />
          <F label="גובה עד התקרה (מ׳)" inputMode="decimal" value={d.RH} onChange={v => set('RH', v)} />
          <div className="ff-f"><span>שטח (m²) · נפח (m³)</span><b style={{ fontSize: 18 }}>{fmt(E.area)} · {fmt(E.vol)}</b></div>
        </div>
      </Section>

      <Section n="4" title="הפרשי לחצים" note={R?.p ? `דרישה: ${pressText(R.p)} ביחס ל${R.p.vs}` : ''}>
        <div className="ff-grid">
          <F label={`החדר ביחס ל${R?.p?.vs || 'חלל סמוך'} (Pa)`} inputMode="decimal" value={d.Press} onChange={v => set('Press', v)} />
          <div className="ff-f"><span>תוצאה</span><Result ok={E.pressOk} /></div>
          {R?.p2 && <><F label={`המבואה ביחס ל${R.p2.vs} (Pa)`} inputMode="decimal" value={d.Press2} onChange={v => set('Press2', v)} /><div className="ff-f"><span>תוצאה ({pressText(R.p2)})</span><Result ok={E.press2Ok} /></div></>}
        </div>
        <div className="muted" style={{ marginTop: 4 }}>בלחץ שלילי – לרשום עם מינוס, למשל ‎-8</div>
      </Section>

      <Section n="5" title="ספיקות ומהירויות אוויר" note="ספיקה m³/h · מהירות m/s ביציאה מהמפזר">
        <div className="ff-grid" style={{ marginBottom: 10 }}>
          <F label="מספר מפזרי אספקה" inputMode="numeric" value={d.DiffCount} onChange={v => set('DiffCount', v)} />
          <F label="מידות מפזר (מ״מ)" value={d.DiffDim} placeholder="600X600" onChange={v => set('DiffDim', v)} />
          <F label="גריל אוויר חוזר / יניקה – מידות" value={d.RetDim} onChange={v => set('RetDim', v)} />
          <F label="גריל אוויר חוזר / יניקה – כמות" inputMode="numeric" value={d.RetQty} onChange={v => set('RetQty', v)} />
        </div>
        {E.n > 0 && <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
          {Array.from({ length: E.n }, (_, i) => <div key={i} className="ff-pt" style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
            <label style={{ flex: 1 }}><small>מפזר {i + 1} – ספיקה</small><input className="f" inputMode="decimal" value={d['df' + i] || ''} onChange={e => set('df' + i, e.target.value)} /></label>
            <label style={{ flex: 1 }}><small>מהירות</small><input className="f" inputMode="decimal" value={d['dv' + i] || ''} onChange={e => set('dv' + i, e.target.value)} /></label>
          </div>)}
        </div>}
        <div className="ff-res">סה״כ אספקה: <b>{fmt(E.total, 0)}</b> m³/h · החלפות אוויר: <b>{fmt(E.ach, 1)}</b> {R?.ach ? `(נדרש ≥ ${R.ach})` : ''} <Result ok={E.achOk} />
          {E.vMax !== null && <> · מהירות מרבית במפזר: <b>{fmt(E.vMax, 2)}</b> {R?.vDiff ? `(≤ ${R.vDiff})` : ''} <Result ok={E.vDiffOk} /></>}</div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <F label="ספיקת אוויר צח לחדר (m³/h)" inputMode="decimal" value={d.OaFlow} onChange={v => set('OaFlow', v)} />
          <div className="ff-f"><span>אופן הקביעה</span><Choice small options={['נמדדה ביט״א', 'לפי נתוני התכנון', 'נמדדה בתעלה']} value={d.OaMethod} onChange={v => set('OaMethod', v)} /></div>
          <div className="ff-f"><span>החלפות אוויר צח</span><b>{fmt(E.oach, 1)}</b> {R?.oa ? `(נדרש ≥ ${R.oa})` : ''} <Result ok={E.oaOk} /></div>
          <F label="ספיקת אוויר חוזר (m³/h)" inputMode="decimal" value={d.RetFlow} onChange={v => set('RetFlow', v)} />
          <F label="ספיקת יניקה אל החוץ (m³/h)" inputMode="decimal" value={d.ExhFlow} onChange={v => set('ExhFlow', v)} />
          {R?.zone && <><F label={`מהירות אוויר ${R.zone.at} (m/s)`} inputMode="decimal" value={d.VZone} onChange={v => set('VZone', v)} /><div className="ff-f"><span>תוצאה ({zoneText(R.zone)})</span><Result ok={E.zoneOk} /></div></>}
        </div>
      </Section>

      <Section n="6" title="טמפרטורה ולחות" note={R ? `תכנון קיץ/חורף ${R.temp}°C${R.rh ? ` · לחות ${R.rh[0]}-${R.rh[1]}%` : ''}` : ''}>
        <div className="ff-grid"><F label="טמפרטורה (°C)" inputMode="decimal" value={d.Temp} onChange={v => set('Temp', v)} /><F label="לחות יחסית (%)" inputMode="decimal" value={d.RHum} onChange={v => set('RHum', v)} />{R?.rh && <div className="ff-f"><span>לחות</span><Result ok={E.rhOk} /></div>}</div>
      </Section>

      {part && <Section n="7" title={`ספירת חלקיקים – ${R?.iso ? `נדרש ISO ${R.iso} במנוחה` : 'תיעוד ברמה שהחדר עומד בה'}`} note={E.NP ? `${E.NP} נקודות לפי השטח (טבלה A.1) · חלקיקים למ״ק` : 'יש למלא את מידות החדר – מספר הנקודות נקבע לפי השטח'}>
        <div className="ff-grid" style={{ marginBottom: 8 }}><F label="מונה חלקיקים (מס׳ סידורי)" value={d.Instrument} onChange={v => set('Instrument', v)} /></div>
        <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
          {Array.from({ length: E.NP }, (_, i) => <div key={i} className="ff-pt" style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
            <label style={{ flex: 1 }}><small>נקודה {i + 1} · ≥0.5</small><input className="f" inputMode="numeric" value={d['pa' + i] || ''} onChange={e => set('pa' + i, e.target.value)} /></label>
            <label style={{ flex: 1 }}><small>≥5.0</small><input className="f" inputMode="numeric" value={d['pb' + i] || ''} onChange={e => set('pb' + i, e.target.value)} /></label>
          </div>)}
        </div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <F label="בכניסת האוויר לחדר (מפזר) ≥0.5" inputMode="numeric" value={d.SupP05} onChange={v => set('SupP05', v)} />
          <F label="בכניסת האוויר לחדר ≥5.0" inputMode="numeric" value={d.SupP50} onChange={v => set('SupP50', v)} />
          <F label="בתריס האוויר החוזר ≥0.5" inputMode="numeric" value={d.RetP05} onChange={v => set('RetP05', v)} />
          <F label="בתריס האוויר החוזר ≥5.0" inputMode="numeric" value={d.RetP50} onChange={v => set('RetP50', v)} />
          {R?.isoOp && <><F label={`מצב עבודה – מרבי ≥0.5 (ISO ${R.isoOp})`} inputMode="numeric" value={d.Op05} onChange={v => set('Op05', v)} /><F label="מצב עבודה – מרבי ≥5.0" inputMode="numeric" value={d.Op50} onChange={v => set('Op50', v)} /><div className="ff-f"><span>מצב עבודה</span><Result ok={E.opOk} /></div></>}
        </div>
        {R?.p2 && <div style={{ marginTop: 12 }}>
          <div className="ff-grid" style={{ marginBottom: 8 }}><F label="שטח המבואה (מ״ר) – הנקודות לפי שטחה" inputMode="decimal" value={d.AnteArea} onChange={v => set('AnteArea', v)} /><div className="ff-f"><span>נקודות במבואה</span><b>{E.NA || '—'}</b></div><div className="ff-f"><span>המבואה עומדת ב</span><b>{E.gotA ? `ISO ${E.gotA}` : '—'}</b></div></div>
          {E.NA > 0 && <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
            {Array.from({ length: E.NA }, (_, i) => <div key={i} className="ff-pt" style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
              <label style={{ flex: 1 }}><small>מבואה – נקודה {i + 1} · ≥0.5</small><input className="f" inputMode="numeric" value={d['qa' + i] || ''} onChange={e => set('qa' + i, e.target.value)} /></label>
              <label style={{ flex: 1 }}><small>≥5.0</small><input className="f" inputMode="numeric" value={d['qb' + i] || ''} onChange={e => set('qb' + i, e.target.value)} /></label>
            </div>)}
          </div>}
        </div>}
        <div className="ff-res">ממוצע: <b>{E.m05 === null ? '—' : Math.round(E.m05).toLocaleString('en-US')}</b> / <b>{E.m50 === null ? '—' : Math.round(E.m50).toLocaleString('en-US')}</b> למ״ק ({E.m05 === null ? '—' : Math.round(E.m05 / FT3).toLocaleString('en-US')} / {E.m50 === null ? '—' : Math.round(E.m50 / FT3).toLocaleString('en-US')} לרגל מעוקב) · החדר עומד ב: <b>{E.got ? `ISO ${E.got}` : '—'}</b> {R?.iso && <Result ok={E.partOk} />}</div>
      </Section>}

      <Section n="8" title="שרטוט החדר">
        <Photo label="צילום של הסקיצה מהשטח" value={d.Drawing} onChange={v => set('Drawing', v)} />
        <div style={{ marginTop: 10 }}><Photo label="שרטוט מסודר לדוח (משרד)" value={d.DrawingFinal} onChange={v => set('DrawingFinal', v)} max={2400} png camera={false} /></div>
      </Section>

      <ConclusionSection n="9" d={d} set={set} suggested={E.overall} word="החדר" />
    </>
  );
}
