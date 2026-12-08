import { ask, tell, askText } from '../lib/dialog.jsx';
import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { STENCILS, totals, ils, QUOTE_STATUSES } from '../lib/stencils.js';
import { CATALOG, CHAPTERS, buildProjectLines, roomQty } from '../lib/catalog.js';
import { hyp } from '../lib/api.js';
import { today, statusCls } from '../lib/util.js';

export function getCatalog(db) {
  const ov = Object.fromEntries(db.catalog.map(c => [c.sku, c]));
  return CATALOG.map(c => (ov[c.sku] ? { ...c, cost: +ov[c.sku].cost, price: +ov[c.sku].price, title: ov[c.sku].title || c.title } : c));
}
export function getStencils(db) {
  const ov = Object.fromEntries(db.catalog.map(c => [c.sku, c]));
  return STENCILS.map(s => (ov[s.sku] ? { ...s, price: +ov[s.sku].price } : s));
}

const NOTES = {
  service: ['המחירים אינם כוללים מע״מ.', 'תוקף ההצעה: 30 יום.', 'הבדיקות התקופתיות מבוצעות אחת לשנה.', 'הדוחות יימסרו לאחר ביצוע הבדיקות.', 'תנאי תשלום: לפי הסכם.'],
  project: ['המחירים אינם כוללים מע״מ.', 'תוקף ההצעה: 30 יום.', 'הכמויות מחושבות לפי ממדי החדר ויעודכנו לפי מדידה בשטח.', 'בסיום ההקמה יבוצעו בדיקות והסמכה לפי ISO 14644-1 ו-ISO 14644-3.', 'תנאי תשלום: לפי אבני דרך שיסוכמו.'],
};
const ACTIVE_STEPS = ['טיוטה', 'נשלחה', 'אושרה', 'הזמנה התקבלה', 'בביצוע', 'הושלמה', 'חשבונית הופקה'];

