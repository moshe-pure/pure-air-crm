// טופס 11-01 — מנדף כימי / פחם פעיל / עמדת שאיבה / זרוע יניקה (same sections as the paper form, version 2.0)
import { Section, F, Choice, Result, CheckList, DetailsSection, ConclusionSection, avg, fmt } from './common.jsx';

const TYPES = ['מנדף כימי', 'מנדף פחם פעיל', 'עמדת שאיבה', 'זרוע יניקה'];
const SMOKE = ['מערבולות בחזית (5 נק׳) – 300 מ"מ', 'מערבולות בחזית (5 נק׳) – 100 מ"מ', 'זרימה נגדית במשטח העבודה', 'זרימה נגדית בדפנות המנדף', 'מערבולות במצב מסך פתוח', 'מערבולות במצב מסך עבודה', 'מערבולות כשהמסך במצב תחתון'];
const FUNC = ['התרעת זרימה נמוכה (אם קיימת)'];
const ENV = ['פתיחת דלת', 'חלון', 'מזגן'];
const FILTERS = ['קדם מסנן', 'מסנן פחם', 'מסנן HEPA'];

// Requirement per row, as written on the paper form
function reqFor(d, row) {
  const t = d.DevType || 'מנדף כימי';
  if (t === 'עמדת שאיבה' || t === 'זרוע יניקה') return d.ClientReq ? { min: +d.ClientReq, text: `לפי דרישת הלקוח · מינימום ${d.ClientReq}` } : { min: 0.25, max: 0.5, text: '0.25–0.50 · מהירות לכידה (ACGIH)' };
  if (row.startsWith('full')) return t === 'מנדף פחם פעיל' ? { min: 0.4, max: 0.6, text: 'פחם פעיל: 0.40–0.60 · NF X 15-211' } : { min: 0.5, text: 'כימי: מינימום 0.50 · ת"י 1839' };
  return d.Control === 'אוטומטי' || d.Control === 'ידני' ? { min: 0.5, text: 'מינימום 0.50 (עם בקרה אלקטרונית)' } : { min: 0.75, text: 'מינימום 0.75' };
}

export const KEEP1101 = ['DevType', 'Control', 'SpeedA', 'SpeedB', 'Hours', 'Gauge', 'GaugeUnit', 'CarbonSku', 'HepaSku', 'Restricted', 'ClientReq'];

const ARM = t => t === 'עמדת שאיבה' || t === 'זרוע יניקה';
const SMOKE_ARM = t => [`מערבולות בחדר מול פתח ${t === 'זרוע יניקה' ? 'הזרוע' : 'העמדה'} – במרחק 300 מ"מ`, `לכידת העשן בפתח ${t === 'זרוע יניקה' ? 'הזרוע' : 'העמדה'} – במרחק 100 מ"מ`, 'זרימה נגדית במשטח העבודה'];
export const smokeItems = t => (ARM(t) ? SMOKE_ARM(t) : SMOKE);
export const MAINT = [['החלפת מסנן HEPA H14', 'a'], ['חיטוי היחידה – הזרוע ותיבת הסינון', 'a'], ['ניקוי הזרוע / פתח היניקה', 'a'], ['ניקוי משטחים חיצוניים', 'a'], ['בדיקה ויזואלית לאיתור סדקים / נזקים בזרוע ובתיבת הסינון', 'c'], ['בדיקת חיזוק החיבורים והמפרקים', 'c'], ['בדיקת תקע החשמל', 'c'], ['בדיקת כבל החשמל', 'c'], ['בדיקה ויזואלית של קדם המסנן', 'c'], ['בדיקת תפקוד המפוח וזרימת האוויר', 'c']];
const GEN = { 'זרוע יניקה': ['מערכת הסינון', 'מערכת השירות', 'מצב מובילי הפליטה', 'מערכת זרוע היניקה'], 'עמדת שאיבה': ['מערכת הסינון', 'מערכת השירות', 'מצב מובילי הפליטה', 'מערכת עמדת השאיבה'], 'מנדף פחם פעיל': ['מצב כללי של המנדף', 'מערכת הסינון (מסנני פחם פעיל)', 'מונה שעות ומערכת התרעה', 'מערכות השירות'] };
const GEN_DEFAULT = ['מצב כללי של המנדף', 'מערכות השירות', 'מצב מובילי הפליטה', 'מערכת הבקרה וההתרעה'];
export const genItems = t => GEN[t] || GEN_DEFAULT;

