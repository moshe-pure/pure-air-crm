const ymd = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export const localYmd = ymd;
export const today = () => ymd(new Date());
export function daysTo(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(+d)) return null;
  return Math.round((d - new Date(today() + 'T00:00:00')) / 864e5);
}
export function validity(u) {
  if (u.Result === 'לא תקין') return { label: 'לא תקין', cls: 'pr' };
  const n = daysTo(u.ValidUntil);
  if (n === null) return { label: 'אין תוקף', cls: 'po' };
  if (n <= 0) return { label: 'פג תוקף', cls: 'pr' };
  if (n <= 60) return { label: `פג בעוד ${n} ימים`, cls: 'po' };
  return { label: 'בתוקף', cls: 'pg' };
}
export const fmtDate = s => (s ? s.split('-').reverse().join('/') : '—');
export const clientName = (db, id) => db.clients.find(c => c.id === id)?.Title || '—';
export function statusCls(s) {
  return { 'טיוטה': 'pn', 'נשלחה': 'pb', 'אושרה': 'pg', 'הזמנה התקבלה': 'pg', 'בביצוע': 'po', 'הושלמה': 'pg', 'חשבונית הופקה': 'pg', 'נדחתה': 'pr' }[s] || 'pn';
}
