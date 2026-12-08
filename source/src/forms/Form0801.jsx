// טופס 08-01 — חדר נקי / חופה למינרית / מכונת מילוי (same sections as the paper form, version 2.0)
import { Section, F, Choice, Result, DetailsSection, ConclusionSection, Photo, AnnexTable, CheckList, ISO_LIMITS, GRADE_LIMITS, samplePoints, avg, fmt } from './common.jsx';

export const KEEP0801 = ['RoomType', 'IsoClass', 'Grade', 'AlIso', 'AlGrade', 'State', 'RW', 'RL', 'RH', 'AW', 'AL', 'AH', 'pf0Sku', 'pf0Dim', 'pf0Qty', 'pf1Sku', 'pf1Dim', 'pf1Qty', 'hf0Sku', 'hf0Dim', 'hf0Qty', 'hf1Sku', 'hf1Dim', 'hf1Qty', 'Instrument', 'SampleL', 'FilterCount', 'FilterAl', 'RecReq', 'Drawing', 'DrawingFinal'];
const num = v => (String(v ?? '').trim() === '' || isNaN(+v) ? null : +v);

// Space names in the report
export const hasAl0801 = d => !!(num(d.AW) && num(d.AL)) && (d.RoomType || 'חדר נקי') === 'חדר נקי';
export const roomWord = d => (d.RoomType === 'חופה למינרית' ? 'חופה למינרית' : d.RoomType === 'מכונת מילוי' ? 'מכונת מילוי' : 'חדר נקי');
// Airlock class: GMP – same grade as the room it leads to (Annex 1, 4.12); ISO – one class lower unless set
export const alClass = d => (d.Grade ? d.AlGrade || d.Grade : d.AlIso || (d.IsoClass ? String(Math.min(9, +d.IsoClass + 1)) : ''));
export const classLabel = (d, al) => (d.Grade ? `Grade ${al ? alClass(d) : d.Grade}` : (al ? alClass(d) : d.IsoClass) ? `ISO ${al ? alClass(d) : d.IsoClass}` : '');
const limitsOf = (d, cls) => {
  if (d.Grade) { const g = GRADE_LIMITS[cls]; return g ? (d.State === 'OPERATIONAL' ? g.op : g.rest) : null; }
  if (ISO_LIMITS[cls]) return ISO_LIMITS[cls];
  return cls === '9' ? { '0.5': 35200000, '5.0': 293000 } : null;
};
export function limits0801(d, al = false) { const L = limitsOf(d, al ? alClass(d) : d.Grade || d.IsoClass); return L && !d.Grade && (al ? alClass(d) : d.IsoClass) === '5' ? { ...L, '0.3': 10200 } : L; }
// Company practice: Grades and ISO 6–9 → 0.5 and 5 µm; ISO 5 → 0.3 and 0.5 µm. Returns the second size (the first is always 0.5).
export const size2 = (d, al = false) => (!d.Grade && (al ? alClass(d) : d.IsoClass) === '5' ? '0.3' : '5.0');
const key2 = sz => (sz === '0.3' ? '03' : '50');
export const smokeItems = d => (hasAl0801(d)
  ? ['דלת החדר הנקי – המבואה (פתח הדלת)', 'דלת המבואה – המסדרון (פתח הדלת)', 'מתחת למסנני ה-HEPA בחדר הנקי', 'גרילי היניקה התחתונים']
  : [`פתח הכניסה ל${roomWord(d) === 'חדר נקי' ? 'חדר הנקי' : roomWord(d)}`, 'מתחת למסנני ה-HEPA', 'גרילי היניקה התחתונים']);
export const recReq = d => num(d.RecReq) ?? (d.Grade ? 20 : 15);
// Pressure pairs: [from, to, minimum Pa (0 = positive only), value]
export function pressPairs(d) {
  const w = roomWord(d) === 'חדר נקי' ? 'חדר נקי' : roomWord(d);
  if (!hasAl0801(d)) return [[w, 'מסדרון', 10, d.envRPa]];
  const same = alClass(d) === (d.Grade || d.IsoClass);
  return [[w, 'מבואה', same ? 0 : 10, d.envRPa], ['מבואה', 'מסדרון', 10, d.envAPa]];
}

