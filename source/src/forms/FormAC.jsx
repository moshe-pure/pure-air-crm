// טופס AC-01 — חדר בבית חולים (ספיקות אוויר, החלפות אוויר, הפרשי לחצים, רמת ניקיון)
// Room requirements: Ministry of Health procedure AC-01, chapter 19 (room tables)
import { Section, F, Choice, Result, DetailsSection, ConclusionSection, Photo, samplePoints, fmt } from './common.jsx';

// [key, section, title, total ACH, outdoor ACH, pressure {sign:+1/-1/0, min, max, vs}, ISO class at rest]
export const AC_ROOMS = [
  ['or', '19.3', 'חדר ניתוח לכירורגיה גדולה / IVF / לידה ניתוחי', 25, 5, { sign: 1, min: 15, max: 25, vs: 'מסדרון' }, '8'],
  ['or2', '19.4', 'חדר ניתוח דו-תכליתי / הגנתי / לחולים מזוהמים', 25, 5, { sign: 1, min: 15, max: 25, vs: 'מבואה' }, '8'],
  ['ormid', '19.6', 'חדר ניתוח לכירורגיה בינונית / צינטורים', 20, 4, { sign: 1, min: 5, max: 15, vs: 'חלל סמוך' }, null],
  ['orsmall', '19.8', 'חדר ניתוח לכירורגיה קטנה', 15, 3, { sign: 1, vs: 'חלל סמוך' }, null],
  ['ormin', '19.10', 'חדר ניתוח לכירורגיה זעירה', 10, 3, null, null],
  ['rec', '19.5', 'חדר התאוששות – כירורגיה גדולה / IVF / לידה ניתוחי', 10, 2, { sign: 1, vs: 'חלל סמוך' }, null],
  ['recmid', '19.7', 'חדר התאוששות – כירורגיה בינונית / צינטורים', 10, 2, { sign: 1, vs: 'חלל סמוך' }, null],
  ['icu', '19.11', 'יחידת טיפול נמרץ', 10, 2, { sign: 1, min: 5, max: 10, vs: 'חלל סמוך' }, null],
  ['burn', '19.12', 'יחידה לטיפול בכוויות', 20, 5, { sign: 1, min: 10, max: 20, vs: 'חלל סמוך' }, '8'],
  ['isoinf', '19.13', 'חדר בידוד זיהומי', 15, 2, { sign: -1, min: 5, max: 15, vs: 'מבואה' }, null],
  ['isoprot', '19.17', 'חדר בידוד הגנתי', 10, 2, { sign: 1, min: 5, max: 15, vs: 'חלל סמוך' }, '8'],
  ['bronch', '19.14', 'חדר ברונכוסקופיה', 15, 3, { sign: -1, min: 5, max: 15, vs: 'מבואה' }, null],
  ['gastro', '19.15', 'חדר גסטרוסקופיה / קולונוסקופיה', 15, 3, { sign: -1, vs: 'חלל סמוך' }, null],
  ['endo', '19.16', 'חדר שטיפת אנדוסקופים', 20, 10, { sign: -1, vs: 'חלל סמוך' }, null],
  ['ivflab', '19.18', 'מעבדת IVF / PGD', 60, 6, { sign: 1, min: 15, max: 25, vs: 'חלל סמוך' }, '7'],
  ['pharm', '19.21', 'חדר הכנת תרופות', 40, 5, { sign: 1, min: 15, max: 25, vs: 'חלל סמוך' }, '7'],
  ['iod', '19.2', 'חדר יוד', 10, 2, { sign: -1, vs: 'חלל סמוך' }, null],
  ['ward', '19.1', 'חדר אשפוז', 10, 2, null, null],
];
export const acRoom = d => AC_ROOMS.find(r => r[0] === d.AcRoom) || null;
export const pressText = p => (!p ? 'N/A' : `${p.sign > 0 ? 'חיובי' : p.sign < 0 ? 'שלילי' : 'מאוזן'}${p.min != null ? ` ${p.min}-${p.max} Pa` : ''}`);
export const KEEP_AC = ['AcRoom', 'RoomName', 'RW', 'RL', 'RH', 'RArea', 'DiffCount', 'DiffDim', 'RetDim', 'RetQty', 'OaMethod', 'Instrument', 'DrawingFinal'];

