import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Fetch a public https URL for the avatar job, with SSRF protection:
 * - https only; every hop's host is resolved and rejected if ANY address is
 *   private/internal (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 0/8,
 *   100.64/10, ::1, fc00::/7, fe80::/10, IPv4-mapped forms of those);
 * - redirects followed manually, at most 3, each hop re-checked;
 * - 5 s for the whole chain; body capped at `maxBytes` (stream is aborted).
 */
export class FetchRejected extends Error {}

const MAX_REDIRECTS = 3;

function ipv4Blocked(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    a >= 224 // multicast / reserved
  );
}

function ipBlocked(ip: string): boolean {
  if (isIP(ip) === 4) return ipv4Blocked(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::1" || v6 === "::") return true;
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return ipv4Blocked(mapped[1]);
  const first = parseInt(v6.split(":")[0] || "0", 16);
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
  return false;
}

async function assertPublicHost(url: URL) {
  if (url.protocol !== "https:") throw new FetchRejected("not https");
  if (url.username || url.password) throw new FetchRejected("credentials in url");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) throw new FetchRejected("local host");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addrs.length) throw new FetchRejected("no address");
  for (const a of addrs) if (ipBlocked(a.address)) throw new FetchRejected(`blocked address ${a.address}`);
}

export interface FetchedBody {
  url: string;
  contentType: string;
  body: Buffer;
}

export async function safeFetch(
  input: string,
  { maxBytes, accept, signal }: { maxBytes: number; accept: string; signal?: AbortSignal },
): Promise<FetchedBody> {
  const deadline = signal ?? AbortSignal.timeout(5000);
  let url = new URL(input);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: deadline,
      cache: "no-store",
      headers: { accept, "user-agent": "TheWorldWordBot/1.0 (+https://www.theworldword.com)" },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      await res.body?.cancel();
      if (!loc) throw new FetchRejected("redirect without location");
      url = new URL(loc, url);
      continue;
    }
    if (!res.ok || !res.body) {
      await res.body?.cancel();
      throw new FetchRejected(`HTTP ${res.status}`);
    }
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > maxBytes) {
      await res.body.cancel();
      throw new FetchRejected("too large");
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new FetchRejected("too large");
      }
      chunks.push(value);
    }
    return { url: url.toString(), contentType: (res.headers.get("content-type") || "").toLowerCase(), body: Buffer.concat(chunks) };
  }
  throw new FetchRejected("too many redirects");
}