export default function QuoteEditor({ id, type, clientId }) {
  const { db, add, update, remove, toast } = useStore();
  const existing = id ? db.quotes.find(q => q.id === id) : null;
  const [q, setQ] = useState(() => existing ? { Lines: [], Notes: [], ...existing } : {
    Kind: type, ClientId: clientId || '', Title: type === 'project' ? 'הקמת חדר נקי' : 'בדיקות תקופתיות', QuoteDate: today(), Status: 'טיוטה',
    ContactName: (db.contacts.find(x => x.ClientId === clientId && x.IsPrimary) || db.contacts.find(x => x.ClientId === clientId) || {}).Title || '', Site: '', Discount: 0, Lines: [], Notes: NOTES[type],
    Room: { L: 6, W: 4, H: 2.8, iso: 'ISO 7', ffu: 4, lights: 4, wall: 'gypsum' },
  });
  const [busy, setBusy] = useState('');
  const isProject = q.Kind === 'project';
  const cat = useMemo(() => getCatalog(db), [db]);
  const sten = useMemo(() => getStencils(db), [db]);
  const T = totals(q.Lines, q.Discount);
  const client = db.clients.find(c => c.id === q.ClientId);
  const set = patch => setQ(p => ({ ...p, ...patch }));
  const setLine = (i, patch) => set({ Lines: q.Lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const delLine = i => set({ Lines: q.Lines.filter((_, j) => j !== i) });
  const setRoom = patch => set({ Room: { ...q.Room, ...patch } });
  const R = q.Room || {};
  const Q = roomQty(R);

  if (id && !existing) return <div className="card empty">ההצעה לא נמצאה</div>;

  const save = async (extra = {}) => {
    const data = { ...q, ...extra, Amount: totals(q.Lines, q.Discount).net };
    delete data.id;
    if (!data.ClientId) { await tell('יש לבחור לקוח'); return null; }
    if (existing) { await update('quotes', existing.id, data); setQ(p => ({ ...p, ...extra })); return existing.id; }
    const n = await add('quotes', data);
    location.hash = '#/quotes/' + n.id;
    return n.id;
  };

  const hypPayload = () => ({
    customer: { name: client?.Title || '', crn: client?.Crn || '', email: client?.Email || '', address: [client?.Address, client?.City].filter(Boolean).join(', ') },
    title: q.Title, po: q.PoNumber || '', quoteNumber: q.Number || '',
    lines: T.rows.map(l => ({ sku: l.sku || '', details: l.title + (l.serial ? ` – מס׳ סידורי ${l.serial}` : ''), qty: +l.qty || 0, price: l.unitPrice })),
    net: T.net,
  });

  const saveToHyp = async () => {
    if (!client) { await tell('יש לבחור לקוח'); return; }
    setBusy('quote');
    try {
      const r = await hyp('quote', hypPayload());
      if (!r.ok) throw new Error(r.error || 'שגיאה');
      await save({ HypQuote: r.doc_number, Number: r.doc_number, HypQuotePdf: r.pdf_link || '' });
      toast(`ההצעה נשמרה ב־Hyp · מספר ${r.doc_number}`);
    } catch (e) { await tell('השמירה ב־Hyp נכשלה: ' + e.message); }
    setBusy('');
  };

  const issueInvoice = async () => {
    if (!client?.Email) { await tell('חסר אימייל לחשבוניות בכרטיס הלקוח'); return; }
    if (!(await ask(`להפיק חשבונית מס ב־Hyp ללקוח ${client.Title}\nסה״כ ${ils(T.gross)} כולל מע״מ\nהחשבונית תישלח ל־${client.Email}.\nלא ניתן לבטל חשבונית — רק להפיק חשבונית זיכוי. להמשיך?`))) return;
    setBusy('invoice');
    try {
      const r = await hyp('invoice', hypPayload());
      if (!r.ok) throw new Error(r.error || 'שגיאה');
      await save({ HypInvoice: r.doc_number, HypInvoicePdf: r.pdf_link || '', Status: 'חשבונית הופקה' });
      set({ Status: 'חשבונית הופקה' });
      toast(`חשבונית ${r.doc_number} הופקה ונשלחה ללקוח`);
    } catch (e) { await tell('הפקת החשבונית נכשלה: ' + e.message); }
    setBusy('');
  };

  const fillFromRoom = async () => {
    if (q.Lines.length && !(await ask('לבנות מחדש את כל השורות לפי נתוני החדר? שינויים ידניים בשורות יימחקו.'))) return;
    set({ Lines: buildProjectLines(R, cat, R.wall) });
  };

  const stepIdx = ACTIVE_STEPS.indexOf(q.Status);
  const canInvoice = ['הזמנה התקבלה', 'בביצוע', 'הושלמה'].includes(q.Status) && !q.HypInvoice;

  return (
    <>
      <div className="top">
        <h1>{isProject ? 'הצעת מחיר לפרויקט הקמה' : 'הצעת מחיר לבדיקות'} {q.Number ? <span className="ltr">· {q.Number}</span> : <span className="pill pn">טיוטה ללא מספר</span>}</h1>
        <span className="sp" />
        <button className="btn" onClick={async () => { await save(); toast('נשמר'); }}>שמירה</button>
        {existing && <a className="btn w" href={`#/quotes/${existing.id}/print`}>מסמך להדפסה / PDF</a>}
      </div>
      {q.Status !== 'נדחתה' && <div className="pipe">{ACTIVE_STEPS.map((s, i) => <span key={s} className={i < stepIdx ? 'done' : i === stepIdx ? 'cur' : ''}>{i < stepIdx ? '✓ ' : ''}{s}</span>)}</div>}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px', alignItems: 'start' }}>
        <div className="grid">
          <div className="card">
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
              <div><div className="lbl">לקוח</div><select className="f" value={q.ClientId} onChange={e => { const pc = db.contacts.find(x => x.ClientId === e.target.value && x.IsPrimary) || db.contacts.find(x => x.ClientId === e.target.value); set({ ClientId: e.target.value, ...(!q.ContactName && pc ? { ContactName: pc.Title } : {}) }); }}><option value="">בחירת לקוח…</option>{[...db.clients].sort((a, b) => a.Title.localeCompare(b.Title)).map(c => <option key={c.id} value={c.id}>{c.Title}</option>)}</select></div>
              <div><div className="lbl">לידי</div><input className="f" value={q.ContactName || ''} onChange={e => set({ ContactName: e.target.value })} /></div>
              <div><div className="lbl">אתר</div><input className="f" value={q.Site || ''} onChange={e => set({ Site: e.target.value })} /></div>
              <div><div className="lbl">נושא</div><input className="f" value={q.Title || ''} onChange={e => set({ Title: e.target.value })} /></div>
              <div><div className="lbl">תאריך</div><input className="f" type="date" value={q.QuoteDate || ''} onChange={e => set({ QuoteDate: e.target.value })} /></div>
              <div><div className="lbl">הנחה % (נכללת בכל שורה)</div><input className="f" type="number" min="0" max="50" value={q.Discount || 0} onChange={e => set({ Discount: e.target.value })} /></div>
            </div>
          </div>

          {isProject && (
            <div className="card">
              <div className="row"><b>נתוני החדר</b><span className="sp" /><button className="btn sm" onClick={fillFromRoom}>חשב כמויות ובנה הצעה</button></div>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', marginTop: 10 }}>
                {[['L', 'אורך (מ׳)'], ['W', 'רוחב (מ׳)'], ['H', 'גובה תקרה (מ׳)'], ['ffu', 'יחידות FFU'], ['lights', 'גופי תאורה']].map(([k, l]) => <div key={k}><div className="lbl">{l}</div><input className="f" type="number" step="0.1" min="0" value={R[k] ?? ''} onChange={e => setRoom({ [k]: e.target.value })} /></div>)}
                <div><div className="lbl">דרגת ניקיון</div><select className="f" value={R.iso} onChange={e => setRoom({ iso: e.target.value })}>{['ISO 5', 'ISO 6', 'ISO 7', 'ISO 8'].map(x => <option key={x}>{x}</option>)}</select></div>
                <div><div className="lbl">קירות</div><select className="f" value={R.wall} onChange={e => setRoom({ wall: e.target.value })}><option value="gypsum">גבס + HPL ‏3 מ״מ</option><option value="panel">פנל סנדוויץ׳</option></select></div>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {[['רצפה', Q.floor, 'מ״ר'], ['קירות', Q.walls, 'מ״ר'], ['פינות לקיעור', Q.corners, 'מ״א'], ['אריחי HPL לתקרה', Q.tiles, 'מ״ר']].map(([l, v, u]) => <span key={l} className="pill pb">{l}: {Math.round(v * 10) / 10} {u}</span>)}
              </div>
              <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>את מספר יחידות ה־FFU קובעים לפי התכנון. אריחי התקרה מחושבים בניכוי שטח ה־FFU וגופי התאורה.</div>
            </div>
          )}

          <div className="card">
            <b>שורות ההצעה</b>
            {q.Lines.length === 0 && <div className="empty">{isProject ? 'הזינו את נתוני החדר ולחצו "חשב כמויות ובנה הצעה"' : 'בחרו שירות מהשטנץ בצד'}</div>}
            {isProject ? CHAPTERS.map(ch => {
              const idx = q.Lines.map((l, i) => [l, i]).filter(([l]) => l.chapter === ch);
              if (!idx.length) return null;
              const sum = idx.reduce((a, [, i]) => a + T.rows[i].sum, 0);
              return (
                <div key={ch} style={{ marginTop: 12 }}>
                  <div className="row" style={{ background: '#f3f6fa', padding: '6px 10px', borderRadius: 8 }}><b>{ch}</b><span className="sp" /><b>{ils(sum)}</b></div>
                  <table className="t"><thead><tr><th>מק״ט</th><th>פריט</th><th style={{ width: 90 }}>כמות</th><th>יחידה</th><th style={{ width: 100 }}>עלות</th><th style={{ width: 100 }}>מחיר</th><th>סה״כ</th><th /></tr></thead><tbody>
                    {idx.map(([l, i]) => <tr key={i} style={/HPL/.test(l.title) ? { background: '#f2fbf5' } : null}>
                      <td className="ltr">{l.sku}</td><td>{l.title}</td>
                      <td><input className="f" type="number" step="0.1" value={l.qty} onChange={e => setLine(i, { qty: e.target.value })} /></td><td>{l.unit}</td>
                      <td><input className="f" type="number" value={l.cost} onChange={e => setLine(i, { cost: e.target.value })} /></td>
                      <td><input className="f" type="number" value={l.price} onChange={e => setLine(i, { price: e.target.value })} /></td>
                      <td>{ils(T.rows[i].sum)}</td><td><button className="btn sm r" onClick={() => delLine(i)}>✕</button></td></tr>)}
                  </tbody></table>
                </div>
              );
            }) : q.Lines.map((l, i) => (
              <div key={i} style={{ borderTop: '1px solid #edf1f6', paddingTop: 10, marginTop: 10 }}>
                <div className="row"><b style={{ flex: 1 }}>{l.title}</b><button className="btn sm r" onClick={() => delLine(i)}>הסרה</button></div>
                {l.details?.length > 0 && <ul style={{ margin: '6px 0', paddingInlineStart: 20, color: '#334' }}>{l.details.map((d, j) => <li key={j}>{d}</li>)}</ul>}
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {l.serial !== undefined && <div><div className="lbl">מספר סידורי</div><input className="f" value={l.serial} onChange={e => setLine(i, { serial: e.target.value })} /></div>}
                  <div style={{ width: 100 }}><div className="lbl">כמות</div><input className="f" type="number" value={l.qty} onChange={e => setLine(i, { qty: e.target.value })} /></div>
                  <div style={{ width: 120 }}><div className="lbl">מחיר ליח׳</div><input className="f" type="number" value={l.price} onChange={e => setLine(i, { price: e.target.value })} /></div>
                  <div><div className="lbl">סה״כ</div><b>{ils(T.rows[i].sum)}</b></div>
                </div>
              </div>
            ))}
            <div className="row" style={{ marginTop: 14, gap: 30, flexWrap: 'wrap', fontSize: 17 }}>
              <span>לפני מע״מ: <b>{ils(T.net)}</b></span><span>מע״מ 18%: <b>{ils(T.vat)}</b></span><span style={{ color: 'var(--b)' }}>סה״כ לתשלום: <b>{ils(T.gross)}</b></span>
              {isProject && <span style={{ color: 'var(--g)' }}>עלות {ils(T.cost)} · רווח <b>{ils(T.profit)} · {Math.round(T.margin * 100)}%</b></span>}
            </div>
          </div>

          <div className="card"><b>הערות במסמך</b>
            {(q.Notes || []).map((n, i) => <div key={i} className="row" style={{ marginTop: 6 }}><span>{i + 1}.</span><input className="f" value={n} onChange={e => set({ Notes: q.Notes.map((x, j) => (j === i ? e.target.value : x)) })} /><button className="btn sm r" onClick={() => set({ Notes: q.Notes.filter((_, j) => j !== i) })}>✕</button></div>)}
            <button className="btn sm w" style={{ marginTop: 8 }} onClick={() => set({ Notes: [...(q.Notes || []), ''] })}>+ הערה</button>
          </div>
        </div>

        <div className="grid">
          <div className="card">
            <b>סטטוס</b>
            <select className="f" style={{ marginTop: 6 }} value={q.Status} onChange={e => set({ Status: e.target.value })}>{QUOTE_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
            {['הזמנה התקבלה', 'בביצוע', 'הושלמה', 'חשבונית הופקה'].includes(q.Status) && <div style={{ marginTop: 8 }}><div className="lbl">מספר הזמנת רכש של הלקוח</div><input className="f ltr" value={q.PoNumber || ''} onChange={e => set({ PoNumber: e.target.value })} /></div>}
          </div>
          <div className="card">
            <b>Hyp</b>
            <div style={{ margin: '8px 0', fontSize: 14 }}>
              הצעה: {q.HypQuote ? <span className="pill pg">נשמרה · {q.HypQuote}</span> : <span className="pill pn">עוד לא נשמרה</span>}<br />
              חשבונית: {q.HypInvoice ? <span className="pill pg">{q.HypInvoice}</span> : <span className="pill pn">עוד לא הופקה</span>}
            </div>
            {!q.HypQuote && <button className="btn" style={{ width: '100%' }} disabled={!!busy || !q.Lines.length} onClick={saveToHyp}>{busy === 'quote' ? 'שומר…' : 'שמור הצעה ב־Hyp וקבל מספר'}</button>}
            <button className="btn g" style={{ width: '100%', marginTop: 8 }} disabled={!!busy || !canInvoice} onClick={issueInvoice}>{busy === 'invoice' ? 'מפיק…' : 'הפק חשבונית מס ב־Hyp'}</button>
            {!canInvoice && !q.HypInvoice && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>החשבונית נפתחת אחרי שהסטטוס הוא "הזמנה התקבלה" ומעלה.</div>}
            {(q.HypQuotePdf || q.HypInvoicePdf) && <div style={{ marginTop: 8, fontSize: 14 }}>{q.HypQuotePdf && <a href={q.HypQuotePdf} target="_blank" rel="noreferrer">ההצעה ב־Hyp</a>}{q.HypInvoicePdf && <> · <a href={q.HypInvoicePdf} target="_blank" rel="noreferrer">החשבונית</a></>}</div>}
          </div>
          {!isProject ? (
            <div className="card"><b>שטנץ שירותים</b><div className="muted" style={{ fontSize: 13, margin: '4px 0 8px' }}>לחיצה מוסיפה שורה עם הנוסח הקבוע</div>
              {sten.map(s => <div key={s.sku} className="stencil" onClick={() => set({ Lines: [...q.Lines, { sku: s.sku, title: s.title, details: s.details, unit: s.unit, qty: 1, price: s.price, cost: 0, ...(s.serial ? { serial: '' } : {}) }] })}>+ {s.title} <span className="muted">· {ils(s.price)}</span></div>)}
              <div className="stencil" onClick={async () => { const t = await askText('תיאור השורה'); if (t) set({ Lines: [...q.Lines, { sku: '', title: t, details: [], unit: 'יח׳', qty: 1, price: 0, cost: 0 }] }); }}>+ שורה חופשית</div>
            </div>
          ) : (
            <div className="card"><b>הוספת פריט מהקטלוג</b>
              <select className="f" style={{ marginTop: 6 }} value="" onChange={e => { const c = cat.find(x => x.sku === e.target.value); if (c) set({ Lines: [...q.Lines, { sku: c.sku, chapter: c.chapter, title: c.title, unit: c.unit, qty: 1, cost: c.cost, price: c.price, details: [] }] }); }}>
                <option value="">בחירת פריט…</option>{CHAPTERS.map(ch => <optgroup key={ch} label={ch}>{cat.filter(c => c.chapter === ch).map(c => <option key={c.sku} value={c.sku}>{c.title}</option>)}</optgroup>)}
              </select>
            </div>
          )}
          {existing && <button className="btn r" onClick={async () => { if (await ask('למחוק את ההצעה מהמערכת? (לא נמחקת מ־Hyp)')) { await remove('quotes', existing.id); location.hash = '#/quotes'; } }}>מחיקת ההצעה</button>}
        </div>
      </div>
    </>
  );
}
