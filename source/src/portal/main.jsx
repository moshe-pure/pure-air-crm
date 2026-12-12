// פורטל הלקוחות – מה שהלקוח רואה. בלי כניסת מיקרוסופט: קישור אישי מהמייל ← עוגיית כניסה מאובטחת.
// השרת מחזיר רק את הנתונים של הלקוח שהקישור שייך לו.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const css = `
*{box-sizing:border-box}body{margin:0;font-family:Heebo,Arial,sans-serif;background:#eef3f9;color:#0f1e33}
.hd{background:#0f2a4a;color:#fff;padding:18px 22px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.hd b{font-size:20px;letter-spacing:.5px}.hd small{display:block;opacity:.7;font-size:13px}.hd .sp{flex:1}
.hd button{background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer}
.wrap{max-width:1050px;margin:0 auto;padding:20px 16px 50px}
h1{font-size:24px;margin:4px 0 4px}.mut{color:#5b6b80}
.card{background:#fff;border:1px solid #dbe3ee;border-radius:14px;padding:16px 18px;margin-top:14px}
.card h2{font-size:18px;margin:0 0 10px}
.k{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}.k .card{margin:0}.k b{font-size:28px;display:block}
table{width:100%;border-collapse:collapse;font-size:15px}th{text-align:right;color:#5b6b80;font-weight:500;font-size:13px;padding:6px 8px;border-bottom:1px solid #dbe3ee}
td{padding:9px 8px;border-bottom:1px solid #eef2f7;vertical-align:middle}
.pill{display:inline-block;padding:2px 10px;border-radius:20px;font-size:13px;font-weight:500;white-space:nowrap}
.pg{background:#e7f6ec;color:#15803d}.po{background:#fff3e3;color:#c2620a}.pr{background:#fdecec;color:#c62828}.pn{background:#eef2f7;color:#5b6b80}
a.dl{background:#0b5cab;color:#fff;text-decoration:none;border-radius:8px;padding:6px 14px;font-weight:500;white-space:nowrap;display:inline-block}
.msg{max-width:520px;margin:70px auto;text-align:center}.msg .card{padding:30px}
.ft{margin-top:26px;text-align:center;color:#5b6b80;font-size:14px}
@media (max-width:700px){.k{grid-template-columns:1fr}.hide{display:none}table{font-size:14px}td,th{padding:7px 4px}}
`;
const fmt = s => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
const days = s => { if (!s) return null; const d = new Date(s + 'T00:00:00'); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((d - t) / 864e5); };
const state = s => { const n = days(s); return n === null ? ['—', 'pn'] : n < 0 ? ['פג תוקף', 'pr'] : n <= 60 ? [`בעוד ${n} ימים`, 'po'] : ['בתוקף', 'pg']; };

function App() {
  const [data, setData] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      const t = new URLSearchParams(location.search).get('t');
      if (t) {
        history.replaceState(null, '', location.pathname); // לא להשאיר את הקישור האישי בכתובת
        const r = await fetch('/api/portal?a=login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t }), credentials: 'same-origin' });
        if (r.status === 429) { setErr('יותר מדי ניסיונות כניסה. נסו שוב בעוד שעה.'); return; }
        if (!r.ok) { setErr('הקישור אינו בתוקף.'); return; }
      }
      const r = await fetch('/api/portal?a=me', { credentials: 'same-origin' });
      if (!r.ok) { setErr(t ? 'הקישור אינו בתוקף.' : 'כדי להיכנס לפורטל יש ללחוץ על הקישור האישי שקיבלתם מאיתנו במייל.'); return; }
      setData(await r.json());
    })().catch(() => setErr('אירעה תקלה. נסו שוב מאוחר יותר.'));
  }, []);
  const logout = async () => { await fetch('/api/portal?a=logout', { method: 'POST', credentials: 'same-origin' }); setData(null); setErr('יצאת מהפורטל.'); };

  const head = <div className="hd"><div><b>PURE AIR PROJECTS</b><small>פורטל לקוחות</small></div><span className="sp" />{data && <button onClick={logout}>יציאה</button>}</div>;
  const foot = <div className="ft">פיור-אייר פרוג׳קטס בע״מ · 04-600-1112 · <a href="mailto:office@pure-air-projects.co.il">office@pure-air-projects.co.il</a></div>;
  if (err) return <>{head}<div className="msg"><div className="card"><h1 style={{ fontSize: 20 }}>{err}</h1><p className="mut">לקבלת קישור חדש פנו אלינו במייל office@pure-air-projects.co.il או בטלפון 04-600-1112.</p></div></div></>;
  if (!data) return <>{head}<div className="msg mut">טוען…</div></>;
  const soon = data.units.filter(u => { const n = days(u.ValidUntil); return n !== null && n <= 60; });
  return (
    <>{head}
      <div className="wrap">
        <div className="mut">שלום {data.contact}</div>
        <h1>{data.client}</h1>
        <div className="k">
          <div className="card"><span className="mut">דוחות בדיקה</span><b>{data.files.length}</b></div>
          <div className="card"><span className="mut">יחידות</span><b>{data.units.length}</b></div>
          <div className="card"><span className="mut">בדיקות שמתקרבות או פגו</span><b style={{ color: soon.length ? '#c2620a' : '#15803d' }}>{soon.length}</b></div>
        </div>

        <div className="card"><h2>דוחות בדיקה</h2>
          {!data.files.length ? <p className="mut">עדיין אין דוחות בפורטל. דוחות חדשים יופיעו כאן אוטומטית אחרי כל בדיקה.</p> :
            <table><thead><tr><th>יחידה</th><th className="hide">מספר דוח</th><th>תאריך בדיקה</th><th className="hide">בתוקף עד</th><th /></tr></thead>
              <tbody>{data.files.map(f => <tr key={f.id}><td><b>{f.unit || f.title}</b>{f.result ? <div className="mut" style={{ fontSize: 13 }}>{f.result === 'שמיש' ? 'תקין' : f.result}</div> : null}</td>
                <td className="hide">{f.report_no}</td><td>{fmt(f.test_date)}</td><td className="hide">{fmt(f.valid_until)}</td>
                <td><a className="dl" href={`/api/portal?a=file&id=${encodeURIComponent(f.id)}`}>הורדת PDF</a></td></tr>)}</tbody></table>}
        </div>

        <div className="card"><h2>היחידות שלכם ומועדי הבדיקה הבאה</h2>
          {!data.units.length ? <p className="mut">אין יחידות רשומות.</p> :
            <table><thead><tr><th>יחידה</th><th className="hide">מיקום</th><th className="hide">תקן</th><th>בתוקף עד</th><th>מצב</th></tr></thead>
              <tbody>{[...data.units].sort((a, b) => (a.ValidUntil || '9').localeCompare(b.ValidUntil || '9')).map(u => { const [t, c] = state(u.ValidUntil); return <tr key={u.id}>
                <td><b>{u.Title}</b>{u.Serial ? <div className="mut" style={{ fontSize: 13 }}>{u.Serial}</div> : null}</td>
                <td className="hide">{[u.Building, u.Room].filter(Boolean).join(' · ') || '—'}</td><td className="hide">{u.Standard || '—'}</td>
                <td>{fmt(u.ValidUntil)}</td><td><span className={'pill ' + c}>{t}</span></td></tr>; })}</tbody></table>}
          {soon.length > 0 && <p style={{ marginTop: 12 }}>לתיאום מועד בדיקה: <a href="mailto:office@pure-air-projects.co.il?subject=תיאום בדיקה תקופתית">שלחו לנו מייל</a> או התקשרו 04-600-1112.</p>}
        </div>
        {foot}
      </div>
    </>
  );
}
const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
createRoot(document.getElementById('root')).render(<App />);
