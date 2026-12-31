'use strict';
// Sicherheitsnetz fuer alle Daten von Sleeper und ESPN. Laeuft vor jedem anderen Skript und umschliesst jeden Abruf der Website:
//  1. Beide Dienste gibt es unter zwei Adressen mit denselben Daten. Antwortet die eine nicht oder zu langsam, fragt die Seite die andere
//  2. Scheitern beide, folgt nach einer kurzen Pause ein zweiter Durchgang (auf dem Handy bricht der erste Abruf nach dem Aufwachen oft ab)
//  3. Danach gilt die letzte Kopie auf dem Geraet (in v2 macht das quelle.js)
//     Auch wenn ein Dienst nur haengt: nach WARTE Millisekunden erscheint die Kopie, die Antwort laeuft im Hintergrund weiter
//  4. Fuer den NFL-Spielplan liegt eine eigene Kopie auf unserer Website: spielplan.json, von GitHub erneuert (.github/spielplan.ps1),
//     fuer Aufstellungen, Kader, NFL-Tabellen und Statistiken ebenso kopien.json (.github/kopien.ps1)
window.SICHER = (() => {
  const echt = window.fetch.bind(window), PLANDATEI = '../spielplan.json', KOPIEN = '../kopien.json', FACH = 'bnfl-kopie', TAG = 864e5, GEDULD = 2500, KOPF = 8000, FRIST = 25e3, PAUSE = 900, WARTE = 5000, MUEDE = 6e4, GROSS = 15e5;
  const PAARE = [['https://api.sleeper.app/', 'https://api.sleeper.com/'], ['https://site.api.espn.com/', 'https://site.web.api.espn.com/']], PLAN = /^https:\/\/site\.(?:web\.)?api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/, PUNKTE = /\/matchups\/\d+|\/stats\/nfl\/\d{4}\/\d+\?/, OHNE = /\/summary\?event=/;
  const muede = {}, dienst = u => /sleeper/.test(u) ? 's' : 'e';  // Dienst -> bis wann er als haengend gilt: So lange erscheint die Kopie fast sofort
  const lieber = {}, gelegt = {}, alt = {}, schlaf = ms => new Promise(r => setTimeout(r, ms));  // lieber: Dienst -> Adresse, die zuletzt ging
  // Ein Versuch: die ganze Antwort muss ankommen, nicht nur ihr Anfang
  function versuch(u, o) {
    const c = new AbortController(), weg = () => c.abort(); o?.signal?.addEventListener('abort', weg);
    let t = setTimeout(weg, KOPF); const p = (async () => { try { const r = await echt(u, {...o, signal: c.signal}); clearTimeout(t); t = setTimeout(weg, FRIST); if (!r.ok) { if (r.status < 500 && ![403, 408, 429].includes(r.status)) return new Response(null, {status: r.status}); throw Error(`HTTP ${r.status}`); } return new Response(await r.text(), {status: 200, headers: {'Content-Type': 'application/json'}}); } finally { clearTimeout(t); o?.signal?.removeEventListener('abort', weg); } })();
    return {p, weg};
  }
  // Erst die eine Adresse. Scheitert sie oder dauert es zu lange, kommt die andere dazu, die schnellere gewinnt
  function rennen(urls, o) {
    return new Promise((ja, nein) => { const l = []; let offen = 0, fertig = false, uhr;
      const los = i => { if (fertig || i >= urls.length || l[i]) return; offen++; l[i] = versuch(urls[i], o); l[i].p.then(r => { if (fertig) return; fertig = true; clearTimeout(uhr); l.forEach((x, k) => k !== i && x.weg()); ja([r, i]); }, e => { offen--; if (fertig) return; if (i + 1 < urls.length && !l[i + 1] && !o?.signal?.aborted) los(i + 1); else if (!offen) { fertig = true; clearTimeout(uhr); nein(e); } }); };
      los(0); uhr = setTimeout(() => los(1), GEDULD); });
  }
  const oeffne = () => window.caches ? caches.open(FACH).catch(() => null) : Promise.resolve(null), schluessel = (paar, u) => paar ? u.replace(paar[1], paar[0]) : u;
  async function lege(k, r) { try { const t = await r.text(); if (t.length < GROSS) await (await oeffne())?.put(k, new Response(t, {headers: {'Content-Type': 'application/json', 'x-z': String(Date.now())}})); } catch {} }
  // Hinweis oben, wenn Spielplan oder Punkte nur noch aus einer aelteren Kopie kommen
  function zeig() {
    let e = document.getElementById('qalt'); const z = Math.min(...Object.values(alt)); if (!(Date.now() - z > 9e5) || !Number.isFinite(z)) { if (e) e.hidden = true; return; }
    const m = document.querySelector('main'); if (!m) return; if (!e) { e = document.createElement('p'); e.id = 'qalt'; e.setAttribute('role', 'status'); m.before(e); } const d = new Date(z), t = `NFL-Daten gerade nicht live. Stand ${d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'}) + ', '}${d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr`; e.hidden = false; if (e.textContent !== t) e.textContent = t;
  }
  const art = u => PLAN.test(u) ? 'plan' : PUNKTE.test(u) ? 'punkte' : '', merke = (u, z) => { const k = art(u); if (!k || window.QUELLE?.hol) return; if (z) alt[k] = z; else if (k in alt) delete alt[k]; else return; zeig(); };

  // ---------- Eigene Kopie des Spielplans: {z, j, w, typ, sp: {Week: [[id, Anstoss, fest, Stand, Art, [Gast, Name, Punkte, Bilanz], [Heim, ...]], ...]}}
  const eigen = {}, hole = (f = PLANDATEI) => eigen[f] && Date.now() - eigen[f].h < 6e5 ? eigen[f].p : (eigen[f] = {h: Date.now(), p: echt(`${f}?t=${Math.floor(Date.now() / 3e5)}`).then(r => { if (!r.ok) throw r.status; return r.json(); }).catch(e => { delete eigen[f]; throw e; })}).p;
  async function ausKopie(u) {
    const d = await hole(), q = new URL(u).searchParams, jahr = +(q.get('dates') || d.j), w = q.has('week') ? +q.get('week') + (q.get('seasontype') === '3' ? 18 : 0) : d.w; if (jahr !== d.j || !d.sp[w]) throw Error('nicht in der Kopie');
    const jetzt = Date.now(), team = (x, seite, i) => ({homeAway: seite, score: String(x[2]), team: {id: `${i}${x[0]}`, abbreviation: x[0], shortDisplayName: x[1], displayName: x[1]}, records: [{summary: x[3]}]});
    // Die Kopie kann aelter sein als der Anstoss: Dann laeuft das Spiel, nach fuenf Stunden ist es vorbei
    const events = d.sp[w].map(([id, z, fest, st, name, a, h]) => { if (!/POSTPONED|CANCEL/.test(name) && fest && st !== 'post' && z < jetzt) { st = jetzt - z > 18e6 ? 'post' : 'in'; name = st === 'post' ? 'STATUS_FINAL_UNBEKANNT' : 'STATUS_IN_PROGRESS'; } return {id, date: new Date(z).toISOString(), status: {type: {state: st, name}, displayClock: '', period: 0}, competitions: [{timeValid: !!fest, competitors: [team(h, 'home', id), team(a, 'away', id)]}]}; });
    merke(u, d.z); return new Response(JSON.stringify({leagues: [{season: {year: d.j, type: {type: d.typ}}}], season: {type: d.typ, year: d.j}, week: {number: d.w > 18 ? d.w - 18 : d.w}, events}), {headers: {'Content-Type': 'application/json', 'x-reserve': String(d.z)}});
  }

  window.fetch = async (u, o) => {
    if (typeof u !== 'string' || o?.method && o.method !== 'GET') return echt(u, o); const paar = PAARE.find(p => p.some(h => u.startsWith(h))); if (!paar && !u.startsWith('https://lm-api-reads.fantasy.espn.com/')) return echt(u, o);
    const kopie = !OHNE.test(u) && !window.QUELLE?.hol, k = schluessel(paar, u); let urls = [u];
    if (paar) { const h = paar.find(x => u.startsWith(x)), w = paar.find(x => x !== h); urls.push(w + u.slice(h.length)); const g = lieber[paar[0]]; if (g && g.z > Date.now() && urls[1].startsWith(g.h)) urls.reverse(); }
    const live = async () => { let fehler; for (let i = 0; i < 2; i++) {
      if (i) { if (o?.signal?.aborted || fehler?.name === 'AbortError') break; await schlaf(PAUSE); }
      try {
        const [r, n] = await rennen(urls, o); if (paar && n) lieber[paar[0]] = {h: paar.find(x => urls[n].startsWith(x)), z: Date.now() + 9e5}; delete muede[dienst(u)]; merke(u, 0);
        if (kopie && r.ok && Date.now() - (gelegt[k] || 0) > (art(u) ? 6e4 : 6e5)) { gelegt[k] = Date.now(); lege(k, r.clone()); } return r;
      } catch (e) { fehler = e; }
    } throw fehler; };
    const reserve = async () => { let c = null; if (kopie) try { c = await (await oeffne())?.match(k); } catch {} const z = +c?.headers.get('x-z') || 0;
    if (PLAN.test(u)) try { const d = await hole(); if (!c || d.z > z) return await ausKopie(u); } catch {}
      else try { const d = await hole(KOPIEN), n = schluessel(paar, u).split('?_')[0]; if (n in d.d && d.z[n] > z) { merke(u, d.z[n]); return new Response(JSON.stringify(d.d[n]), {headers: {'Content-Type': 'application/json', 'x-reserve': String(d.z[n])}}); } } catch {}
      if (c) merke(u, z); return c; };
    const p = live(); let uhr; try { const r = await Promise.race([p, new Promise(r => { uhr = setTimeout(r, muede[dienst(u)] > Date.now() ? 500 : WARTE); })]); if (r) return r; } catch (e) { const r = !o?.signal?.aborted && await reserve(); if (r) return r; throw e; } finally { clearTimeout(uhr); }
    muede[dienst(u)] = Date.now() + MUEDE; p.catch(() => {}); return await reserve() || p;
  };
  setTimeout(async () => { try { const c = await oeffne(); for (const k of await c?.keys() || []) { const r = await c.match(k); if (Date.now() - (+r?.headers.get('x-z') || 0) > 21 * TAG) c.delete(k); } } catch {} }, 25e3);  // alte Kopien wegraeumen
  return {ausKopie};
})();
