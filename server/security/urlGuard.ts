import dns from 'dns/promises';
import net from 'net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    num = (num << 8) + n;
  }
  return num >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true;

  const first = (n >>> 24) & 0xff;
  const second = (n >>> 16) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8 ("This host")
  if (first === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (first === 127) return true; // 127.0.0.0/8 (Loopback)
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 (Link-local / cloud metadata)
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (first === 192 && second === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15 (Benchmark)
  if (first >= 224) return true; // Multicast / Reserved / Broadcast

  return false;
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;

  const ipType = net.isIP(ip);
  if (ipType === 4) {
    return isBlockedIpv4(ip);
  }
  if (ipType === 6) {
    // Unwrap IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (ip.startsWith('::ffff:')) {
      const rest = ip.slice(7);
      if (net.isIPv4(rest)) {
        return isBlockedIpv4(rest);
      }
      const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(rest);
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        const lo = parseInt(hexMatch[2], 16);
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(ipv4);
      }
    }

    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
    if (/^fe[89ab][0-9a-f]:/.test(ip) || ip.startsWith('fe80:')) return true; // Link-local fe80::/10
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function isSafePublicHttpUrlSyntax(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
    if (
      !host ||
      BLOCKED_HOSTNAMES.has(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return null;
    }
    const cleanIp = host.replace(/^\[|\]$/g, '');
    if (net.isIP(cleanIp) && isBlockedIp(cleanIp)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  const safeSyntax = isSafePublicHttpUrlSyntax(raw);
  if (!safeSyntax) {
    throw new Error('Blocked unsafe or non-public URL');
  }

  const parsed = new URL(safeSyntax);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('Blocked private or loopback IP address');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Hostname failed DNS resolution');
  }
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('Blocked destination resolving to private/internal IP');
    }
  }

  return parsed;
}

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxRedirects?: number;
}

export async function safeFetchPublicUrl(urlStr: string, options: SafeFetchOptions = {}): Promise<Response> {
  const { timeoutMs = 8000, maxRedirects = 3, ...fetchInit } = options;
  let currentUrl = (await assertPublicHttpUrl(urlStr)).toString();

  for (let hops = 0; hops <= maxRedirects; hops++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(currentUrl, {
        ...fetchInit,
        redirect: 'manual',
        signal: fetchInit.signal || controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return response;
        }
        if (hops === maxRedirects) {
          throw new Error('Too many redirects from remote URL');
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = (await assertPublicHttpUrl(nextUrl)).toString();
        continue;
      }

      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Too many redirects from remote URL');
}
