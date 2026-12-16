import { webcrypto as crypto } from 'node:crypto';
import fs from 'node:fs';

const RELAY = 'https://ntfy.sh';
const CHAN_KEY = process.env.CHAN_KEY || '';
const VAPID = JSON.parse(process.env.VAPID_PRIVATE || '{}');
const LISTEN_MS = parseInt(process.env.LISTEN_MS || '270000', 10);
const STATE_FILE = process.env.STATE_FILE || 'state.json';
const CHANNEL = process.env.CHANNEL || '';

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const enc = new TextEncoder();

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8);
  return new Uint8Array(bits);
}
async function openSealed(blob) {
  const all = unb64u(String(blob).slice(4));
  const salt = all.subarray(0, 16), iv = all.subarray(16, 28), ct = all.subarray(28);
  const base = await crypto.subtle.importKey('raw', enc.encode(CHAN_KEY), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(out);
}
async function vapidJwt(endpoint) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:lab@example.com' })));
  const key = await crypto.subtle.importKey('jwk', VAPID.jwk || VAPID, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(header + '.' + payload));
  return header + '.' + payload + '.' + b64u(sig);
}
async function encryptPayload(sub, plaintext) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ephPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = new Uint8Array([...enc.encode('WebPush: info\0'), ...ua, ...ephPub]);
  const ikm = await hkdf(auth, ecdh, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const ckey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array([...enc.encode(plaintext), 2]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, ckey, body));
  const head = new Uint8Array(21 + ephPub.length);
  head.set(salt, 0);
  head[16] = 0; head[17] = 0; head[18] = 16; head[19] = 0;
  head[20] = ephPub.length;
  head.set(ephPub, 21);
  const out = new Uint8Array(head.length + ct.length);
  out.set(head, 0); out.set(ct, head.length);
  return out;
}
async function send(sub, title, body) {
  const jwt = await vapidJwt(sub.endpoint);
  const pack = await encryptPayload(sub, JSON.stringify({ title, body, url: './' }));
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + VAPID.pub },
    body: pack
  });
  return res.status;
}

let state = { since: Math.floor(Date.now() / 1000) - 900, seen: [] };
try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) || state; } catch {}
const seen = new Set(state.seen || []);
let subs = [];

async function poll() {
  const r = await fetch(RELAY + '/' + CHANNEL + '/json?poll=1&since=' + state.since, { headers: { 'cache-control': 'no-store' } });
  if (!r.ok) return;
  const txt = await r.text();
  let sent = 0;
  for (const line of txt.split('\n')) {
    if (!line.trim()) continue;
    let ev; try { ev = JSON.parse(line); } catch { continue; }
    if (ev.event !== 'message' || !ev.message) continue;
    let w; try { w = JSON.parse(ev.message); } catch { continue; }
    const id = String(w.id || ev.id || '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    let env = null;
    try { env = JSON.parse(await openSealed(w.body)); } catch { continue; }
    if (env.kind === 'pushsubs' && env.sub && env.sub.endpoint) {
      subs = subs.filter((s) => s.endpoint !== env.sub.endpoint);
      subs.push(env.sub);
      continue;
    }
    if (env.kind === 'notify') {
      const title = 'تكسير جديد';
      const body = 'الصبة ' + String(env.pourNo || '—');
      for (const s of subs) {
        const code = await send(s, title, body);
        if (code >= 200 && code < 300) sent++;
      }
    }
  }
  state.since = Math.floor(Date.now() / 1000) - 30;
  state.seen = [...seen].slice(-400);
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  if (sent) console.log('sent ' + sent + ' notification(s)');
}

const until = Date.now() + LISTEN_MS;
while (Date.now() < until) {
  try { await poll(); } catch (e) { console.log('poll error: ' + (e && e.message)); }
  await new Promise((r) => setTimeout(r, 15000));
}
