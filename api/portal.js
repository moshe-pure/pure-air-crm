// Pure Air CRM – client portal API.
// Staff actions need a Microsoft sign-in token (same as /api/data). Client actions use a personal link token
// (sent by e-mail) that is exchanged for a session cookie. Every client query is limited on the server to the
// client the token belongs to – the browser never chooses which client's data it gets.
import { neon } from '@neondatabase/serverless';
import { put, get, del } from '@vercel/blob';
import crypto from 'node:crypto';
import { auth } from './_auth.js';

const sql = neon(process.env.DATABASE_URL);
const LINK_DAYS = 180, SESSION_DAYS = 30, MAX_FAILS = 20, MAX_PDF = 4 * 1024 * 1024, QUOTA = 1024 ** 3;
const COOKIE = 'pa_portal';
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const rnd = (n = 32) => crypto.randomBytes(n).toString('base64url');
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
let ready = false;

async function init() {
  if (ready) return;
  await sql`create table if not exists portal_tokens (id bigserial primary key, client_id text not null, contact_id text not null, email text, token_hash text unique not null, created_at timestamptz default now(), expires_at timestamptz not null, last_used timestamptz, revoked boolean default false, created_by text)`;
  await sql`create table if not exists portal_sessions (sid_hash text primary key, client_id text not null, contact_id text not null, expires_at timestamptz not null, created_at timestamptz default now())`;
  await sql`create table if not exists portal_files (id bigserial primary key, client_id text not null, job_id text, pathname text not null, title text, unit text, report_no text, test_date text, valid_until text, result text, size bigint default 0, created_at timestamptz default now(), created_by text)`;
  await sql`create table if not exists portal_fails (ip text not null, at timestamptz default now())`;
  await sql`create table if not exists portal_log (id bigserial primary key, at timestamptz default now(), event text, client_id text, contact_id text, ip text, detail text)`;
  ready = true;
}
const log = (event, client_id, contact_id, ip, detail = '') => sql`insert into portal_log (event, client_id, contact_id, ip, detail) values (${event}, ${client_id}, ${contact_id}, ${ip}, ${String(detail).slice(0, 300)})`;

