import dns from 'node:dns/promises';
import net from 'node:net';

// SSRF guard: public http(s) hosts only.
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const low = ip.toLowerCase();
  return low === '::1' || low.startsWith('fe80') || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('::ffff:127.') || low.startsWith('::ffff:10.') || low.startsWith('::ffff:192.168.');
}
export async function guardUrl(raw: string): Promise<string> {
  const u = new URL(raw);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http(s) links work.');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || /\.(local|internal|lan|home)$/.test(host)) throw new Error("That link can't be fetched.");
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("That link can't be fetched.");
  } else {
    const addrs = await dns.lookup(host, { all: true }).catch(() => []);
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("That link can't be fetched.");
  }
  return u.toString();
}
