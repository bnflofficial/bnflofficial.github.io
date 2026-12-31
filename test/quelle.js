'use strict';
// Absicherung fuer alle Daten von aussen. Sleeper und ESPN sind nur Lieferanten: Faellt einer aus, laeuft die App weiter.
//  1. Normalfall: die Antwort des Lieferanten, eine Kopie bleibt im Browser liegen
//  2. Spielerstatistik einer Week, Sleeper weg: aus den Spielberichten von ESPN gerechnet (espnpunkte.js)
//  3. Sonst die letzte Kopie. Wie alt sie ist, steht dann oben auf der Seite
// Muss vor allen anderen Skripten laufen, die etwas abrufen
window.QUELLE = (() => {
  const echt = window.fetch.bind(window), FACH = 'bnfl-v2-quelle', TAG = 864e5, FRIST = 9000, PAUSE = 3e4, HALT = 21;
  const HOST = /^https:\/\/(api\.sleeper\.(?:app|com)|site\.(?:web\.)?api\.espn\.com|lm-api-reads\.fantasy\.espn\.com|api\.fantasycalc\.com)\//, OHNE = /\/summary\?event=/, WOCHE = /^https:\/\/api\.sleeper\.com\/stats\/nfl\/(\d{4})\/(\d+)\?/, PLAN = /\/nfl\/scoreboard/;
  const pause = {}, gelegt = {}, alt = {}; let fach = null;  // pause: Lieferant -> bis wann nicht mehr gefragt wird. alt: Lieferant -> Stand der Kopie
  const oeffne = () => fach ??= (window.caches ? caches.open(FACH) : Promise.reject()).catch(() => null);
  const lege = async (k, text) => { try { await (await oeffne())?.put(k, new Response(text, {headers: {'Content-Type': 'application/json', 'x-z': String(Date.now())}})); } catch {} };
  const hol = async k => { try { const r = await (await oeffne())?.match(k); return r ? {r, z: +r.headers.get('x-z') || 0} : null; } catch { return null; } };
  const antwort = o => new Response(JSON.stringify(o), {headers: {'Content-Type': 'application/json'}});

  // ---------- Hinweis oben: nur wenn NFL-Spielplan oder Punkte nicht aktuell sind
  function zeig() {
    let e = document.getElementById('qalt'); const z = Math.min(...Object.values(alt)); if (!Number.isFinite(z)) { if (e) e.hidden = true; return; }
    const m = document.querySelector('main'); if (!m) return; if (!e) { e = document.createElement('p'); e.id = 'qalt'; e.setAttribute('role', 'status'); m.before(e); }
    const d = new Date(z), heute = d.toDateString() === new Date().toDateString(), t = `NFL-Daten gerade nicht erreichbar. Stand ${heute ? '' : d.toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'}) + ', '}${d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr`; e.hidden = false; if (e.textContent !== t) e.textContent = t;
  }
  const frisch = k => { if (k in alt) { delete alt[k]; zeig(); } }, veraltet = (k, z) => { if (alt[k] !== z) { alt[k] = z; zeig(); } };

  // ---------- Spielerstatistik aus ESPN: Spieler -> Statistik, gleiche Schluessel wie bei Sleeper
  const SP = {}, laeuft = {}; let aktuell = false;
  function bericht(g) {  // Ein beendetes Spiel bleibt gespeichert, ein laufendes wird geholt, sobald es einen neuen Spielzug gibt
    const x = SP[g.id], a = x ? Date.now() - x.z : 0; if (x && (x.r.ende ? a < TAG / 4 : a < 6000 || a < 25000 && (!g.zug || x.r.hat.includes(g.zug.id)))) return x.r;
    return laeuft[g.id] ??= (async () => {
      const k = `https://bnfl.invalid/spiel2/${g.id}`; if (!x && g.st === 'post') { const c = await hol(k); if (c && Date.now() - c.z < TAG / 4) { SP[g.id] = {z: c.z, r: await c.r.json()}; return SP[g.id].r; } }
      try { const r = await ESPNP.hole(g.id); SP[g.id] = {z: Date.now(), r}; if (r.ende) lege(k, JSON.stringify({...r, hat: []})); return r; }
      catch (e) { if (x) return x.r; const c = await hol(k); if (c) return (SP[g.id] = {z: c.z, r: await c.r.json()}).r; throw e; }
    })().finally(() => { delete laeuft[g.id]; });
  }
  async function stat(w) {
    await NF.lade(w).catch(e => { if (!NF.geladen(w)) throw e; }); const l = NF.liste(w).filter(g => g.st !== 'pre' && !/POSTPONED|CANCEL/.test(g.art)), S = window.SLEEPER.spieler, D = window.MARKT?.d?.name || {}, je = {}, p = {};
    for (const id of new Set([...Object.keys(S), ...Object.keys(D)])) { const k = NF.team(id); if (k) (je[k] ??= []).push(id); }
    await Promise.all(l.map(async g => { const r = await bericht(g); for (const k of [g.a.k, g.h.k]) for (const id of je[k] || []) { const [n, pos] = S[id] || D[id], s = ESPNP.finde(r, k, n, pos === 'DEF'); if (s) p[id] = {...s, gp: 1}; } })); return p;
  }

  // ---------- Alle Abrufe laufen hier durch
  async function ersatz(u, host, fehler) {
    const w = WOCHE.exec(u); if (w && +w[1] === Math.max(...Object.keys(window.SLEEPER.liga).map(Number))) try { const p = await stat(+w[2]); aktuell = true; frisch('punkte'); return antwort(Object.entries(p).map(([player_id, stats]) => ({player_id, stats, week: +w[2]}))); } catch {}
    const c = await hol(u); if (!c) throw fehler; if (PLAN.test(u)) veraltet('plan', c.z); else if (w) veraltet('punkte', c.z); return c.r;
  }
  window.fetch = async (u, o) => {
    const host = typeof u === 'string' && (!o?.method || o.method === 'GET') && !OHNE.test(u) && HOST.exec(u)?.[1]; if (!host) return echt(u, o);
    if (pause[host] > Date.now()) try { return await ersatz(u, host, Error('Pause')); } catch {}  // ohne Kopie doch noch einmal fragen
    const p = echt(u, o); let uhr; try {
      const r = await Promise.race([p, new Promise((_, n) => { uhr = setTimeout(() => n(Error('Zeit')), FRIST); })]); if (!r.ok) { if (r.status < 500 && r.status !== 429 && r.status !== 403) return r; throw Error(r.status); }
      const rz = +r.headers.get('x-reserve'); if (rz) { const c = await hol(u); if (c && c.z > rz) { if (PLAN.test(u)) veraltet('plan', c.z); return c.r; } if (PLAN.test(u)) veraltet('plan', rz); return r; }  // aus der eigenen Kopie der Website (sicher.js)
      delete pause[host]; if (PLAN.test(u)) frisch('plan'); if (WOCHE.test(u)) { aktuell = false; frisch('punkte'); }
      if (Date.now() - (gelegt[u] || 0) > (PLAN.test(u) ? 6e4 : 6e5)) { gelegt[u] = Date.now(); r.clone().text().then(t => lege(u, t), () => {}); } return r;
    } catch (e) { if (o?.signal?.aborted) throw e; pause[host] = Date.now() + PAUSE; try { return await ersatz(u, host, e); } catch { if (e.message === 'Zeit') return p; throw e; } } finally { clearTimeout(uhr); }
  };
  // Alte Kopien wegraeumen, damit der Speicher klein bleibt
  setTimeout(async () => { try { const c = await oeffne(); for (const k of await c?.keys() || []) { const r = await c.match(k); if (Date.now() - (+r?.headers.get('x-z') || 0) > HALT * TAG) c.delete(k); } } catch {} }, 2e4);
  return {stat, antwort, hol, get veraltet() { return 'punkte' in alt; }, get wer() { return aktuell ? 'ESPN' : 'Sleeper'; }};
})();
