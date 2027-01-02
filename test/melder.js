'use strict';
// Mitteilungspunkte mit Zahlen an Menue, Reitern und Teamsymbol. Rot = faellt aus oder Platz leer, Gelb = fraglich oder noch zu erledigen, Neonblau = neu.
// Gezaehlt wird nur fuer das eigene Team. Blaue Punkte verschwinden, sobald die Seite dazu offen war.
window.MELDER = ({jetzt, O, G, X}) => {
  const KEY = 'bnfl-gemeldet', TAG = 864e5, lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }; let da = lies(), probe = false;
  const merke = (k, x) => { da = {...lies(), [k]: x}; try { localStorage.setItem(KEY, JSON.stringify(da)); } catch {} }, ich = () => window.Cloud?.wer?.team || '', seit = k => da[k] || Date.now() - TAG, hier = h => location.hash === h || location.hash === `${h}-${ich()}`;
  const wort = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
  // Aufstellung der laufenden Week, nur wenn das Team auch spielt
  function aufstellung(t) {
    const k = window.AUFCHECK?.kurz(t); if (!k || k.aus || ![...O, ...G].some(g => g.s === jetzt && g.w === k.w && (g.a === t || g.b === t)) && !window.TESTW?.spiel(t, k.w)) return {};
    return {rot: k.rot, gelb: k.gelb};
  }
  // Keeper: gelb in den letzten zwei Wochen vor dem Keeperday, solange nichts abgegeben ist
  function keeper(t) {
    const C = window.Cloud, ph = X.phase?.(), j = ph && ph.j + (ph.p.k === 'zu'), kd = C?.termine?.[j]?.keeperday, uhr = C?.uhr?.() || Date.now(); return kd && uhr < kd && kd - uhr < 14 * TAG && !C.abgaben?.[j]?.[t] ? 1 : 0;
  }
  function markt(t) {
    const M = window.MARKT; if (!M?.d) return {trade: 0, waiver: 0, antrag: 0}; const n = M.nr(t);
    if (hier('#trade-angebote')) merke('trade|' + t, Date.now()); if (hier('#waiver-verlauf')) merke('waiver|' + t, Date.now());
    return {antrag: M.antraege(t).length, trade: M.anMich(t) + M.trades().filter(x => (x.a === n || x.par?.includes(n)) && (x.zu > seit('trade|' + t) && /^(fertig|abgelehnt|ungueltig|veto)$/.test(x.st) || x.bed?.some(b => b.z > seit('trade|' + t)))).length, waiver: M.d.tx.filter(x => x.art === 'waiver' && x.n === n && x.z > seit('waiver|' + t)).length};
  }
  function neues() {
    const l = window.NEUES?.liste || []; if (!l.length) return 0; if (hier('#updates')) merke('neues', l[0][1]); const i = l.findIndex(x => x[1] === da.neues); return i >= 0 ? i : l.filter(x => x[0] === l[0][0]).length;
  }
  function zaehle() {
    if (probe) return {auf: {rot: 2, gelb: 1}, news: 4, trade: window.MARKT ? 1 : 0, waiver: 2, keeper: 1, neu: 3};
    const t = ich(), neu = neues(); if (!t) return {auf: {}, news: 0, trade: 0, waiver: 0, keeper: 0, neu};
    if (window.PR?.da && hier('#news')) merke('news|' + t, Date.now());
    return {auf: aufstellung(t), news: window.PR?.da ? PR.seit(t, seit('news|' + t)) : 0, ...markt(t), keeper: keeper(t), neu};
  }
  const TEXT = {rot: n => wort(n, 'Starter fällt aus oder fehlt', 'Starter fallen aus oder fehlen'), gelb: n => wort(n, 'Starter fraglich', 'Starter fraglich')};
  const punkt = (art, n, text) => n ? `<b class="mp ${art}" title="${text}">${n > 99 ? '99+' : n}<span class="nur"> ${text.replace(/^\d+ /, '')}</span></b>` : '';
  function setze(e, html) { if (!e) return; let p = e.querySelector(':scope>.mps'); if (!html) return p?.remove(); if (p && p.dataset.h === html) return; if (!p) { p = document.createElement('span'); p.className = 'mps'; e.append(p); } p.dataset.h = html; p.innerHTML = html; }
  function male() {
    const z = zaehle(), v2 = !!window.MARKT, blau = (n, eins, viele) => punkt('blau', n, wort(n, eins, viele)), kp = punkt('gelb', z.keeper, '1 Keeper-Abgabe offen');
    const auf = punkt('rot', z.auf.rot, TEXT.rot(z.auf.rot)) + punkt('gelb', z.auf.gelb, TEXT.gelb(z.auf.gelb)), news = blau(z.news, 'Spieler mit neuen Meldungen', 'Spieler mit neuen Meldungen'), trade = blau(z.trade, 'Neuigkeit zu Trades', 'Neuigkeiten zu Trades'), neu = blau(z.neu, 'Neuerung auf der Website', 'Neuerungen auf der Website'), waiver = blau(z.waiver, 'Waiver-Ergebnis', 'Waiver-Ergebnisse');
    const chat = blau(probe ? 2 : window.CHT?.neu() || 0, 'neue Nachricht im Chat', 'neue Nachrichten im Chat'), seite = {'#chat': chat, '#aufstellung': auf, '#news': news, '#trade-angebote': trade, '#waiver-verlauf': waiver, '#waiver-antraege': blau(z.antrag, 'Antrag läuft', 'Anträge laufen'), '#keeperday': kp, '#coach': kp, '#updates': neu};
    [...(document.querySelector('.unter')?.querySelectorAll('a') || []), ...document.querySelectorAll('.menue .mli a,.schnell a')].forEach(a => setze(a, (seite[a.hash] || '') + (v2 && a.id === 'saufst' ? news : '')));  // v2: Die News liegen bei der Aufstellung
    const haupt = {'#teams': blau(z.neu + (v2 ? 0 : z.news), 'Neuigkeit in Liga', 'Neuigkeiten in Liga') + (v2 ? '' : kp), '#waiver': blau(z.trade + z.waiver, 'Neuigkeit im Markt', 'Neuigkeiten im Markt') + kp};
    document.querySelectorAll('body>header>nav a').forEach(a => setze(a, haupt[a.hash] || '')); setze(document.getElementById('wer'), chat + trade + kp);
  }
  let r = 0; const bald = () => { if (!r) r = requestAnimationFrame(() => { r = 0; male(); }); };
  const kopf = document.querySelector('body>header'); new MutationObserver(bald).observe(kopf, {childList: true, subtree: true}); new MutationObserver(bald).observe(document.getElementById('inhalt'), {childList: true});
  for (const n of ['hashchange', 'bnfl-markt', 'bnfl-aufstellung', 'storage']) addEventListener(n, () => { if (n === 'storage') da = lies(); bald(); });
  setInterval(() => { if (!document.hidden) male(); }, 5000); male();
  return {male, probe: an => { probe = an; male(); }};
};
