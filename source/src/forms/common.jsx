// Shared building blocks for tablet field forms.
import { useEffect, useRef } from 'react';

export const avg = arr => { const v = arr.filter(x => String(x ?? '').trim() !== '' && !isNaN(Number(x))).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export const fmt = (n, d = 2) => (n === null || n === undefined || isNaN(n) ? '—' : Number(n).toFixed(d));
export const addMonths = (d, m) => { if (!d) return ''; const [y, mo, dd] = d.split('-').map(Number); const t = y * 12 + (mo - 1) + m; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; };
export const addYear = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+y + 1}-${m}-${dd}`; };

export function Section({ n, title, children, note }) {
  return (
    <section className="ff-sec">
      <div className="ff-h"><span className="ff-n">{n}</span><b>{title}</b>{note && <span className="ff-note">{note}</span>}</div>
      {children}
    </section>
  );
}

export function F({ label, value, onChange, type = 'text', w, unit, ...rest }) {
  return (
    <label className="ff-f" style={w ? { flex: `0 0 ${w}` } : null}>
      <span>{label}</span>
      <div className="row" style={{ gap: 6 }}>
        <input className="f" type={type} inputMode={type === 'number' ? 'decimal' : undefined} value={value ?? ''} onChange={e => onChange(e.target.value)} {...rest} />
        {unit && <span className="muted">{unit}</span>}
      </div>
    </label>
  );
}

export function Choice({ options, value, onChange, small }) {
  return (
    <div className="ff-choice">
      {options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <button type="button" key={v} className={(value === v ? 'on ' : '') + (small ? 'sm' : '')} onClick={() => onChange(value === v ? '' : v)}>{l}</button>; })}
    </div>
  );
}

export function OkBad({ value, onChange }) {
  return (
    <div className="ff-choice">
      <button type="button" className={value === 'תקין' ? 'on ok' : ''} onClick={() => onChange(value === 'תקין' ? '' : 'תקין')}>תקין</button>
      <button type="button" className={value === 'לא תקין' ? 'on bad' : ''} onClick={() => onChange(value === 'לא תקין' ? '' : 'לא תקין')}>לא תקין</button>
    </div>
  );
}

export function Result({ ok }) {
  if (ok === null || ok === undefined) return <span className="pill pn">ממתין למדידה</span>;
  return ok ? <span className="pill pg" style={{ fontSize: 16 }}>תקין</span> : <span className="pill pr" style={{ fontSize: 16 }}>לא תקין</span>;
}

// Rows of check items: each with תקין/לא תקין and a note
export function CheckList({ items, data, set, prefix, na = [] }) {
  const allOk = items.every((_, i) => data[`${prefix}${i}`] === 'תקין');
  return (
    <div className="ff-list">
      <div className="noprint"><button type="button" className={'btn ' + (allOk ? 'g' : 'w')} style={{ minHeight: 44 }} onClick={() => items.forEach((_, i) => set(`${prefix}${i}`, allOk ? '' : 'תקין'))}>{allOk ? '✓ הכל תקין' : 'סמן הכל תקין'}</button></div>
      {items.map((it, i) => (
        <div className="ff-li" key={it}>
          <span className="ff-lbl">{it}</span>
          <div className="row" style={{ gap: 6 }}><OkBad value={data[`${prefix}${i}`]} onChange={v => set(`${prefix}${i}`, v)} />{na.includes(i) && <div className="ff-choice"><button type="button" className={data[`${prefix}${i}`] === 'לא נדרש' ? 'on' : ''} onClick={() => set(`${prefix}${i}`, data[`${prefix}${i}`] === 'לא נדרש' ? '' : 'לא נדרש')}>לא נדרש</button></div>}</div>
          <input className="f" placeholder="הערה" value={data[`${prefix}${i}n`] || ''} onChange={e => set(`${prefix}${i}n`, e.target.value)} />
        </div>
      ))}
    </div>
  );
}

// Finger signature pad
export function Signature({ label, value, onChange }) {
  const ref = useRef(null);
  const drawing = useRef(false);
  useEffect(() => {
    const c = ref.current, ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    if (value) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = value; }
  }, []); // eslint-disable-line
  const pos = e => { const r = ref.current.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [(p.clientX - r.left) * (ref.current.width / r.width), (p.clientY - r.top) * (ref.current.height / r.height)]; };
  const start = e => { e.preventDefault(); drawing.current = true; const ctx = ref.current.getContext('2d'); ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#0f1e33'; ctx.beginPath(); ctx.moveTo(...pos(e)); };
  const move = e => { if (!drawing.current) return; e.preventDefault(); const ctx = ref.current.getContext('2d'); ctx.lineTo(...pos(e)); ctx.stroke(); };
  const end = () => { if (!drawing.current) return; drawing.current = false; onChange(ref.current.toDataURL('image/png')); };
  const clear = () => { const c = ref.current, ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); onChange(''); };
  return (
    <div className="ff-sig">
      <div className="row"><span className="lbl" style={{ margin: 0 }}>{label}</span><span className="sp" /><button type="button" className="btn sm w noprint" onClick={clear}>ניקוי</button></div>
      <canvas ref={ref} width={600} height={160} onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end} onTouchStart={start} onTouchMove={move} onTouchEnd={end} />
    </div>
  );
}

// Section 1 — client & unit details (prefilled from the client card / unit)
export function DetailsSection({ d, set, unitWord = 'המכשיר', numLabel = "מס' המכשיר", fields: custom, title, n = '1' }) {
  const fields = custom || [['Client', 'שם הלקוח / החברה', '40%'], ['Address', 'כתובת', '35%'], ['City', 'עיר', '20%'], ['Dept', 'מחלקה'], ['Contact', 'שם האחראי'], ['Phone', 'טלפון'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Room', 'חדר'], ['UnitNo', numLabel], ['ClientNo', "מס' של הלקוח"], ['Model', 'דגם'], ['Maker', 'תוצרת']];
  return (
    <Section n={n} title={title || `פרטי הלקוח ו${unitWord}`}>
      <div className="ff-grid">{fields.map(([k, l, , type]) => <F key={k} label={l} type={type || 'text'} value={d[k]} onChange={v => set(k, v)} />)}</div>
    </Section>
  );
}

// Last section — conclusion, dates, notes, signatures
export function ConclusionSection({ n, d, set, suggested, word = 'המכשיר' }) {
  return (
    <Section n={n} title="מסקנה">
      {suggested !== null && <div className={'banner'} style={suggested ? { background: 'var(--g2)', color: 'var(--g)' } : { background: 'var(--r2)', color: 'var(--r)' }}>לפי התוצאות שהוזנו: {suggested ? `${word} עומד בדרישות` : `${word} אינו עומד בדרישות`}</div>}
      <Choice options={[['שמיש', `${word} שמיש`], ['אינו שמיש', `${word} אינו שמיש`]]} value={d.Conclusion} onChange={v => { set('Conclusion', v); set('ConcManual', true); }} />
      {/[AB]/.test(d.Grade || '') && <div className="muted" style={{ marginTop: 8 }}>Grade {d.Grade} – הסמכה חוזרת לפחות אחת ל-6 חודשים (Annex 1, סעיף 4.32), התוקף לחצי שנה.</div>}
      <div className="ff-grid" style={{ marginTop: 10 }}>
        <F label="תאריך הבדיקה" type="date" value={d.TestDate} onChange={v => { set('TestDate', v); set('ValidUntil', /^[AB]$/.test(d.Grade || '') ? addMonths(v, 6) : addYear(v)); }} />
        <F label="בתוקף עד" type="date" value={d.ValidUntil} onChange={v => set('ValidUntil', v)} />
      </div>
      <label className="ff-f" style={{ marginTop: 10 }}><span>הערות / המלצות</span><textarea className="f" rows={3} value={d.Notes || ''} onChange={e => set('Notes', e.target.value)} /></label>
      <div className="ff-grid" style={{ marginTop: 10 }}>
        <div><F label="ערך את הבדיקה (שם)" value={d.TechName} onChange={v => set('TechName', v)} /><Signature label="חתימת הבודק" value={d.TechSig} onChange={v => set('TechSig', v)} /></div>
        <div><F label="שם הלקוח" value={d.ClientSignName} onChange={v => set('ClientSignName', v)} /><Signature label="חתימת הלקוח" value={d.ClientSig} onChange={v => set('ClientSig', v)} /></div>
      </div>
    </Section>
  );
}

// ISO 14644-1 Table 1 (particles/m³) and EU GMP Annex 1 (2022) Table 1
export const ISO_LIMITS = { 5: { '0.5': 3520, '5.0': null }, 6: { '0.5': 35200, '5.0': 293 }, 7: { '0.5': 352000, '5.0': 2930 }, 8: { '0.5': 3520000, '5.0': 29300 } };
// Company table (firm instruction): particles/m³, ≥0.5 µm / ≥5.0 µm; null = N/A
export const GRADE_LIMITS = {
  A: { rest: { '0.5': 3520, '5.0': 20 }, op: { '0.5': 3520, '5.0': 20 } },
  B: { rest: { '0.5': 3520, '5.0': 29 }, op: { '0.5': 352000, '5.0': 2900 } },
  C: { rest: { '0.5': 352000, '5.0': 2900 }, op: { '0.5': 3520000, '5.0': 29000 } },
  D: { rest: { '0.5': 3520000, '5.0': 29000 }, op: { '0.5': null, '5.0': null } },
};
export function AnnexTable() {
  const n = v => (v === null ? 'N/A' : v.toLocaleString('en-US'));
  return <table className="t ff-t ref"><thead><tr><th>GRADE</th><th>מנוחה ≥0.5 µm</th><th>מנוחה ≥5.0 µm</th><th>בפעולה ≥0.5 µm</th><th>בפעולה ≥5.0 µm</th></tr></thead><tbody>{Object.entries(GRADE_LIMITS).map(([g, L]) => <tr key={g}><td><b>Grade {g}</b></td><td>{n(L.rest['0.5'])}</td><td>{n(L.rest['5.0'])}</td><td>{n(L.op['0.5'])}</td><td>{n(L.op['5.0'])}</td></tr>)}</tbody></table>;
}
// ISO 14644-1:2015 Table A.1 — minimum sampling locations by area (m²)
const A1 = [[2, 1], [4, 2], [6, 3], [8, 4], [10, 5], [24, 6], [28, 7], [32, 8], [36, 9], [52, 10], [56, 11], [64, 12], [68, 13], [72, 14], [76, 15], [104, 16], [108, 17], [116, 18], [148, 19], [156, 20], [192, 21], [232, 22], [276, 23], [352, 24], [436, 25], [636, 26], [1000, 27]];
export const samplePoints = area => { if (!area || area <= 0) return null; const r = A1.find(([a]) => area <= a); return r ? r[1] : Math.ceil(27 * (area / 1000)); };

// Photo from the tablet camera, shrunk before saving
export function Photo({ label, value, onChange, max = 1400, png = false, camera = true }) {
  const pick = e => {
    const f = e.target.files?.[0]; if (!f) return;
    const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); onChange(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.72)); URL.revokeObjectURL(img.src); };
    img.src = URL.createObjectURL(f);
  };
  return (
    <div className="ff-f">
      <span>{label}</span>
      {value && <img src={value} alt="" style={{ maxWidth: '100%', border: '1px solid var(--line)', borderRadius: 10 }} />}
      <div className="row noprint" style={{ gap: 8 }}><label className="btn w" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>{value ? 'החלפת תמונה' : '📷 צילום / בחירת תמונה'}<input type="file" accept="image/*" capture={camera ? 'environment' : undefined} hidden onChange={pick} /></label>{value && <button type="button" className="btn r" onClick={() => onChange('')}>הסרה</button>}</div>
    </div>
  );
}

// Simple signature box with a name, used by non-test forms
export function SignBlock({ d, set, nameKey, sigKey, nameLabel, sigLabel, extra }) {
  return <div><F label={nameLabel} value={d[nameKey]} onChange={v => set(nameKey, v)} />{extra}<Signature label={sigLabel} value={d[sigKey]} onChange={v => set(sigKey, v)} /></div>;
}
