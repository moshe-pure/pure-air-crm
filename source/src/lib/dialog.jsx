// In-page dialogs (instead of browser alert/confirm/prompt, which are blocked in some frames).
import { useEffect, useState } from 'react';
let push = null;
const open = d => new Promise(res => push ? push({ ...d, res }) : res(d.kind === 'prompt' ? null : d.kind !== 'confirm'));
export const ask = text => open({ kind: 'confirm', text });
export const tell = text => open({ kind: 'alert', text });
export const askText = text => open({ kind: 'prompt', text });
export function Dialogs() {
  const [d, setD] = useState(null);
  const [v, setV] = useState('');
  useEffect(() => { push = x => { setV(''); setD(x); }; return () => { push = null; }; }, []);
  if (!d) return null;
  const done = r => { d.res(r); setD(null); };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,30,51,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div className="card" style={{ width: 'min(460px,92vw)', boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <div style={{ whiteSpace: 'pre-line', fontSize: 16, marginBottom: 14 }}>{d.text}</div>
        {d.kind === 'prompt' && <input className="f" autoFocus value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && done(v)} style={{ marginBottom: 12 }} />}
        <div className="row">
          <button className="btn" onClick={() => done(d.kind === 'prompt' ? v : true)}>{d.kind === 'alert' ? 'הבנתי' : 'אישור'}</button>
          {d.kind !== 'alert' && <button className="btn w" onClick={() => done(d.kind === 'prompt' ? null : false)}>ביטול</button>}
        </div>
      </div>
    </div>
  );
}