// Same rule as the company report: for each point, the average of high and low must meet the requirement
export function evaluate1101(d) {
  const t = d.DevType || 'מנדף כימי';
  const rows = [['fullH', 'מפתח מלא / פתח העבודה – גבוה'], ['fullL', 'מפתח מלא / פתח העבודה – נמוך'], ...(t === 'מנדף כימי' ? [['c30H', 'מפתח 30 ס"מ – גבוה'], ['c30L', 'מפתח 30 ס"מ – נמוך']] : [])];
  const pairOk = (h, l) => {
    const r = reqFor(d, h); if (r.min === null) return null;
    const means = [0, 1, 2, 3, 4].map(i => avg([d[`${h}${i}`], d[`${l}${i}`]])).filter(x => x !== null);
    if (!means.length) return null;
    return means.every(m => m >= r.min && (r.max ? m <= r.max : true));
  };
  const armOk = () => { const r = reqFor(d, 'fullH'); const h = avg([0, 1, 2, 3, 4].map(i => d['fullH' + i])), l = avg([0, 1, 2, 3, 4].map(i => d['fullL' + i])); const m = avg([h, l]); return m === null ? null : m >= r.min && (r.max ? m <= r.max : true); };
  const pairs = { full: ARM(t) ? armOk() : pairOk('fullH', 'fullL'), c30: t === 'מנדף כימי' ? pairOk('c30H', 'c30L') : null };
  const res = rows.map(([k, l]) => ({ k, l, a: avg([0, 1, 2, 3, 4].map(i => d[`${k}${i}`])), r: reqFor(d, k), ok: k.startsWith('full') ? pairs.full : pairs.c30 }));
  const checks = [...genItems(t).map((_, i) => d['g' + i]), ...smokeItems(t).map((_, i) => d['s' + i]), ...(ARM(t) ? MAINT.map((_, i) => d['m' + i]) : []), ...FUNC.map((_, i) => d['f' + i]), ...ENV.map((_, i) => d['e' + i])].filter(Boolean);
  const hepaOk = String(d.HepaPen ?? '').trim() === '' ? null : +d.HepaPen <= 0.01;
  const parts = [pairs.full, pairs.c30, hepaOk].filter(x => x !== null);
  const overall = parts.length ? parts.every(Boolean) && !checks.includes('לא תקין') : null;
  return { t, res, hepaOk, overall };
}

