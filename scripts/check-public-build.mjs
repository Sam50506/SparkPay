// Runs after every build. Stops the deployment when something private is inside the public website.
// It prints the name or the kind of a value and the file, never the value.
import { readdirSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const PATTERNS = [
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['Circle API key', /\b(?:TEST|LIVE|SAND)_API_KEY:[^"'\s]{8,}/],
  ['Telegram bot token', /\b\d{8,11}:[A-Za-z0-9_-]{34,36}(?![A-Za-z0-9_-])/],
  ['email service key', /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----\\?n?[A-Za-z0-9+/=]{20,}/],
  ['database address with a password', /postgres(?:ql)?:\/\/[^\s"':]+:[^\s"'@]+@/],
  ['old internal password', /sparkpay_internal_/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36}/],
];
const PRIVATE_NAME = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|_KEY$|_KEY_|^KEY_|_PIN$|DATABASE_URL|CREDENTIAL/i;

// Set by Vercel itself: not a key, only the first part of its setting names (REACT_APP_VERCEL_).
const NOT_PRIVATE = ['TURBO_CI_VENDOR_ENV_KEY'];

export function findPrivate(text, env, allowed) {
  const found = PATTERNS.filter(([, p]) => p.test(text)).map(([name]) => name);
  for (const m of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)) {
    try { if (JSON.parse(Buffer.from(m[1], 'base64url')).role === 'service_role') found.push('Supabase service key'); } catch { /* not a key */ }
  }
  const open = new Set(allowed.map(n => env[n]).filter(Boolean));
  for (const [name, value] of Object.entries(env)) {
    if (allowed.includes(name) || NOT_PRIVATE.includes(name) || !PRIVATE_NAME.test(name) || !value || value.length < 8 || open.has(value)) continue;
    if (text.includes(value) || (/^0x[0-9a-f]{64}$/i.test(value) && text.toLowerCase().includes(value.slice(2).toLowerCase()))) found.push(`the value of ${name}`);
  }
  for (const name of allowed) if (env[name] && /^(sb_secret_|(?:TEST|LIVE)_API_KEY:)/.test(env[name])) found.push(`a private key in ${name}`);
  return [...new Set(found)];
}
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const allowed = JSON.parse(readFileSync(new URL('../public-settings.json', import.meta.url)));
  let bad = 0, seen = 0;
  for (const f of files('build')) {
    if (!['.js', '.mjs', '.css', '.html', '.json', '.map', '.txt', '.svg'].includes(extname(f))) continue;
    seen++;
    for (const what of findPrivate(readFileSync(f, 'utf8'), process.env, allowed)) { bad++; console.error(`PRIVATE VALUE IN THE PUBLIC WEBSITE: ${what} (${f})`); }
  }
  if (bad || !seen) { console.error(bad ? 'STOP: this build must not be deployed.' : 'STOP: no build found.'); process.exit(1); }
  console.log(`Public build checked: ${seen} files, nothing private found.`);
}