function cookieOf(req) {
  const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? m[1] : null;
}
async function session(req) {
  const sid = cookieOf(req); if (!sid) return null;
  const [s] = await sql`select client_id, contact_id from portal_sessions where sid_hash = ${sha(sid)} and expires_at > now()`;
  return s || null;
}
const setCookie = (res, v, days) => res.setHeader('Set-Cookie', `${COOKIE}=${v}; Path=/api/portal; HttpOnly; Secure; SameSite=Strict; Max-Age=${Math.round(days * 86400)}`);
const str = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const a = String(req.query.a || '');
  const ip = ipOf(req);
  try {
    await init();

    // ---------- client side ----------
    if (a === 'login' && req.method === 'POST') {
      const [{ n }] = await sql`select count(*)::int as n from portal_fails where ip = ${ip} and at > now() - interval '1 hour'`;
      if (n >= MAX_FAILS) return res.status(429).json({ error: 'too many attempts' });
      const t = str(req.body?.t, 100);
      const [tok] = t.length >= 30 ? await sql`select id, client_id, contact_id from portal_tokens where token_hash = ${sha(t)} and not revoked and expires_at > now()` : [];
      if (!tok) {
        await sql`insert into portal_fails (ip) values (${ip})`;
        await sql`delete from portal_fails where at < now() - interval '1 day'`;
        return res.status(401).json({ error: 'invalid link' });
      }
      const sid = rnd();
      await sql`insert into portal_sessions (sid_hash, client_id, contact_id, expires_at) values (${sha(sid)}, ${tok.client_id}, ${tok.contact_id}, now() + ${SESSION_DAYS + ' days'}::interval)`;
      await sql`update portal_tokens set last_used = now() where id = ${tok.id}`;
      await sql`delete from portal_sessions where expires_at < now()`;
      await log('login', tok.client_id, tok.contact_id, ip);
      setCookie(res, sid, SESSION_DAYS);
      return res.status(200).json({ ok: true });
    }
    if (a === 'logout' && req.method === 'POST') {
      const sid = cookieOf(req); if (sid) await sql`delete from portal_sessions where sid_hash = ${sha(sid)}`;
      setCookie(res, '', 0); return res.status(200).json({ ok: true });
    }
    if (a === 'me' && req.method === 'GET') {
      const s = await session(req); if (!s) return res.status(401).json({ error: 'login' });
      const [c] = await sql`select data from items where kind = 'clients' and id::text = ${s.client_id}`;
      const [p] = await sql`select data from items where kind = 'contacts' and id::text = ${s.contact_id}`;
      if (!c || !p || !p.data.PortalAccess || p.data.ClientId !== s.client_id) return res.status(401).json({ error: 'login' });
      const units = await sql`select id, data from items where kind = 'units' and data->>'ClientId' = ${s.client_id} order by id`;
      const files = await sql`select id, title, unit, report_no, test_date, valid_until, result, created_at from portal_files where client_id = ${s.client_id} order by test_date desc nulls last, id desc`;
      const U = ['Title', 'UnitType', 'Building', 'Room', 'Serial', 'Standard', 'LastTest', 'ValidUntil', 'Result'];
      return res.status(200).json({
        client: c.data.Title || '', contact: p.data.Title || '',
        units: units.map(u => Object.fromEntries([['id', String(u.id)], ...U.map(k => [k, u.data[k] ?? ''])])),
        files: files.map(f => ({ ...f, id: String(f.id) })),
      });
    }
    if (a === 'file' && req.method === 'GET') {
      const s = await session(req); if (!s) return res.status(401).end();
      const [p] = await sql`select data from items where kind = 'contacts' and id::text = ${s.contact_id}`;
      if (!p || !p.data.PortalAccess) return res.status(401).end();
      const id = Number(req.query.id); if (!Number.isInteger(id)) return res.status(400).end();
      const [f] = await sql`select pathname, title, report_no from portal_files where id = ${id} and client_id = ${s.client_id}`;
      if (!f) return res.status(404).end();
      const b = await get(f.pathname, { access: 'private' }); if (!b) return res.status(404).end();
      await log('download', s.client_id, s.contact_id, ip, f.pathname);
      const name = `${f.report_no || 'report'}.pdf`.replace(/[^\w.\-]/g, '_');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
      const buf = Buffer.from(await new Response(b.stream).arrayBuffer());
      return res.status(200).send(buf);
    }

    // ---------- staff side (Microsoft sign-in required) ----------
    let user;
    try { user = await auth(req); } catch { return res.status(401).json({ error: 'unauthorized' }); }

    if (a === 'token' && req.method === 'POST') {
      const cid = str(req.body?.contactId, 30);
      const [p] = await sql`select id, data from items where kind = 'contacts' and id::text = ${cid}`;
      if (!p || !p.data.PortalAccess || !p.data.ClientId) return res.status(400).json({ error: 'contact has no portal access' });
      await sql`update portal_tokens set revoked = true where contact_id = ${cid} and not revoked`;
      const t = rnd();
      await sql`insert into portal_tokens (client_id, contact_id, email, token_hash, expires_at, created_by) values (${p.data.ClientId}, ${cid}, ${p.data.Email || ''}, ${sha(t)}, now() + ${LINK_DAYS + ' days'}::interval, ${user})`;
      return res.status(200).json({ token: t, days: LINK_DAYS });
    }
    if (a === 'revoke' && req.method === 'POST') {
      const cid = str(req.body?.contactId, 30);
      await sql`update portal_tokens set revoked = true where contact_id = ${cid}`;
      await sql`delete from portal_sessions where contact_id = ${cid}`;
      return res.status(200).json({ ok: true });
    }
    if (a === 'upload' && req.method === 'POST') {
      const b = req.body || {};
      const clientId = str(b.clientId, 30), jobId = str(b.jobId, 30);
      const [c] = await sql`select id from items where kind = 'clients' and id::text = ${clientId}`;
      if (!c) return res.status(400).json({ error: 'unknown client' });
      const buf = Buffer.from(str(b.pdf, 7_000_000), 'base64');
      if (buf.length < 100 || buf.length > MAX_PDF || buf.subarray(0, 5).toString() !== '%PDF-') return res.status(400).json({ error: 'not a pdf' });
      const [{ used }] = await sql`select coalesce(sum(size),0)::bigint as used from portal_files`;
      if (Number(used) + buf.length > QUOTA * 0.97) return res.status(507).json({ error: 'storage full' });
      if (jobId) {
        const old = await sql`select id, pathname from portal_files where job_id = ${jobId}`;
        for (const o of old) { try { await del(o.pathname); } catch {} await sql`delete from portal_files where id = ${o.id}`; }
      }
      const blob = await put(`reports/${clientId}/${jobId || 'x'}-${rnd(9)}.pdf`, buf, { access: 'private', contentType: 'application/pdf', addRandomSuffix: false });
      const [r] = await sql`insert into portal_files (client_id, job_id, pathname, title, unit, report_no, test_date, valid_until, result, size, created_by)
        values (${clientId}, ${jobId}, ${blob.pathname}, ${str(b.title)}, ${str(b.unit)}, ${str(b.reportNo, 40)}, ${str(b.testDate, 10)}, ${str(b.validUntil, 10)}, ${str(b.result, 30)}, ${buf.length}, ${user}) returning id`;
      return res.status(200).json({ ok: true, id: String(r.id) });
    }
    if (a === 'status' && req.method === 'GET') {
      const files = await sql`select id, client_id, job_id, title, unit, report_no, test_date, size, created_at from portal_files order by id desc`;
      const tokens = await sql`select contact_id, client_id, email, created_at, expires_at, last_used from portal_tokens where not revoked and expires_at > now() order by id desc`;
      const logins = await sql`select event, client_id, contact_id, at from portal_log order by id desc limit 50`;
      const used = files.reduce((s, f) => s + Number(f.size || 0), 0);
      return res.status(200).json({ used, quota: QUOTA, files: files.map(f => ({ ...f, id: String(f.id), size: Number(f.size) })), tokens, log: logins, blob: !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) });
    }
    if (a === 'delete' && req.method === 'POST') {
      const id = Number(req.body?.id);
      const [f] = Number.isInteger(id) ? await sql`select pathname from portal_files where id = ${id}` : [];
      if (!f) return res.status(404).json({ error: 'not found' });
      try { await del(f.pathname); } catch {}
      await sql`delete from portal_files where id = ${id}`;
      return res.status(200).json({ ok: true });
    }
    return res.status(404).json({ error: 'unknown action' });
  } catch (e) {
    console.error('portal', e);
    return res.status(500).json({ error: 'server error' });
  }
}
