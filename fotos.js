'use strict';
// Fotospeicher der Website: Spielerfotos, Helme und NFL-Logos bleiben auf dem Geraet und muessen nicht jedes Mal neu geladen werden.
// Alles andere (Seite, Daten, Punkte) laeuft unveraendert am Speicher vorbei.
const LAGER = 'bnfl-fotos-1', WIRTE = /^(sleepercdn\.com|a\.espncdn\.com|cdn\.jsdelivr\.net)$/, ALT = 14 * 864e5, MAX = 1200;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// no-store: Eine alte Kopie im Browser-Speicher ist ohne Freigabe abgelegt und waere hier nicht lesbar
const mitFrist = (u, ms) => { const a = new AbortController(), t = setTimeout(() => a.abort(), ms); return fetch(u, {mode: 'cors', credentials: 'omit', cache: 'no-store', signal: a.signal}).then(async r => { const b = await r.blob(); clearTimeout(t); return {r, b}; }, x => { clearTimeout(t); throw x; }); };
async function laden(u, c) {
  let fehler; for (const ms of [8000, 12000]) try {
    const {r, b} = await mitFrist(u, ms); if (r.status === 404 || r.status === 403) return new Response(null, {status: 404}); if (!r.ok || !b.size) throw r.status;
    const kopf = {'Content-Type': b.type || 'image/png', 'X-Zeit': String(Date.now())}; if (c) await c.put(u, new Response(b, {headers: kopf})).catch(() => {}); return new Response(b, {headers: kopf});
  } catch (x) { fehler = x; }
  throw fehler;
}
let zaehler = 0;
async function aufraeumen(c) { if (++zaehler % 60) return; const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - MAX))) await c.delete(x); }
const laeuft = new Map();
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || e.request.destination !== 'image' || !WIRTE.test(u.hostname)) return;
  e.respondWith((async () => {
    const c = await caches.open(LAGER).catch(() => null), da = await c?.match(u.href).catch(() => null);
    const holen = () => { let p = laeuft.get(u.href); if (!p) { p = laden(u.href, c).finally(() => laeuft.delete(u.href)); laeuft.set(u.href, p); } return p.then(r => r.clone()); };
    if (da) { if (Date.now() - da.headers.get('X-Zeit') > ALT) e.waitUntil(holen().catch(() => {})); return da; }
    const r = await holen().catch(() => fetch(e.request)); if (c) e.waitUntil(aufraeumen(c).catch(() => {})); return r;
  })());
});
