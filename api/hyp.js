// Hyp / EZcount documents. Keys live only in Vercel environment variables:
//   EZCOUNT_API_KEY, EZCOUNT_DEVELOPER_EMAIL, EZCOUNT_ENV = 'demo' (sandbox) or 'prod'
import { auth } from './_auth.js';

const TYPES = { quote: 9999, order: 100, invoice: 305 }; // הצעת מחיר, הזמנה, חשבונית מס

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  let user;
  try { user = await auth(req); } catch { return res.status(401).json({ ok: false, error: 'unauthorized' }); }
  const key = process.env.EZCOUNT_API_KEY, dev = process.env.EZCOUNT_DEVELOPER_EMAIL;
  if (!key || !dev) return res.status(200).json({ ok: false, error: 'החיבור ל־Hyp עוד לא הוגדר: חסר מפתח API בהגדרות השרת.' });
  const host = process.env.EZCOUNT_ENV === 'prod' ? 'https://api.ezcount.co.il' : 'https://demo.ezcount.co.il';

  const { action, customer = {}, lines = [], title = '', po = '', quoteNumber = '' } = req.body || {};
  const type = TYPES[action];
  if (!type) return res.status(400).json({ ok: false, error: 'bad action' });
  if (!customer.name || !lines.length) return res.status(400).json({ ok: false, error: 'חסר לקוח או שורות' });

  const body = {
    api_key: key, developer_email: dev, type,
    customer_name: customer.name,
    customer_crn: customer.crn || undefined,
    customer_address: customer.address || undefined,
    description: title,
    comment: [po && `הזמנת רכש: ${po}`, quoteNumber && `לפי הצעת מחיר ${quoteNumber}`].filter(Boolean).join(' · ') || undefined,
    item: lines.map(l => ({ catalog_number: l.sku || undefined, details: String(l.details).slice(0, 500), amount: Number(l.qty) || 0, price: Number(l.price) || 0, vat_type: 'PRE' })),
  };
  // Only the tax invoice is emailed to the customer by Hyp; quotes/orders are just saved there.
  if (action === 'invoice' && customer.email) { body.customer_email = customer.email; body.send_copy = true; }

  try {
    const r = await fetch(`${host}/api/createDoc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) return res.status(200).json({ ok: false, error: j.errMsg || j.error || `EZcount ${r.status}` });
    console.log(`hyp ${action} ${j.doc_number} by ${user}`);
    return res.status(200).json({ ok: true, doc_number: String(j.doc_number), pdf_link: j.pdf_link || '', doc_uuid: j.doc_uuid || '' });
  } catch (e) {
    return res.status(200).json({ ok: false, error: String(e.message || e) });
  }
}
