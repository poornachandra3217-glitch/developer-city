import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const hashPattern = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/;
export const ttl = 60 * 60 * 4;
export const cookieName = () => process.env.NODE_ENV === 'production' ? '__Host-portfolio' : 'portfolio';
export const cookieOptions = () => ({httpOnly:true, sameSite:'strict', secure:process.env.NODE_ENV === 'production', path:'/'});
export const isConfigured = () => !!(process.env.ADMIN_EMAIL && hashPattern.test(process.env.ADMIN_PASSWORD_HASH || '') && (process.env.SESSION_SECRET?.length || 0) >= 43);
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${(await derive(password,salt,64)).toString('hex')}`;
}
export async function authenticate(email, password) {
  if (!isConfigured() || typeof email !== 'string' || typeof password !== 'string' || password.length > 256 || email.length > 254) return false;
  const [,salt,expected] = process.env.ADMIN_PASSWORD_HASH.match(hashPattern);
  const actual = await derive(password,salt,64);
  return timingSafeEqual(actual, Buffer.from(expected,'hex')) && email.trim().toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase();
}
const sign = payload => createHmac('sha256', process.env.SESSION_SECRET)
  .update(JSON.stringify([payload, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD_HASH])).digest('base64url');
export function issueSession(now = Date.now()) {
  if (!isConfigured()) throw new Error('Owner login unavailable');
  const payload = Buffer.from(JSON.stringify({exp:now + ttl * 1000, nonce:randomBytes(16).toString('hex')})).toString('base64url');
  return `${payload}.${sign(payload)}`;
}
export function validSession(session, now = Date.now()) {
  if (!isConfigured() || !session || session.length > 320) return false;
  try {
    const [payload, signature, extra] = session.split('.');
    if (extra !== undefined || !/^[\w-]{43}$/.test(signature)) return false;
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload)))) return false;
    const {exp} = JSON.parse(Buffer.from(payload,'base64url').toString());
    return Number.isSafeInteger(exp) && exp > now;
  } catch { return false; }
}
export function sameOrigin(request) {
  try {
    const url = new URL(request.url);
    const expected = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin : url.origin;
    return request.headers.get('origin') === expected && request.headers.get('sec-fetch-site') !== 'cross-site';
  } catch { return false; }
}
