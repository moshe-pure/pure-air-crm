import { useState } from 'react';
import { useStore } from '../store.jsx';
import { validity } from '../lib/util.js';

export default function Clients() {
  const { db, add, toast } = useStore();
  const [s, setS] = useState('');
  const [form, setForm] = useState(null);
  const list = db.clients.filter(c => !s || (c.Title || '').includes(s) || (c.City || '').includes(s));
  const save = async e => { e.preventDefault(); if (!form.Title?.trim()) return; const c = await add('clients', form); setForm(null); toast('הלקוח נוסף'); location.hash = '#/clients/' + c.id; };
  return (
    <>
      <div className="top"><h1>לקוחות</h1><input className="f" style={{ maxWidth: 280 }} placeholder="חיפוש לקוח או עיר" value={s} onChange={e => setS(e.target.value)} /><button className="btn" onClick={() => setForm({ Title: '', City: '', ClientType: '', Phone: '', Email: '', Crn: '' })}>+ לקוח חדש</button></div>
      {form && (
        <form className="card" style={{ marginBottom: 14 }} onSubmit={save}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
            {[['Title', 'שם הלקוח'], ['Crn', 'ח.פ.'], ['City', 'עיר'], ['ClientType', 'סוג'], ['Phone', 'טלפון'], ['Email', 'אימייל']].map(([k, l]) => <div key={k}><div className="lbl">{l}</div><input className="f" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} /></div>)}
          </div>
          <div className="row" style={{ marginTop: 12 }}><button className="btn">שמירה</button><button type="button" className="btn w" onClick={() => setForm(null)}>ביטול</button></div>
        </form>
      )}
      <div className="card">
        {list.length ? (
          <table className="t"><thead><tr><th>לקוח</th><th>עיר</th><th>יחידות</th><th>מצב תוקפים</th></tr></thead><tbody>
            {list.map(c => {
              const us = db.units.filter(u => u.ClientId === c.id);
              const bad = us.filter(u => validity(u).cls !== 'pg').length;
              return <tr key={c.id} className="click" onClick={() => (location.hash = '#/clients/' + c.id)}><td><b>{c.Title}</b></td><td>{c.City || '—'}</td><td>{us.length}</td><td>{us.length ? <span className={'pill ' + (bad ? 'po' : 'pg')}>{bad ? `${bad} דורשות טיפול` : 'הכל בתוקף'}</span> : '—'}</td></tr>;
            })}
          </tbody></table>
        ) : <div className="empty">לא נמצאו לקוחות</div>}
      </div>
    </>
  );
}