const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);
const ISO_L = { 7: { '0.5': 352000, '5.0': 2930 }, 8: { '0.5': 3520000, '5.0': 29300 } };

export function evaluateAC(d) {
  const R = acRoom(d);
  const area = num(d.RArea) ?? (num(d.RW) && num(d.RL) ? +d.RW * +d.RL : null);
  const vol = area && num(d.RH) ? area * +d.RH : null;
  const n = Math.min(40, Math.max(0, +d.DiffCount || 0));
  const flows = Array.from({ length: n }, (_, i) => num(d['df' + i])).filter(x => x !== null);
  const total = flows.length ? flows.reduce((a, b) => a + b, 0) : null;
  const ach = total !== null && vol ? total / vol : null;
  const oach = num(d.OaFlow) !== null && vol ? +d.OaFlow / vol : null;
  const P = R?.[5], pv = num(d.Press);
  const pressOk = !P || pv === null ? null : P.sign > 0 ? (P.min != null ? pv >= P.min && pv <= P.max : pv > 0) : P.sign < 0 ? (P.min != null ? pv <= -P.min && pv >= -P.max : pv < 0) : null;
  const achOk = R && ach !== null ? ach >= R[3] : null;
  const oaOk = R && oach !== null ? oach >= R[4] : null;
  const L = R?.[6] ? ISO_L[R[6]] : null;
  const m05 = num(d.Pm05), m50 = num(d.Pm50);
  const partOk = L && (m05 !== null || m50 !== null) ? (m05 === null || m05 <= L['0.5']) && (m50 === null || m50 <= L['5.0']) : null;
  const parts = [pressOk, achOk, oaOk, partOk].filter(x => x !== null);
  return { R, area, vol, n, total, ach, oach, pressOk, achOk, oaOk, L, NL: samplePoints(area), partOk, overall: parts.length ? parts.every(Boolean) : null };
}