export default function Form1101({ d, set }) {
  const E = evaluate1101(d);
  return (
    <>
      <Section n="" title="סוג המכשיר"><Choice options={TYPES} value={d.DevType || 'מנדף כימי'} onChange={v => set('DevType', v || 'מנדף כימי')} /></Section>
      <DetailsSection d={d} set={set} unitWord="המכשיר" numLabel="מס' המנדף" />

      <Section n="2" title="נתוני המכשיר">
        <div className="ff-f"><span>בקרה אלקטרונית</span><Choice options={['אוטומטי', 'ידני', 'אין בקרה']} value={d.Control} onChange={v => set('Control', v)} /></div>
        <div className="ff-grid" style={{ marginTop: 10 }}>
          <div className="ff-f"><span>ווסת מהירות</span><div className="row" style={{ gap: 6 }}><input className="f" inputMode="decimal" value={d.SpeedA || ''} onChange={e => set('SpeedA', e.target.value)} /><span>מתוך</span><input className="f" inputMode="decimal" value={d.SpeedB || ''} onChange={e => set('SpeedB', e.target.value)} /></div></div>
          <F label="מונה שעות" value={d.Hours} onChange={v => set('Hours', v)} />
          <F label="שעון לחץ" value={d.Gauge} onChange={v => set('Gauge', v)} />
          <div className="ff-f"><span>היקף</span><Choice small options={['PA', 'INCH', 'MM']} value={d.GaugeUnit} onChange={v => set('GaugeUnit', v)} /></div>
          <F label="פילטר פחם פעיל (מק״ט)" value={d.CarbonSku} onChange={v => set('CarbonSku', v)} />
          <F label="מסנן HEPA (מק״ט)" value={d.HepaSku} onChange={v => set('HepaSku', v)} />
          <div className="ff-f"><span>חדירות HEPA (%) · עד 0.01%</span><div className="row" style={{ gap: 8 }}><input className="f" inputMode="decimal" value={d.HepaPen || ''} onChange={e => set('HepaPen', e.target.value)} /><Result ok={E.hepaOk} /></div></div>
          <F label="מפתח מוגבל" unit='ס"מ' value={d.Restricted} onChange={v => set('Restricted', v)} />
        </div>
      </Section>

      <Section n="" title="בדיקה כללית" note="נדרש לדוח"><CheckList items={genItems(E.t)} data={d} set={set} prefix="g" na={ARM(E.t) ? [1, 2] : []} /></Section>
      {ARM(E.t) && <Section n="" title="בדיקות ופעולות תחזוקה ביחידה" note="מה שלא סומן ייכתב בדוח N/A">
        <div className="ff-list">{MAINT.map(([m, k], i) => <div className="ff-li" key={m}><span className="ff-lbl">{m}</span><Choice small options={k === 'a' ? ['בוצע', 'לא בוצע'] : ['תקין', 'לא תקין']} value={d['m' + i]} onChange={v => set('m' + i, v)} /><span /></div>)}</div>
      </Section>}

      <Section n="3" title="מהירות אוויר בפתח (m/s)" note='מנדף כימי: ת"י 1839 · פחם פעיל: NF X 15-211'>
        {(E.t === 'עמדת שאיבה' || E.t === 'זרוע יניקה') && <div style={{ marginBottom: 10 }}><F label="דרישת הלקוח – מינימום (m/s)" value={d.ClientReq} onChange={v => set('ClientReq', v)} /></div>}
        {(E.t === 'עמדת שאיבה' || E.t === 'זרוע יניקה') && <div className="banner" style={{ marginBottom: 10 }}>בזרוע / עמדה: נקודה 1 = מרכז הפתח. אפשר למלא נקודה אחת בלבד.</div>}
        <div className="ff-hood">
          <svg viewBox="0 0 160 100" width="160" height="100"><rect x="4" y="4" width="152" height="92" fill="none" stroke="#0f1e33" strokeWidth="2" />{[[22, 22, 1], [138, 22, 2], [80, 50, 3], [22, 78, 4], [138, 78, 5]].map(([x, y, n]) => <g key={n}><circle cx={x} cy={y} r="10" fill="#fff" stroke="#0b5cab" strokeWidth="2" /><text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0b5cab">{n}</text></g>)}</svg>
          <div className="muted" style={{ fontSize: 13 }}>פתח המנדף – מבט מהחזית. מדידה ב־5 נקודות: ארבע פינות הפתח והמרכז. בחריגה מהדרישה – מדידה מלאה ב־15 נקודות.</div>
        </div>
        <table className="t ff-t"><thead><tr><th>מצב הבדיקה</th>{[1, 2, 3, 4, 5].map(i => <th key={i}>{i}</th>)}<th>ממוצע</th><th>דרישה (בכל נקודה: ממוצע גבוה ונמוך)</th><th>תוצאה</th></tr></thead><tbody>
          {E.res.map(r => <tr key={r.k}><td><b>{r.l}</b></td>{[0, 1, 2, 3, 4].map(i => <td key={i}><input className="f v" inputMode="decimal" value={d[`${r.k}${i}`] || ''} onChange={e => set(`${r.k}${i}`, e.target.value)} /></td>)}<td><b>{fmt(r.a)}</b></td><td style={{ fontSize: 13 }}>{r.r.text}</td><td><Result ok={r.ok} /></td></tr>)}
        </tbody></table>
      </Section>

      <Section n="4" title="בדיקת עשן ותפקוד">
        <CheckList items={smokeItems(E.t)} data={d} set={set} prefix="s" />
        <div className="lbl" style={{ marginTop: 8 }}>בדיקת תפקוד</div>
        <CheckList items={FUNC} data={d} set={set} prefix="f" />
      </Section>

      <Section n="5" title="סביבת המכשיר – גורמים משפיעים"><CheckList items={ENV} data={d} set={set} prefix="e" /></Section>

      <Section n="6" title="מסננים – החלפת מסננים">
        <div className="ff-list">{FILTERS.map((f, i) => <div className="ff-li" key={f}><span className="ff-lbl">{f}</span><Choice small options={['כן', 'לא', 'מומלץ', 'יש צורך']} value={d['fl' + i]} onChange={v => set('fl' + i, v)} /></div>)}</div>
      </Section>

      <ConclusionSection n="7" d={d} set={set} suggested={E.overall} word="המכשיר" />
    </>
  );
}
