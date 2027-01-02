'use strict';
// LED-Tafel im Reiter Liga unter Updates: die neuesten Aenderungen auf der Website, gleiche Leuchtpunkte wie die grosse LED-Anzeige.
// Neue Eintraege kommen nach oben: [Datum JJJJ-MM-TT, Text, Seite oder leer]. Gezeigt wird, was auf die Tafel passt und hoechstens zwei Wochen alt ist
window.NEUES = ({esc}) => {
  const LISTE = window.NEUES.liste = [
    ['2027-01-02', 'Testwoche: zufällige Paarungen mit echten Live-Punkten vom NFL-Spieltag', '#testwoche'],
    ['2027-01-02', 'Viel mehr Spieler-News: alle Meldungen aus Sleeper, mit Einschätzung zum Aufklappen', '#news'],
    ['2027-01-01', 'Mitteilungen aufs Handy: Touchdowns, Endstände, Chat, News und Termine', '#mitteilungen'],
    ['2027-01-01', 'Spielerprofil im Glasstil mit Teamlogo im Kopf', '#waiver'],
    ['2027-01-01', 'Draft Room: Mock Drafts solo oder mit anderen Coaches', '#draftraum'],
    ['2027-01-01', 'Drei neue Poster in der Ruhmeshalle, Brezel Bowl IX auch im Banner', '#ruhmeshalle'],
    ['2027-01-01', 'Start-Hilfe: Expertenrang jetzt mit Position, z. B. RB 1st oder WR 2nd', '#starten'],
    ['2027-01-01', 'Neue Kleinbuchstaben für die BNFL-Schrift, umschalten unter Liga, Schrift', '#schrift'],
    ['2026-12-31', 'NFL-Spielplan zeigt nur noch Spieler von Teams, die in der Week ein Match haben', '#nfl'],
    ['2026-12-31', 'Rankings mit Platzierung: je nach Sortierung und Position', '#waiver'],
    ['2026-12-31', 'Alle Animationen ansehen: einzeln oder nacheinander', '#animationen'],
    ['2026-12-31', 'Champions mit Goldregen, Finale mit Lichtsäulen', '#start'],
    ['2026-12-31', 'Trades mit waagrechter Linie, Finale und Champions in den Farben des Bowl-Logos', '#start'],
    ['2026-12-31', 'Alle Animationen neu: Finale, Sieger, Trades, Startbild und LED-Anzeige', '#start'],
    ['2026-12-31', 'Neue Startanimation und schnellerer Start', '#start'],
    ['2026-12-31', 'Who should I start? Alle Spieler vergleichen mit Experten, Form und Matchup', '#starten'],
    ['2026-12-31', 'Spielerprofil: Trade, Waiver und Free Agent direkt starten', '#waiver'],
    ['2026-12-31', 'Neue Helme der Defenses: Titans, Jets, Texans, Broncos, Lions, Browns und Commanders', '#waiver'],
    ['2026-12-30', 'News: Auswahl zwischen eigenen und generellen News', '#news'],
    ['2026-12-30', 'Bedingungen an Trades lösen automatisch aus, sobald sie erfüllt sind', '#trade-angebote'],
    ['2026-12-30', 'Trades mit mehr als zwei Teams und mit Bedingungen, eigenes Team immer links', '#trade'],
    ['2026-12-30', 'Waiver-Reihenfolge als Tabelle mit allen Teams', '#waiver-reihenfolge'],
    ['2026-12-30', 'Kader als eigene Seite, Kaderwert auf der Teamseite', '#teams'],
    ['2026-12-30', 'NFL-Team der Spieler in Teamfarbe', '#match'],
    ['2026-12-30', 'NFL-Team bei jedem Spieler, auch in alten Matches, Drafts und im Team of the Week', '#match'],
    ['2026-12-29', 'LED: zufälliger Start, dazu NFL-Trades und Draft-News', '#nfl'],
    ['2026-12-29', 'Typische Football-Begriffe wie Catch und Rush bleiben Englisch', '#news'],
    ['2026-12-29', 'Ranking der Spieler mit Veränderung zur Vorwoche', '#waiver'],
    ['2026-12-29', 'Seite nach unten ziehen, um neu zu laden', '#start'],
    ['2026-12-29', 'Player of the Week als eigenes Banner', '#start'],
    ['2026-12-29', 'Waiver in den Playoffs: Tabelle nach Week 13, nur Teams mit Match', '#waiver-verlauf'],
    ['2026-12-29', 'Gewonnene Trophäen in den Teamkacheln', '#teams'],
    ['2026-12-29', 'Teamlogos statt Kürzel bei NFL-Spielen in der LED-Anzeige', '#nfl'],
    ['2026-12-29', 'Startanimation mit 3D-Logo und allen Teamlogos', '#start'],
    ['2026-12-29', 'Chat mit der Liga und einzelnen Coaches, oben rechts unter deinem Teamlogo', '#chat'],
    ['2026-12-29', 'Champions-Banner über den Tabellen jeder Saison', '#saison-2025-tabelle'],
    ['2026-12-29', 'Matchups mit Spielerbildern', '#match'],
    ['2026-12-29', 'Saison wechseln: Jahr unten links lang drücken oder dort noch einmal antippen', '#match'],
    ['2026-12-29', 'Spieler der Woche: die Besten aller BNFL-Teams mit Player of the Week', '#start'],
    ['2026-12-29', 'Finale: Logo des Brezel Bowls überall beim Match', '#match'],
    ['2026-12-29', 'Endergebnisse kommen jetzt aus den Aufstellungen in dieser App', '#match'],
    ['2026-12-29', 'Ausfallsicher: Punkte und Aufstellungen laufen weiter, wenn eine Datenquelle ausfällt', '#match'],
    ['2026-12-28', 'Matchup: Tipp auf die Week öffnet alle Weeks der Saison', '#match'],
    ['2026-12-28', 'Home-Button in der oberen Leiste', '#start'],
    ['2026-12-28', 'Matchup luftiger, Farbrand nur noch bei Spielern, die noch spielen', '#match'],
    ['2026-12-28', 'LED-Anzeige mit Rekorden, Spieler-News und großen NFL-News', '#start'],
    ['2026-12-28', 'Menüleiste unten jetzt auch am PC und Tablet', '#start'],
    ['2026-12-28', 'Gegner und Spielstand über der Aufstellung', '#aufstellung'],
    ['2026-12-28', 'Spielerfenster kompakt mit Tabs und Game Log'],
    ['2026-12-28', 'Neuer Reiter 2026 mit Week und Tabellen für BNFL, Conference und Division', '#match'],
    ['2026-12-28', 'Teams stehen jetzt im Reiter Liga', '#teams'],
    ['2026-12-28', 'Wert aus dem Ranking bei den Players und in jedem Kader', '#waiver'],
    ['2026-12-28', 'News direkt neben deiner Aufstellung', '#news'],
    ['2026-12-28', 'My Waiver: deine laufenden Anträge als eigener Tab', '#waiver-antraege'],
    ['2026-12-28', 'Players: alle Spieler auf einen Blick im Reiter Markt', '#waiver'],
    ['2026-12-28', 'Reports auf Deutsch oder Englisch', '#news'],
    ['2026-12-28', 'Trade kompakt auf einer Seite', '#trade'],
    ['2026-12-28', 'Handy: Menü unten, kompakte Seiten'],
    ['2026-12-28', 'Matchups als kompakte Liste ohne Bilder', '#match'],
    ['2026-12-28', 'Updates stehen jetzt im Reiter Liga', '#updates'],
    ['2026-12-28', 'Spielergesichter im Team of the Week', '#start'],
    ['2026-12-28', 'Mitteilungspunkte mit Zahlen am Menü'],
    ['2026-12-28', 'Aufstellung direkt unter den Teamlogos', '#aufstellung'],
    ['2026-12-28', 'Startseite aufgeräumt: alles im Hauptbanner', '#start'],
    ['2026-12-28', 'Angebote und Match direkt auf der Startseite', '#start'],
    ['2026-12-28', 'Neuer Reiter Markt für Waiver, Trades und Draft', '#waiver'],
    ['2026-12-28', 'LED-Anzeige zum Zuklappen'],
    ['2026-12-28', 'Ruhigere Farben und kürzeres Menü'],
    ['2026-12-28', 'Match-Seite mit Gegner und Feldposition', '#match'],
    ['2026-12-28', 'LED-Anzeige mit Projection und offenen Spielern'],
    ['2026-12-27', 'News zu den Spielern jedes Teams', '#news'],
    ['2026-12-27', 'NFL-Tabellen und Statistiken', '#nfl-tabellen'],
    ['2026-12-27', 'Suche für Spieler, Teams und Rekorde'],
    ['2026-12-27', 'Week und Aufstellung direkt im Hauptbalken'],
    ['2026-12-27', 'Beste Keeper überarbeitet'],
    ['2026-12-27', 'Live-Punkte und Bank im NFL-Spielplan', '#nfl'],
    ['2026-12-27', 'Throwback-Logos in Week 7 und Logo-Timeline', '#saison-2026-spiele-7'],
    ['2026-12-27', 'Themes für Halloween, Thanksgiving und mehr'],
    ['2026-12-27', 'Boxscore und Stats zu jedem NFL-Spiel', '#nfl'],
    ['2026-12-27', 'Aufstellungs-Check für Coaches', '#aufstellung'],
    ['2026-12-27', 'LED-Anzeige mit Live-Punkten'],
    ['2026-12-26', 'NFL-Spielplan mit allen BNFL-Spielern', '#nfl'],
    ['2026-12-26', 'Trade-Evaluator mit Spielerwerten', '#trade']].filter(x => Date.now() - Date.parse(x[0]) < 14 * 864e5);
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), tag = d => `${d.slice(8)}.${d.slice(5, 7)}.`, frisch = () => LISTE.length > 0;
  let b = null, lauf = 0;
  const html = () => LISTE.length ? '<h1 class="nur">Updates</h1><div class="sgs ledk updt"></div>' : '<section class="band"><h1>Updates</h1><p>In den letzten zwei Wochen gab es nichts Neues.</p></section>';
  // Passt ein Text nicht in eine Zeile, wird er an den Leerzeichen umbrochen
  const zeilen = (L, t, max) => t.split(' ').reduce((l, w) => { const n = l.length - 1, v = l[n] ? `${l[n]} ${w}` : w; if (L.breit(v) <= max || !l[n]) l[n] = v; else l.push(w); return l; }, ['']);
  function baue(el) {
    if (!el || el.firstChild) return; el.innerHTML = '<canvas aria-hidden="true"></canvas><h2 class="nur">Neu auf der Website</h2><div class="ledz"></div>';
    b = {el, tafel: el.firstChild, t: 0, stand: ''}; new ResizeObserver(() => { if (b?.el === el) { masse(); male(true); } }).observe(el); masse();
  }
  function masse() {
    const L = window.LB?.led, d = devicePixelRatio || 1, w = b.el.clientWidth; if (!L || !w || b.w === w && b.d === d) return; Object.assign(b, {w, d});
    const schmal = w < 640, P = b.P = Math.max(2, Math.round(w * d / (schmal ? 158 : 318))), sp = b.sp = Math.ceil(w * d / P);
    // Zeilen einteilen: oben der Kopf, darunter alle Eintraege
    const rand = schmal ? 7 : 12, l0 = rand + L.breit('27.12.') + 8, max = sp - l0 - rand, oben = schmal ? 40 : 35; b.rand = rand; b.l0 = l0; b.r = [];
    for (let y = oben, i = 0; i < LISTE.length; i++) { const t = zeilen(L, LISTE[i][1], max), hh = t.length * 9 + 5; b.r.push({y, h: hh, t, x: LISTE[i]}); y += hh; }
    const luft = 3; b.r.forEach((r, i) => { r.y += i * luft; r.h += luft; });
    // Die Tafel wird so hoch, dass alle Eintraege darauf passen
    const H = b.H = b.r.at(-1).y + b.r.at(-1).h + 4; b.el.style.height = Math.ceil(H * P / d) + b.el.offsetHeight - b.el.clientHeight + 'px';
    b.tafel.width = sp * P; b.tafel.height = H * P; b.tafel.style.width = sp * P / d + 'px'; b.tafel.style.height = H * P / d + 'px'; b.maske = L.maske(P, sp * P, H * P);
    b.el.lastChild.innerHTML = b.r.map(({y, h, x}) => { const s = `style="top:${(y - 3) * P / d}px;height:${h * P / d}px"`, n = `<span class="nur">${tag(x[0])} ${esc(x[1])}</span>`; return x[2] ? `<a href="${x[2]}" ${s}>${n}</a>` : `<p ${s}>${n}</p>`; }).join('');
    b.bild = null;
  }
  // Fertiges Bild der Tafel, die Zeilen gleiten nacheinander herein
  function inhalt(L) {
    const c = L.leer(b.sp, b.H), x = c.getContext('2d'), logo = L.pixel('BNFL'), kopf = ['Neu auf der Website', 'Website-Updates', 'Updates'].find(t => L.breit(t, 2) <= b.sp - 2 * b.rand - 34 - (frisch() ? 30 : 0)) || 'Updates';
    if (logo) x.drawImage(logo, b.rand - 2, 3); const e = L.text(x, kopf, b.rand + 34, 11, L.GOLD, 2); b.neu = e + 8;
    b.r.forEach((r, i) => { L.text(x, tag(r.x[0]), b.rand, r.y, L.GOLD); r.t.forEach((t, k) => L.text(x, t, b.l0, r.y + k * 9, L.WEISS)); if (i) { x.fillStyle = '#2b3050'; for (let q = b.rand; q < b.sp - b.rand; q += 2) x.fillRect(q, r.y - 4 - (r.h - r.t.length * 9 - 5 >> 1), 1, 1); } });
    b.bild = logo ? c : null; return c;
  }
  function male(neu) {
    const L = window.LB?.led; if (!L || !b?.P) return; const fertig = ruhig.matches || b.t > .3 + b.r.length * .07 + 1.1, s = fertig ? `f${!!b.bild}` : 't' + b.t; if (!neu && s === b.stand) return; b.stand = s;
    const c = b.bild || inhalt(L), x = b.tafel.getContext('2d', {alpha: false}), P = b.P; x.fillStyle = '#0b0b12'; x.fillRect(0, 0, b.tafel.width, b.tafel.height); x.imageSmoothingEnabled = false;
    const decke = (y, h, v) => { const e = 1 - (1 - Math.min(1, Math.max(0, v))) ** 4, n = Math.round((1 - e) * b.sp * .5); if (e <= 0) return; x.globalAlpha = Math.min(1, v * 2.2); x.drawImage(c, 0, y, b.sp - n, h, n * P, y * P, (b.sp - n) * P, h * P); x.globalAlpha = 1; };
    decke(0, b.r[0].y - 1, fertig ? 1 : b.t / .9); b.r.forEach((r, i) => decke(r.y - 7, r.h, fertig ? 1 : (b.t - .25 - i * .07) / .9));
    if (frisch() && (fertig || b.t > .9)) { x.fillStyle = L.ROT; x.fillRect(b.neu * P, 11 * P, 23 * P, 14 * P); const k = L.leer(23, 14); L.text(k.getContext('2d'), 'NEU', 3, 3, L.WEISS); x.drawImage(k, b.neu * P, 11 * P, 23 * P, 14 * P); }
    x.drawImage(b.maske, 0, 0);
  }
  let z0 = 0; const takt = t => { if (!b?.el.isConnected || !b.an) { lauf = 0; return; } lauf = requestAnimationFrame(takt); if (t - z0 < 32) return; const dt = Math.min(.1, (t - z0) / 1000); z0 = t; if (document.hidden) return; if (!b.P) masse(); if (!b.P) return; b.t += dt; male(); };
  // Laeuft nur, solange die Karte zu sehen ist, und beginnt jedes Mal von vorn
  function zeig(el, an) { if (!an || !el) { if (b) b.an = false; return; } if (b?.el !== el) b = null; baue(el); if (!b || b.an) return; b.an = true; b.t = 0; b.stand = ''; male(true); if (!lauf) { z0 = performance.now(); lauf = requestAnimationFrame(takt); } }
  return {html, start: () => zeig(document.querySelector('.ledk'), true)};
};
