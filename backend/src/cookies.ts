import fs from 'node:fs';
import path from 'node:path';
const COOKIES_DIR = path.resolve(process.cwd(), 'cookies');
export const COOKIE_FILE = path.join(COOKIES_DIR, 'cookies.txt');
export function ensureCookies(): string | undefined {
  fs.mkdirSync(COOKIES_DIR, { recursive: true });
  const b64 = process.env.YTDLP_COOKIES_BASE64;
  if (b64) {
    fs.writeFileSync(COOKIE_FILE, Buffer.from(b64, 'base64').toString('utf8'), { mode: 0o600 });
    return COOKIE_FILE;
  }
  const raw = process.env.YTDLP_COOKIES;
  if (raw) { fs.writeFileSync(COOKIE_FILE, raw, { mode: 0o600 }); return COOKIE_FILE; }
  return fs.existsSync(COOKIE_FILE) ? COOKIE_FILE : undefined;
}
