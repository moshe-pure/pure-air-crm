// Shared building blocks for tablet field forms.
import { useEffect, useRef } from 'react';

export const avg = arr => { const v = arr.filter(x => String(x ?? '').trim() !== '' && !isNaN(Number(x))).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export const fmt = (n, d = 2) => (n === null || n === undefined || isNaN(n) ? '—' : Number(n).toFixed(d));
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
export function CheckList({ items, data, set, prefix }) {
  const allOk = items.every((_, i) => data[`${prefix}${i}`] === 'תקין');
  return (
    <div className="ff-list">
      <div className="noprint"><button type="button" className={'btn ' + (allOk ? 'g' : 'w')} style={{ minHeight: 44 }} onClick={() => items.forEach((_, i) => set(`${prefix}${i}`, allOk ? '' : 'תקין'))}>{allOk ? '✓ הכל תקין' : 'סמן הכל תקין'}</button></div>
      {items.map((it, i) => (
        <div className="ff-li" key={it}>
          <span className="ff-lbl">{it}</span>
          <OkBad value={data[`${prefix}${i}`]} onChange={v => set(`${prefix}${i}`, v)} />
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
export function DetailsSection({ d, set, unitWord = 'המכשיר', numLabel = "מס' המכשיר" }) {
  const fields = [['Client', 'שם הלקוח / החברה', '40%'], ['Address', 'כתובת', '35%'], ['City', 'עיר', '20%'], ['Dept', 'מחלקה'], ['Contact', 'שם האחראי'], ['Phone', 'טלפון'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Room', 'חדר'], ['UnitNo', numLabel], ['ClientNo', "מס' של הלקוח"], ['Model', 'דגם'], ['Maker', 'תוצרת']];
  return (
    <Section n="1" title={`פרטי הלקוח ו${unitWord}`}>
      <div className="ff-grid">{fields.map(([k, l]) => <F key={k} label={l} value={d[k]} onChange={v => set(k, v)} />)}</div>
    </Section>
  );
}

// Last section — conclusion, dates, notes, signatures
export function ConclusionSection({ n, d, set, suggested, word = 'המכשיר' }) {
  return (
    <Section n={n} title="מסקנה">
      {suggested !== null && <div className={'banner'} style={suggested ? { background: 'var(--g2)', color: 'var(--g)' } : { background: 'var(--r2)', color: 'var(--r)' }}>לפי התוצאות שהוזנו: {suggested ? `${word} עומד בדרישות` : `${word} אינו עומד בדרישות`}</div>}
      <Choice options={[['שמיש', `${word} שמיש`], ['אינו שמיש', `${word} אינו שמיש`]]} value={d.Conclusion} onChange={v => { set('Conclusion', v); set('ConcManual', true); }} />
      <div className="ff-grid" style={{ marginTop: 10 }}>
        <F label="תאריך הבדיקה" type="date" value={d.TestDate} onChange={v => { set('TestDate', v); set('ValidUntil', addYear(v)); }} />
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
