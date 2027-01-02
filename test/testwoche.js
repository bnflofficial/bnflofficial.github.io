'use strict';
// Testwoche: zufaellige Paarungen fuer alle 16 Teams, um Live-Punkte, Aufstellungen und den NFL-Spieltag gemeinsam zu testen.
// Die Paarungen liegen in den Liga-Einstellungen (tw = {w: Week, z: Zeit, l: [[Nr, Nr], ...]}) und stehen nie im Spielplan: Tabelle, Rekorde, Playoffs und Brezel Bowl kennen sie nicht.
// Aufstellung, Punkte und Match-Ansicht sind die echten (fantasy.js, app.js, match.js)
window.TESTW = (() => {
  const SL = window.SLEEPER, jetzt = Math.max(...Object.keys(SL.liga).map(Number)); let alt = '', l = [], S, zeige, esc, sp, zahl, echte = () => [], ergebnis = '';
  const roh = () => FAN.E().tw, name = n => MARKT.zeig(String(n)), hier = () => /^#testwoche(-|$)/.test(location.hash);
  function spiele() { const t = roh(), k = t ? JSON.stringify(t) : ''; if (k !== alt) { alt = k; l = t ? t.l.map(([a, b]) => ({s: jetzt, w: t.w, typ: 'TEST', a: name(a), b: name(b), offen: true})) : []; } return l; }
  const spiel = (t, w) => spiele().find(g => (g.a === t || g.b === t) && (!w || g.w === +w)), week = () => window.NF?.stand?.jahr === jetzt ? Math.min(17, NF.stand.w) : window.WOCHE;
  const misch = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  function lose() {  // neue Paarungen, ohne die echten Matches dieser Week und ohne die der letzten Auslosung
    const w = week(), nr = Object.keys(SL.roster[jetzt]), k = (a, b) => [a, b].sort().join('|'), war = new Set([...echte(w).map(g => k(g.a, g.b)), ...spiele().map(g => k(g.a, g.b))]); let p = [];
    for (let i = 0; i < 200; i++) { const r = misch(nr); p = r.filter((_, j) => j % 2 === 0).map((a, j) => [a, r[j * 2 + 1]]); if (!p.some(([a, b]) => war.has(k(name(a), name(b))))) break; }
    FAN.aendere(x => { x.tw = {w, z: Date.now(), l: p}; }, `Testwoche für Week ${w} ausgelost`);
  }
  // Vergleicht unsere Punkte mit denen von Sleeper, fuer alle Spieler der Liga, deren NFL-Spiel begonnen hat
  async function pruefe() {
    const w = roh()?.w || week(); ergebnis = 'Wird verglichen …'; neu();
    try {
      const [m, wir] = await Promise.all([FAN.echt(`https://api.sleeper.app/v1/league/${SL.liga[jetzt]}/matchups/${w}`, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); }), FAN.statistik(w, true)]), da = new Map();
      for (const y of m) for (const [id, p] of Object.entries(y.players_points || {})) { const t = NF.team(id), g = t && NF.inWoche(w, t); if (g && g.st !== 'pre') da.set(id, [p, wir[id] || 0]); }
      const x = [...da].filter(([, [a, b]]) => Math.abs(a - b) > .011), um = new Date().toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'});
      ergebnis = !da.size ? 'Noch hat kein Spieler der Liga gespielt.' : `<b>${da.size - x.length} von ${da.size}</b> Spielern haben dieselben Punkte wie in Sleeper, Stand ${um} Uhr.${x.length ? `</p><ul>${x.slice(0, 12).map(([id, [a, b]]) => `<li><span>${esc(sp(id)[0])}</span><b>${zahl(b)}</b><small>Sleeper ${zahl(a)}</small></li>`).join('')}</ul><p class="leise">Während ein Spiel läuft, ist Sleeper dabei oft bis zu einer Minute später dran.` : ''}`;
    } catch { ergebnis = 'Der Vergleich hat nicht geklappt. Versuche es in einer Minute noch einmal.'; } neu();
  }
  const neu = () => { if (hier() && !document.querySelector('dialog[open]')) zeige(true); };
  const chef = () => FAN.commish(), fuss = () => `<section class="band twf"><h2>Testwoche</h2><p>Die Paarungen sind zufällig, alles andere ist echt: eigene Aufstellung, Anstoßzeiten, Sperre ab Anstoß und Live-Punkte vom NFL-Spieltag. Das Ergebnis zählt nirgends mit.</p>
    <div class="wahl"><a class="knopf voll" href="#aufstellung">Meine Aufstellung</a><button type="button" class="knopf" data-tw="pruef">Punkte mit Sleeper vergleichen</button>${chef() ? `<button type="button" class="knopf" data-tw="los">Neu auslosen</button><button type="button" class="knopf" data-tw="ende">Testwoche beenden</button>` : ''}</div>${ergebnis ? `<div class="twe" role="status"><p>${ergebnis}</p></div>` : ''}</section>`;
  const leer = () => `<section class="band"><h2>Testwoche</h2><p>Zufällige Paarungen für alle 16 Teams in Week ${week()}, mit echten Live-Punkten vom NFL-Spieltag. Sie zählt nicht für Tabelle, Rekorde oder den Brezel Bowl.</p>${chef() ? '<p class="wahl"><button type="button" class="knopf voll" data-tw="los">Testwoche auslosen</button></p>' : '<p class="leise">Gerade läuft keine Testwoche. Ein Commissioner kann sie auslosen.</p>'}</section>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tw]'); if (!b) return; const a = b.dataset.tw; if (a === 'pruef') return pruefe();
    if (spiele().length && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = a === 'los' ? 'Wirklich neu auslosen?' : 'Wirklich beenden?'; return; }
    try { if (a === 'los') lose(); else FAN.aendere(x => { delete x.tw; }, 'Testwoche beendet'); ergebnis = ''; history.replaceState(history.state, '', '#testwoche'); zeige(true); scrollTo(0, 0); } catch (x) { FAN.hinweis(esc(x.message), 6000); }
  });
  addEventListener('bnfl-liga', () => { const v = alt; spiele(); if (v !== alt) { if (hier()) neu(); else if (/^(#start)?$|^#aufstellung/.test(location.hash) && !document.querySelector('dialog[open]')) zeige(true); } });
  return {spiele, spiel, da: () => spiele().length > 0, zeigt: () => spiele().length > 0 || chef(), start: o => { ({S, zeige, esc, sp, zahl} = o); echte = o.echte; S.testwoche = t => { const g = spiel(t) || spiel(window.Cloud?.wer?.team) || spiele()[0]; return g ? o.match(g) + fuss() : leer(); }; }};
})();