export function evaluate0801(d) {
  const area = num(d.RW) && num(d.RL) ? +d.RW * +d.RL : null;
  const vol = area && num(d.RH) ? area * +d.RH : null;
  const al = hasAl0801(d);
  const aArea = al ? +d.AW * +d.AL : null;
  const aVol = aArea && num(d.AH) ? aArea * +d.AH : null;
  const NL = samplePoints(area), aNL = al ? samplePoints(aArea) : null;
  const rows = Math.min(40, NL || 1), aRows = al ? Math.min(40, aNL || 1) : 0;
  const max = (k, n) => { const v = Array.from({ length: n }, (_, i) => num(d[`${k}_${i}`])).filter(x => x !== null); return v.length ? Math.max(...v) : null; };
  const s2 = size2(d), as2 = size2(d, true);
  const m05 = max('pc05', rows), m50 = max('pc' + key2(s2), rows), a05 = max('pa05', aRows), a50 = max('pa' + key2(as2), aRows);
  const L = limits0801(d), AL = al ? limits0801(d, true) : null;
  const ok = (m, lim) => (m === null || lim === null || lim === undefined ? null : m <= lim);
  const both = (x, y) => ([x, y].some(v => v !== null) ? [x, y].filter(v => v !== null).every(Boolean) : null);
  const r05 = L ? ok(m05, L['0.5']) : null, r50 = L ? ok(m50, L[s2]) : null;
  const partOk = both(r05, r50);
  const alOk = AL ? both(ok(a05, AL['0.5']), ok(a50, AL[as2])) : null;
  const fc = Math.min(80, Math.max(0, +d.FilterCount || 0));
  const pens = Array.from({ length: fc }, (_, i) => num(d[`fp${i}`])).filter(x => x !== null);
  const penOk = pens.length ? pens.every(p => p <= 0.01) : null;
  const pairs = pressPairs(d).map(([, , min, v]) => (num(v) === null ? null : min ? +v >= min : +v > 0));
  const pressOk = pairs.some(x => x !== null) ? pairs.filter(x => x !== null).every(Boolean) : null;
  const sm = smokeItems(d).map((_, i) => d['sm' + i]).filter(Boolean);
  const smokeOk = sm.length ? !sm.includes('לא תקין') : null;
  const recOk = num(d.RecMin) === null ? null : +d.RecMin < recReq(d);
  const parts = [partOk, alOk, penOk, pressOk, smokeOk, recOk].filter(x => x !== null);
  return { area, vol, al, aArea, aVol, NL, aNL, rows, aRows, s2, as2, m05, m50, a05, a50, L, AL, r05, r50, alOk, fc, penOk, pressOk, smokeOk, recOk, overall: parts.length ? parts.every(Boolean) : null };
}

const lim = v => (v === null || v === undefined ? 'N/A' : v.toLocaleString('en-US'));

function Counts({ d, set, k, n, title, sz = '5.0' }) {
  const k2 = key2(sz);
  return (
    <table className="t ff-t" style={{ marginBottom: 8 }}><thead><tr><th>{title}</th><th>≥0.5 µm</th><th>≥{sz} µm</th><th>הערה</th></tr></thead><tbody>
      {Array.from({ length: n }, (_, i) => <tr key={i}><td><b>{i + 1}</b></td><td><input className="f" inputMode="numeric" value={d[`${k}05_${i}`] || ''} onChange={e => set(`${k}05_${i}`, e.target.value)} /></td><td><input className="f" inputMode="numeric" value={d[`${k}${k2}_${i}`] || ''} onChange={e => set(`${k}${k2}_${i}`, e.target.value)} /></td><td><input className="f" value={d[`${k}n_${i}`] || ''} onChange={e => set(`${k}n_${i}`, e.target.value)} /></td></tr>)}
    </tbody></table>
  );
}

