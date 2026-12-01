import { hashPassword } from '../lib/auth.js';
import { randomBytes } from 'node:crypto';
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const password = Buffer.concat(chunks).toString().replace(/\r?\n$/, '');
if (password.length < 16 || password.length > 256) throw new Error('Use a password of 16–256 characters.');
console.log('ADMIN_PASSWORD_HASH=' + await hashPassword(password));
console.log('SESSION_SECRET=' + randomBytes(48).toString('base64url'));
