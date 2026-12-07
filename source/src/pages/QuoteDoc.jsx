import { useStore } from '../store.jsx';
import { totals, ils } from '../lib/stencils.js';
import { CHAPTERS } from '../lib/catalog.js';
import { fmtDate } from '../lib/util.js';

export default function QuoteDoc({ id }) {
  const { db } = useStore();
  const q = db.quotes.find(x => x.id === id);
  if (!q) return <div className="card empty">ההצעה לא נמצאה</div>;
  const c = db.clients.find(x => x.id === q.ClientId) || {};
  const T = totals(q.Lines || [], q.Discount);
  const isProject = q.Kind === 'project';
  const rowsFor = list => list.map(r => (
    <tr key={r.i}>
      <td className="ltr" style={{ textAlign: 'center' }}>{r.sku}</td>
      <td><b>{r.title}</b>{r.serial ? <div>מספר סידורי: {r.serial}</div> : null}
        {r.details?.length ? <><div style={{ marginTop: 3 }}>הבדיקה כוללת:</div><ul>{r.details.map((d, j) => <li key={j}>{d}</li>)}</ul></> : null}</td>
      <td style={{ textAlign: 'center' }}>{r.qty} {isProject ? r.unit : ''}</td><td>{ils(r.unitPrice)}</td><td>{ils(r.sum)}</td>
    </tr>
  ));
  const rows = T.rows.map((r, i) => ({ ...r, i }));
  return (
    <>
      <div className="top noprint"><a className="btn w" href={`#/quotes/${id}`}>חזרה להצעה</a><button className="btn" onClick={() => window.print()}>הדפסה / שמירה כ־PDF</button><span className="muted">בחלון ההדפסה בחרו "שמירה כ־PDF"</span></div>
      <div className="doc">
        <div className="hd">
          <div className="co"><b>פיור־אייר פרוג׳קטס בע״מ</b><div className="ltr" style={{ textAlign: 'right' }}>PURE-AIR PROJECTS LTD</div><div>ח.פ. 517242129</div><div>האילן 12, אור עקיבא</div><div>טל׳ 04-600-1112 · office@pure-air-projects.co.il</div></div>
          <div className="lg"><img src="https://www.pure-air-projects.co.il/logo.png" alt="Pure Air Projects" onError={e => (e.currentTarget.style.display = 'none')} /><div>בדיקה · תיקוף · הסמכה</div><div className="ltr">ISO 9001:2015</div></div>
        </div>
        <h2>הצעת מחיר מספר {q.Number || '____'}</h2>
        <div className="subj">{q.Title}</div>
        <div className="box"><div><b>לכבוד:</b> {c.Title || ''}</div><div><b>תאריך:</b> {fmtDate(q.QuoteDate)}</div><div><b>לידי:</b> {q.ContactName || ''}</div><div><b>אתר:</b> {q.Site || [c.Address, c.City].filter(Boolean).join(', ')}</div></div>
        {isProject && q.Room && <div style={{ marginBottom: 8 }}><b>נתוני החדר:</b> {q.Room.L}×{q.Room.W} מ׳, גובה {q.Room.H} מ׳ · דרגת ניקיון {q.Room.iso} · {q.Room.ffu} יחידות FFU</div>}
        <table>
          <thead><tr><th style={{ width: 60 }}>מק״ט</th><th>פירוט</th><th style={{ width: 70 }}>כמות</th><th style={{ width: 80 }}>מחיר</th><th style={{ width: 90 }}>סה״כ</th></tr></thead>
          <tbody>
            {isProject ? CHAPTERS.map(ch => {
              const rs = rows.filter(r => r.chapter === ch);
              if (!rs.length) return null;
              return [<tr key={ch} className="ch"><td colSpan={4}>{ch}</td><td>{ils(rs.reduce((a, r) => a + r.sum, 0))}</td></tr>, ...rowsFor(rs)];
            }) : rowsFor(rows)}
          </tbody>
        </table>
        <div className="tot"><div><span>סה״כ לפני מע״מ</span><span>{ils(T.net)}</span></div><div><span>מע״מ 18%</span><span>{ils(T.vat)}</span></div><div className="g"><span>סה״כ לתשלום</span><span>{ils(T.gross)}</span></div></div>
        {q.Notes?.length ? <div className="notes"><b>הערות:</b><ol style={{ margin: '4px 0 0', paddingInlineStart: 18 }}>{q.Notes.filter(Boolean).map((n, i) => <li key={i}>{n}</li>)}</ol></div> : null}
        <div className="sig"><div>בברכה,<br /><b>פיור־אייר פרוג׳קטס בע״מ</b><br />www.pure-air-projects.co.il</div><span>חתימת הלקוח ואישור</span></div>
      </div>
    </>
  );
}