export default function Form0801({ d, set }) {
  const E = evaluate0801(d);
  const word = d.RoomType === 'חופה למינרית' ? 'החופה' : d.RoomType === 'מכונת מילוי' ? 'המכונה' : 'החדר';
  const pairs = pressPairs(d);
  return (
    <>
      <Section n="" title="סוג"><Choice options={['חדר נקי', 'חופה למינרית', 'מכונת מילוי']} value={d.RoomType || 'חדר נקי'} onChange={v => set('RoomType', v || 'חדר נקי')} /></Section>
      <DetailsSection d={d} set={set} title="פרטי הלקוח והחדר" fields={[['Client', 'שם הלקוח / החברה'], ['Address', 'כתובת'], ['City', 'עיר'], ['Dept', 'מחלקה'], ['Contact', 'שם האחראי'], ['Phone', 'טלפון'], ['Email', 'דואר אלקטרוני'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Room', 'חדר'], ['UnitNo', 'מס"ד']]} />

      <Section n="2" title="הגדרת החדר">
        <div className="ff-grid">
          <div className="ff-f"><span>רמת ניקיון – ISO CLASS</span><Choice small options={[['5', 'ISO 5'], ['6', 'ISO 6'], ['7', 'ISO 7'], ['8', 'ISO 8']]} value={d.IsoClass} onChange={v => set('IsoClass', v)} /></div>
          <div className="ff-f"><span>דרגה לפי EU GMP ANNEX 1</span><Choice small options={['A', 'B', 'C', 'D'].map(g => [g, 'Grade ' + g])} value={d.Grade} onChange={v => set('Grade', v)} /></div>
          <div className="ff-f"><span>הבדיקה בוצעה במצב</span><Choice small options={['AS BUILT', 'AT REST', 'OPERATIONAL']} value={d.State} onChange={v => set('State', v)} /></div>
          <F label="נוכחים בבדיקה" value={d.Present} onChange={v => set('Present', v)} />
        </div>
        {E.al && <div className="ff-f" style={{ marginTop: 8 }}><span>רמת ניקיון תא המעבר (המבואה)</span>
          {d.Grade ? <Choice small options={['A', 'B', 'C', 'D'].map(g => [g, 'Grade ' + g])} value={alClass(d)} onChange={v => set('AlGrade', v)} />
            : <Choice small options={['5', '6', '7', '8', '9'].map(c => [c, 'ISO ' + c])} value={alClass(d)} onChange={v => set('AlIso', v)} />}
        </div>}
      </Section>

      <Section n="3" title="מידות החדר ותא המעבר" note="השטח והנפח מחושבים לבד · בלי תא מעבר – להשאיר ריק">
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

      <Section n="4" title="מסננים ופתחי אוויר">
        {[['hf', 'מסננים אבסולוטיים (HEPA)', 'HEPA H14'], ['pf', 'ראשוניים / משניים / גרילי יניקה', 'גריל יניקה תחתון']].map(([k, l, ph]) => (
          <table key={k} className="t ff-t" style={{ marginBottom: 8 }}><thead><tr><th>{l}</th><th>סוג / מק״ט</th><th>מידות (מ״מ)</th><th>כמות</th><th>הערה</th></tr></thead><tbody>
            {[0, 1].map(i => <tr key={i}><td>{i ? 'תא מעבר' : 'חדר'}</td>{['Sku', 'Dim', 'Qty', 'Note'].map(f => <td key={f}><input className="f" placeholder={f === 'Sku' ? ph : f === 'Dim' ? (k === 'hf' ? '610X610' : '300X600') : ''} inputMode={f === 'Qty' ? 'numeric' : undefined} value={d[`${k}${i}${f}`] || ''} onChange={e => set(`${k}${i}${f}`, e.target.value)} /></td>)}</tr>)}
          </tbody></table>
        ))}
      </Section>

      <Section n="5" title="תנאי סביבה">
        <table className="t ff-t"><thead><tr><th></th><th>הפרש לחצים (Pa)</th><th>תאורה (Lux)</th><th>טמפרטורה (°C)</th><th>לחות (RH%)</th><th>רעש (dB)</th></tr></thead><tbody>
          {[['R', 'חדר'], ...(E.al ? [['A', 'תא מעבר (AL)']] : [])].map(([k, l], i) => <tr key={k}><td><b>{l}</b><div className="muted" style={{ fontSize: 12 }}>{pairs[i] ? `לחץ ${pairs[i][0]} ביחס ל${pairs[i][1]}` : ''}</div></td>{['Pa', 'Lux', 'T', 'RH', 'dB'].map(f => <td key={f}><input className="f" inputMode="decimal" value={d[`env${k}${f}`] || ''} onChange={e => set(`env${k}${f}`, e.target.value)} /></td>)}</tr>)}
        </tbody></table>
        {E.pressOk !== null && <div className="ff-res">הפרשי לחצים: <Result ok={E.pressOk} /> <span className="muted">({pairs.map(p => (p[2] ? `לפחות ${p[2]} Pa` : 'חיובי')).join(' · ')})</span></div>}
        <div className="ff-li" style={{ marginTop: 8 }}><span className="ff-lbl">בדיקת כיווני עשן + צילומי וידאו</span><Choice small options={['בוצע', 'לא בוצע']} value={d.Smoke} onChange={v => set('Smoke', v)} /><input className="f" placeholder="הערה" value={d.SmokeN || ''} onChange={e => set('SmokeN', e.target.value)} /></div>
        {d.Smoke === 'בוצע' && <CheckList items={smokeItems(d)} data={d} set={set} prefix="sm" />}
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <F label="זמן התאוששות (דקות)" inputMode="decimal" value={d.RecMin} onChange={v => set('RecMin', v)} />
          <F label="דרישה – פחות מ (דקות)" inputMode="decimal" value={d.RecReq ?? ''} placeholder={String(recReq(d))} onChange={v => set('RecReq', v)} />
          <div className="ff-f"><span>התאוששות</span><Result ok={E.recOk} /></div>
        </div>
      </Section>

      <Section n="7" title="מספר נקודות דגימה מינימלי" note="ISO 14644-1:2015 · Table A.1">
        <div className="ff-res">שטח החדר: <b>{fmt(E.area)}</b> m² · נקודות נדרשות: <b style={{ fontSize: 22 }}>{E.NL ?? '—'}</b>{E.al && <> · תא מעבר: <b>{fmt(E.aArea)}</b> m² · נקודות: <b style={{ fontSize: 22 }}>{E.aNL ?? '—'}</b></>} <span className="muted">(מחושב לבד מהמידות בסעיף 3)</span></div>
      </Section>

      <Section n="8" title="ספירת חלקיקים" note="חלקיקים למ״ק · לפי ISO 14644-1">
        <div className="ff-grid" style={{ marginBottom: 10 }}>
          <F label="מכשיר מדידה (מס׳ סידורי)" value={d.Instrument} onChange={v => set('Instrument', v)} />
          <F label="נפח דגימה לנקודה (ליטר)" inputMode="decimal" value={d.SampleL} onChange={v => set('SampleL', v)} />
        </div>
        <Counts d={d} set={set} k="pc" n={E.rows} title={roomWord(d)} sz={E.s2} />
        {E.al && <Counts d={d} set={set} k="pa" n={E.aRows} title="תא מעבר" sz={E.as2} />}
      </Section>

      <Section n="9" title="סיכום מול דרישות הסיווג" note={d.Grade ? `Grade ${d.Grade} · ${d.State === 'OPERATIONAL' ? 'בפעולה' : 'מנוחה'}` : d.IsoClass ? `ISO ${d.IsoClass}` : 'יש לבחור דרגה או ISO בסעיף 2'}>
        <table className="t ff-t ref"><thead><tr><th></th><th>≥0.5 µm</th><th>≥{E.s2} µm</th></tr></thead><tbody>
          <tr><td><b>ערך מרבי שנמדד</b></td><td>{E.m05?.toLocaleString('en-US') ?? '—'}</td><td>{E.m50?.toLocaleString('en-US') ?? '—'}</td></tr>
          <tr><td><b>גבול הדרגה / המחלקה</b></td><td>{E.L ? lim(E.L['0.5']) : '—'}</td><td>{E.L ? lim(E.L[E.s2]) : '—'}</td></tr>
          <tr><td><b>תוצאה</b></td><td><Result ok={E.r05} /></td><td><Result ok={E.r50} /></td></tr>
        </tbody></table>
        {E.al && <div className="ff-res">תא מעבר ({classLabel(d, true)}): מרבי {E.a05?.toLocaleString('en-US') ?? '—'} / {E.a50?.toLocaleString('en-US') ?? '—'} · <Result ok={E.alOk} /></div>}
      </Section>

      <Section n="10" title="גבולות חלקיקים לפי EU GMP ANNEX 1 (לעיון)" note="Table 1 · חלקיקים למ״ק"><AnnexTable /></Section>

      <Section n="11" title="מיפוי מהירות הזרימה וחדירות המסננים" note="חדירות מותרת עד 0.01%">
        <div className="ff-grid" style={{ marginBottom: 10 }}>
          <F label="מספר מסננים (סה״כ)" inputMode="numeric" value={d.FilterCount} onChange={v => set('FilterCount', v)} />
          {E.al && <F label="מתוכם בתא המעבר (האחרונים)" inputMode="numeric" value={d.FilterAl} onChange={v => set('FilterAl', v)} />}
        </div>
        {E.fc > 0 && <table className="t ff-t"><thead><tr><th>מסנן</th>{[1, 2, 3, 4].map(i => <th key={i}>{i}</th>)}<th>ממוצע (m/s)</th><th>חדירות %</th></tr></thead><tbody>
          {Array.from({ length: E.fc }, (_, i) => <tr key={i}><td><b>F{i + 1}</b></td>{[0, 1, 2, 3].map(p => <td key={p}><input className="f v" inputMode="decimal" value={d[`fv${i}_${p}`] || ''} onChange={e => set(`fv${i}_${p}`, e.target.value)} /></td>)}<td><b>{fmt(avg([0, 1, 2, 3].map(p => d[`fv${i}_${p}`])))}</b></td><td><input className="f" inputMode="decimal" value={d[`fp${i}`] || ''} onChange={e => set(`fp${i}`, e.target.value)} /></td></tr>)}
        </tbody></table>}
        {E.fc > 0 && <div className="ff-res">חדירות המסננים: <Result ok={E.penOk} /></div>}
        <label className="ff-f" style={{ marginTop: 10 }}><span>הערות</span><textarea className="f" rows={2} value={d.FilterNotes || ''} onChange={e => set('FilterNotes', e.target.value)} /></label>
      </Section>

      <Section n="12" title="שרטוט החדר ונקודות הדגימה" note="מקרא: מסנן אבסולוטי F1, F2… · נקודת דגימה 1, 2… · דלת">
        <Photo label="צילום של הסקיצה מהשטח (המשרד משרטט ממנה שרטוט מסודר)" value={d.Drawing} onChange={v => set('Drawing', v)} />
        <div style={{ marginTop: 10 }}><Photo label="שרטוט מסודר לדוח (משרד) – נכנס לעמוד 'מיפוי החדר'" value={d.DrawingFinal} onChange={v => set('DrawingFinal', v)} max={2400} png camera={false} /></div>
      </Section>

      <ConclusionSection n="6" d={d} set={set} suggested={E.overall} word={word} />
    </>
  );
}
