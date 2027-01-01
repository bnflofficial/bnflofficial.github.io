'use strict';
// Gemeinsamer Speicher fuer alle Coaches (Firebase Realtime Database, ohne Zusatzbibliothek). Nur aktiv, wenn CLOUD.db gesetzt ist, sonst bleibt alles in diesem Browser.
// Jede Aenderung kommt ueber eine stehende Verbindung sofort bei allen an. live/markt = Kader, Antraege, Trades; live/liga = Einstellungen; live/com = Commissioner-Rechte; live/auf = Aufstellungen
// Gleichzeitige Aenderungen: Jeder Stand traegt eine Nummer n, die Datenbank nimmt nur n+1 an. War jemand schneller, wird dieselbe Aktion auf dem neuen Stand noch einmal ausgefuehrt und geprueft.
window.NETZ = (() => {
  const db = window.CLOUD?.db?.replace(/\/$/, ''); if (!db) return null;
  let S = {}, da = false, gemeldet, quelle = null, letzt = 0, laeuft = false, fehlt = false, versatz = null; const erst = new Promise(r => { gemeldet = r; }), horcher = {}, reihe = [];
  const wer = () => window.Cloud?.wer, kann = () => wer()?.rolle === 'coach', warte = ms => new Promise(r => setTimeout(r, ms));
  const adresse = async (p, mit) => `${db}/${p.split('/').map(encodeURIComponent).join('/')}.json${mit ? `?auth=${encodeURIComponent(await Cloud.marke())}` : ''}`;
  async function hole(p, mit) { const r = await fetch(await adresse(p, mit), {cache: 'no-store'}); if (!r.ok) throw Object.assign(Error('Das hat nicht geklappt.'), {art: r.status}); return r.json(); }
  async function setze(p, o) {
    const u = await adresse(p, true), a = new AbortController(), t = setTimeout(() => a.abort(), 12000);
    try { const r = await fetch(u, {method: 'PUT', body: JSON.stringify(o), signal: a.signal}); if (!r.ok) throw Object.assign(Error(r.status === 401 || r.status === 403 ? 'Dafür fehlt die Berechtigung. Melde dich ab und noch einmal an.' : 'Das hat nicht geklappt.'), {art: r.status}); return await r.json(); } finally { clearTimeout(t); }
  }

  // ---------- Empfang
  const lege = (o, p, d) => { const t = p.split('/').filter(Boolean).map(decodeURIComponent); if (!t.length) return d || {}; let x = o; for (const k of t.slice(0, -1)) x = x[k] && typeof x[k] === 'object' ? x[k] : x[k] = {}; if (d === null) delete x[t.at(-1)]; else x[t.at(-1)] = d; return o; };
  const zeigeStand = () => { const e = document.getElementById('netz'), an = da && quelle?.readyState === 1; if (e) { e.textContent = an ? 'Live verbunden' : 'Verbindung wird gesucht'; e.className = an ? 'an' : ''; } };
  const verteile = k => { if (k === 'markt' || k === 'liga') { if (reihe.some(o => o.k === k)) return; } horcher[k]?.(); };
  function nimm(e, teil) {
    letzt = Date.now(); let {path: p, data: d} = JSON.parse(e.data); const k = p.split('/')[1];
    if (p === '/' && !teil) S = d || {}; else if (teil) for (const x in d) S = lege(S, `${p}/${x}`, d[x]); else { if (/^\/(markt|liga)$/.test(p) && d && S[k]?.n > d.n) return; S = lege(S, p, d); }
    da = true; gemeldet(); zeigeStand(); for (const x of k ? [k] : teil ? Object.keys(d) : ['liga', 'com', 'markt', 'auf']) verteile(x);
  }
  let ruht = 0;
  function verbinde() {
    quelle?.close(); letzt = Date.now(); quelle = new EventSource(`${db}/live.json`); quelle.addEventListener('put', e => nimm(e, false)); quelle.addEventListener('patch', e => nimm(e, true));
    quelle.addEventListener('keep-alive', () => { letzt = Date.now(); }); quelle.onopen = zeigeStand; quelle.onerror = zeigeStand;
  }
  // Die Datenbank meldet sich alle 30 Sekunden. Bleibt das aus (Handy war im Schlaf, Netz weg), neu verbinden
  const pruefe = () => { if (!quelle) return; if (!document.hidden && (quelle.readyState === 2 || Date.now() - letzt > 75000)) verbinde(); zeigeStand(); };
  setInterval(pruefe, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden && quelle) { if (Date.now() - letzt > 35000) verbinde(); pruefe(); } }); addEventListener('online', () => { if (!document.hidden) verbinde(); });
  // Der Server laesst je Browser nur sechs Verbindungen zu, geteilt von allen Tabs. Ein Tab im Hintergrund gibt seine frei, beim Zurueckkommen verbindet pruefe() neu
  setInterval(() => { if (!document.hidden) ruht = 0; else if (da && !reihe.length && ++ruht > 2 && quelle?.readyState !== 2) quelle?.close(); }, 1500);

  // ---------- Senden
  async function fuehre(o) {
    let fehl = 0;
    for (let i = 0; i < 12; i++) {
      const b = S[o.k] || null; N.wieder = true; let neu; try { neu = o.f(b ? JSON.parse(b.json) : null); } finally { N.wieder = false; } if (neu === undefined) return;
      const x = {json: JSON.stringify(neu), n: (b?.n || 0) + 1, von: wer()?.team || ''};
      try { await setze(`live/${o.k}`, {...x, z: {'.sv': 'timestamp'}}); if (!(S[o.k]?.n > x.n)) S[o.k] = x; return; }
      catch (e) {
        const s = await hole(`live/${o.k}`).catch(() => undefined); if (s === undefined) { if (++fehl > 3) throw Error('Keine Verbindung. Deine letzte Änderung wurde nicht gespeichert.'); await warte(1200 * fehl); continue; }
        if (s?.n === x.n && s.json === x.json && s.von === x.von) { S[o.k] = s; return; }  // kam trotz abgebrochener Antwort an
        const gleich = (s?.n || 0) === (b?.n || 0); S[o.k] = s; if (!s) delete S[o.k]; if (gleich) { if (e.art === 401 || e.art === 403 || ++fehl > 3) throw e.art ? e : Error('Keine Verbindung. Deine letzte Änderung wurde nicht gespeichert.'); } await warte(80 + Math.random() * 400);
      }
    }
    throw Error('Gerade ändern sehr viele gleichzeitig etwas. Versuche es noch einmal.');
  }
  async function los() {
    if (laeuft) return; laeuft = true; fehlt = false;
    while (reihe.length) { const o = reihe[0]; let f = null; try { await fuehre(o); } catch (e) { f = e; } reihe.shift(); if (f) { fehlt = !o.still; console.warn('Netz:', f.message); if (!o.still) FAN.hinweis(`<b>Nicht gespeichert.</b> ${f.message.replace(/[<>&]/g, '')}`, 9000); } else o.gut?.(); if (!reihe.some(y => y.k === o.k)) horcher[o.k]?.(); }
    laeuft = false; fertig.splice(0).forEach(r => r(!fehlt));
  }
  const fertig = []; addEventListener('beforeunload', e => { if (reihe.some(o => !o.still)) e.preventDefault(); });
  // Uhr der Datenbank, damit eine falsch gestellte Uhr am Geraet keine Auswertung zu frueh ausloest
  let holtUhr = null; const uhr = () => holtUhr ??= (async () => { const a = Date.now(), z = await setze(`uhr/${Cloud.uid()}`, {'.sv': 'timestamp'}), b = Date.now(); if (typeof z === 'number') versatz = Math.abs(z - (a + b) / 2) < 1500 ? 0 : Math.round(z - (a + b) / 2); })().catch(() => { holtUhr = null; });

  const N = {wieder: false, halte: null, erst: Promise.race([erst, warte(12000)]).then(() => { if (!da) throw Error('Keine Verbindung zur Datenbank.'); }), get da() { return da; }, get s() { return S; }, kann, hole, setze, uhr, get versatz() { return versatz || 0; }, uhrDa: () => versatz !== null,
    stand: k => S[k] ? JSON.parse(S[k].json) : null, bei: (k, f) => { horcher[k] = f; }, ruhig: k => !reihe.some(o => o.k === k), fertig: () => laeuft || reihe.length ? new Promise(r => fertig.push(r)) : Promise.resolve(true),
    op: (k, f, {gut, still} = {}) => { reihe.push({k, f, gut, still}); los(); },
    pruefe: () => { if (!da) throw Error('Noch keine Verbindung zur Datenbank. Versuche es in ein paar Sekunden noch einmal.'); if (!kann()) throw Error('Melde dich zuerst als Coach an.'); },
    // Aufstellung eines Teams, unabhaengig von allen anderen Aenderungen
    auf: async (t, w, o) => { const x = {json: JSON.stringify(o), von: wer()?.team || ''}, p = `/auf/${encodeURIComponent(t)}/w${w}`; S = lege(S, p, x); for (let i = 0; ; i++) try { await setze(`live/auf/${t}/w${w}`, x); return; } catch (e) { if (!e.art && i < 3) { await warte(1200 * (i + 1)); continue; } const s = await hole(`live/auf/${t}/w${w}`).catch(() => null); S = lege(S, p, s); horcher.auf?.(); FAN.hinweis(`<b>Aufstellung nicht gespeichert.</b> ${e.art ? e.message : 'Keine Verbindung.'}`, 9000); return; } }};
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', verbinde) : verbinde(); return N;
})();
