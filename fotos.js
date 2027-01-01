'use strict';
// Fotospeicher der Website: Spielerfotos, Helme und NFL-Logos bleiben auf dem Geraet und muessen nicht jedes Mal neu geladen werden.
// Auch die Bausteine der App (CSS und Skripte mit ?v=, dazu die Schrift) bleiben hier: So steht die Seite beim naechsten Oeffnen fast sofort.
// Eine neue Version hat eine neue Adresse und wird deshalb immer frisch geholt. Seite, Daten und Punkte laufen unveraendert am Speicher vorbei.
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
// ---------- Bausteine der App
const APP = 'bnfl-app-1', baustein = u => u.origin === location.origin && (/\.(js|css)$/.test(u.pathname) && u.searchParams.has('v') || /\/schrift\/[^/]+\.ttf$/.test(u.pathname)), jeUrl = new Map();
// Kurz nach dem Hochladen kann ein Server noch die alte Datei liefern. Deshalb wird jede Kopie nach zehn Minuten genau einmal nachgeprueft (X-Fest)
async function lege(c, u, r, fest) { if (r.ok && r.status === 200 && !r.redirected && !/html/.test(r.headers.get('Content-Type') || '')) await c.put(u, new Response(await r.blob(), {headers: {'Content-Type': r.headers.get('Content-Type') || '', 'X-Zeit': String(Date.now()), ...(fest ? {'X-Fest': '1'} : {})}})); }
async function pflege(liste) {
  const c = await caches.open(APP), soll = new Set(liste.map(u => new URL(u, location).href).filter(u => baustein(new URL(u)))), pfade = new Set([...soll].map(u => new URL(u).pathname));
  for (const k of await c.keys()) if (pfade.has(new URL(k.url).pathname) && !soll.has(k.url)) await c.delete(k);  // alte Versionen
  for (const u of soll) try { const da = await c.match(u); if (!da) await lege(c, u, await fetch(u)); else if (!da.headers.get('X-Fest') && Date.now() - da.headers.get('X-Zeit') > 6e5) await lege(c, u, await fetch(u, {cache: 'no-cache'}), true); } catch {}
}
self.addEventListener('message', e => { if (Array.isArray(e.data?.app)) e.waitUntil(pflege(e.data.app)); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.cache === 'reload' || e.request.cache === 'no-store') return; const u = new URL(e.request.url); if (!baustein(u)) return;
  e.respondWith(caches.open(APP).then(c => c.match(u.href)).catch(() => null).then(r => r || fetch(e.request)));
});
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
// ---------- Mitteilungen: kommen vom Server auch bei geschlossener App an. Antippen oeffnet die passende Seite
self.addEventListener('push', e => { let x = {}; try { x = e.data.json(); } catch {} e.waitUntil(self.registration.showNotification(x.titel || 'BNFL', {body: x.text || '', icon: 'img/app/app-192.png', badge: 'img/app/app-192.png', lang: 'de', tag: x.tag || undefined, renotify: !!x.tag, data: {url: x.url || ''}})); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const h = /^#[a-z0-9-]*$/i.test(e.notification.data?.url || '') ? e.notification.data.url : '', ziel = new URL(`./${h}`, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(async l => { const s = self.registration.scope, c = l.find(x => x.url.startsWith(s) && !x.url.startsWith(`${s}test/`)); if (!c) return self.clients.openWindow(ziel); await c.focus().catch(() => {}); c.postMessage({seite: h}); }));
});
