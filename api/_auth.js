// Shared: every request must carry a valid Microsoft sign-in token of the pure-air-projects tenant.
import { createRemoteJWKSet, jwtVerify } from 'jose';
const TENANT = '2057ccaf-d08f-4cd9-9f95-6bc40ff75a01';
const CLIENT = '02482120-67bf-4043-adf5-39d8bb8bacb7';
const JWKS = createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${TENANT}/discovery/v2.0/keys`));
export async function auth(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('no token');
  const { payload } = await jwtVerify(token, JWKS, { issuer: `https://login.microsoftonline.com/${TENANT}/v2.0`, audience: CLIENT });
  if (payload.tid !== TENANT) throw new Error('wrong tenant');
  return payload.preferred_username || payload.name || 'unknown';
}
