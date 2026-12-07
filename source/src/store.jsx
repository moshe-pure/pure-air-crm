import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEMO, loadAll, addItem, updateItem, removeItem } from './lib/api.js';
import { signIn, currentUser } from './lib/auth.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [db, setDb] = useState(null);
  const [status, setStatus] = useState('מתחבר…');
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [user, setUser] = useState(null);

  const toast = useCallback(m => { setToastMsg(m); setTimeout(() => setToastMsg(''), 2800); }, []);
  const reload = useCallback(async () => setDb(await loadAll()), []);

  useEffect(() => {
    (async () => {
      try {
        if (!DEMO) { await signIn(); const a = currentUser(); setUser({ name: a?.name || a?.username || '', email: a?.username || '' }); }
        else setUser({ name: 'משתמש הדגמה', email: 'demo' });
        setStatus('טוען נתונים…');
        await reload();
        setStatus('');
      } catch (e) { setError(String(e?.message || e)); }
    })();
  }, [reload]);

  const add = async (kind, fields) => { const it = await addItem(kind, fields); setDb(p => ({ ...p, [kind]: [...p[kind], it] })); return it; };
  const update = async (kind, id, fields) => { setDb(p => ({ ...p, [kind]: p[kind].map(x => (x.id === id ? { ...x, ...fields } : x)) })); await updateItem(kind, id, fields); };
  const remove = async (kind, id) => { setDb(p => ({ ...p, [kind]: p[kind].filter(x => x.id !== id) })); await removeItem(kind, id); };

  return <Ctx.Provider value={{ db, status, error, user, add, update, remove, reload, toast, toastMsg }}>{children}</Ctx.Provider>;
}