export default function FormAC({ d, set }) {
  const E = evaluateAC(d), R = E.R;
  return (
    <>
      <DetailsSection d={d} set={set} title="פרטי בית החולים והחדר" fields={[['Client', 'בית החולים'], ['Address', 'כתובת'], ['City', 'עיר'], ['Dept', 'מחלקה'], ['Contact', 'איש קשר'], ['Phone', 'טלפון'], ['Email', 'דואר אלקטרוני'], ['Building', 'בניין'], ['Floor', 'קומה'], ['RoomName', 'שם / מספר החדר']]} />

      <Section n="2" title="סוג החדר לפי נוהל AC-01" note="הדרישות נטענות לבד">
        <select className="f" value={d.AcRoom || ''} onChange={e => set('AcRoom', e.target.value)}>
          <option value="">בחירת סוג חדר…</option>
          {AC_ROOMS.map(r => <option key={r[0]} value={r[0]}>{r[2]} – סעיף {r[1]}</option>)}
        </select>
        {R && <div className="ff-res" style={{ marginTop: 8 }}>החלפות אוויר כלליות ≥ <b>{R[3]}</b> · אוויר צח ≥ <b>{R[4]}</b> · לחץ: <b>{pressText(R[5])}</b>{R[5]?.vs ? ` ביחס ל${R[5].vs}` : ''} · רמת ניקיון: <b>{R[6] ? `ISO ${R[6]} (מנוחה)` : 'לא נדרשת'}</b></div>}
      </Section>

      <Section n="3" title="מידות החדר" note="השטח והנפח מחושבים לבד">
        <div className="ff-grid" style={{ alignItems: 'end' }}>
          <F label="רוחב (מ׳)" inputMode="decimal" value={d.RW} onChange={v => set('RW', v)} />
          <F label="אורך (מ׳)" inputMode="decimal" value={d.RL} onChange={v => set('RL', v)} />
          <F label="או: שטח (מ״ר)" inputMode="decimal" value={d.RArea} onChange={v => set('RArea', v)} />
          <F label="גובה (מ׳)" inputMode="decimal" value={d.RH} onChange={v => set('RH', v)} />
          <div className="ff-f"><span>שטח (m²) · נפח (m³)</span><b style={{ fontSize: 18 }}>{fmt(E.area)} · {fmt(E.vol)}</b></div>
        </div>
      </Section>

      <Section n="4" title="הפרש לחצים" note={R?.[5] ? `דרישה: ${pressText(R[5])} ביחס ל${R[5].vs}` : ''}>
        <div className="ff-grid">
          <F label={`הפרש לחצים (Pa) – ביחס ל${R?.[5]?.vs || 'חלל סמוך'}`} inputMode="decimal" value={d.Press} onChange={v => set('Press', v)} />
          <div className="ff-f"><span>תוצאה</span><Result ok={E.pressOk} /></div>
        </div>
        <div className="muted" style={{ marginTop: 4 }}>בלחץ שלילי – לרשום עם מינוס, למשל ‎-8</div>
      </Section>

      <Section n="5" title="ספיקות אוויר אספקה" note="m³/h בכל מפזר">
        <div className="ff-grid" style={{ marginBottom: 10 }}>
          <F label="מספר מפזרי אספקה" inputMode="numeric" value={d.DiffCount} onChange={v => set('DiffCount', v)} />
          <F label="מידות מפזר (מ״מ)" value={d.DiffDim} placeholder="600X600" onChange={v => set('DiffDim', v)} />
          <F label="גריל אוויר חוזר – מידות" value={d.RetDim} onChange={v => set('RetDim', v)} />
          <F label="גריל אוויר חוזר – כמות" inputMode="numeric" value={d.RetQty} onChange={v => set('RetQty', v)} />
        </div>
        {E.n > 0 && <div className="ff-pts" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
          {Array.from({ length: E.n }, (_, i) => <label key={i} className="ff-pt"><small>מפזר {i + 1}</small><input className="f" inputMode="decimal" value={d['df' + i] || ''} onChange={e => set('df' + i, e.target.value)} /></label>)}
        </div>}
        <div className="ff-res">סה״כ: <b>{fmt(E.total, 0)}</b> m³/h · החלפות אוויר: <b>{fmt(E.ach, 1)}</b> {R ? `(נדרש ≥ ${R[3]})` : ''} <Result ok={E.achOk} /></div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <F label="ספיקת אוויר צח לחדר (m³/h)" inputMode="decimal" value={d.OaFlow} onChange={v => set('OaFlow', v)} />
          <div className="ff-f"><span>אופן הקביעה</span><Choice small options={['נמדדה ביט״א', 'לפי נתוני התכנון', 'נמדדה בתעלה']} value={d.OaMethod} onChange={v => set('OaMethod', v)} /></div>
          <div className="ff-f"><span>החלפות אוויר צח</span><b>{fmt(E.oach, 1)}</b> {R ? `(נדרש ≥ ${R[4]})` : ''} <Result ok={E.oaOk} /></div>
        </div>
      </Section>

      <Section n="6" title="טמפרטורה ולחות">
        <div className="ff-grid"><F label="טמפרטורה (°C)" inputMode="decimal" value={d.Temp} onChange={v => set('Temp', v)} /><F label="לחות יחסית (%)" inputMode="decimal" value={d.RHum} onChange={v => set('RHum', v)} /></div>
      </Section>

      {R?.[6] && <Section n="7" title={`רמת ניקיון – ISO ${R[6]} (מנוחה)`} note={`נקודות דגימה לפי שטח: ${E.NL ?? '—'} · גדלים 0.5 ו-5 מיקרון`}>
        <div className="ff-grid">
          <F label="מכשיר (מס׳ סידורי)" value={d.Instrument} onChange={v => set('Instrument', v)} />
          <F label="ריכוז מרבי ≥0.5 µm" inputMode="numeric" value={d.Pm05} onChange={v => set('Pm05', v)} />
          <F label="ריכוז מרבי ≥5.0 µm" inputMode="numeric" value={d.Pm50} onChange={v => set('Pm50', v)} />
          <div className="ff-f"><span>תוצאה (גבול {E.L['0.5'].toLocaleString('en-US')} / {E.L['5.0'].toLocaleString('en-US')})</span><Result ok={E.partOk} /></div>
        </div>
      </Section>}

      <Section n="8" title="שרטוט החדר">
        <Photo label="צילום של הסקיצה מהשטח" value={d.Drawing} onChange={v => set('Drawing', v)} />
        <div style={{ marginTop: 10 }}><Photo label="שרטוט מסודר לדוח (משרד)" value={d.DrawingFinal} onChange={v => set('DrawingFinal', v)} max={2400} png camera={false} /></div>
      </Section>

      <ConclusionSection n="9" d={d} set={set} suggested={E.overall} word="החדר" />
    </>
  );
}
