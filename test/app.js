'use strict';
{
// Anzeigenamen: In daten.js heissen die Teams weiter wie links, die Website zeigt den Namen rechts.
// Spieler und NFL-Defenses (Team of the Week, Sleeper) bleiben unberuehrt.
const ANZEIGE = {STEEL: 'STEELBIRDS', BOLTS: 'HEFEBOLTS', LION: 'LIONHAWKS', CLAWS: 'SNOWCLAWS', EAGLES: 'STONEEAGLES', HAWKS: 'GOHAWKS', SAUFEN: 'SAUFENRIET'};
const ALT = new RegExp(`(?<![A-Za-z])(${Object.keys(ANZEIGE).join('|')})(?![A-Za-z])`, 'g'), neu = s => s.startsWith('img/') ? s : s.replace(ALT, n => ANZEIGE[n]);
const benenne = x => typeof x === 'string' ? neu(x) : Array.isArray(x) ? x.map(benenne) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [neu(k), benenne(v)])) : x;
const SL = window.SLEEPER && {...benenne({...window.SLEEPER, spieler: {}}), spieler: window.SLEEPER.spieler};  // Zusatzdaten von Sleeper, ohne sleeper.js laeuft die Seite trotzdem
const D = {...benenne({...window.BNFL, totw: []}), totw: window.BNFL.totw.map(x => x.map((v, i) => i === 1 ? benenne(v) : v))}, main = document.getElementById('inhalt');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uniq = a => [...new Set(a)], sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const T = Object.fromEntries(D.teams.map(t => [t.n, t]));
if (T.STEELBIRDS) T.STEELBIRDS.bg = '#096b3a';  // Grün aus dem Logo statt Anthrazit aus daten.js
const K = Object.fromEntries(D.teams.map(t => [t.k, t.n]));
// Diese zwei Ergebnisse aus 2025, auf Wunsch nach Sleeper korrigiert
[[2025, 4, 'GOHAWKS', 104.18], [2025, 8, 'GOHAWKS', 191.5]].forEach(([s, w, t, p]) => { const g = D.spiele.find(g => g[0] === s && g[1] === w && (g[3] === t || g[4] === t)); if (g) g[g[3] === t ? 5 : 6] = p; });
const G = D.spiele.map(([s, w, typ, a, b, pa, pb, bb, na, nb, tag]) => ({s, w, typ, a, b, pa, pb, bb, na, nb, tag}));
const O = D.offen.map(([s, w, typ, a, b, tag]) => ({s, w, typ, a, b, na: a, nb: b, tag, offen: true}));
const DIV = {}; D.div.forEach(([s, t, d, c]) => (DIV[s] ??= {})[t] = {d, c: c && c !== '–' ? c : null});
const TITEL = Object.fromEntries(D.titel.map(([s, bb, fin, rs, afc, bfc, n, so, w, e]) => [s, {bb, fin, rs, afc, bfc, div: {NORTH: n, SOUTH: so, WEST: w, EAST: e}}]));
const jetzt = Math.max(...G.map(g => g.s)), saisons = uniq([...G, ...O].map(g => g.s)).sort((a, b) => b - a);
const TAG = {MOTW: 'Match of the Week', MNF: 'Monday Night', TNF: 'Thursday Night', THX: 'Thanksgiving', SPOOKY: 'Halloween', BF: 'Black Friday', GER: 'Germany Game'};
const TYP = {RS: 'Regular Season', PO: 'Playoffs', DO: 'Draftoff'};
const rom = n => { let r = ''; for (const [v, z] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { r += z; n -= v; } return r; };
const bowl = s => 'Brezel Bowl ' + rom(s - 2017);
const zahl = (x, n = 2) => x == null ? '–' : x.toLocaleString('de-DE', {minimumFractionDigits: n, maximumFractionDigits: n});
const pkt = (x, s) => zahl(x, s < 2020 ? 0 : 2);
const proz = x => zahl(x * 100, 1) + ' %';
const bil = (w, l, t) => `${w}-${l}${t ? '-' + t : ''}`;
const runde = (s, w, typ) => typ === 'DO' ? 'Draftoff' : typ === 'RS' ? 'Regular Season'
  : w === 17 ? bowl(s) : s >= 2022 ? {14: 'Wild Card Round', 15: 'Divisional Round', 16: 'Conference Championships'}[w] : {15: '1. Runde', 16: 'Halbfinale'}[w];
const farbe = (t, s) => `--tb:${esc(bg(t, s))};--tf:${esc(T[t]?.fg)};--t2:${esc(damals(t, s)[4] || T[t]?.fg)}`;
// Adressen wie #saison-2025-playoffs oder #team-CHEESIES, damit sich jede Seite verlinken laesst
const kurz = x => String(x).replace(/[^A-Za-z0-9]/g, ''), LANG = Object.fromEntries(D.teams.map(t => [kurz(t.n), t.n]));
Object.assign(LANG, ANZEIGE);  // alte Adressen wie #team-STEEL funktionieren weiter
const url = (...p) => '#' + p.map(kurz).join('-');

const OHNE_LOGO = ['JETS', 'CARDS'];  // Teams ohne Logo in daten.js: das Logo liegt nur in img/teams2d(-klein)
// Optischer Groessenausgleich: Faktor je Logo-Datei, damit runde, flache und eckige Logos gleich gross wirken (gemessen aus Breite, Hoehe und gefuellter Flaeche: .81 / vierte Wurzel aus Breite * Hoehe * Flaeche)
const GROESSE = {CHEESIES: 1.22, HAWKS: 0.89, STEEL: 0.94, VIPERS: 1.06, CAPTAINS: 1.1, HERBEARS: 1.04, LION: 0.97, WARRIORS: 0.94, GOTTLOB: 0.98, MINERS: 0.9, BOLTS: 0.95, CLAWS: 0.9, PPE: 0.99, LORDS: 0.92, EAGLES: 1, OWLS: 1.07, RAVENS: 0.88, SAUFEN: 1.02, KUCKUCKE: 1.06, LOB: 1.03, TAMPA: 0.95, BRONCOS: 1.15, TS: 0.96, GRIDDY: 1.04, BRAWLERS: 0.92, JETS: 1.11, CARDS: 0.91,
  'BOLTS-2020': 0.9, 'BOLTS-2023': 1.15, 'BOLTS-2024': 1.05, 'CAPTAINS-2023': 1.04, 'CAPTAINS-2024': 0.94, 'CHEESIES-2018': 1.01, 'CHEESIES-2023': 1.1, 'CLAWS-2024': 0.95, 'CLAWS-2025': 0.89, 'EAGLES-2022': 1, 'EAGLES-2023': 1.15, 'GOTTLOB-2018': 0.88, 'HAWKS-2018': 0.86, 'HAWKS-2023': 0.91, 'HERBEARS-2023': 0.97, 'LOB-2020': 1.02, 'LORDS-2023': 0.92, 'MINERS-2018': 0.88, 'MINERS-2023': 0.88, 'PPE-2022': 0.97, 'RAVENS-2019': 1.15, 'RAVENS-2023': 0.96, 'STEEL-2018': 0.95, 'STEEL-2023': 1.12, 'TAMPA-2020': 0.98, 'OWLS-2024': 1.04, 'VIPERS-2025': 0.97,
  'STEEL-W7': 0.91, 'HAWKS-W7': 1.1, 'PPE-W7': 1.03, 'LORDS-W7': 0.99, 'LION-W7': 0.91, 'GOTTLOB-W7': 0.98, 'BOLTS-W7': 0.89, 'CLAWS-W7': 0.95, 'VIPERS-W7': 0.93, 'CAPTAINS-W7': 1.03, 'MINERS-W7': 0.86, 'OWLS-W7': 1.09, 'EAGLES-W7': 1.15, 'HERBEARS-W7': 0.96, 'WARRIORS-W7': 0.9, 'CHEESIES-W7': 1.15};
// Fruehere Logos je Team: [erste Saison, letzte Saison, damaliger Name, damalige Farbe, damalige Zweitfarbe]. Danach gilt das aktuelle Logo. Datei: TEAM-ersteSaison.png
// Die Farbe steht nur bei einem kompletten Rebrand, sonst gilt auch fuer alte Saisons die aktuelle Teamfarbe
const RETRO = {
  BOLTS: [[2020, 2022, 'GLOVES', '#b01212'], [2023, 2023], [2024, 2025]], STEEL: [[2018, 2022, 'STEEL', '#e6d600'], [2023, 2024]], CLAWS: [[2024, 2024, 'BULLS', '#2f9aa0', '#4a4a4a'], [2025, 2025, 'BULLS', '#2f9aa0', '#4a4a4a']],
  HAWKS: [[2018, 2022], [2023, 2024]], MINERS: [[2018, 2022, 'FORTNINE'], [2023, 2024, 'FORTNINE']], CAPTAINS: [[2023, 2023], [2024, 2024]], CHEESIES: [[2018, 2022], [2023, 2025]], GOTTLOB: [[2018, 2023]], HERBEARS: [[2023, 2024]],
  LORDS: [[2023, 2024]], LOB: [[2020, 2023]], OWLS: [[2024, 2024]], PPE: [[2022, 2023]], RAVENS: [[2019, 2022], [2023, 2024]], EAGLES: [[2022, 2022], [2023, 2024]], TAMPA: [[2020, 2022]], VIPERS: [[2025, 2025]]};
// Throwback Week 7: Logos nur fuer die Spiele dieser Woche und, solange die Woche laeuft, fuer die aktuellen Tabellen.
// ab: erste Saison mit diesen Logos, sie gelten bis zum naechsten Eintrag. TEAM: [Name, Farbe, Zweitfarbe], leer = wie aktuell.
// Eigene Farben nur bei frueheren Marken (GLOVES, STEEL, BULLS). Bilder: TEAM-<bild>.png in img/teams2d und img/teams2d-klein
const THROWBACK = [{ab: 2026, bild: 'W7', teams: {BOLTS: ['', '#b01212'], STEEL: ['', '#e6d600'], CLAWS: ['', '#2f9aa0', '#4a4a4a'], ...Object.fromEntries(['HAWKS', 'PPE', 'LORDS', 'LION', 'GOTTLOB', 'VIPERS', 'CAPTAINS', 'MINERS', 'OWLS', 'EAGLES', 'HERBEARS', 'WARRIORS', 'CHEESIES'].map(t => [t, []]))}}];
const satz = s => THROWBACK.findLast(x => Math.floor(s) >= x.ab);
const datei = t => T[t]?.logo?.match(/([^\/]+)\.png$/)?.[1];
// Sichtbare Flaeche der Logos in img/teams3d in Prozent [links, oben, rechts, unten]. Damit stehen sie in den Bannern gleich gross am Horizont, bei neuen Logos neu messen
const FORM = {CAPTAINS: [17, 0, 84, 100], CHEESIES: [8, 21, 93, 80], HAWKS: [4, 0, 97, 100], GOTTLOB: [6, 5, 94, 94], BOLTS: [3, 0, 98, 100], HERBEARS: [10, 3, 92, 98], LION: [2, 6, 99, 90], LORDS: [1, 0, 99, 100], MINERS: [2, 2, 96, 99], OWLS: [1, 16, 100, 85], PPE: [0, 5, 100, 95], CLAWS: [4, 0, 96, 100], STEEL: [1, 1, 98, 99], EAGLES: [2, 6, 100, 97], VIPERS: [0, 15, 100, 85], WARRIORS: [1, 7, 99, 96],
  RAVENS: [0, 3, 100, 98], SAUFEN: [9, 0, 91, 100], KUCKUCKE: [0, 17, 100, 83], LOB: [0, 19, 100, 82], TAMPA: [0, 4, 100, 96], BRONCOS: [0, 22, 100, 79], TS: [0, 10, 100, 90], GRIDDY: [0, 18, 100, 83], BRAWLERS: [5, 0, 96, 100], JETS: [0, 20, 100, 80], 'BOLTS-2023': [24, 0, 77, 100], 'BOLTS-2024': [4, 0, 96, 100], 'CAPTAINS-2023': [8, 0, 92, 100], 'CAPTAINS-2024': [0, 5, 100, 95], 'CHEESIES-2018': [0, 14, 100, 86], 'CHEESIES-2023': [0, 20, 100, 81], 'CLAWS-2025': [4, 0, 96, 100], 'EAGLES-2022': [0, 13, 100, 87], 'EAGLES-2023': [0, 20, 100, 81], 'HAWKS-2023': [5, 0, 95, 100], 'HERBEARS-2023': [0, 10, 100, 90], 'LOB-2020': [0, 18, 100, 82], 'RAVENS-2019': [0, 27, 100, 74], 'RAVENS-2023': [4, 0, 96, 100], 'STEEL-2018': [0, 5, 100, 96], 'STEEL-2023': [0, 18, 100, 83], 'TAMPA-2020': [0, 10, 100, 90], 'OWLS-2024': [0, 8, 100, 92], 'VIPERS-2025': [5, 0, 95, 100]};
const lgf = (n, k, src) => { const [l, o, r, u] = (FORM[n] || [0, 0, 100, 100]).map(x => x / 100), z = x => +x.toFixed(3); return `<span class="lgf ${k}" style="--fw:${z(r - l)};--fh:${z(u - o)};--fx:${z((l + r) / 2)};--fo:${o};--g:${GROESSE[n] || 1}" aria-hidden="true"><img src="${src}" alt=""></span>`; };
const stand = (t, k = '') => lgf(datei(t), k, `img/teams3d/${datei(t)}.webp`);
// Dasselbe fuer alte Saisons mit dem Logo von damals
const chLogo = (t, k, s) => { const q = /src="([^"]+)"/.exec(logo(t, 300, s))?.[1] || ''; return lgf(/([^\/]+)\.\w+$/.exec(q)?.[1], k, q); };
const wucht = t => GROESSE[datei(t)] || 1;  // Ausgleich, damit flache und runde Logos gleich gross wirken; fuer Logos, die nicht ueber logo() kommen
// Saison mit Nachkommastelle (2027.07) = Throwback Week dieser Saison
const wurf = (t, s) => { const b = s % 1 ? satz(s) : 0, x = b && b.teams[datei(t)]; return x && [b.bild, s, ...x]; };
const gz = g => g.w === 7 && satz(g.s) ? g.s + .07 : g.s, tz7 = s => s === jetzt && satz(s) && window.THEMA?.jetzt() === 'throwback' ? s + .07 : s;
const damals = (t, s) => s && (wurf(t, s) || RETRO[datei(t)]?.find(r => Math.floor(s) <= r[1])) || 0;  // 0: es gilt das aktuelle Logo
const bg = (t, s) => damals(t, s)[3] || T[t]?.bg;
[...G, ...O].forEach(g => { g.na = damals(g.a, gz(g))[2] || g.na; g.nb = damals(g.b, gz(g))[2] || g.nb; });
// Breite des sichtbaren Logos samt Ausgleich, gemessen vom Rand der Datei: damit endet jedes Logo vor dem Namen (--gz in handy.css)
const kr = n => { const [l, , r] = FORM[n] || [0, 0, 100]; return +((GROESSE[n] || 1) * Math.max(r, 100 - l) / 100).toFixed(3); };
function logo(t, px = 28, s = 0, flach = false) {  // s = Saison: dann das Logo aus diesem Jahr; flach: immer 2D
  const x = T[t]; if (!x) return '';
  const r = damals(t, s), f = datei(t) || (OHNE_LOGO.includes(t) ? t : ''), name = r ? `${f}-${r[0]}` : f;
  if (f) {  // 3D nur fuer das aktuelle Logo aktiver Teams, fruehere Logos und ehemalige Teams in 2D, in der Logo-Timeline alles in 2D
    const art = !r && x.aktiv && !flach ? 'teams3d' : 'teams2d', d = name + (flach && r[0] === 'W7' ? 'F' : ''), klein = `img/${art}-klein/${d}.webp`, src = px > 110 ? `img/${art}/${d}.webp` : klein;  // W7F: Throwback flach gezeichnet
    return `<img class="logo" src="${esc(src)}" style="--k:${GROESSE[name] || 1};--kr:${kr(name)}" alt="" width="${px}" height="${px}" onerror="this.onerror=null;this.src='${esc(klein)}'">`;
  }
  return `<svg class="logo" viewBox="0 0 100 112" width="${px}" height="${px}" aria-hidden="true"><path d="M50 3 95 16v44c0 25-21 40-45 49C26 100 5 85 5 60V16Z" fill="${esc(x.bg)}" stroke="${esc(x.fg)}" stroke-width="6"/><text x="50" y="66" text-anchor="middle" font-size="33" font-weight="700" fill="${esc(x.fg)}">${esc(x.k)}</text></svg>`;
}
const team = (t, name, px, s) => t ? `<a class="t" href="${url('team', t)}">${logo(t, px, s)}<span class="tn">${esc(name || nameIn(t, s))}</span></a>` : '–';
// Ein Stil fuer alle Teams: tz = Balken in Teamfarbe mit gezoomtem Logo, tk = Kachel mit Logo oben und Name im auslaufenden Logo
const tz = (t, extra = '', s) => t ? `<a class="t tb" style="${farbe(t, s)}" href="${url('team', t)}">${logo(t, 104, s)}<span class="tn">${esc(nameIn(t, s))}${extra}</span></a>` : '–';
const tk = (t, text, extra = '', k = '', s) => t ? `<a class="tk ${k}" style="${farbe(t, s)}" href="${url('team', t)}">${logo(t, 104, s)}<span class="tn">${text || esc(nameIn(t, s))}</span>${extra}</a>` : '–';
const LIGAFARBE = {NORTH: '#4472C4', SOUTH: '#FFC000', WEST: '#70AD47', EAST: '#FF3737', AFC: '#1F48F5', BFC: '#FF0066'};
const ligaKopf = (k, titel) => `<h2 class="lk" style="--tb:${LIGAFARBE[k] || '#39425f'}"><img class="logo" src="img/liga3d/${k}.webp" alt=""><span>${titel}</span></h2>`;
const teamOhne = (t, name) => `<span class="t">${logo(t)}<span class="tn">${esc(name || t)}</span></span>`;

// ---------- Auswertung
const siegt = (g, t) => g.pa === g.pb ? 0 : (g.a === t) === (g.pa > g.pb) ? 1 : -1;
const von = (t, l = G) => l.filter(g => g.a === t || g.b === t);
const pf = (g, t) => g.a === t ? g.pa : g.pb, pa = (g, t) => g.a === t ? g.pb : g.pa;
const gegner = (g, t) => g.a === t ? g.b : g.a;
function stat(t, l) {
  const r = {t, n: l.length, w: 0, l: 0, x: 0, pf: 0, pa: 0, hi: 0};
  for (const g of l) { const e = siegt(g, t); e > 0 ? r.w++ : e < 0 ? r.l++ : r.x++; r.pf += pf(g, t); r.pa += pa(g, t); r.hi = Math.max(r.hi, pf(g, t)); }
  r.q = r.n ? (r.w + r.x / 2) / r.n : 0; r.avg = r.n ? r.pf / r.n : 0; r.diff = r.pf - r.pa; return r;
}
function tabelle(s) {
  return (D.order[s] || []).map(t => {
    const l = von(t).filter(g => g.s === s && g.typ === 'RS'), r = stat(t, l), i = DIV[s]?.[t] || {};
    const sp = {D: [0, 0], C: [0, 0], I: [0, 0]};
    for (const g of l) { const o = DIV[s]?.[gegner(g, t)] || {}, k = o.d === i.d ? 'D' : i.c && o.c === i.c ? 'C' : 'I', e = siegt(g, t); if (e) sp[k][e > 0 ? 0 : 1]++; }
    return {...r, d: i.d, c: i.c, sp};
  });
}
function titelVon(t) {
  const r = [];
  for (const [s, x] of Object.entries(TITEL)) {
    if (x.bb === t) r.push([+s, 'Champion ' + bowl(s), 4]); if (x.rs === t) r.push([+s, 'Regular-Season-Champion', 3]);
    if (x.afc === t || x.bfc === t) r.push([+s, 'Conference-Champion', 2, x.afc === t ? 'AFC' : 'BFC']);
    for (const [d, v] of Object.entries(x.div)) if (v === t) r.push([+s, 'Division-Champion ' + d, 1, d]);
  }
  for (const m of D.mvp) for (const x of (m[1] || '').split(' / ')) if (K[x.match(/\((\w+)\)/)?.[1]] === t) r.push([m[0], 'Coach of the Year', 0]);
  return r;
}

// ---------- Bausteine
// Bilanz vor dem Spiel: Regular Season derselben Saison bis zur Vorwoche. In Playoffs und Draftoff also die Endbilanz der Regular Season. Nur im Kopf eines Matches (alle) laufen Playoffs und Draftoffs mit.
const BIL = {};
function vorher(t, g, alle = false) {
  return BIL[`${t}|${g.s}|${g.w}|${alle}`] ??= (r => bil(r.w, r.l, r.x))(stat(t, von(t).filter(x => x.s === g.s && (alle || x.typ === 'RS') && x.w < g.w)));
}
// Hohe Siege: 50er-Logo ab mehr als 50, 100er-Logo ab mehr als 100 Punkten Unterschied
function hoch(g, t) {
  const d = g.offen || t !== (g.pa > g.pb ? g.a : g.b) ? 0 : Math.round(Math.abs(g.pa - g.pb) * 100) / 100, n = d > 100 ? 100 : d > 50 ? 50 : 0;
  return n ? `<img class="hoch" src="img/liga3d/${n}.webp" alt="Sieg mit mehr als ${n} Punkten Vorsprung" title="${pkt(d, g.s)} Punkte Vorsprung" width="22" height="24">` : '';
}
// Draftoff: um welchen Pick es geht, wie in den Saisons ("1st Pick Match" usw.). Rueckgabe: [Pick] oder [1, 4] fuer die Vorrunde um Pick 1 bis 4.
// Bis 2024: Vorrunde, dann Sieger um Pick 1 und Verlierer um Pick 3. Ab 2025 dazu Pick 5 und 7 (Week 15) sowie 9 und 11 (Week 16), in fester Reihenfolge.
const PICK = new Map();
for (const s of new Set([...G, ...O].map(g => g.s))) {
  const l = [...G, ...O].filter(g => g.s === s && g.typ === 'DO'), w1 = Math.min(...l.map(g => g.w));
  const erste = l.filter(g => g.w === w1), finale = l.filter(g => g.w > w1), gleich = x => x.length === 2 && !x[0].offen === !x[1].offen;
  if (erste.length !== (s < 2025 ? 2 : 4) || new Set(erste.map(g => !g.offen)).size > 1) continue;  // noch unvollstaendig: lieber keine Angabe
  const vor = erste.slice(0, 2), dabei = t => vor.some(g => g.a === t || g.b === t), sieg = t => vor.some(g => !g.offen && (g.pa > g.pb ? g.a : g.b) === t);
  vor.forEach(g => PICK.set(g, [1, 4])); erste.slice(2).forEach((g, i) => PICK.set(g, [5 + 2 * i]));
  finale.filter(g => dabei(g.a) && dabei(g.b) && sieg(g.a) === sieg(g.b)).forEach(g => PICK.set(g, [sieg(g.a) ? 1 : 3]));
  const rest = finale.filter(g => !dabei(g.a) && !dabei(g.b)); if (gleich(rest)) rest.forEach((g, i) => PICK.set(g, [9 + 2 * i]));
}
const pickText = g => (p => p ? 'Um Pick ' + p.join(' bis ') : '')(PICK.get(g));
// Spieltyp: Logos in der Mitte (Playoffs und Draftoffs leuchtend, Sonderspiele wie MOTW oder TNF in 3D) und Farbton der Kachel
const TON = {MOTW: ['#a62bff', '#ffd21f'], MNF: ['#3f74e6', '#e0263c'], TNF: ['#19b0ff'], THX: ['#ff7d1f'], SPOOKY: ['#e0142c', '#5b0010'], BF: ['#ffe01a'], GER: ['#e3202a', '#ffc400'], DRAFTOFFS: ['#1fe08a', '#e04bd0'], PLAYOFFS: ['#ff2b2b'], AFC: ['#2f8dff'], BFC: ['#ff2f4a'], BNFL: ['#ff7a3c', '#5a63ff']};
function typen(g) {
  const po = g.typ === 'DO' ? 'DRAFTOFFS' : g.typ !== 'PO' ? '' : g.w === 17 ? 'BNFL' : g.w === 16 && DIV[g.s]?.[g.a]?.c || 'PLAYOFFS';
  return [...(po ? [po] : []), ...(g.tag || '').split(' ').filter(x => TAG[x])];
}
// Finale der Saison: ueberall, wo dieses Match steht, gehoert das Logo des Brezel Bowls dazu, auch schon vor dem Anpfiff. Kommt automatisch ueber Saison und Week 17
// Neue Ansichten mit Matches holen es sich mit BL.logo(g); bei allen anderen Matches kommt nichts zurueck. Fehlt das Logo einer Saison noch, steht dort das der BNFL
// Farben je Bowl-Logo [Flaeche, Licht]: Finale, Champion und Champion-Leiste leuchten darin. Neue Saison: die zwei praegenden Farben des Logos hier eintragen, bis dahin gelten die Farben der BNFL
const BOWLF = {2018: ['#2e78b8', '#5fae4a'], 2019: ['#b7068d', '#f0c92f'], 2020: ['#c2560d', '#3fb07a'], 2021: ['#2f7d62', '#efe04a'], 2022: ['#5b5fb8', '#ff7f78'], 2023: ['#6d2a86', '#e0a45a'], 2024: ['#2a6fb0', '#4fd0c4'], 2025: ['#b8504a', '#e6cfa0'], 2026: ['#1463d8', '#ffc42e']};
// Festlicher Auftritt (Bewegung in bewegung.css): n Goldblaettchen, die hinter den Logos herabschweben (nur fuer Sieger), mit licht dazu Lichtsaeulen und ein Aufleuchten am Horizont. Die Saeulen sind eine einzige Flaeche ohne Maske, sonst hakt es am Handy
const feier = (n, licht) => `<span class="fei" aria-hidden="true">${licht ? '<b></b>' : ''}${Array.from({length: n}, (_, i) => `<i class="g${i % 4}" style="--x:${(i * 61.8 + 4) % 100 | 0}%;--g:${5 + i * 7 % 5}px;--t:${(6 + i * 13 % 5 * .8).toFixed(1)}s;--d:${(1.1 + i * 17 % 23 * .17).toFixed(2)}s;--w:${(i * 29 % 60) - 30}px"></i>`).join('')}</span>`;
const BL = window.BL = {feier, farben: s => (([a, b]) => `--bf1:${a};--bf2:${b};`)(BOWLF[s] || ['#1c4fc4', '#e2314a']), finale: g => !!g && (!!g.bb || g.typ === 'PO' && g.w === 17), bild: s => `img/bowls3d/${s}.webp`,
  img: (s, k) => `<img class="${k}" src="${BL.bild(s)}" alt="Logo ${bowl(s)}" onerror="this.onerror=null;this.src='img/neon/BNFL.webp'">`, logo: (g, k = 'bfin') => BL.finale(g) ? BL.img(g.s, k) : ''};
const mitte = g => (l => l.length ? `<span class="mitte n${l.length}">${l.map(x => x === 'BNFL' ? BL.img(g.s, 'bbl') : `<img src="img/${TAG[x] ? 'typ' : 'neon'}/${x}.webp" alt="" loading="lazy">`).join('')}</span>` : '')(typen(g));
const ton = g => (l => l.length ? `;--t1:${TON[l[0]][0]};--t2:${l[1] ? TON[l[1]][0] : TON[l[0]][1] || TON[l[0]][0]}` : '')(typen(g));
// Team of the Week aus daten.js: 10 Spieler je Woche seit 2021, Schlüssel "Saison|Woche"
const TW = {}; D.totw.forEach(([pos, t, n, p, w, s, lila]) => (TW[s + '|' + w] ??= []).push({pos, t, n, p, w, s, lila}));
// Brezel-Bowl-MVP aus D.mvp, z. B. "Maye (LOR)": gehoert zum Bowl-Spiel seiner Saison
const BBMVP = s => { const [, n, k] = (D.mvp.find(m => m[0] === s)?.[7] || '').match(/^(.*?) \((\w+)\)$/) || []; return n && {n, t: K[k], w: G.find(g => g.s === s && g.bb)?.w}; };
D.mvp.forEach(m => { const b = BBMVP(m[0]); b && TW[m[0] + '|' + b.w]?.filter(x => x.t === b.t && x.n.toLowerCase() === b.n.toLowerCase()).forEach(x => { x.mvp = true; }); });
const pwBild = (d, t) => `<img class="pw" src="img/typ/${d}.webp" alt="${t}" title="${t}">`, mvpBild = pwBild('BBMVP', 'Brezel Bowl MVP');
// Player of the Week (siebter Wert in D.totw)
const potw = x => x.lila || x.mvp ? ` class="potw${x.mvp ? ' bbmvp' : ''}"` : '', schild = x => x.lila || x.mvp ? `<span class="pws">${x.lila ? pwBild('POTW', 'Player of the Week') : ''}${x.mvp ? mvpBild : ''}</span>` : '';
// 2024 spielte das Team der VIPERS noch als LOB. Die Nominierungen gehören den VIPERS, das Spiel steht unter LOB.
const imSpiel = x => x.s === 2024 && x.t === 'VIPERS' ? 'LOB' : x.t;
const twVon = (g, t) => (TW[g.s + '|' + g.w] || []).filter(x => imSpiel(x) === t);
function twKachel(g) {
  const l = [g.a, g.b].map(t => twVon(g, t)), b = g.bb && !g.offen && BBMVP(g.s);
  if (b && !l.flat().some(x => x.mvp)) return `<div class="tw"><em>Brezel Bowl MVP</em>${[g.a, g.b].map(t => `<ul>${t === b.t ? `<li class="potw bbmvp"><span>${esc(b.n)}</span><span class="pws">${mvpBild}</span></li>` : ''}</ul>`).join('')}</div>`;
  if (g.offen || !l[0].length && !l[1].length) return '';
  return `<div class="tw"><em>Team of the Week</em>${l.map(y => `<ul>${y.map(x => `<li${potw(x)}>${posi(x.pos)}<span>${esc(x.n)}</span>${nt(nflTw(x))}${schild(x)}<b>${zahl(x.p, 1)}</b></li>`).join('')}</ul>`).join('')}</div>`;
}
// Nummer des Spielers fuers Foto. Vor 2025 steht nur der Nachname fest: Der volle Name kommt dann aus dem Draft dieser Saison, am besten vom selben Team.
// Ist er nicht eindeutig, gibt es kein Foto, damit nie ein falsches Gesicht erscheint
const twFoto = x => { const id = twId(x, x.s, x.w); if (id || !SL) return id; const [, n, k] = x.n.toLowerCase().match(/^(.+?)(?: (\w)[,.])?$/) || [], l = n.split(' ').pop();
  const passt = q => q[0].toLowerCase().split(/[ -]/).includes(l) && (!k || q[0].toLowerCase()[0] === k) && (x.pos === 'FX' ? /^(RB|WR|TE)$/ : x.pos === 'DL' ? /^(DL|DE|DT|LB|DB|CB|S)$/ : RegExp(`^${x.pos}$`)).test(q[1]), rein = q => q[0].toLowerCase().replace(/[.']| (jr|sr|i{2,3}|iv)\b/g, ''), alle = Object.entries(SL.spieler);
  if (x.pos === 'DEF') { const da = alle.filter(e => passt(e[1])); return da.length === 1 ? da[0][0] : ''; }
  const dr = draftVon(x.s).filter(y => passt(sp(y[3]))), eigen = dr.filter(y => y[2] === x.t), q = (eigen.length === 1 ? eigen : dr.length === 1 ? dr : [])[0]; if (!q) return ''; if (!Array.isArray(q[3])) return q[3];
  const da = alle.filter(e => rein(e[1]) === rein(q[3]) && (e[1][1] === q[3][1] || x.pos === 'DL')); return da.length === 1 ? da[0][0] : ''; };
const kopfBild = (id, p, t) => id ? spielerBild(id, p, t) : '';
function totw(s, w) {
  const l = TW[s + '|' + w]; if (!l) return '';
  return `<div class="stars zehn">${l.map(x => `<a href="${url('team', x.t)}" style="${farbe(x.t, gz({s, w}))}"${potw(x)}><span class="px">${posi(x.pos)}${nt(nflTw(x))}</span><b${pktKlick(twId(x, s, w), s, w, x.t)}>${zahl(x.p)}</b><strong>${esc(x.n)}</strong>${schild(x)}<small>${logo(x.t, 22, gz({s, w}))}${esc(nameIn(x.t, gz({s, w})))}</small>${kopfBild(twFoto(x), x.pos, x.t)}</a>`).join('')}</div>`;
}
function totwTeam(t) {
  const l = Object.values(TW).flat().filter(x => x.t === t); if (!l.length) return '';
  const js = uniq(l.map(x => x.s)).sort((a, b) => b - a);
  return `<section class="band"><div class="kopf"><h2>Team of the Week</h2><p class="leise" style="margin:0">${l.length} Nominierungen seit ${js[js.length - 1]}${(z => z ? `, <span class="potwl">${z}× Player of the Week</span>` : '')(l.filter(x => x.lila).length)}${(z => z ? `, <span class="potwl bbl2">${z}× Brezel Bowl MVP</span>` : '')(D.mvp.filter(m => BBMVP(m[0])?.t === t).length)}</p></div>${js.map((s, i) => { const y = l.filter(x => x.s === s).sort((a, b) => b.w - a.w); return `<details class="twj" ${i ? '' : 'open'}><summary>${s}<span>${y.length} ${y.length === 1 ? 'Nominierung' : 'Nominierungen'}</span></summary><ul style="${farbe(t, s)}">${y.map(x => `<li${potw(x)}><a href="${url('saison', s, 'spiele', x.w)}"><i>W${x.w}</i>${posi(x.pos)}<span>${esc(x.n)}</span>${nt(nflTw(x))}${schild(x)}<b${pktKlick(twId(x, x.s, x.w), x.s, x.w, x.t)}>${zahl(x.p)}</b></a></li>`).join('')}</ul></details>`; }).join('')}</section>`;
}
const mkey = g => esc([g.s, g.w, g.a, g.b].join('|'));  // Klick oeffnet das Match-Fenster (match.js)
function spiel(g, mitSaison) {
  const z = (t, n, p, o) => `<div class="seite${!g.offen && p < o ? ' v' : ''}">${logo(t, 100, gz(g))}<span class="tn">${esc(n || t)}</span><small title="Bilanz vor dem Spiel">${vorher(t, g)}</small>${g.offen ? liveB(g, t) : `<b>${t === g.a ? pkt(p, g.s) + hoch(g, t) : hoch(g, t) + pkt(p, g.s)}</b>`}</div>`;
  const info = [mitSaison ? g.s : '', 'Week ' + g.w, g.typ !== 'RS' ? runde(g.s, g.w, g.typ) : ''].filter(Boolean).join(', ');
  return `<a class="spiel${typen(g).length ? ' typ' : ''}" style="--a:${esc(bg(g.a, gz(g)))};--b:${esc(bg(g.b, gz(g)))}${ton(g)}" href="${url('duell', g.a, g.b)}" data-m="${mkey(g)}">${z(g.a, g.na, g.pa, g.pb)}${z(g.b, g.nb, g.pb, g.pa)}<p>${esc(info)}${pickText(g) ? ` <span class="chip pick">${pickText(g)}</span>` : ''}${(g.tag || '').split(' ').filter(x => TAG[x]).map(x => `<span class="chip">${TAG[x]}</span>`).join('')}${g.offen && g.s === jetzt ? `<span class="chip live" data-livechip="${g.w}" hidden></span>` : ''}</p>${mitte(g)}${twKachel(g)}</a>`;
}
// ---------- Turnierbaum: Playoffs von der ersten Runde bis zum Brezel Bowl, Draftoff mit Siegern rechts und Verlierern links
function baumSpiel(g, o = {}) {
  const z = t => {
    const n = (t === g.a ? g.na : g.nb) || t, p = pf(g, t), v = !g.offen && siegt(g, t) < 0, frei = o.frei?.(t), pick = o.pick?.(g, t);
    return `<span class="bz${v ? ' v' : g.offen ? '' : ' s'}" style="${farbe(t, gz(g))}">${logo(t, 104, gz(g))}<span class="bn"><b title="${esc(n)}"><i>${esc(n)}</i><abbr>${esc(damals(t, gz(g))[2] ? n.slice(0, 3) : T[t]?.k || n)}</abbr></b>${frei ? '<small>Bye</small>' : ''}${pick ? `<small class="pk">Pick ${pick}</small>` : ''}</span>${g.offen ? liveB(g, t).replace('<b', '<b class="bp"') : `<b class="bp">${pkt(p, g.s)}</b>`}</span>`;
  };
  return `<a class="bs${g.bb || g.typ === 'PO' && g.w === 17 ? ' final' : ''}" href="${url('duell', g.a, g.b)}" data-m="${mkey(g)}">${z(g.a)}${z(g.b)}</a>`;
}
const baumLeer = final => `<span class="bs leer${final ? ' final' : ''}"><span class="bz">Offen</span><span class="bz">Offen</span></span>`;
function baumPO(s) {
  const l = [...G, ...O].filter(g => g.s === s && g.typ === 'PO'); if (!l.length) return '';
  const w0 = Math.min(...l.map(g => g.w)), conf = g => DIV[s]?.[g.a]?.c || '', hat = (g, t) => g.a === t || g.b === t;
  const soll = {17: 1, 16: 2, 15: 4, 14: 4}, runden = [];
  for (let w = w0; w <= 17; w++) {
    const e = l.filter(g => g.w === w).sort((a, b) => conf(a).localeCompare(conf(b))).map(g => ({g, k: []}));
    while (w > w0 && e.length < soll[w]) e.push({k: []});  // noch nicht angesetzte Spiele
    const vor = runden.length ? [...runden[runden.length - 1].e] : [], nimm = i => i < 0 ? [] : vor.splice(i, 1);
    e.filter(x => x.g).forEach(x => [x.g.a, x.g.b].forEach(t => x.k.push(...nimm(vor.findIndex(y => y.g && hat(y.g, t))))));
    const frei = e.filter(x => !x.g), je = Math.ceil(vor.length / (frei.length || 1)); frei.forEach(x => x.k.push(...vor.splice(0, je)));
    runden.push({w, e});
  }
  // Freilos: das Team steigt erst nach der ersten Runde ein
  const freilos = g => t => g.w > w0 && !l.some(x => x.w < g.w && hat(x, t));
  // Baumhaelfte je Conference: nur wenn alle Spiele darin zur selben Conference gehoeren
  const alle = x => [...(x.g ? [x.g] : []), ...x.k.flatMap(alle)], bowlSpiel = runden[runden.length - 1].e[0];
  const seite = x => { const c = uniq(alle(x).flatMap(g => [g.a, g.b]).map(t => DIV[s]?.[t]?.c || '')); return bowlSpiel.k.includes(x) && c.length === 1 ? c[0] : ''; };
  const ast = x => `<div class="ast${seite(x) ? ` conf ${seite(x)}` : ''}">${seite(x) ? `<img class="cl" src="img/liga3d/${seite(x)}.webp" alt="${seite(x)}" title="${seite(x)}">` : ''}${x.k.length ? `<div class="aeste">${x.k.map(ast).join('')}</div>` : ''}${x.g ? baumSpiel(x.g, {frei: freilos(x.g)}) : baumLeer(x === bowlSpiel)}</div>`;
  const kurzname = {14: 'Wild Card', 15: s >= 2022 ? 'Divisional' : '1. Runde', 16: s >= 2022 ? 'Conf. Finals' : 'Halbfinale', 17: 'Bowl'};
  return `<div class="baum" style="--n:${runden.length}"><div class="bk">${runden.map(r => `<span><i>${esc(runde(s, r.w, 'PO'))}</i><abbr>${kurzname[r.w]}</abbr></span>`).join('')}</div><div class="bw"><img class="bblogo" src="img/bowls3d/${s}.webp" alt="Logo ${bowl(s)}" onerror="this.remove()">${ast(bowlSpiel)}</div></div>`;
}
function baumDO(s) {
  const l = [...G, ...O].filter(g => g.s === s && g.typ === 'DO'), um = p => l.filter(g => PICK.get(g)?.join() === String(p)), vor = um('1,4'); if (vor.length !== 2) return '';
  // Welcher Pick es geworden ist: der Sieger bekommt den genannten, der Verlierer den direkt danach
  const pick = (g, t) => { const p = PICK.get(g); return !g.offen && p?.length === 1 ? p[0] + (siegt(g, t) > 0 ? 0 : 1) : 0; };
  const feld = g => g ? baumSpiel(g, {pick}) : baumLeer();
  const rest = l.filter(g => PICK.get(g)?.length === 1 && PICK.get(g)[0] > 4).sort((a, b) => PICK.get(a)[0] - PICK.get(b)[0]);
  return `<div class="baum do" style="--n:3"><div class="bk"><span>Verlierer: Pick 3</span><span>Vorrunde</span><span>Sieger: Pick 1</span></div><div class="bw"><div class="ast">${feld(um(3)[0])}<div class="aeste beide">${vor.map(g => `<div class="ast">${feld(g)}</div>`).join('')}</div>${feld(um(1)[0])}</div></div>${rest.length ? `<div class="bplatz">${rest.map(g => `<div><h4>Um Pick ${PICK.get(g)[0]}</h4>${feld(g)}</div>`).join('')}</div>` : ''}</div>`;
}
const spiele = (l, m) => l.length ? `<div class="spiele">${l.map(g => spiel(g, m)).join('')}</div>` : '<p class="leise">Noch keine Spiele.</p>';
function duellTafel(g) {
  const seite = (t, p) => `<span style="${farbe(t, gz(g))}">${logo(t, 170, gz(g))}<b>${esc(nameIn(t, gz(g)))}</b><small>${g.offen ? 'Bilanz ' + vorher(t, g) : `${pkt(p, g.s)} (${vorher(t, g)})${hoch(g, t)}`}</small>${g.offen ? liveB(g, t) : ''}</span>`;
  const d = DIV[g.s]?.[g.a]?.c, txt = g.w === 16 && g.typ === 'PO' && d ? d + ' Championship' : g.typ === 'PO' ? runde(g.s, g.w, g.typ) : 'Week ' + g.w + (pickText(g) && ', ' + pickText(g));
  return `<a class="duell${typen(g).length ? ' typ' : ''}" style="${ton(g).slice(1)}" href="${url('duell', g.a, g.b)}" data-m="${mkey(g)}">${seite(g.a, g.pa)}${seite(g.b, g.pb)}${mitte(g)}<em>${esc(txt)}${g.offen && g.s === jetzt ? `<span class="chip live" data-livechip="${g.w}" hidden></span>` : ''}</em></a>`;
}
const zahlen = l => `<dl class="zahlen">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
// Status je Saison: Playoffs erreicht (AFC blau, BFC rot, vor 2022 blau), verpasst (grün), Division Champ (NC, SC, WC, EC).
// Zählt erst, wenn die Playoff-Spiele der Saison feststehen.
const STATUS = {};
const status = s => STATUS[s] ??= (() => { const l = [...G, ...O].filter(g => g.s === s && g.typ === 'PO'); return {fest: l.length > 0, po: new Set(l.flatMap(g => [g.a, g.b]))}; })();
function platz(t, s, i) {
  const x = status(s); if (!x.fest) return i;
  const [k, n] = !x.po.has(t) ? ['raus', 'Playoffs verpasst'] : [DIV[s]?.[t]?.c === 'BFC' ? 'bfc' : 'afc', 'Playoffs erreicht'];
  return `<span class="platz ${k}" title="${n}">${i}</span>`;
}
function champ(t, s) {
  const d = status(s).fest && Object.keys(TITEL[s]?.div || {}).find(d => TITEL[s].div[d] === t);
  return d ? `<abbr class="champ" title="Division Champ ${d}">${d[0]}C</abbr>` : '';
}
function legende(s) {
  if (!status(s).fest) return '';
  const conf = Object.values(DIV[s] || {}).some(x => x.c), ds = ['NORTH', 'SOUTH', 'WEST', 'EAST'].filter(d => TITEL[s]?.div[d]);
  return `<p class="legende leise">${conf ? '<span><i class="platz afc"></i>Playoffs (AFC)</span><span><i class="platz bfc"></i>Playoffs (BFC)</span>' : '<span><i class="platz afc"></i>Playoffs</span>'}<span><i class="platz raus"></i>Playoffs verpasst</span>${ds.length ? `<span>${ds.map(d => `<b class="champ">${d[0]}C</b>`).join('')} Division Champ</span>` : ''}</p>`;
}
// Spaltenkopf mit Kurzform fuer schmale Tabellen
const kf = (lang, kurz) => `<th title="${lang}"><span class="lg">${lang}</span><span class="ku">${kurz}</span></th>`;
// kurz: nur W, L und Punkte. art: 'C' dazu Con Tot., 'D' dazu Division Record
const conTot = r => bil(...r.sp.D.map((x, i) => x + r.sp.C[i]));
function tabHTML(rows, kurz, art = '') {
  const gross = !kurz || art;
  if (!rows.length) return '<p class="leise">Noch keine Tabelle.</p>';
  const conf = !!rows[0].c;
  return `<div class="scroll${kurz ? '' : ' voll'}${gross ? ' gzt' : ''}"><table><thead><tr><th class="l">#</th><th class="l">Team</th><th>W</th><th>L</th>${rows.some(r => r.x) ? '<th>T</th>' : ''}${kurz ? '' : `<th>Quote</th>${kf('Division', 'Div.')}${conf ? `${kf('Conference', 'Conf.')}<th title="Division und Conference zusammen">Con Tot.</th>${kf('Inter-Conf.', 'Inter')}` : kf('Inter-Div.', 'Inter')}`}${art === 'C' ? '<th title="Division und Conference zusammen">Con Tot.</th>' : art === 'D' ? kf('Division', 'Div.') : ''}<th>Punkte</th>${kurz ? '' : '<th>Gegen</th><th>Diff.</th>'}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr style="${farbe(r.t, tz7(r.s))}"><td class="l">${kurz ? '' : `<span class="balken ${esc(r.d)}" title="${esc(r.d)}"></span>`}${platz(r.t, r.s, i + 1)}</td><td class="l">${team(r.t, nameIn(r.t, tz7(r.s)), undefined, tz7(r.s))}${champ(r.t, r.s)}</td><td><b>${gross ? `<span class="gz">${r.w}</span>` : r.w}</b></td><td>${gross ? `<span class="gz">${r.l}</span>` : r.l}</td>${rows.some(r => r.x) ? `<td>${r.x}</td>` : ''}${kurz ? '' : `<td>${proz(r.q)}</td><td>${bil(...r.sp.D)}</td>${conf ? `<td>${bil(...r.sp.C)}</td><td class="ct">${conTot(r)}</td>` : ''}<td>${bil(...r.sp.I)}</td>`}${art ? `<td>${art === 'C' ? conTot(r) : bil(...r.sp.D)}</td>` : ''}<td>${zahl(r.pf, 2)}</td>${kurz ? '' : `<td>${zahl(r.pa, 2)}</td><td class="${r.diff < 0 ? 'minus' : 'plus'}">${r.diff > 0 ? '+' : ''}${zahl(r.diff, 2)}</td>`}</tr>`).join('')}</tbody></table></div>`;
}
const NAMEN = {}; for (const g of G) { if (gz(g) % 1) continue; (NAMEN[g.s] ??= {})[g.a] = g.na; NAMEN[g.s][g.b] = g.nb; }
const nameIn = (t, s) => { const n = damals(t, s)[2] || NAMEN[Math.floor(s)]?.[t]; return n && n.length > 3 ? n : t; };
const gruppe = (tab, s, k) => { const o = D.gruppen[s]?.[k]; const l = tab.filter(r => r.d === k || r.c === k); return o ? l.sort((a, b) => o.indexOf(a.t) - o.indexOf(b.t)) : l; };
const tabS = s => tabelle(s).map(r => ({...r, s}));
// Weitere Poster je Saison. Das Duell einer laufenden Saison steht hier, bis der Champion feststeht
const POSTER = {2026: [['duell', 'Brezel Bowl IX, CHEESIES gegen MINERS'], ['arena', 'Brezel Bowl IX, Los Angeles']], 2025: [['stadt', 'Brezel Bowl VIII, San Francisco']]};
const bild = (s, art, alt) => `<button type="button" data-gross="img/poster/${s}-${art}.jpg" aria-label="${esc(alt)} vergrößern"><img src="img/poster/${s}-${art}.jpg" alt="${esc(alt)}" loading="lazy" onerror="this.parentNode.remove()"></button>`;
const banner = () => `<div class="banner">${Object.keys(TITEL).filter(s => TITEL[s].bb).sort((a, b) => b - a).map(s => bild(s, 'banner', `${TITEL[s].bb}, Champion ${s}`)).join('')}</div>`;

// Eine Trophäe je Brezel-Bowl-Titel, 2018 und 2019 in Bronze
// Titelsammlung der Teamseite: je Titel ein Logo, nach Art gruppiert und leicht ueberlappend
function sammlung(tl) {
  const jahr = (a, b) => a[0] - b[0];
  const gr = [[4, 'Brezel Bowl', x => `bowls/trophy${x[0] < 2020 ? '-bronze' : ''}`], [2, 'Conference', x => 'liga3d/' + x[3]], [3, 'Regular Season', () => 'liga3d/RS'], [1, 'Division', x => 'liga3d/' + x[3]], [0, 'Coach of the Year', () => 'typ/COTY']]
    .map(([k, n, bild]) => [n, tl.filter(x => x[2] === k).sort(jahr), bild]).filter(g => g[1].length);
  return gr.length ? `<div class="sammlung">${gr.map(([n, l, bild]) => `<div><span>${l.map(x => `<img src="img/${bild(x)}.webp" alt="${esc(x[1])} ${x[0]}" title="${esc(x[1])}, Saison ${x[0]}">`).join('')}</span><small><b>${l.length}×</b> ${n}</small></div>`).join('')}</div>` : '<p class="leise ohne">Noch kein Titel.</p>';
}
// Statt einer Zahl: je gewonnenem Brezel Bowl eine kleine Trophäe, leicht ueberlappend. l: [Bronze?, Text]
const pokale = l => l.length ? `<span class="pokale">${l.map(([alt, txt]) => `<img src="img/bowls/trophy${alt ? '-bronze' : ''}.webp" alt="${esc(txt)}" title="${esc(txt)}" width="15" height="36">`).join('')}</span>` : '–';
const pokaleVon = t => pokale(titelVon(t).filter(x => x[2] === 4).sort((a, b) => a[0] - b[0]).map(x => [x[0] < 2020, `${bowl(x[0])}, Saison ${x[0]}`]));
// Trikots der aktiven Teams: img/trikots/NAME-home|away|third.webp (NAME wie bei der Logo-Datei), grosse Fassung in img/trikots/gross
// Logo-Timeline: laeuft von selbst durch. Den Takt gibt die Balken-Animation der aktiven Station vor (animationend), Pause haelt sie an
function logoTimeline(t) {
  const alte = RETRO[datei(t)] || [], tw = jetzt + .07, wb = wurf(t, tw); if (!alte.length && !wb) return '';
  const js = von(t).map(g => g.s), letzte = Math.max(...js), ab = alte.length ? alte[alte.length - 1][1] + 1 : Math.min(...js), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const spanne = (a, b) => a === b ? `${a}` : `${a}–${b}`;
  const l = [...alte.map(([a, b, n]) => ({s: a, j: spanne(a, b), n: n || t})), {s: 0, j: T[t].aktiv ? `Seit ${ab}` : spanne(ab, Math.max(ab, letzte)), n: t}];
  if (wb) l.unshift({s: tw, j: 'THROWBACK', n: wb[2] || t});  // Throwback steht ohne Jahre ganz links
  return `<section class="band ltl${ruhig ? ' pause' : ''}" style="--lt:${esc(bg(t, l[0].s))}"><div class="kopf"><h2>Logo-Timeline</h2><button type="button" class="ltlp" data-ltl="pause">${ruhig ? 'Abspielen' : 'Pause'}</button></div>
  <div class="ltlb">${l.map((x, i) => `<figure class="${i ? '' : 'an'}" ${i ? 'aria-hidden="true"' : ''}>${logo(t, 220, x.s, true)}<figcaption><b>${x.j}</b><span>${esc(x.n)}</span></figcaption></figure>`).join('')}</div>
  <ol class="ltls" style="--n:${l.length}">${l.map((x, i) => `<li><button type="button" data-ltl="${i}" data-farbe="${esc(bg(t, x.s))}" ${i ? '' : 'aria-current="true"'} aria-label="Logo ${x.j}, ${esc(x.n)}">${logo(t, 64, x.s, true)}<i><i></i></i><span>${x.j}</span></button></li>`).join('')}</ol></section>`;
}
function ltlZeige(b, i) {
  b.querySelectorAll('.ltlb figure').forEach((f, j) => { f.classList.toggle('an', j === i); f.classList.toggle('weg', j < i); j === i ? f.removeAttribute('aria-hidden') : f.setAttribute('aria-hidden', 'true'); });
  b.style.setProperty('--lt', b.querySelectorAll('.ltls button')[i].dataset.farbe);  // Hintergrund in der Farbe des gezeigten Logos
  b.querySelectorAll('.ltls button').forEach((k, j) => { k.classList.toggle('war', j < i); j === i ? k.setAttribute('aria-current', 'true') : k.removeAttribute('aria-current'); });
}
function ltlPause(b, an) { b.classList.toggle('pause', an); b.querySelector('.ltlp').textContent = an ? 'Abspielen' : 'Pause'; }
function trikots(t) {
  const f = T[t].aktiv && T[t].logo?.match(/([^\/]+)\.png$/)?.[1]; if (!f) return '';
  return `<section class="band trikotband" style="${farbe(t)}"><h2>Trikots</h2><div class="trikots">${[['home', 'Home'], ['away', 'Away'], ['third', 'Third']].map(([k, n]) => `<button type="button" data-gross="img/trikots/gross/${f}-${k}.webp" aria-label="${n}-Trikot ${esc(t)} vergrößern"><img src="img/trikots/${f}-${k}.webp" alt="${n}-Trikot ${esc(t)}" height="460" onerror="this.parentNode.remove()"><b>${n}</b></button>`).join('')}</div></section>`;
}
// Bowl-Logo je gewonnenem Titel; Logo: img/bowls3d/JAHR.webp
function vitrine(t, tl) {
  const js = tl.filter(x => x[2] === 4).map(x => x[0]).sort((a, b) => a - b); if (!js.length) return '';
  return `<section class="band f"><h2>${js.length > 1 ? js.length + '× Brezel Bowl' : 'Champion im Brezel Bowl'}</h2><div class="vitrine">${js.map(s => {
    const g = G.find(x => x.s === s && x.bb);
    return `<a href="${url('saison', s, 'playoffs')}"><span><img src="img/bowls3d/${s}.webp" alt="Logo ${bowl(s)}" onerror="this.remove()"></span><b>${bowl(s)}</b><small>Saison ${s}${g ? `, ${pkt(pf(g, t), s)} : ${pkt(pa(g, t), s)} gegen ${esc(g.a === t ? g.nb : g.na)}` : ''}</small></a>`; }).join('')}</div></section>`;
}

// ---------- Sleeper: Live-Punkte, Spieler der Woche, Kader, Transfers, Draft
const sp = id => Array.isArray(id) ? [...id, ""] : SL?.spieler[id] || [id, '', ''];
const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'];
const posi = p => `<span class="pos p${esc(p)}">${esc(p || '–')}</span>`;
// NFL-Team eines Spielers: fuer fruehere Weeks das damalige aus nflteams.js, sonst das aktuelle. Defenses heissen schon wie ihr NFL-Team
const NT = window.NFLTEAMS || {}, ntAb = (v, w) => v.split(',').reduce((r, x) => { const [, a, t] = /^(\d*)(\D+)$/.exec(x); return +a <= w ? t : r; }, '');
const nflVon = (id, s = jetzt, w) => { const [n, p, v] = sp(id); if (p === 'DEF') return ''; if (Array.isArray(id)) return NT.d?.[s]?.[n] || ''; const a = NT.p?.[s]?.[id]; return a && (+s !== jetzt || w <= NT.bis[1]) ? ntAb(a, w ?? 99) : v || ''; };
const nflTw = x => x.pos === 'DEF' ? '' : (id => id && NT.p?.[x.s] ? nflVon(id, x.s, x.w) : '')(twId(x, x.s, x.w)) || NT.t?.[`${x.s}|${x.w}|${x.pos}|${x.n}`] || '';
// Teamfarben der NFL, so weit aufgehellt, dass sie als Schrift auf den Kacheln lesbar sind
const NFLTON = Object.fromEntries('ARI ff8c9f|ATL ff8080|BAL b39bff|BUF 74a9ff|CAR 45bdff|CHI ff9350|CIN ff9152|CLE ff8d52|DAL 8fb9ff|DEN ff9455|DET 5cc4ff|GB ffcb45|HOU ff8a94|IND 8fb8ff|JAX 3fd6cf|KC ff7e86|LAC ffd24a|LAR ffb54a|LV cfd6dc|MIA 3fdcdc|MIN c39bff|NE 8cb0ff|NO e6cf9f|NYG 8fabff|NYJ 5fdb9a|PHI 5fd1bc|PIT ffcf3d|SEA 93e657|SF ff8a7a|TB ff8374|TEN 8accff|WAS ffc552'.split('|').map(z => z.split(' ')));
const nt = k => k ? ` <i class="nt"${NFLTON[k] ? ` style="--nl:#${NFLTON[k]}"` : ''} title="${esc(window.NFLNAME?.[k] || 'NFL-Team')}">${esc(k)}</i>` : ''; window.NFLT = nt; window.NFLTW = nflTw; window.NK = (id, s, w) => nt(nflVon(id, s, w));
const spName = (id, s, w) => { const [n, p] = sp(id), v = nflVon(id, s, w); return `${posi(p)}<span class="sn">${esc(n)}${v && p !== 'DEF' ? `<small>${esc(v)}</small>` : ''}</span>`; };
const datum = ms => new Date(ms).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'});
// Player of the Week: bester QB, RB, WR oder TE eines Siegers. Ein Spieler eines Verlierers bekommt ihn nur, wenn er mehr als 25 % darueber liegt.
// In den Playoff-Weeks kommt er immer aus einem Playoff-Match, nie aus den Draftoffs. K, DEF und DL zaehlen nicht, Teams ohne Spiel in dieser Woche auch nicht. l ist nach Punkten sortiert
function potwVon(l, s, w) {
  const sp1 = G.filter(g => g.s === +s && g.w === +w), po = sp1.filter(g => g.typ === 'PO'), sp2 = po.length ? po : sp1, sieg = new Set(sp2.filter(g => g.pa !== g.pb).map(g => g.pa > g.pb ? g.a : g.b)), da = l.filter(y => /^(QB|RB|WR|TE)$/.test(y.pos) && sp2.some(g => g.a === y.t || g.b === y.t));
  const top = da[0], b = da.find(y => sieg.has(y.t)); return !b || top.p > b.p * 1.25 ? top : b;
}
function starter(s, w) {
  const x = SL?.w[s]?.[w]; if (!x) return [];
  // Alle Starter der BNFL-Teams, die in dieser Woche ein Match hatten, auch in den Draftoffs
  const da = new Set(G.filter(g => g.s === +s && g.w === +w).flatMap(g => [g.a, g.b]));
  const art = p => /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p === 'FB' ? 'RB' : p, l = Object.entries(x).filter(([t]) => T[t] && (!da.size || da.has(t))).flatMap(([t, [, , st]]) => st.map(([id, p]) => ({t, id, p, pos: art(sp(id)[1])}))).sort((a, b) => b.p - a.p); return l;
}
// Team of the Week: je Platz der Spieler mit den meisten Punkten
function elfVon(l) {
  const elf = []; for (const platz of ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FX', 'K', 'DEF', 'DL']) { const y = l.find(y => !elf.some(z => z.y === y) && (platz === 'FX' ? /^(RB|WR|TE)$/.test(y.pos) : y.pos === platz)); if (y) elf.push({y, platz}); }
  return elf;
}
// Der Player of the Week kommt aus dem Team of the Week. Nur wenn dort niemand in Frage kommt, zaehlen alle Starter
const potwDer = (l, s, w) => potwVon(elfVon(l).map(z => z.y).sort((a, b) => b.p - a.p), s, w) || potwVon(l, s, w);
function stars(s, w) {
  const l = starter(s, w); if (!l.length) return '';
  const elf = elfVon(l), best = potwDer(l, s, w);
  return `<div class="stars zehn">${elf.map(({y, platz}) => `<a href="${url('team', y.t)}" style="${farbe(y.t, s)}"${y === best ? ' class="potw"' : ''}><span class="px">${posi(platz)}${NK(y.id, s, w)}</span><b${pktKlick(y.id, s, w, y.t)}>${zahl(y.p)}</b><strong>${esc(sp(y.id)[0])}</strong>${y === best ? schild({lila: 1}) : ''}<small>${logo(y.t, 22, s)}${esc(nameIn(y.t, s))}</small>${kopfBild(y.id, y.pos, y.t)}</a>`).join('')}</div>`;
}
// Wert aus dem Ranking, dezent neben Position und NFL-Team
const rkw = id => { const w = TC.M?.P[id]?.W; return w ? `<i class="rkw" title="Wert im Ranking">${zahl(w, w < 9.95 ? 1 : 0)}</i>${TC.pfeil(id)}` : ''; };
// Kaderwert: Summe der Ranking-Werte aller Spieler im Kader samt IR, dazu der Platz unter allen Teams
function kaderwert(t) {
  if (!TC.M) { TC.lade().then(() => { if (TC.M && [url('team', t), url('kader', t)].includes(location.hash)) zeige(true); }, () => {}); return ['Kaderwert', '–']; }
  const l = Object.keys(SL.kader).filter(x => T[x]?.aktiv).map(x => [x, uniq(SL.kader[x].flat()).reduce((a, id) => a + (TC.M.P[id]?.W || 0), 0)]), w = l.find(x => x[0] === t)?.[1];
  return w ? [`Kaderwert, Platz ${l.filter(x => x[1] > w).length + 1}`, zahl(w, 0)] : ['Kaderwert', '–'];
}
function kader(t) {
  const k = SL?.kader[t]; if (!k) return ''; const heute = window.ST?.team(t);
  if (heute) return `<section class="band"><div class="hkz"><h2>${NF.stand?.w ? `Week ${NF.stand.w}` : 'Starter und Bank'}</h2>${FAN.commish() ? `<a class="knopf" href="${url('aufstellung', t)}">Aufstellung</a>` : ''}</div>${heute.replace(/<\/small><\/span>(?=<span class="st-l" data-stl="([^"|]+)\|)/g, (m, id) => rkw(id) + m)}</section>`;
  const s = Math.max(...Object.keys(SL.liga).map(Number)), sum = {};
  for (const w of Object.values(SL.w[s] || {})) for (const [id, p] of w[t]?.[2] || []) { const x = sum[id] ??= [0, 0]; x[0] += p; x[1]++; }
  const liste = (l, k2) => `<ul class="kader ${k2}" style="${farbe(t)}">${l.map(id => `<li><span${profil(id)}>${spName(id)}${rkw(id)}</span><b title="Punkte als Starter für ${esc(t)}, Saison ${s}">${sum[id] ? zahl(sum[id][0], 1) : '–'}</b></li>`).join('')}</ul>`;
  const bank = [...k[1]].sort((a, b) => POS.indexOf(sp(a)[1]) - POS.indexOf(sp(b)[1]) || (sum[b]?.[0] || 0) - (sum[a]?.[0] || 0));
  return `<section class="band"><h2>Saison ${s}</h2><div class="g2"><div><h3>Aufstellung</h3>${liste(k[0], 'start')}</div><div><h3>Bank</h3>${liste(bank, 'ersatz')}${k[2].length ? `<h3 style="margin-top:22px">Injured Reserve</h3>${liste(k[2], 'ersatz')}` : ''}</div></div><p class="leise">Punkte als Starter für ${esc(t)} in der Saison ${s}. Quelle: Sleeper.</p></section>`;
}
function transfers(s) {
  const l = SL?.transfers[s]; if (!l?.length) return '<p>Für diese Saison gibt es keine Transfers von Sleeper.</p>';
  const tr = l.filter(x => x[1] === 'trade'), rest = l.filter(x => x[1] !== 'trade'), ART = {waiver: 'Waiver', free_agent: 'Free Agent', commissioner: 'Commissioner'};
  const pick = ([j, r, o], t) => `<li><span class="pos">Pick</span><span class="sn">Draft ${j}, Runde ${r}${o && o !== t ? `<small>von ${esc(nameIn(o, s))}</small>` : ''}</span></li>`;
  return `<h2>Trades (${tr.length})</h2>${tr.length ? `<div class="trades">${tr.map(([z, , w, teile]) => `<div class="trade" style="--a:${esc(bg(teile[0]?.[0], s))};--b:${esc(bg(teile[1]?.[0], s))}"><p>${datum(z)}, Week ${w}</p><div>${teile.map(([t, rein, , p]) => `<div>${tz(t, '', s)}<small>bekommen</small><ul>${rein.map(id => `<li>${spName(id, s, w)}</li>`).join('')}${p.map(x => pick(x, t)).join('')}${rein.length + p.length ? '' : '<li>nichts</li>'}</ul></div>`).join('')}</div></div>`).join('')}</div>` : '<p class="leise">Keine Trades.</p>'}
  <h2 style="margin-top:44px">Waiver und Free Agents (${rest.length})</h2>${uniq(rest.map(x => x[2])).sort((a, b) => b - a).map((w, i) => { const r = rest.filter(x => x[2] === w); return `<details ${i ? '' : 'open'}><summary>Week ${w}<small>${r.length} Wechsel</small></summary><ul class="wechsel">${r.flatMap(([z, art, , teile]) => teile.map(([t, rein, raus]) => `<li><span>${datum(z)}</span>${tz(t, '', s)}<div>${rein.map(id => `<p><i class="plus" title="Zugang">+</i>${spName(id, s, w)}</p>`).join('')}${raus.map(id => `<p class="ab"><i class="minus" title="Abgang">−</i>${spName(id, s, w)}</p>`).join('')}</div><small>${ART[art] || ''}</small></li>`)).join('')}</ul></details>`; }).join('')}`;
}
// 2025 und 2026 kommen von Sleeper, 2020 bis 2024 aus drafts.js
const DR = benenne(window.DRAFTS || {});
const draftVon = s => SL?.draft[s]?.length ? SL.draft[s] : DR[s] || [];
const draftJahre = uniq([...Object.keys(DR), ...Object.keys(SL?.draft || {})].map(Number)).filter(s => draftVon(s).length).sort((a, b) => b - a);
const DV = {art: 'board', team: ''};  // Ansicht und gewaehltes Team im Draft-Reiter
// Spalten wie am Draftabend: jede Spalte gehoert dem Team, dem der Pick urspruenglich zustand. Nur 2020 lief als Schlangen-Draft
function draftSpalten(s) {
  const l = draftVon(s), n = l.filter(x => x[1] === 1).length, je = Array.from({length: n}, () => ({}));
  const p = l.map(([nr, r, t, id, k]) => { const i = (nr - 1) % n, c = s === 2020 && r % 2 === 0 ? n - 1 - i : i; je[c][t] = (je[c][t] || 0) + 1; return {r, i: i + 1, c, t, id, k}; });
  const teams = je.map(z => Object.entries(z).sort((a, b) => b[1] - a[1])[0][0]);
  return {n, teams, p: p.map(x => ({...x, von: teams[x.c]}))};
}
function draft(s) {
  if (!draftVon(s).length) return '<p>Für diese Saison gibt es keine Draft-Daten.</p>';
  const {n, teams, p} = draftSpalten(s), rd = uniq(p.map(x => x.r)).sort((a, b) => a - b), wahl = teams.includes(DV.team) ? DV.team : '', name = t => esc(nameIn(t, s));
  const vorab = r => s >= 2021 && s <= 2024 ? r <= 3 : p.filter(x => x.r === r && x.k).length > n / 3;
  const kurzN = id => { const [voll, pos] = sp(id), x = voll.replace(/ (Jr\.|Sr\.|I{2,3}|IV)$/, ''), w = x.split(' '); return pos === 'DEF' || w.length < 2 ? x : `${w[0][0]}. ${w.slice(1).join(' ')}`; };
  const nr = x => `${x.r}.${String(x.i).padStart(2, '0')}`, tausch = x => x.t !== x.von;
  const abschnitt = r => { const v = vorab(r); return r === rd[0] && !v || r !== rd[0] && v === vorab(r - 1) ? '' : v ? 'Keeper und Pre-Draft-Picks neuer Teams' : 'Draft'; };
  const zelle = x => `<div class="dz d${esc(sp(x.id)[1])}${wahl ? x.t === wahl ? ' an' : ' aus' : ''}" style="grid-column:${x.c + 1};${farbe(x.t, s)}" title="${esc(sp(x.id)[0])}, ${esc(sp(x.id)[1])}, Pick ${nr(x)}, ${name(x.t)}${tausch(x) ? ` (Pick von ${name(x.von)})` : ''}"><b>${esc(kurzN(x.id))}</b><span>${esc(sp(x.id)[1])}${NK(x.id, s, 1)}${x.k ? '<i title="Keeper">K</i>' : ''}</span><em>${nr(x)}</em>${tausch(x) ? `<small>${logo(x.t, 22, s)}${name(x.t)}</small>` : ''}</div>`;
  const board = () => `<div class="scroll dscroll" tabindex="0" role="region" aria-label="Draftboard ${s}"><div class="dboard" style="--n:${n}">${teams.map(t => `<button type="button" class="dk" style="${farbe(t, s)}" data-dteam="${esc(t)}" aria-pressed="${t === wahl}" title="Picks von ${name(t)} hervorheben">${logo(t, 60, s)}<b>${name(t)}</b></button>`).join('')}${rd.map(r => `${(a => a ? `<div class="dab"><span>${a}</span></div>` : '')(abschnitt(r))}${p.filter(x => x.r === r).sort((a, b) => a.c - b.c).map(zelle).join('')}`).join('')}</div></div>`;
  const liste = () => rd.map((r, i) => { const l = p.filter(x => x.r === r && (!wahl || x.t === wahl)); return l.length ? `<details ${wahl || i < 2 ? 'open' : ''}><summary>Runde ${r}${vorab(r) ? '<small>Keeper und Pre-Draft</small>' : ''}</summary><ol class="draft">${l.map(x => `<li style="${farbe(x.t, s)}"><em>${nr(x)}</em>${spName(x.id, s, 1)}${x.k ? '<span class="chip" title="Keeper">K</span>' : ''}<a href="${url('team', x.t)}" title="${name(x.t)}" aria-label="${name(x.t)}">${logo(x.t, 28, s)}</a></li>`).join('')}</ol></details>` : ''; }).join('');
  const knopf = (k, x) => `<button type="button" data-dart="${k}" aria-pressed="${DV.art === k}">${x}</button>`;
  return `<div class="kopf dkopf"><h2>Draft ${s}</h2><div class="wahl">${knopf('board', 'Board')}${knopf('liste', 'Nach Runden')}<label>Team <select id="draftteam"><option value="">Alle Teams</option>${[...teams].sort((a, b) => nameIn(a, s).localeCompare(nameIn(b, s))).map(t => `<option value="${esc(t)}" ${t === wahl ? 'selected' : ''}>${name(t)}</option>`).join('')}</select></label></div></div>
  <p class="leise">${p.length} Picks, ${n} Teams, ${rd.length} Runden${wahl ? `. ${name(wahl)}: ${p.filter(x => x.t === wahl).length} Picks` : ''}.${s === 2020 ? ' Die Reihenfolge der Picks von damals ist nicht überliefert. Sie ist nach der durchschnittlichen Draft-Position (ADP) vom Sommer 2020 nachgestellt.' : ''}${p.some(tausch) ? ' Getauschte Picks zeigen das Team, das gewählt hat.' : ''}${p.some(x => x.k) ? ' <span class="chip">K</span> steht für Keeper.' : ''}</p>
  <p class="dleg">${[...POS, 'LB'].filter(x => p.some(y => sp(y.id)[1] === x)).map(x => `<span class="pos d${x}">${x}</span>`).join('')}</p>${DV.art === 'board' ? board() : liste()}`;
}
// Live-Punkte kommen direkt von Sleeper. Sobald das Endergebnis feststeht, gilt dieses.
const LIVE = {w: 0, p: {}, laeuft: false, zeit: null};
const liveB = (g, t) => `<b data-live="${g.s === jetzt ? g.w + '|' + esc(t) : ''}"></b>`;
function zeigeLive() {
  const da = LIVE.w && Object.values(LIVE.p).some(p => p > 0);
  document.querySelectorAll('[data-live]').forEach(e => { const [w, t] = e.dataset.live.split('|'); e.textContent = da && +w === LIVE.w && t in LIVE.p ? zahl(LIVE.p[t]) : ''; });
  document.querySelectorAll('[data-livechip]').forEach(e => { e.hidden = !(da && +e.dataset.livechip === LIVE.w); const w = LIVE.w, aus = window.NF?.geladen(w) && NF.liste(w).every(g => g.st === 'post'); e.textContent = aus ? 'Endstand' : LIVE.laeuft ? 'Live' : 'Vorläufig'; e.classList.toggle('an', LIVE.laeuft && !aus); });
  document.getElementById('swoche')?.classList.toggle('live', LIVE.laeuft && LIVE.w === woche);
  document.querySelectorAll('[data-livestand]').forEach(e => { e.hidden = !da; if (da) e.textContent = `${LIVE.laeuft ? 'Live-Punkte' : 'Vorläufige Punkte'} von ${QUELLE.wer}, Stand ${LIVE.zeit.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr.`; });
}
// Sleeper gibt den Matchup-Stand nur jede Minute neu heraus, die Spielerstatistiken alle paar Sekunden. Laeuft etwas, rechnen wir die Punkte der Starter
// deshalb selbst mit den Punkteregeln der Liga aus. Sind die Statistiken aelter als zweieinhalb Minuten, gilt wieder der Matchup-Stand
let regelnSL = FAN.nur ? null : window.PUNKTESYSTEM, statLauf = false;
function livePunkte() {
  const neu = LIVE.stat && LIVE.stat.w === LIVE.w && Date.now() - LIVE.stat.z < 15e4; LIVE.pp = {};
  LIVE.p = Object.fromEntries(Object.entries(LIVE.m || {}).map(([t, x]) => {
    if (!neu) return [t, +(x.fest ?? x.p)]; let s = 0; for (const id of LIVE.st[t] || []) s += LIVE.pp[id] = LIVE.stat.p[id] ?? x.pp[id] ?? 0; return [t, +(x.fest ?? Math.round(s * 100) / 100)]; }));
}
async function ladeStat() {
  const id = SL?.liga[jetzt], w = LIVE.w; if (!id || !w || !LIVE.st || statLauf || document.hidden || Date.now() - (LIVE.stat?.z || 0) < 4000) return; statLauf = true;
  const hole = u => fetch(u, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
  try {
    regelnSL ??= (await hole(`https://api.sleeper.app/v1/league/${id}`)).scoring_settings;
    const l = await hole(`https://api.sleeper.com/stats/nfl/${jetzt}/${w}?season_type=regular${['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('')}`), dabei = new Set(Object.values(LIVE.st).flat()), p = {};
    for (const x of l) if (dabei.has(x.player_id)) { let s = 0; for (const [k, v] of Object.entries(x.stats || {})) s += (regelnSL[k] || 0) * v; p[x.player_id] = Math.round(s * 100) / 100; }
    LIVE.stat = {w, p, z: Date.now()}; LIVE.zeit = new Date(); livePunkte(); zeigeLive(); dispatchEvent(new Event('bnfl-punkte'));
  } catch {} finally { statLauf = false; }
}
async function ladeLive() {
  const id = SL?.liga[jetzt], l = O.filter(g => g.s === jetzt); if (!id || !l.length || document.hidden) return;
  const w = l.some(g => g.w === woche) ? woche : Math.min(...l.map(g => g.w)), hole = p => fetch('https://api.sleeper.app/v1/' + p).then(r => { if (!r.ok) throw r.status; return r.json(); });
  try {
    const [st, m] = await Promise.all([NF.bereit().catch(() => null), hole(`league/${id}/matchups/${w}`)]);
    LIVE.m = Object.fromEntries(m.map(x => [SL.roster[jetzt][x.roster_id], {fest: x.custom_points, p: +(x.points ?? 0), pp: x.players_points || {}}]));
    LIVE.st = Object.fromEntries(m.map(x => [SL.roster[jetzt][x.roster_id], (x.starters || []).filter(q => q && q !== '0')]));
    LIVE.w = w; livePunkte(); LIVE.zeit = new Date(); LIVE.laeuft = st?.jahr === jetzt && st.w === w; zeigeLive(); dispatchEvent(new Event('bnfl-live'));
  } catch {}  // ohne Sleeper bleibt die Seite einfach bei den Daten aus daten.js
}

// ---------- Seiten
const S = {};
// Tradefenster, Playoff-Chance, RKS, Keeperday und Verwaltung stehen in tools.js
// Farben der NFL-Teams fuer den NFL-Spielplan: Hauptfarbe, zweite Farbe, Schrift
const NFLF = Object.fromEntries(`ARI 97233F FFB612 FFFFFF|ATL A71930 101010 FFFFFF|BAL 241773 9E7C0C FFFFFF|BUF 00338D C60C30 FFFFFF|CAR 0085CA 101820 FFFFFF|CHI 0B162A C83803 FFFFFF|CIN FB4F14 101010 101010|CLE 311D00 FF3C00 FFFFFF|DAL 003594 869397 FFFFFF|DEN FB4F14 002244 FFFFFF|DET 0076B6 B0B7BC FFFFFF|GB 203731 FFB612 FFFFFF|HOU 03202F A71930 FFFFFF|IND 002C5F FFFFFF FFFFFF|JAX 006778 D7A22A FFFFFF|KC E31837 FFB81C FFFFFF|LAC 0080C6 FFC20E FFFFFF|LAR 003594 FFA300 FFFFFF|LV 101010 A5ACAF FFFFFF|MIA 008E97 FC4C02 FFFFFF|MIN 4F2683 FFC62F FFFFFF|NE 002244 C60C30 FFFFFF|NO 101820 D3BC8D D3BC8D|NYG 0B2265 A71930 FFFFFF|NYJ 125740 FFFFFF FFFFFF|PHI 004C54 A5ACAF FFFFFF|PIT 101820 FFB612 FFB612|SEA 002244 69BE28 FFFFFF|SF AA0000 B3995D FFFFFF|TB D50A0A 34302B FFFFFF|TEN 4B92DB C8102E FFFFFF|WAS 5A1414 FFB612 FFB612`.split('|').map(z => { const [k, ...f] = z.split(' '); return [k, f.map(x => '#' + x)]; }));
// Spielerfoto unveraendert aus Sleeper, Defenses zeigen den 2D-Helm ihres NFL-Teams (id ist dort das Teamkuerzel), so gross wie der Kopf auf den Fotos
const HELM = 'https://cdn.jsdelivr.net/gh/josephjefe/NFL-Helmets@a508f151d9605375d4f0bfdd06e10aa163e4c3c6/Helmet%20Images/';
// Helme, die seit 2024 neu sind, im selben Stil selbst gezeichnet
const HELMNEU = new Set(["CLE", "DEN", "DET", "HOU", "NYJ", "TEN", "WAS"]), helm = k => { k = {LAR: "LA", JAC: "JAX", WSH: "WAS"}[k] || k; return HELMNEU.has(k) ? `img/helme/${k}.png` : `${HELM}${esc(k)}_right.png`; };
// Name samt Zeile darunter oeffnet das Spielerprofil, genau wie das Foto (Klick und Tastatur in presse.js)
// Klick auf die Punktzahl zeigt, wie sie zustande kam (punkte.js). Regeln und Statistiken gibt es ab 2025
const pktKlick = (id, s, w, t = '', rs = '') => id && id !== '0' && SL?.liga?.[rs || s] ? ` data-pkt="${esc([id, s, w, t || '', rs].join('|'))}" role="button" tabindex="0" title="So kamen die Punkte zustande"` : '';
const twId = (x, s, w) => SL?.w?.[s]?.[w]?.[x.t]?.[2]?.find(([id, p]) => Math.abs(p - x.p) < .051 && sp(id)[0].toLowerCase().includes(x.n.toLowerCase().split(' ').pop()))?.[0];
const profil = id => id && id !== '0' ? ` data-psp="${esc(id)}" role="button" tabindex="0" title="Spielerprofil öffnen"` : '';
function spielerBild(id, p, t, gross) {
  const def = p === 'DEF', bild = def ? helm(id) : `https://sleepercdn.com/content/nfl/players/${esc(id)}.jpg`;
  const da = BILD.da(bild);  // schon geladen: sofort zeigen, ohne Einblenden
  return `<span class="bf${def ? ' def' : ''}${da ? ' bko' : ''}${window.PR?.neu(id) ? ' pn' : ''}" data-pid="${esc(id)}"><img class="${def ? 'bh' : 'bk'}"${da ? '' : ' loading="lazy"'} alt="" src="${bild}" onload="this.closest('.bf').classList.add('bko')" onerror="this.closest('.bf').classList.add('bko');this.remove()"></span>`;
}
const X = window.TOOLS({spielerBild, S, T, D, G, O, SL, DIV, esc, uniq, url, logo, farbe, bg, nameIn, sp, posi, spName, bil, jetzt, zeige: b => zeige(b), tabS, gruppe, team, ligaKopf, draftVon, PICK, siegt});
// Trade-Center mit Evaluator und Angeboten: steht in trade.js
const TC = window.TC = window.TRADE({profil, pktKlick, jetzt, spielerBild, draftVon, S, SL, X, esc, url, logo, farbe, posi, zahl, zeige: b => zeige(b)});
// NFL-Spielplan und Anstosszeiten der Spieler: steht in nfl.js
window.NF = window.NFLPLAN({matches: [...G, ...O].filter(g => g.s === jetzt), pktKlick, profil, LIVE, zahl, S, SL, NFLF, jetzt, esc, url, logo, farbe, sp, posi, spielerBild, uniq, bowl, zeige: b => zeige(b)});
window.AUFCHECK = window.CHECK({pktKlick, profil, LIVE, zahl, S, SL, G, O, jetzt, esc, url, logo, farbe, nameIn, sp, posi, spielerBild, zeige: b => zeige(b)});
// Banner "Road to" mit dem Logo des naechsten Brezel Bowls; nach dem Finale zeigt er schon den folgenden
// Der Bowl der naechsten Saison erscheint erst ab dem 20. Januar, bis dahin bleibt alles bei der laufenden Saison
const roadTo = vorbei => { const s = jetzt + (vorbei && (window.Cloud?.uhr?.() || Date.now()) >= Date.parse(`${jetzt + 1}-01-20T00:00:00+01:00`) ? 1 : 0), tuch = window.EH?.S === s && !EH.offen(); return `<a class="road b${s}" href="${url('saison', jetzt, 'playoffs')}" aria-label="Road to ${bowl(s)}"><span>Road to<i></i></span><img src="${tuch ? 'img/enthuellung/tuch' : `img/bowls3d/${s}`}.webp" alt="${bowl(s)}" onerror="this.outerHTML='<b>${bowl(s)}</b>'"></a>`; };
// Wechselnder Hauptbanner mit den Siegern der Saison und Pop-ups dazu: steht in sieger.js
window.PK = window.PUNKTE({SL, LIVE, jetzt, esc, farbe, sp, posi, spielerBild, zahl, gz});
// Aufstellungen mit Gegner, Feldposition und Projection fuer Match, Aufstellung und Teamseite: steht in spieltag.js
window.ST = window.SPIELTAG({pktKlick, profil, SL, LIVE, jetzt, esc, farbe, sp, posi, spielerBild, zahl, zeige: b => zeige(b)});
FAN.namen(SL.roster[jetzt]);
// Eigene Kader und Waiver-Markt: markt.js rechnet, waiver.js zeigt
// Fuer den Waiver: Steht fest, was vor Week w passiert ist (ok), und wer hat ab Week w noch ein Match (da, null: alle)? In Week 14 sind auch die Teams mit Bye und die der Draftoffs dabei
const lageW = w => { const k = [...G, ...O].filter(g => g.s === jetzt && g.w === w); if (w <= 14) return {ok: w < 2 || G.filter(g => g.s === jetzt && g.w === w - 1 && g.typ === 'RS').length >= 8, da: null}; const ok = k.length >= ({15: 8, 16: 6, 17: 1}[w] || 99); return {ok, da: ok ? new Set(k.flatMap(g => [g.a, g.b])) : null}; };
MARKT.start(SL, () => tabS(jetzt).map(r => r.t), () => X.phase?.().p, lageW);
window.BED?.start({lageW, tabelle: () => tabS(jetzt), playoffs: () => [...G, ...O].filter(g => g.s === jetzt && g.typ === 'PO')});
window.WAIVER({S, SL, esc, url, logo, farbe, posi, sp, spielerBild, profil, zahl, jetzt, team, tabS, zeige: b => zeige(b)});
addEventListener('bnfl-markt', () => ladeLive());
window.EINSTELLUNGEN?.({S, SL, esc, url, logo, farbe, posi, jetzt, zeige: b => zeige(b)});
window.WS = window.STARTEN({S, esc, url, logo, farbe, posi, sp, spielerBild, profil, zahl, jetzt, zeige: b => zeige(b)});
window.MF = window.MATCH({nflTw, S, siegt, zeige: b => zeige(b), pktKlick, profil, SL, G, O, jetzt, esc, url, logo, farbe, nameIn, vorher, runde, sp, posi, spielerBild, pkt, zahl, twVon, mitte, schild, pickText, TAG, LIVE, gz});
window.TESTW?.start({S, esc, sp, zahl, zeige: b => zeige(b), match: g => MF.zeichne(g), echte: w => [...G, ...O].filter(g => g.s === jetzt && g.w === w)});
// Trades und Termine fuer Banner und Pop-up: steht in anlass.js
const AN = window.ANLASS({SL, X, T, TITEL, jetzt, esc, url, logo, farbe, bg, datei, stand, sp, posi, spielerBild, bowl});
PO.start({S, esc, zeige: b => zeige(b), jetzt, bowl});
window.EH?.start({esc, bowl, neu: () => { if (!document.querySelector('dialog[open]') && document.querySelector('main .sg')) zeige(true); }});
const SG = window.SG = window.SIEGER({TITEL, jetzt, esc, url, logo, farbe, stand, bowl, roadTo, AN, infos: () => infos()});
// Neues auf der Website: eigene Seite im Reiter Liga (news.js)
const NEU = window.NEUES({esc});
S.updates = () => NEU.html();
// Alle Animationen zum Abspielen (animationen.js, nur in Version 2 eingebunden)
if (window.ANI) S.animationen = window.ANI({T, SL, jetzt, esc, sp, AN, SG, X, NEU, champion, ltl: t => logoTimeline(t), roadTo, infos: () => infos(), LB: () => LB});
// Schriftpakete (schrift.js). Die Auswahlseite gibt es nur in Version 2, in Version 1 ist das Paket fest
if (window.SCHRIFT) { if (!SCHRIFT.fest) S.schrift = () => SCHRIFT.seite(); SCHRIFT.namen([...Object.keys(T), ...Object.values(SL?.roster || {}).flatMap(x => Object.values(x)), ...Object.values(NAMEN).flatMap(x => Object.values(x)), ...Object.values(RETRO).flat().map(r => r[2]), 'NORTH', 'SOUTH', 'WEST', 'EAST']); }
const bestmarken = s => {
  const sg = G.filter(g => g.s === s); if (!sg.length) return ''; const top = sg.reduce((m, g) => Math.max(g.pa, g.pb) > Math.max(m.pa, m.pb) ? g : m), eng = sg.reduce((m, g) => Math.abs(g.pa - g.pb) < Math.abs(m.pa - m.pb) ? g : m), hoch = sg.reduce((m, g) => Math.abs(g.pa - g.pb) > Math.abs(m.pa - m.pb) ? g : m);
  const sieger = g => esc(nameIn(g.pa > g.pb ? g.a : g.b, s)), verl = g => esc(nameIn(g.pa > g.pb ? g.b : g.a, s));
  return `<section class="band b"><h2>Bestmarken der Saison ${s}</h2>${zahlen([[`Höchster Score: ${sieger(top)} in Week ${top.w}`, pkt(Math.max(top.pa, top.pb), s)], [`Höchster Sieg: ${sieger(hoch)} gegen ${verl(hoch)}`, '+' + pkt(Math.abs(hoch.pa - hoch.pb), s)], [`Knappster Sieg: ${sieger(eng)} gegen ${verl(eng)}`, '+' + pkt(Math.abs(eng.pa - eng.pb), s)]])}</section>`;
};
// Startseite: alles Aktuelle steckt als Karte im Hauptbanner (sieger.js), darunter schalten beschriftete Knoepfe um
// Player of the Week als eigenes Banner: der eingetragene Award, sonst der berechnete
function potwBanner(s, w) {
  const tw = TW[s + '|' + w], e = tw?.find(x => x.lila), y = tw ? e && {t: e.t, p: e.p, pos: e.pos, id: twFoto(e), n: e.n, k: nflTw(e)} : (b => b && {...b, n: sp(b.id)[0], k: nflVon(b.id, s, w)})(potwDer(starter(s, w), s, w)); if (!y) return '';
  const z = gz({s, w}), g = G.find(g => g.s === s && g.w === w && [g.a, g.b].includes(y.t)), n = y.id && !Array.isArray(y.id) && sp(y.id)[0] || y.n, o = g && (g.a === y.t ? g.b : g.a), [vor, ...nach] = n.split(' ');
  return `<a class="pdw" href="${g ? url('match', s, w, y.t) : url('team', y.t)}" style="${farbe(y.t, z)}" aria-label="Player of the Week ${w}: ${esc(n)}, ${esc(nameIn(y.t, z))}"><span class="pdl">${logo(y.t, 300, z)}</span>${kopfBild(y.id, y.pos, y.t)}<span class="pdk"><img src="img/typ/POTW.webp" alt=""><small>Player of the Week ${w}</small></span><span class="pdn">${nach.length ? `<i>${esc(vor)}</i>` : ''}<b>${esc(nach.join(' ') || vor)}</b><small>${posi(y.pos)}${nt(y.k)}${esc(nameIn(y.t, z))}</small></span><span class="pdp"><b${pktKlick(y.id, s, w, y.t)}>${zahl(y.p)}</b>${g ? `<small>${pkt(g.a === y.t ? g.pa : g.pb, s)} : ${pkt(g.a === y.t ? g.pb : g.pa, s)} gegen ${esc(nameIn(o, z))}</small>` : ''}</span></a>`;
}
const infos = () => {
  const last = G.filter(g => g.s === jetzt), letzte = Math.max(0, ...last.map(g => g.w)), aus = [];
  const karte = (k, name, titel, text, link, inhalt) => aus.push({info: true, key: `info|${k}`, gruppe: name, aria: titel, html: `<div class="inf ${k}"><div class="ink"><div><h2>${titel}</h2>${text ? `<p>${text}</p>` : ''}</div>${link ? `<a class="knopf" href="${link[0]}">${link[1]}</a>` : ''}</div>${inhalt}</div>`});
  const paar = (g, gross) => {
    const seite = (t, p, o) => `<span class="mwt${!g.offen && p < o ? ' v' : ''}" style="${farbe(t, gz(g))}">${logo(t, 110, gz(g))}<i>${esc(nameIn(t, gz(g)))}</i>${g.offen ? liveB(g, t) : `<b>${pkt(p, g.s)}</b>`}</span>`;
    const c = DIV[g.s]?.[g.a]?.c, was = g.typ === 'PO' ? g.w === 16 && c ? `${c} Championship` : runde(g.s, g.w, g.typ) : pickText(g) || (g.tag || '').split(' ').filter(x => TAG[x]).map(x => TAG[x]).join(', ');
    return `<a class="inm${gross ? ' gross' : ''}" href="${url('duell', g.a, g.b)}" data-m="${mkey(g)}">${seite(g.a, g.pa, g.pb)}${seite(g.b, g.pb, g.pa)}<small>${BL.logo(g)}${esc(was)}${g.offen ? `<span class="chip live" data-livechip="${g.w}" hidden></span>` : '<span class="chip live">Endstand</span>'}</small></a>`; };
  const feld = (l, vorn) => `<div class="ing${l.length - vorn.length > 4 && vorn.length ? ' drei' : ''}">${vorn.map(g => paar(g, true)).join('')}${l.filter(g => !vorn.includes(g)).map(g => paar(g)).join('')}</div>`;
  const wichtig = l => { const po = l.filter(g => g.typ === 'PO'); return (po.length ? po : l.filter(g => g.tag)).slice(0, 2); };
  const l = [...G, ...O].filter(g => g.s === jetzt && g.w === woche), w = woche, po = l.some(g => g.typ === 'PO');
  if (l.some(g => g.offen) || l.length && AN.frisch(w))
    karte('week', `Week ${w}`, po ? w === 16 ? 'Conference Championships' : esc(runde(jetzt, w, 'PO')) : `Week ${w}`, po && w === 16 ? `Die Sieger spielen in Week 17 um ${bowl(jetzt)}.` : '', [url('saison', jetzt, 'spiele', w), 'Alle Spiele'], feld(l, wichtig(l)));

  const chance = X.chanceStart(true); if (chance) karte('chance', 'Playoff-Chance', chance.titel, '', chance.link, chance.html);
  // Wie alles im Banner: nur, was hoechstens zwei Wochen alt ist
  if (letzte && AN.frisch(letzte)) {
    const pw = potwBanner(jetzt, letzte); if (pw) aus.push({info: true, key: 'info|potw', gruppe: 'Player of the Week', aria: `Player of the Week ${letzte}`, html: pw});
    if (TW[jetzt + '|' + letzte]) karte('totw', 'Team of the Week', `Team of the Week ${letzte}`, '', null, totw(jetzt, letzte));
    else if (SL?.w[jetzt]?.[letzte]) karte('totw', 'Spieler der Woche', `Spieler der Week ${letzte}`, '', null, stars(jetzt, letzte));
  }
  aus.push({info: true, key: 'info|trades', gruppe: 'Trades', aria: 'Tradefenster', html: X.fenster('kurz')});
  return aus;
};
S.start = () => `<h1 class="nur">BNFL</h1>${MEINS.html()}${SG.banner(!!TITEL[jetzt]?.bb)}`;

S.draft = s => {
  s = +s; const js = X.vorschau ? [X.vorschau, ...draftJahre] : draftJahre; if (!js.includes(s)) s = draftJahre[0];
  return `<section class="band b"><h1>Draft</h1><p>Alle Picks der Liga seit ${draftJahre[draftJahre.length - 1]}, Runde für Runde.</p><p class="wahl"><a class="knopf voll" href="#draftraum">Zum Draft Room</a></p><nav class="wahl" aria-label="Jahr" style="margin-top:18px">${js.map(x => `<a href="${url('draft', x)}" ${x === s ? 'aria-current="page"' : ''}>${x}</a>`).join('')}</nav></section><section class="band dband">${s === X.vorschau ? X.draftVorschau(s) : draft(s)}</section>`;
};
// Teamfarbe als Schrift: gleicher Farbton, nur so weit aufgehellt, bis er auf dem dunklen Banner gut lesbar ist
const schriftTon = (hex, grund) => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lum = c => c.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#fff';
  const c = rgb(hex), hi = Math.max(...c), lo = Math.min(...c), v = hi - lo, n = [11, 16, 34], g = lum(rgb(grund).map((x, i) => x * .2 + n[i] / 255 * .8));
  const h = v ? (hi === c[0] ? (c[1] - c[2]) / v + 6 : hi === c[1] ? (c[2] - c[0]) / v + 2 : (c[0] - c[1]) / v + 4) % 6 : 0, s = v ? .92 : 0;
  for (let l = v ? .4 : .8; l < 1; l += .02) {
    const a = s * Math.min(l, 1 - l), f = k => { const m = (k + h * 2) % 12; return l - a * Math.max(-1, Math.min(m - 3, 9 - m, 1)); }, x = [f(0), f(8), f(4)];
    if ((lum(x) + .05) / (g + .05) >= 4.3) return `rgb(${x.map(y => Math.round(y * 255)).join(',')})`;
  }
  return '#fff';
};
// Banner ueber den Tabellen: der Champion der Saison. Steht der Sieger noch nicht fest, zeigt es das Finale
function champion(s) {
  const b = TITEL[s]?.bb, g = [...G, ...O].find(x => x.s === s && BL.finale(x)); if (!b && (!g || s > jetzt)) return '';
  const o = g && (g.a === b ? g.b : g.a), z = gz({s, w: 17}), ziel = g ? url('match', s, g.w, b || g.a) : url('saison', s, 'playoffs');
  if (!b) return `<a class="chp offen" href="${ziel}" style="${farbe(g.a, z)};${BL.farben(s)}--tb:var(--bf1);--tz:var(--bf1)">${chLogo(g.a, 's0', z)}${chLogo(g.b, 's1', z)}${BL.img(s, 'chb')}<span class="cht0"><small>Finale ${s}</small><b><span>${esc(nameIn(g.a, z))}</span><span>${esc(nameIn(g.b, z))}</span></b></span></a>`;
  return `<a class="chp" href="${ziel}" style="${farbe(b, z)};${BL.farben(s)}--tb:var(--bf1);--ts:${schriftTon(bg(b, z), /#\w{6}/.exec(BL.farben(s))[0])}" aria-label="${esc(nameIn(b, z))}, Champion ${s}">${feier(10)}${chLogo(b, 's1', z)}${BL.img(s, 'chb')}<span class="cht0"><small>Champions ${s}</small><b>${esc(nameIn(b, z))}</b><em>${bowl(s)}${g && !g.offen && o ? ` <span>${pkt(g.a === b ? g.pa : g.pb, s)} : ${pkt(g.a === b ? g.pb : g.pa, s)} gegen ${esc(nameIn(o, z))}</span>` : ''}</em></span></a>`;
}
S.saison = (s, teil = 'tabelle', arg) => {
  s = +s || jetzt; if (!saisons.includes(s)) s = jetzt;
  const alle = [...G, ...O].filter(g => g.s === s), rs = alle.filter(g => g.typ === 'RS'), tab = tabS(s);
  let inhalt = '';
  if (teil === 'spiele') {
    const wochen = uniq(alle.map(g => g.w)).sort((a, b) => a - b), gespielt = G.filter(g => g.s === s).map(g => g.w);
    const w = +arg || (gespielt.length ? Math.max(...gespielt) : 1), l = alle.filter(g => g.w === w);
    const istJetzt = x => s === jetzt && x === woche && O.some(g => g.s === s && g.w === x);  // in dieser Week sind wir gerade
    const teile = ['RS', 'PO', 'DO'].map(t => [t, l.filter(g => g.typ === t)]).filter(x => x[1].length);
    const c = D.cotw.filter(x => x[0] === s && x[1] === w);
    inhalt = `<nav class="wahl wochen" aria-label="Woche">${wochen.map(x => `<a href="${url('saison', s, 'spiele', x)}" ${x === w ? 'aria-current="true"' : ''} ${istJetzt(x) ? 'class="wjetzt"' : ''}>${x}${istJetzt(x) ? '<small>Jetzt</small>' : ''}</a>`).join('')}</nav>
      ${teile.map(([t, g], i) => `<h2 style="margin-top:26px">Week ${w}${t === 'RS' ? '' : ', ' + esc(runde(s, w, t))}${istJetzt(w) && !i ? ' <span class="wakt">Aktuelle Week</span>' : ''}</h2>${spiele(g)}`).join('')}
      ${TW[s + '|' + w] ? `<h2 style="margin-top:34px">Team of the Week</h2>${totw(s, w)}` : SL?.w[s]?.[w] ? `<h2 style="margin-top:34px">Spieler der Woche</h2>${stars(s, w)}` : ''}
      ${c.length ? `<h2 style="margin-top:34px">Coach of the Week</h2><div class="cotw">${c.map(x => tz(x[3], `<small>${esc(x[2])}</small>`, gz({s, w}))).join('')}</div>` : ''}`;
  } else if (teil === 'playoffs') {
    const po = alle.filter(g => g.typ === 'PO'), dO = alle.filter(g => g.typ === 'DO');
    const block = (l, typ) => uniq(l.map(g => g.w)).sort((a, b) => b - a).map(w => `<h3 style="margin-top:24px">${esc(typ === 'DO' ? 'Week ' + w : runde(s, w, typ) + ', Week ' + w)}</h3>${spiele(l.filter(g => g.w === w))}`).join('');
    inhalt = po.length ? `<h2>Playoffs</h2>${baumPO(s)}${block(po, 'PO')}${dO.length ? `<h2 style="margin-top:44px">Draftoff</h2><p class="leise">Hier geht es um die Draft-Reihenfolge: Der Sieger bekommt den genannten Pick, der Verlierer den direkt danach.</p>${baumDO(s)}${block(dO, 'DO')}` : ''}` : '<p>Die Playoffs dieser Saison stehen noch nicht fest.</p>';
  } else if (teil === 'transfers') { inhalt = transfers(s);
  } else if (teil === 'chance') { inhalt = X.chance(s, arg);
  } else if (teil === 'rks' && X.hatRKS(s)) { inhalt = X.rks();
  } else if (teil === 'draft') { inhalt = draft(s);
  } else {
    const confs = ['AFC', 'BFC'].filter(c => tab.some(r => r.c === c)), divs = ['NORTH', 'SOUTH', 'WEST', 'EAST'].filter(d => tab.some(r => r.d === d));
    // Jede Conference bildet eine Spalte, darunter stehen ihre Divisionen; ohne Conferences stehen die Divisionen nebeneinander
    const block = (k, titel) => `<div>${ligaKopf(k, titel)}${tabHTML(gruppe(tab, s, k), true, k === 'AFC' || k === 'BFC' ? 'C' : 'D')}</div>`;
    const inConf = c => divs.filter(d => tab.find(r => r.d === d).c === c), rest = divs.filter(d => !confs.some(c => inConf(c).includes(d)));
    // Tabellen auf drei Reiter verteilt: BNFL, Conferences, Divisionen
    const cs = `<div class="g2">${confs.map(c => block(c, `${c === 'AFC' ? 'Altenriet' : 'Brezel'} Football Conference`)).join('')}</div>`, ds = `<div class="g2">${[...confs.flatMap(inConf), ...rest].map(d => block(d, d)).join('')}</div>`;
    inhalt = `${teil === 'conf' && confs.length ? cs : teil === 'div' && divs.length ? ds : tabHTML(tab)}${legende(s)}<p class="leise">Farbbalken: ${divs.map(d => `<span class="balken ${d}" style="height:16px;margin-left:8px"></span>${d}`).join(' ')}</p>`;
  }
  const t = TITEL[s], ch = /^(tabelle|conf|div)$/.test(teil) ? champion(s) : '';
  return `<section class="band b"><div class="kopf" style="margin:0"><div><h1 id="saisontitel">Saison ${s}</h1><p${ch ? ' hidden' : ''}>${t?.bb ? `${esc(nameIn(t.bb, s))} gewinnen ${bowl(s)}.` : t?.rs && G.some(g => g.s === s) ? `Regular-Season-Champion: ${esc(nameIn(t.rs, s))}.` : `${rs.length} Spiele sind angesetzt.`}</p></div></div></section>
  ${ch}<section class="band">${inhalt}</section>
  ${teil === 'tabelle' ? bestmarken(s) : ''}${s >= jetzt && teil === 'tabelle' ? X.fenster(true, s) : ''}`;
};

S.teams = () => {
  const karte = t => { const r = stat(t.n, von(t.n)), siege = titelVon(t.n).some(x => x[2] === 4) ? pokaleVon(t.n) : ''; return `<a href="${url('team', t.n)}" style="${farbe(t.n)}">${logo(t.n, 104)}<b>${esc(t.n)}<small>${bil(r.w, r.l, r.x)}</small></b>${siege}</a>`; };
  const divs = ['NORTH', 'SOUTH', 'WEST', 'EAST'], alt = D.teams.filter(t => !t.aktiv);
  return `<section class="band b"><h1>Teams</h1><p>${D.teams.filter(t => t.aktiv).length} aktive Franchises, ${alt.length} ehemalige. Die Bilanz zählt alle Spiele seit 2018.</p></section>
  ${divs.map((d, i) => `<section class="band ${i % 2 ? 'f' : ''}">${ligaKopf(d, d)}<div class="teams">${D.teams.filter(t => t.aktiv && DIV[jetzt][t.n]?.d === d).map(karte).join('')}</div></section>`).join('')}
  <section class="band"><h2>Ehemalige</h2><div class="teams">${alt.map(karte).join('')}</div></section>`;
};

S.team = t => {
  if (!T[t]) return S.teams();
  const l = von(t), r = stat(t, l), po = stat(t, l.filter(g => g.typ === 'PO')), tl = titelVon(t), js = uniq(l.map(g => g.s)).sort((a, b) => b - a);
  const frueher = uniq(js.map(s => nameIn(t, s))).filter(n => n !== t && n !== 'T\'s');
  const h2h = uniq(l.map(g => gegner(g, t))).map(o => ({o, ...stat(t, l.filter(g => gegner(g, t) === o))})).sort((a, b) => b.n - a.n || b.q - a.q);
  const pz = D.primetime[t] || [], spieler = {}; D.totw.filter(x => x[1] === t).forEach(x => (spieler[x[2]] ??= []).push(x[3]));
  const topS = Object.entries(spieler).sort((a, b) => b[1].length - a[1].length || Math.max(...b[1]) - Math.max(...a[1])).slice(0, 8);
  const mvp = D.mvp.flatMap(m => ['Coach of the Year', 'MVP QB', 'MVP RB', 'MVP WR', 'MVP TE', 'MVP Rookie', 'Brezel-Bowl-MVP'].flatMap((n, i) => (m[i + 1] || '').split(' / ').filter(x => K[x.match(/\((\w+)\)/)?.[1]] === t).map(x => [m[0], n, x.replace(/ \(\w+\)/, '')]))).reverse();
  const aktuell = [...l.filter(g => g.s === js[0]), ...von(t, O).filter(g => g.s === js[0])];
  return `<section class="band held" style="${farbe(t)}"><div>${logo(t, 220)}<div><h1>${esc(t)}</h1><p>${T[t].aktiv ? `${DIV[jetzt][t]?.c || ''} ${DIV[jetzt][t]?.d || ''}` : `Ehemaliges Team, zuletzt ${js[0]}`}${frueher.length ? `<br>Früher: ${esc(frueher.join(', '))}` : ''}</p>${SL?.kader?.[t] ? `<p class="hkad"><a class="knopf" href="${url('kader', t)}">Kader</a><a class="knopf" href="${url('news', t)}">News</a></p>` : ''}</div>${zahlen([['Bilanz gesamt', bil(r.w, r.l, r.x)], ['Siegquote', proz(r.q)], ['Playoff-Bilanz', bil(po.w, po.l)], ...(SL?.kader?.[t] ? [kaderwert(t)] : [])])}${sammlung(tl)}</div></section>
  ${logoTimeline(t)}
  ${trikots(t)}
  ${vitrine(t, tl)}
  <section class="band"><div class="g2"><div><h2>Saison für Saison</h2><ul class="jahre">${js.map(s => { const x = stat(t, l.filter(g => g.s === s && g.typ === 'RS')), e = tl.filter(y => y[0] === s).sort((a, b) => b[2] - a[2]).map(y => y[1]); return `<li><a href="${url('saison', s)}">${s}</a><i title="${proz(x.q)}"><i style="width:${x.q * 100}%"></i></i><b>${bil(x.w, x.l, x.x)}</b>${e.length ? `<small>${esc(e.join(', '))}</small>` : ''}</li>`; }).join('')}</ul><p class="leise">Balken: Siegquote der Regular Season</p></div>
   <div><h2>Punkte</h2>${zahlen([['Schnitt pro Spiel', zahl(r.avg, 1)], ['Gegen pro Spiel', zahl(r.pa / r.n, 1)], ['Höchster Score', zahl(r.hi, 2)], ['Punkte gesamt', zahl(r.pf, 0)]])}
   ${pz.length ? `<h2 style="margin-top:36px">Primetime und Coach-Awards</h2><table><tbody>${[['Match of the Week', bil(pz[0], pz[1])], ['Monday Night', bil(pz[2], pz[3])], ['Thursday Night', bil(pz[4], pz[5])], ['Coach of the Week', pz[6]], ['Coach of the Month', pz[7]]].map(x => `<tr><td class="l">${x[0]}</td><td><b>${x[1] ?? 0}</b></td></tr>`).join('')}</tbody></table>` : ''}</div></div></section>
  <section class="band f"><h2>Spiele ${js[0]}</h2>${spiele(aktuell.sort((a, b) => b.w - a.w))}</section>
  ${totwTeam(t)}
  <section class="band"><div class="g2"><div><h2>Bilanz gegen alle Gegner</h2><table><thead><tr><th class="l">Gegner</th><th>Bilanz</th><th>Quote</th><th>Diff.</th></tr></thead><tbody>${h2h.map(x => `<tr class="eins" style="${farbe(x.o)}"><td class="l"><a class="t" href="${url('duell', t, x.o)}">${logo(x.o)}<span class="tn">${esc(x.o)}</span></a></td><td><b>${bil(x.w, x.l, x.x)}</b></td><td>${proz(x.q)}</td><td class="${x.diff < 0 ? 'minus' : 'plus'}">${x.diff > 0 ? '+' : ''}${zahl(x.diff, 1)}</td></tr>`).join('')}</tbody></table></div>
   <div>${mvp.length ? `<h2>MVPs und Coach of the Year</h2><table><tbody>${mvp.map(x => `<tr><td class="l">${x[0]}</td><td class="l">${x[1]}</td><td><b>${esc(x[2])}</b></td></tr>`).join('')}</tbody></table>` : ''}
   ${topS.length ? `<h2 style="margin-top:${mvp.length ? 36 : 0}px">Team of the Week</h2><table><thead><tr><th class="l">Spieler</th><th>Nominierungen</th><th>Bestwert</th></tr></thead><tbody>${topS.map(([n, p]) => `<tr><td class="l">${esc(n)}</td><td><b>${p.length}</b></td><td>${zahl(Math.max(...p))}</td></tr>`).join('')}</tbody></table>` : ''}</div></div></section>`;
};

// Kader eines Teams, erreichbar ueber den Knopf auf der Teamseite
S.kader = t => {
  if (!T[t] || !SL?.kader?.[t]) return T[t] ? S.team(t) : S.teams();
  return `<section class="band held" style="${farbe(t)}"><div>${logo(t, 220)}<div><h1>Kader ${esc(t)}</h1><p class="hkad"><a class="knopf" href="${url('team', t)}">Teamseite</a><a class="knopf" href="${url('news', t)}">News</a></p></div>${zahlen([kaderwert(t)])}</div></section>
  ${kader(t)}${TC.angebote.bedTeam?.(t) || ''}`;
};

S.duell = (a, b) => {
  const po = O.find(g => g.s === jetzt && g.typ === 'PO'); a = T[a] ? a : po?.a || D.teams[0].n; b = T[b] && b !== a ? b : a === po?.a ? po.b : D.teams.find(t => t.n !== a).n;
  const l = von(a).filter(g => gegner(g, a) === b).sort((x, y) => y.s - x.s || y.w - x.w), r = stat(a, l), next = von(a, O).filter(g => gegner(g, a) === b).sort((x, y) => x.s - y.s || x.w - y.w);
  const wahl = (id, v) => `<select id="${id}" aria-label="Team wählen">${[['Aktiv', 1], ['Ehemalig', 0]].map(([n, k]) => `<optgroup label="${n}">${D.teams.filter(t => t.aktiv == k).map(t => `<option value="${esc(t.n)}" ${t.n === v ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  let serie = 0; for (const g of l) { const e = siegt(g, a); if (!e || (serie && Math.sign(serie) !== e)) break; serie += e; }
  return `<section class="band"><h1>Direktes Duell</h1>
  <div class="vs"><div>${logo(a, 150)}<p>${wahl('da', a)}</p></div><strong>${r.w}:${r.l}</strong><div>${logo(b, 150)}<p>${wahl('db', b)}</p></div></div>
  ${l.length ? `<div class="teiler" aria-hidden="true"><i style="flex:${r.w};--c:${esc(T[a].bg)}"></i><i style="flex:${r.l};--c:${esc(T[b].bg)}"></i></div>
  <div style="margin-top:28px">${zahlen([['Spiele', r.n + (r.x ? ` (${r.x} Remis)` : '')], [`Schnitt ${esc(a)}`, zahl(r.avg, 1)], [`Schnitt ${esc(b)}`, zahl(r.pa / r.n, 1)], [`Serie: ${esc(serie > 0 ? a : serie < 0 ? b : '–')}`, Math.abs(serie) + (Math.abs(serie) === 1 ? ' Sieg' : ' Siege')]])}</div>` : '<p>Diese Teams haben noch nie gegeneinander gespielt.</p>'}</section>
  ${next.length ? `<section class="band f"><h2>Nächste Duelle</h2>${spiele(next, true)}</section>` : ''}
  ${l.length ? `<section class="band"><h2>Alle Begegnungen</h2>${spiele(l, true)}</section>` : ''}`;
};

const R = {typ: 'ALLE', sort: 'w', ab: true, alle: false, aera: 'neu'};
S.rekorde = () => {
  const sp = [['w', 'W'], ['l', 'L'], ['x', 'T'], ['q', 'Quote'], ['n', 'Spiele'], ['pf', 'Punkte'], ['avg', 'Schnitt'], ['diff', 'Diff.'], ['hi', 'Höchster'], ['bb', 'Brezel Bowl']];
  const rows = D.teams.filter(t => R.alle || t.aktiv).map(t => ({...stat(t.n, von(t.n).filter(g => R.typ === 'ALLE' || g.typ === R.typ)), bb: titelVon(t.n).filter(x => x[2] === 4).length})).filter(r => r.n).sort((a, b) => (R.ab ? 1 : -1) * (b[R.sort] - a[R.sort]) || b.q - a.q);
  const f = {w: r => `<b>${r.w}</b>`, bb: r => pokaleVon(r.t), q: r => proz(r.q), pf: r => zahl(r.pf, 0), avg: r => zahl(r.avg, 1), diff: r => `<span class="${r.diff < 0 ? 'minus' : 'plus'}">${r.diff > 0 ? '+' : ''}${zahl(r.diff, 0)}</span>`, hi: r => zahl(r.hi, 2)};
  const l = D.rekorde.filter(x => x[0] === R.aera), gr = uniq(l.map(x => x[1])), TITELR = {'SPIEL-REKORDE': 'Spiele', 'SAISON- & KARRIERE-REKORDE': 'Saison und Karriere', 'DIVISION- & CONFERENCE-REKORDE': 'Divisionen und Conferences'};
  const RUND = {NORTH: 1, SOUTH: 1, WEST: 1, EAST: 1, AFC: 1, BFC: 1};
  // Zahl gross und angeschnitten, Nachkommastellen klein daneben
  const gross = v => { const [, a, b] = String(v).match(/^([^,]*)(.*)$/); return `<b class="rz${a.length > 4 ? ' lang' : a.length > 3 ? ' drei vier' : a.length > 2 ? ' drei' : ''}"><i>${esc(a)}</i>${b ? `<small>${esc(b)}</small>` : ''}</b>`; };
  const karte = ([, , n, t, v, s, w, , i]) => {
    const [vorn, ...hinten] = String(i || '').split(/\s+·\s+/), viele = T[t] || RUND[t] ? [] : vorn.split(' / ').filter(x => T[x]);
    const js = /^\d{4}$/.test(s) ? +s : 0;  // Rekord aus einer bestimmten Saison: Logo von damals
    const wert = typeof v === 'number' ? zahl(v, Number.isInteger(v) ? 0 : 2) : v, info = viele.length ? hinten.join(', ') : i;
    const wer = T[t] ? team(t, '', undefined, js) : RUND[t] ? `<span class="t"><img class="logo" src="img/liga3d/${t}.webp" alt=""><span class="tn">${t}</span></span>` : `<span class="mehr"><span>${viele.map(x => `<a href="${url('team', x)}" title="${esc(x)}">${logo(x, 40, js)}</a>`).join('')}</span><span class="tn">${viele.length > 3 ? esc(t) : esc(viele.map(x => nameIn(x, js)).join(', '))}</span></span>`;
    return `<li style="${T[t] ? farbe(t, js) : viele.length ? farbe(viele[0], js) : `--tb:${{NORTH: '#4472C4', SOUTH: '#FFC000', WEST: '#70AD47', EAST: '#FF3737', AFC: '#1F48F5', BFC: '#FF0066'}[t] || '#39425f'}`}"><p>${esc(n.replace('Brezel-Bowl-Titel', 'Brezel Bowls'))}</p><div>${wer}${n === 'Meiste Brezel-Bowl-Titel' ? pokale(Array(v).fill([R.aera === 'alt', 'Brezel Bowl'])) : gross(wert)}</div><small>${esc([s, w && 'Week ' + w, Object.keys(T).reduce((z, x) => js && damals(x, js)[2] ? z.replaceAll(x, nameIn(x, js)) : z, String(info || '')).replace(/\s+\|\s+/g, ', ')].filter(Boolean).join(', '))}</small></li>`;
  };
  const knopf = (k, v, n) => `<button type="button" data-r="${k}" data-v="${v}" aria-pressed="${String(R[k]) === String(v)}">${n}</button>`;
  return `<section class="band b"><h1>Rekorde</h1><p>${zahl(G.length, 0)} Spiele aus ${uniq(G.map(g => g.s)).length} Saisons.</p></section>
  <section class="band"><div class="kopf"><h2>Ewige Tabelle</h2><div class="wahl">${knopf('typ', 'ALLE', 'Alle Spiele')}${knopf('typ', 'RS', TYP.RS)}${knopf('typ', 'PO', TYP.PO)}${knopf('typ', 'DO', TYP.DO)}<button type="button" data-r="alle" data-v="${!R.alle}" aria-pressed="${R.alle}">Mit Ehemaligen</button></div></div>
  <div class="scroll"><table class="ewig"><thead><tr><th>#</th><th class="l">Team</th>${sp.map(([k, n]) => `<th ${R.sort === k ? `aria-sort="${R.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}">${n}</button></th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr style="${farbe(r.t)}"><td class="rang">${i + 1}</td><td class="wer">${team(r.t)}</td>${sp.map(([k, n]) => `<td data-l="${n}" class="${k === R.sort ? "sort" : ""}">${k === 'w' || k === 'l' ? `<span class="gz">${r[k]}</span>` : f[k] ? f[k](r) : r[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="band f"><div class="kopf"><h2>Liga-Rekorde</h2><div class="wahl">${knopf('aera', 'neu', 'Seit 2020')}${knopf('aera', 'alt', '2018 und 2019')}</div></div>
  ${gr.map(g => `<h3 class="rkopf">${esc(TITELR[g] || 'Weitere Rekorde')}</h3><ul class="rek">${l.filter(x => x[1] === g).map(karte).join('')}</ul>`).join('')}</section>`;
};

S.ruhmeshalle = () => {
  const js = Object.keys(TITEL).map(Number).sort((a, b) => b - a), m = x => (x || '–').replace(/\((\w+)\)/g, (_, k) => `(${K[k] || k})`);
  const zt = t => t ? team(t) : '–', cnt = {}; D.totw.forEach(([pos, t, n, p]) => { const c = cnt[n] ??= {n, z: 0, hi: 0, t: {}}; c.z++; c.hi = Math.max(c.hi, p); c.t[t] = 1; });
  const top = [...D.totw].sort((a, b) => b[3] - a[3]).slice(0, 12), oft = Object.values(cnt).sort((a, b) => b.z - a.z || b.hi - a.hi).slice(0, 12);
  const fr = D.teams.map(t => { const l = titelVon(t.n); return {t: t.n, z: [4, 3, 2, 1].map(k => l.filter(x => x[2] === k).length)}; }).filter(x => sum(x.z, y => y)).sort((a, b) => { for (let i = 0; i < 4; i++) if (a.z[i] !== b.z[i]) return b.z[i] - a.z[i]; return 0; });
  const mvpKachel = (y, s, rk) => String(y).split(' / ').map(z => { const [, n, t] = z.match(/^(.*?) \(([^)]*)\)$/) || [, z]; return T[t] ? tk(t, esc(n), `<small>${nt(NT.m?.[s]?.[(rk && NT.m[s]['R ' + n] ? 'R ' : '') + n])} ${esc(nameIn(t, s))}</small>`, '', s) : esc(z); }).join('');
  return `<section class="band b"><h1>Ruhmeshalle</h1><p>Alle Sieger des Brezel Bowl seit 2018.</p><div style="margin-top:22px">${banner()}</div></section>
  <section class="band"><h2>Titel je Saison</h2><table class="titel"><thead><tr><th>Saison</th><th class="l">Brezel Bowl</th><th>Regular Season</th><th class="NORTH">North</th><th class="SOUTH">South</th><th class="WEST">West</th><th class="EAST">East</th></tr></thead><tbody>${js.map(s => { const x = TITEL[s], f = G.find(g => g.s === s && g.bb), zeile = (t, p, k) => tk(t, '', `<b>${f ? pkt(p, s) : ''}</b>`, k, s); return `<tr><th scope="row"><a href="${url('saison', s, 'playoffs')}">${s}</a></th><td class="bb" style="--c:${esc(bg(x.bb, s) || '#39425f')}">${x.bb ? zeile(x.bb, f && Math.max(f.pa, f.pb), 'sieg') + zeile(x.fin, f && Math.min(f.pa, f.pb), 'fin') : '<span class="leise">Noch offen</span>'}</td><td class="RS" data-l="Regular Season">${tk(x.rs, '', '', '', s)}</td>${['NORTH', 'SOUTH', 'WEST', 'EAST'].map(d => `<td class="${d}" data-l="${d}">${tk(x.div[d], '', '', '', s)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></section>

  <section class="band f"><h2>Titel je Franchise</h2><table class="fran"><thead><tr><th class="l">Team</th><th>Brezel Bowl</th><th>Regular Season</th><th>Conference</th><th>Division</th><th>Gesamt</th></tr></thead><tbody>${fr.map(x => `<tr class="eins" style="${farbe(x.t)}"><td class="wer">${team(x.t)}</td>${x.z.map((n, i) => `<td class="z${i}${n ? '' : ' leer'}" data-l="${['Brezel Bowl', 'Reg. Season', 'Conference', 'Division'][i]}">${i ? n ? `<span class="gz">${n}</span>` : '–' : pokaleVon(x.t)}</td>`).join('')}<td class="ges" data-l="Gesamt"><span class="gz">${sum(x.z, y => y)}</span></td></tr>`).join('')}</tbody></table></section>

  <section class="band"><h2>MVPs und Coach of the Year</h2><table class="titel mvp"><thead><tr><th class="l">Saison</th><th class="l">Coach</th><th class="l">QB</th><th class="l">RB</th><th class="l">WR</th><th class="l">TE</th><th class="l">Rookie</th><th class="l">Brezel-Bowl-MVP</th></tr></thead><tbody>${[...D.mvp].reverse().map(x => `<tr><th scope="row"><a href="${url('saison', x[0])}">${x[0]}</a></th>${x.slice(1).map((y, i) => `<td data-l="${['Coach', 'QB', 'RB', 'WR', 'TE', 'Rookie', 'Bowl-MVP'][i]}">${mvpKachel(m(y), +x[0], i === 5)}</td>`).join('')}</tr>`).join('')}</tbody></table>
   ${D.cotm.length ? `<h2 style="margin-top:40px">Coach of the Month</h2><div class="cotm">${uniq(D.cotm.map(x => x[0])).reverse().map(s => `<div><b>${s}</b>${D.cotm.filter(x => x[0] === s).map(x => tz(x[2], `<small>${esc({'SEP.': 'September', 'OKT.': 'Oktober', 'NOV.': 'November'}[x[1]] || x[1])}</small>`, +s)).join('')}</div>`).join('')}</div>` : ''}</section>
  <section class="band f"><h2>Team of the Week seit 2021</h2><div class="g2"><div><h3>Meiste Nominierungen</h3><table><thead><tr><th class="l">Spieler</th><th>Anzahl</th><th>Bestwert</th></tr></thead><tbody>${oft.map(x => `<tr><td class="l">${esc(x.n)}</td><td><b>${x.z}</b></td><td>${zahl(x.hi)}</td></tr>`).join('')}</tbody></table><p class="leise">Gezählt nach Nachnamen, gleichnamige Spieler sind zusammengefasst.</p></div><div><h3>Beste Einzelleistungen</h3><table><thead><tr><th class="l">Spieler</th><th class="l">Team</th><th>Punkte</th><th>Wann</th></tr></thead><tbody>${top.map(x => `<tr style="${farbe(x[1], x[5])}"><td class="l">${esc(x[2])}</td><td class="l">${team(x[1], '', undefined, x[5])}</td><td><b>${zahl(x[3])}</b></td><td>${x[5]}, W${x[4]}</td></tr>`).join('')}</tbody></table></div></div></section>
  <section class="band"><div class="kopf"><h2>Poster</h2>${PO.chef() ? '<a class="knopf" href="#poster">Poster hochladen</a>' : ''}</div><div class="poster">${uniq([...js, ...PO.jahre()]).sort((a, b) => b - a).flatMap(s => [...PO.von(s).map(PO.kachel), ...(TITEL[s]?.bb ? [['champion', `Champion ${s}`], ['duell', `${bowl(s)}, ${s}`], ['mvp', `Bowl-MVP ${s}`]].filter(([a]) => a !== 'mvp' || s >= 2020).map(([a, n]) => bild(s, a, n)) : []), ...(POSTER[s] || []).filter(([a]) => a !== 'duell' || !TITEL[s]?.bb).map(([a, n]) => bild(s, a, n))]).join('')}</div></section>`;
};

S.regeln = () => { const NAME = {'Tie Breaker': 'Tie Breaker', 'Dead Spot': 'Dead Spot'};
  return `<section class="band b"><h1>Regelwerk</h1></section>${X.regeln().map((r, i) => `<section class="band ${i % 2 ? 'f' : ''}"><h2>${esc(NAME[r.t] || r.t)}</h2>${r.p.split(/\n\n+/).map(p => `<p class="regel">${esc(p)}</p>`).join('')}</section>`).join('')}${X.fenster(true)}`; };

// Instagram: das Profil wird erst nach Zustimmung geladen, weil dabei Daten an Instagram gehen
const INSTA = 'https://www.instagram.com/bnflofficial/';
let instaOk = false; try { instaOk = localStorage.getItem('insta') === '1'; } catch {}
S.instagram = () => `<section class="band insta"><img src="img/liga/BNFL.webp" alt=""><div><h1>@bnflofficial</h1><p>Spieltage, Awards und Poster der BNFL auf Instagram.</p><p class="wahl"><a class="knopf voll" href="${INSTA}" target="_blank" rel="noopener">Auf Instagram ansehen</a></p></div></section>
  <section class="band"><h2>Neueste Beiträge</h2><div id="feed">${instaOk ? `<iframe src="${INSTA}embed/" scrolling="no" title="Neueste Instagram-Beiträge der BNFL"></iframe>` : `<p>Die Beiträge kommen direkt von Instagram. Beim Laden erhält Instagram Daten wie deine IP-Adresse und kann Cookies setzen.</p><p class="wahl"><button type="button" id="instaladen">Beiträge laden</button></p>`}</div></section>`;
addEventListener('message', e => {
  if (e.origin !== 'https://www.instagram.com') return;
  try { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data, f = document.querySelector('#feed iframe'); if (d.type === 'MEASURE' && f && +d.details.height > 100) f.style.height = +d.details.height + 'px'; } catch {}
});

// ---------- Navigation
let letzteSeite = '';
// ---------- Champion-Banner als 3D-Stoff im Wind. Eine gemeinsame WebGL-Flaeche rechnet, jedes Banner bekommt eine Kopie.
// Ohne WebGL bleibt das normale Bild stehen; bei "weniger Bewegung" haengt der Stoff still.
const wind = (() => {
  let gl, flaeche, orte, aus = false, lauf = 0, zuletzt = 0, liste = [];
  const still = matchMedia('(prefers-reduced-motion:reduce)'), NX = 20, NY = 40, stoffe = new Map();
  const VS = `attribute vec2 p;uniform float t,f;varying vec2 q;varying vec3 n;
    float h(vec2 c){float a=pow(c.y,1.15);return a*(.042*sin(c.x*3.2+c.y*4.8-t*1.4+f)+.011*sin(c.x*5.6-c.y*7.5-t*2.1+f*2.3)+.05*sin(t*.55+f*1.7)-.02);}
    void main(){q=p;float z=h(p),e=.01;
      vec2 d=vec2((h(p+vec2(e,0.))-z)/(e*.5),(h(p+vec2(0.,e))-z)/e);n=vec3(-d.x,d.y,1.);
      float a=p.y*p.y;vec2 o=vec2(p.x-.5+a*.02*sin(t*.8+f),p.y-abs(d.y)*.03*p.y);
      gl_Position=vec4(o.x*2./1.22,1.-(.05+o.y)*2./1.13,0.,1.-z*1.25);}`;
  const FS = `precision mediump float;uniform sampler2D s;varying vec2 q;varying vec3 n;
    float l(vec2 c){return dot(texture2D(s,c).rgb,vec3(.3,.55,.15));}
    void main(){vec3 c=texture2D(s,q,-.7).rgb;vec2 e=vec2(.0045,.00225);
      vec2 b=vec2(l(q-vec2(e.x,0.))-l(q+vec2(e.x,0.)),l(q+vec2(0.,e.y))-l(q-vec2(0.,e.y)));
      vec3 N=normalize(n*vec3(1.5,1.5,1.)+vec3(b*.55,0.)),L=normalize(vec3(-.45,.5,.95));
      float d=max(dot(N,L),0.),g=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),26.);
      vec2 r=min(q,1.-q)*vec2(.5,1.);float k=smoothstep(0.,.018,min(r.x,r.y));
      gl_FragColor=vec4(c*(.3+.88*d)*(.78+.22*k)*mix(.72,1.,smoothstep(0.,.05,q.y))+g*.13,1.);}`;
  function bereit() {
    if (gl || aus) return !!gl && !aus;
    flaeche = document.createElement('canvas'); gl = flaeche.getContext('webgl', {alpha: true, antialias: true, premultipliedAlpha: true});
    if (!gl) { aus = true; return false; }
    flaeche.addEventListener('webglcontextlost', () => { aus = true; liste.forEach(x => x.b.classList.remove('stoff')); });
    const pr = gl.createProgram();
    for (const [typ, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(typ); gl.shaderSource(sh, text); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('Banner:', gl.getProgramInfoLog(pr)); gl = null; aus = true; return false; }
    gl.useProgram(pr); const netz = [];
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) netz.push((x + i) / NX, (y + j) / NY);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(netz), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    orte = {t: gl.getUniformLocation(pr, 't'), f: gl.getUniformLocation(pr, 'f')}; return true;
  }
  function stoff(img) {
    if (stoffe.has(img.src)) return stoffe.get(img.src);
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; c.getContext('2d').drawImage(img, 0, 0, 512, 1024);
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    stoffe.set(img.src, tx); return tx;
  }
  function malen(x, t) {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(x.c.clientWidth * dpr), h = Math.round(x.c.clientHeight * dpr); if (!w || !h) return;
    if (x.c.width !== w || x.c.height !== h) { x.c.width = w; x.c.height = h; }
    if (flaeche.width !== w || flaeche.height !== h) { flaeche.width = w; flaeche.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, stoff(x.img)); gl.uniform1f(orte.t, t); gl.uniform1f(orte.f, x.f); gl.drawArrays(gl.TRIANGLES, 0, NX * NY * 6);
    const k = x.c.getContext('2d'); k.clearRect(0, 0, w, h); k.drawImage(flaeche, 0, 0); x.b.classList.add('stoff'); x.fertig = true;
  }
  const seher = new IntersectionObserver(l => { l.forEach(e => { const x = liste.find(x => x.b === e.target); if (x) x.da = e.isIntersecting; }); start(); }, {rootMargin: '60px'});
  function bild(jetzt) {
    lauf = 0; if (aus) return; const da = liste.filter(x => x.da && x.b.isConnected); if (!da.length) return;
    if (jetzt - zuletzt > 30 || still.matches) { zuletzt = jetzt;
      try { da.forEach(x => { if (x.img.complete && x.img.naturalWidth && !(still.matches && x.fertig)) malen(x, still.matches ? 3 : jetzt / 1600); }); } catch (e) { aus = true; liste.forEach(x => x.b.classList.remove('stoff')); return; } }
    if (!still.matches || da.some(x => !x.fertig)) start();
  }
  const start = () => { if (!lauf && !aus) lauf = requestAnimationFrame(bild); };
  return () => {
    seher.disconnect(); liste = []; const l = main.querySelectorAll('.banner button'); if (!l.length || !bereit()) return;
    l.forEach((b, i) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); b.append(c); liste.push({b, c, img: b.querySelector('img'), f: i * 1.9, da: false}); seher.observe(b); });
  };
})();
// Unterreiter: Hauptpunkt im Menue und die Seiten, die dazugehoeren
// Dieselbe Liste steht im Aufklappmenue und als Reiter ueber der Seite: eine Ebene, jede Seite genau einmal. Adressen mit Bindestrich gehoeren zu trade.js
const GRUPPEN = {
  aufstellung: [['aufstellung', 'Aufstellung'], ['starten', 'Start-Hilfe'], ['news', 'News']],
  teams: [['teams', 'Teams'], ['regeln', 'Regeln'], ['rekorde', 'Rekorde'], ['ruhmeshalle', 'Ruhmeshalle'], ['duell', 'Duell'], ['instagram', 'Instagram'], ['updates', 'Updates'], ...(window.ANI ? [['animationen', 'Animationen']] : []), ...(window.SCHRIFT && !SCHRIFT.fest ? [['schrift', 'Schrift']] : [])],
  waiver: [['waiver', 'Players'], ['waiver-antraege', 'My Waiver'], ['waiver-reihenfolge', 'Reihenfolge'], ['trade', 'Trade'], ['trade-angebote', 'Angebote'], ['waiver-verlauf', 'Verlauf'], ['draftraum', 'Draft Room'], ['draft', 'Draftboard'], ['keeperday', 'Keeperday']].filter(x => !FAN.nur || x[0] !== 'waiver-antraege').map(x => FAN.nur && x[0] === 'trade-angebote' ? [x[0], 'Bedingungen'] : x)};
// Reiter der Saison: zuerst die laufende Week, dann die Tabellen (BNFL, Conferences, Divisionen), danach alles andere aus dem Jahr
const jahrPunkte = s => { const tab = tabS(s), hat = k => tab.some(r => r[k]); return [...(s === jetzt ? [['week', '#match', `Week ${woche}`], ...(window.TESTW?.zeigt() ? [['test', '#testwoche', 'Testwoche']] : [])] : []), ['tabelle', url('saison', s, 'tabelle'), 'BNFL'], ...(hat('c') ? [['conf', url('saison', s, 'conf'), 'Conference']] : []), ...(hat('d') ? [['div', url('saison', s, 'div'), 'Division']] : []), ...[['spiele', 'Spiele'], ['playoffs', 'Playoffs'], ...(X.hatChance(s) ? [['chance', 'Playoff-Chance']] : []), ...(X.hatRKS(s) ? [['rks', 'RKS']] : []), ...(SL?.liga[s] ? [['transfers', 'Transfers']] : []), ...(draftVon(s).length ? [['draft', 'Draft']] : [])].map(([k, n]) => [k, url('saison', s, k), n])]; };
const jahrReiter = (s, an) => { const l = jahrPunkte(s); if (!l.some(x => x[0] === an)) an = 'tabelle'; return `<nav class="unter" aria-label="Saison ${s}">${l.map(([k, h, n]) => `<a href="${h}" ${k === an ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`; };
const unterreiter = (g, k) => g ? `<nav class="unter" aria-label="Unterseiten">${GRUPPEN[g].filter(x => x[0]).map(([h, n]) => `<a href="#${h}" ${h === k ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>` : '';
// Aufklappmenue im Hauptbalken: ein Feld fuer alle Punkte. Maus: drueberfahren. Finger: antippen klappt auf und zu. Tastatur: Pfeil nach unten, Escape
// Laufende Week der BNFL: Sie wechselt donnerstags um 6 Uhr. Bis Mittwochabend stehen also die Endstaende der alten Week da
// Gibt es fuer die neue Week noch keine Paarungen, bleibt die letzte stehen
const wocheUm = ms => { const l = uniq([...G, ...O].filter(g => g.s === jetzt).map(g => g.w)).sort((a, b) => a - b), {berlin, nflDo} = X.zeit; return l.filter(w => ms >= berlin(...nflDo(jetzt, w), 6)).pop() ?? l[0]; };
const woche = window.WOCHE = wocheUm(Date.now());
setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]') && wocheUm(Date.now()) !== woche) location.reload(); }, 60000);
{ const a = document.getElementById('swoche'); if (a) { a.href = '#match';  // fuehrt direkt zum Match des eingeloggten Coaches
   a.textContent = jetzt; a.setAttribute("aria-label", `Saison ${jetzt}`); } }
// Saison wechseln: Der Saison-Knopf im Hauptmenue zeigt das gerade angesehene Jahr. Langes Druecken (am PC auch Rechtsklick) oeffnet die Auswahl von ueberall,
// auf den Saisonseiten genuegt ein Tipp. Die Unterseite bleibt beim Wechsel erhalten, wenn es sie in der anderen Saison gibt
let ORT = ['start'];
const SAISON = (() => {
  const da = () => ORT[0] === 'saison' || ORT[0] === 'match', jahr = () => da() && saisons.includes(+ORT[1]) ? +ORT[1] : jetzt; let haelt = false;
  const ziel = s => ORT[0] === 'saison' ? url('saison', s, jahrPunkte(s).some(x => x[0] === ORT[2]) ? ORT[2] : 'tabelle') : s === jetzt ? '#match' : url('saison', s, ORT[0] === 'match' ? 'spiele' : 'tabelle');
  const feld = s => { const t = TITEL[s], b = t?.bb; return `<a href="${ziel(s)}" ${da() && s === jahr() ? 'aria-current="page"' : ''} ${b ? `style="${farbe(b, s)}"` : ''}>${s <= jetzt ? `<img src="img/bowls3d/${s}.webp" alt="" onerror="this.remove()">` : ''}<b>${s}</b><span>${b ? esc(nameIn(b, s)) : s === jetzt ? 'Läuft gerade' : 'Geplant'}</span><small>${bowl(s)}</small></a>`; };
  function auf() {
    if (document.querySelector('dialog[open]')) return; const d = document.createElement('dialog'), vorher = document.activeElement; d.className = 'pkd wod sad'; d.setAttribute('aria-label', 'Saison wählen');
    d.innerHTML = `<div class="woh"><h2>Saison wählen</h2><p>Mit dem Sieger im Brezel Bowl</p><button type="button" data-wozu aria-label="Schließen">×</button></div><nav aria-label="Alle Saisons">${saisons.map(feld).join('')}</nav>`;
    const zu = () => d.close(); d.addEventListener('click', e => { if (haelt) return e.preventDefault(); if (e.target === d || e.target.closest('[data-wozu],a')) zu(); }); addEventListener('hashchange', zu, {once: true});
    d.addEventListener('close', () => { removeEventListener('hashchange', zu); d.remove(); vorher?.focus?.({preventScroll: true}); });
    document.body.append(d); d.showModal(); const c = d.querySelector('[aria-current]') || d.querySelector('nav a'); c.focus({preventScroll: true}); c.scrollIntoView({block: 'nearest'});
  }
  // Langes Druecken: Der Klick, der beim Loslassen folgt, wird verschluckt
  let uhr = 0, von = null; const knopf = e => e.target.closest?.('#leiste a[href="#match"]'), weg = () => { clearTimeout(uhr); uhr = 0; };
  document.addEventListener('pointerdown', e => { weg(); if (!knopf(e) || e.button) return; von = [e.clientX, e.clientY]; uhr = setTimeout(() => { uhr = 0; haelt = true; navigator.vibrate?.(12); auf(); }, 420); });
  document.addEventListener('pointermove', e => { if (uhr && Math.hypot(e.clientX - von[0], e.clientY - von[1]) > 12) weg(); }, {passive: true});
  for (const a of ['pointerup', 'pointercancel', 'touchend']) document.addEventListener(a, () => { weg(); if (haelt) setTimeout(() => { haelt = false; }, 350); });
  document.addEventListener('contextmenu', e => { if (!knopf(e)) return; e.preventDefault(); if (!haelt) { weg(); auf(); } });
  document.addEventListener('click', e => { if (haelt) { e.preventDefault(); e.stopPropagation(); return; } if (knopf(e) && da() && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); auf(); } }, true);
  const knopfText = () => { const a = document.getElementById('swoche'), s = jahr(); if (a && a.textContent !== String(s)) { a.textContent = s; a.setAttribute('aria-label', `Saison ${s}`); } };
  return {auf, knopfText};
})();
// Bereich "Mein Team" auf der Startseite: steht in meins.js
window.MEINS = window.MEIN({X, TC, G, O, jetzt, woche, esc, url, logo, farbe, nameIn, liveB, mkey, zeigeLive});
const MENUE = (() => {
  const kopf = document.querySelector('body > header'), leiste = kopf.querySelector('nav'), feld = document.createElement('div');
  let offen = null, uhr = 0, finger = false; const wer = document.getElementById('wer'); feld.className = 'menue'; feld.id = 'menue'; feld.hidden = true; kopf.append(feld);
  const punkte = {
    nfl: () => { const s = NF.stand, ich = window.Cloud?.wer?.team; return [['#nfl', 'Diese Woche'], ...(s && s.w < 22 ? [[url('nfl', s.w + 1), 'Nächste Woche']] : []), ...(s && s.w <= 17 && SL?.kader?.[ich] && NF.mitMatch(s.w).has(ich) ? [[url('nfl', s.w, ich), 'Meine Spieler']] : []), [url('nfl', 19), 'Playoffs'], [url('nfl', 'tabellen'), 'Tabellen'], [url('nfl', 'stats'), 'Statistiken']]; }
  };
  // Direkt im Balken: alle Matches der Week mit Punkten, das eigene zuerst. Ein Klick zeigt beide Aufstellungen
  const wochenfeld = () => { const ich = window.Cloud?.wer?.team, l = [...O, ...G].filter(g => g.s === jetzt && g.w === woche), mein = g => g.a === ich || g.b === ich; l.sort((a, b) => mein(b) - mein(a));
    const seite = (g, t, p, o) => `<span class="mwt${!g.offen && p < o ? ' v' : ''}" style="${farbe(t, gz(g))}">${logo(t, 90, gz(g))}<i>${esc(T[t]?.aktiv ? t : nameIn(t, g.s))}</i>${g.offen ? liveB(g, t) : `<b>${pkt(p, g.s)}</b>`}</span>`;
    return `<p class="mwh">Week ${woche}<small>Tippe auf ein Match für beide Aufstellungen</small></p><div class="mwk">${l.map(g => `<a href="${url('duell', g.a, g.b)}" data-m="${mkey(g)}" ${mein(g) ? 'class="mein"' : ''}>${seite(g, g.a, g.pa, g.pb)}${seite(g, g.b, g.pb, g.pa)}${BL.logo(g)}</a>`).join('')}</div><div class="mli">${jahrPunkte(jetzt).slice(1).map(([, h, n]) => `<a href="${h}">${n}</a>`).join('')}</div><div class="mja" role="group" aria-label="Alle Saisons">${saisons.map(s => `<a href="${url('saison', s, 'tabelle')}">${s}</a>`).join('')}</div>`; };
  // Am Teamlogo: alles zum eigenen Team, darunter getrennt die Einstellungen und das Abmelden
  const CHATBILD = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4c5 0 9 3.2 9 7.3s-4 7.3-9 7.3c-1 0-2-.1-2.9-.4L4.5 20.5l1.1-3.7C4 15.5 3 13.5 3 11.3 3 7.2 7 4 12 4Z"/><path d="M8 11.300h.01M12 11.300h.01M16 11.300h.01"/></svg>';
  const werfeld = () => {
    const w = Cloud.wer, t = w.team, hier = location.hash, li = (h, n) => `<a href="${h}" ${h === hier ? 'aria-current="page"' : ''}>${n}</a>`;
    return `<div class="mwer"${t ? ` style="${farbe(t)}"` : ''}>${t ? logo(t, 90) : ''}<div><b>${esc(t || 'Commissioner')}</b><small>${!t ? 'Verwaltet die Liga' : FAN.nur ? 'Coach' : t === FAN.HAUPT ? 'Haupt-Commissioner' : FAN.commish() ? 'Coach und Commissioner' : 'Coach'}</small></div></div>
      ${t ? `<p class="mlt">Mein Team</p><div class="mli">${li('#chat', `${CHATBILD}Chat`)}${li('#aufstellung', 'Aufstellung')}${li('#match', 'Mein Match')}${FAN.nur ? li('#trade', 'Trade') : li(url('trade', 'angebote'), 'Angebote')}${li('#coach', 'Keeper und RKS')}${li(url('team', t), 'Teamseite')}${window.MITT?.da ? li('#mitteilungen', 'Mitteilungen') : ''}${FAN.nur ? li('#news', 'News') : FAN.commish() ? '' : li('#einstellungen', 'Einstellungen')}</div>${!FAN.nur && FAN.commish() ? `<p class="mlt">Commissioner</p><div class="mli">${li('#einstellungen', 'Einstellungen')}${li('#verwaltung', 'Verwaltung')}${li('#poster', 'Poster hochladen')}</div>` : ''}` : `<div class="mli eins">${li('#chat', `${CHATBILD}Chat`)}${FAN.nur ? li('#verwaltung', 'Verwaltung') : li('#einstellungen', 'Einstellungen')}${li('#poster', 'Poster hochladen')}</div>`}
      <button type="button" class="mab" data-ab="1">Abmelden</button>`; };
  const inhalt = k => {
    if (k === 'woche') return wochenfeld(); if (k === 'wer') return werfeld();
    const l = punkte[k]?.() || GRUPPEN[k].map(([h, n]) => [h && '#' + h, n]), hier = location.hash || '#start', an = k === 'nfl' ? hier : l.filter(([h]) => h && (hier === h || hier.startsWith(h + '-'))).sort((a, b) => b[0].length - a[0].length)[0]?.[0];
    const link = (h, n, x = '') => `<a href="${h}" ${x} ${h === an || hier === h ? 'aria-current="page"' : ''}>${n}</a>`;
    const mli = l => `<div class="mli">${l.map(([h, n]) => h ? link(h, n) : `<p class="mlt">${n}</p>`).join('')}</div>`;
    return `${mli(l)}${k === 'nfl' ? `<div class="mja mwo" role="group" aria-label="Alle Wochen">${Array.from({length: 18}, (_, i) => link(url('nfl', i + 1), i + 1, `class="${i === 16 ? 'nfe' : i > 16 ? 'nfo2' : ''}${NF.stand?.w === i + 1 ? ' wjetzt' : ''}"`)).join('')}</div><p class="nfm">BNFL-Saison bis Week 17</p>` : ''}${k === 'teams' ? `<div class="mte" role="group" aria-label="Alle Teams">${Object.keys(T).filter(t => T[t].aktiv).sort().map(t => link(url('team', t), `${logo(t, 90)}<span>${esc(t)}</span>`, `style="${farbe(t)}" aria-label="${esc(t)}"`)).join('')}</div>` : ''}`;
  };
  function zu() { clearTimeout(uhr); if (!offen) return; offen.setAttribute('aria-expanded', 'false'); offen = null; feld.hidden = true; }
  function auf(a) {
    clearTimeout(uhr); if (offen === a || a === wer && !window.Cloud?.wer) return; offen?.setAttribute('aria-expanded', 'false'); offen = a; a.setAttribute('aria-expanded', 'true');
    const k = a === wer ? 'wer' : a.dataset.k || a.hash.slice(1); feld.dataset.k = k; feld.innerHTML = inhalt(k); feld.hidden = false; if (k === 'woche') zeigeLive(); feld.scrollTop = 0; feld.style.left = '';
    if (innerWidth > 759) { const r = kopf.getBoundingClientRect(), b = a.getBoundingClientRect(); feld.style.left = Math.max(8, Math.min(b.left + b.width / 2 - r.left - feld.offsetWidth / 2, r.width - feld.offsetWidth - 10)) + 'px'; }
  }
  const spaeter = (f, ms) => { clearTimeout(uhr); uhr = setTimeout(f, ms); };
  const schnell = kopf.querySelector('.schnell'), griffe = [...leiste.querySelectorAll('a'), ...schnell.querySelectorAll('[data-k]'), wer], amGriff = n => griffe.some(a => a.contains(n));
  griffe.forEach(a => { a.setAttribute('aria-expanded', 'false'); a.setAttribute('aria-controls', 'menue');
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') spaeter(() => auf(a), offen ? 60 : 110); });
    a.addEventListener('click', e => { if (a === wer && window.Cloud?.wer) { e.preventDefault(); offen === a && (finger || !e.detail) ? zu() : auf(a); } else if (finger && a !== wer && a.id !== 'swoche') { e.preventDefault(); offen === a ? zu() : auf(a); } else { zu(); if (a.id === 'swoche') scrollTo(0, 0); } }); });
  addEventListener('pointerdown', e => { finger = e.pointerType === 'touch' || e.pointerType === 'pen'; if (offen && !feld.contains(e.target) && !amGriff(e.target)) zu(); }, true);
  for (const x of [leiste, schnell, wer, feld]) x.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') spaeter(zu, 220); });
  feld.addEventListener('pointerenter', () => clearTimeout(uhr));
  feld.addEventListener('click', e => { if (e.target.closest('a,[data-ab]')) zu(); });
  kopf.addEventListener('focusout', e => { if (offen && e.relatedTarget && !kopf.contains(e.relatedTarget)) zu(); });
  addEventListener('keydown', e => {
    finger = false; const a = document.activeElement;
    if (e.key === 'Escape' && offen) { const z = offen; zu(); z.focus(); }
    else if (e.key === 'ArrowDown' && amGriff(a)) { e.preventDefault(); auf(a); feld.querySelector('a')?.focus(); }
    else if (/^Arrow(Down|Up)$/.test(e.key) && feld.contains(a)) { e.preventDefault(); const l = [...feld.querySelectorAll('a,button')], i = l.indexOf(a.closest('a,button')) + (e.key === 'ArrowDown' ? 1 : -1); i < 0 ? offen.focus() : l[Math.min(i, l.length - 1)].focus(); }
  });
  return {zu};
})();
// Auf dem Handy klappt schon die Markierung per Code ein Auswahlfeld auf. Nach einer Wahl ginge es sonst gleich noch einmal auf
if (matchMedia('(pointer: coarse)').matches) HTMLSelectElement.prototype.focus = () => {};
function zeige(behalten) {
  // Fruehere Seiten: Kader stehen bei den Teams, der Wert aus dem Ranking steht in der Spieleruebersicht
  { const a = /^#trade-(kader|analyse|ranking)(?:-(.+))?$/.exec(location.hash); if (a) history.replaceState(history.state, '', a[1] !== 'kader' || /^(alle|frei)$/.test(a[2]) ? '#waiver' : a[2] ? '#kader-' + a[2] : '#teams'); }
  if (FAN.nur && /^#(waiver-antraege|einstellungen)/.test(location.hash)) history.replaceState(history.state, '', /^#w/.test(location.hash) ? '#waiver' : '#start');
  if (location.hash === '#waiver-kader') history.replaceState(history.state, '', '#waiver');
  const p = location.hash.replace(/^#\/?/, '').split(/[-\/]/).map(x => LANG[x] || x), k = Object.hasOwn(S, p[0]) ? p[0] : 'start';
  const seite = k === 'team' || k === 'kader' ? 'teams' : k === 'trade' && p[1] === 'angebote' ? `trade-${p[1]}` : k === 'waiver' && p[1] ? `waiver-${/^(antraege|reihenfolge)$/.test(p[1]) ? p[1] : 'verlauf'}` : k, haupt = Object.keys(GRUPPEN).find(g => GRUPPEN[g].some(x => x[0] === seite));
  BILD.setze(main, (k === 'saison' ? jahrReiter(saisons.includes(+p[1]) ? +p[1] : jetzt, p[2]) : k === 'match' ? jahrReiter(saisons.includes(+p[1]) ? +p[1] : jetzt, !p[1] || +p[1] === jetzt && +p[2] === woche ? 'week' : 'spiele') : k === 'testwoche' ? jahrReiter(jetzt, 'test') : unterreiter(haupt, seite)) + S[k](...p.slice(1).map(x => x || undefined)));
  const licht = (k === 'team' || k === 'kader') && T[p[1]] ? [p[1], p[1]] : k === 'duell' ? [document.getElementById('da').value, document.getElementById('db').value] : [];
  ['--p1', '--p2'].forEach((v, i) => licht[i] ? document.body.style.setProperty(v, T[licht[i]].bg) : document.body.style.removeProperty(v));
  document.querySelectorAll('body > header nav a, .marke').forEach(a => { a.hash.slice(1) === (haupt || k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  { const an = {swoche: k === 'match' || k === 'testwoche' || k === 'saison', saufst: k === 'aufstellung' || k === 'starten' || k === 'news', wer: ['chat', 'einstellungen', 'verwaltung', 'coach', 'anmelden', 'mitteilungen', 'poster'].includes(k)};  // Seiten, die zum Teamsymbol gehoeren, markieren das Symbol statt LIGA
    for (const id in an) { const a = document.getElementById(id); an[id] ? a?.setAttribute('aria-current', 'page') : a?.removeAttribute('aria-current'); } }
  ORT = [k, ...p.slice(1)]; SAISON.knopfText();
  document.title = k === 'start' ? 'BREZEL NATIONAL FANTASY LEAGUE' : `${main.querySelector('h1')?.textContent || ''} | BREZEL NATIONAL FANTASY LEAGUE`.toUpperCase();
  const gleich = (k === 'saison' || k === 'draft' || k === 'nfl' || k === 'match') && letzteSeite === k || k === 'duell' && letzteSeite === k;
  // Jede Tabelle bekommt ihren eigenen Wischbereich, damit nie die ganze Seite breiter wird als das Handy
  main.querySelectorAll('table').forEach(t => { if (t.closest('.scroll')) return; const d = document.createElement('div'); d.className = 'scroll'; t.replaceWith(d); d.append(t); });
  if (!behalten && !gleich) scrollTo(0, 0);
  const w = main.querySelector('.wochen [aria-current]'); if (w) w.parentNode.scrollLeft = w.offsetLeft - w.parentNode.offsetLeft - 120;
  { const u = main.querySelector('.unter'), x = u?.querySelector('[aria-current]'); if (x) u.scrollLeft = x.offsetLeft - u.offsetLeft - (u.clientWidth - x.offsetWidth) / 2; }
  const m = document.querySelector('header nav'), akt = m.querySelector('[aria-current]'); if (akt) m.scrollLeft = akt.offsetLeft - m.offsetLeft - 90; else m.scrollLeft = 0;
  letzteSeite = k; document.querySelector('body > footer').hidden = k !== 'start';  // Fussbereich nur auf der Startseite
  zeigeLive(); wind(); X.nachher(); window.SP?.nachher(); SG.start(); NEU.start();
}
// Seitenwechsel: der neue Inhalt gleitet kurz herein
addEventListener('hashchange', () => { MENUE.zu(); if (location.hash === '#inhalt') return; const vor = letzteSeite; zeige(); if (vor === letzteSeite) return; main.classList.remove('wechselt'); void main.offsetWidth; main.classList.add('wechselt'); setTimeout(() => main.classList.remove('wechselt'), 480); });
document.addEventListener('change', e => {
  if (e.target.id === 'draftteam') { DV.team = e.target.value; draftNeu('#draftteam'); }
  if (e.target.id === 'da' || e.target.id === 'db') location.hash = url('duell', document.getElementById('da').value, document.getElementById('db').value);
});
document.addEventListener('animationend', e => {
  const b = e.animationName === 'ltllauf' && e.target.closest('.ltl'); if (!b) return;
  const k = [...b.querySelectorAll('.ltls button')]; ltlZeige(b, (k.findIndex(x => x.hasAttribute('aria-current')) + 1) % k.length);
});
// Draft neu zeichnen, ohne dass das Board an den Anfang zurueckspringt
function draftNeu(fokus) { const v = main.querySelector('.dscroll'), x = v?.scrollLeft || 0, y = v?.scrollTop || 0; zeige(true); main.querySelector('.dscroll')?.scrollTo(x, y); main.querySelector(fokus)?.focus({preventScroll: true}); }
const dlg = document.getElementById('gross');
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg || b?.id === 'zu') return dlg.close(); if (!b) return;
  if (b.id === 'instaladen') { instaOk = true; try { localStorage.setItem('insta', '1'); } catch {} return zeige(true); }
  if (b.dataset.ltl) {  // Station antippen: dieses Logo zeigen und stehen bleiben
    const x = b.closest('.ltl'); if (b.dataset.ltl === 'pause') return ltlPause(x, !x.classList.contains('pause'));
    ltlPause(x, true); return ltlZeige(x, +b.dataset.ltl);
  }
  if (b.dataset.dart) { DV.art = b.dataset.dart; return draftNeu(`[data-dart="${DV.art}"]`); }
  if (b.dataset.dteam) { const t = b.dataset.dteam; DV.team = DV.team === t ? '' : t; return draftNeu(`[data-dteam="${CSS.escape(t)}"]`); }
  if (b.dataset.gross) { const i = dlg.querySelector('img'); i.src = b.dataset.gross; i.alt = b.querySelector('img').alt; dlg.showModal(); return; }
  let wieder;
  if (b.dataset.sort) { const k = b.dataset.sort; R.ab = R.sort === k ? !R.ab : true; R.sort = k; wieder = `[data-sort="${k}"]`; }
  else if (b.dataset.r) { const {r, v} = b.dataset; R[r] = v === 'true' ? true : v === 'false' ? false : v; wieder = `[data-r="${r}"]${r === 'alle' ? '' : `[data-v="${v}"]`}`; }
  if (wieder) { zeige(true); main.querySelector(wieder)?.focus({preventScroll: true}); }
});
document.getElementById('stand').textContent = `Datenstand ${new Date(D.stand).toLocaleString('de-DE', {dateStyle: 'long', timeStyle: 'short'})} Uhr`;
// Themes (Weihnachten, Halloween usw.) stehen in themes.js. Hier kommt nur der Termin des Germany Games dazu
window.THEMA?.spiele([...G, ...O]); window.THEMA?.beiWechsel((neu, alt) => { if (neu === 'throwback' || alt === 'throwback') { zeige(true); dispatchEvent(new Event('bnfl-logos')); } });
// LED-Laufband mit Spielstaenden und Touchdowns: steht in lauf.js
window.WI = window.WISSEN({D, G, O, T, SL, LIVE, TITEL, jetzt, bowl, zahl, nameIn, sp, url});
window.LB = window.LAUFBAND({WI, typFarbe: g => TON[typen(g)[0]]?.[0], O, G, DIV, LIVE, NF, jetzt, bg: t => bg(t, tz7(jetzt)), logo: (t, px) => logo(t, px, tz7(jetzt)), sp, zahl, bowl, TITEL, X, SG, url, ladeStat});
window.PR = window.PRESSE({S, SL, G, O, T, jetzt, woche, esc, url, logo, farbe, nameIn, sp, posi, spielerBild, zahl, pkt, vorher, LIVE, TC, NF, zeige: b => zeige(b)});
window.DRR = window.DRAFTRAUM({S, T, SL, X, TC, esc, logo, farbe, posi, nt, sp, spielerBild, nameIn, url, jetzt, zeige: b => zeige(b)});
window.CHT = window.CHAT({S, T, esc, logo, farbe, nameIn, url, jetzt, zeige: b => zeige(b)});
window.MP = window.MELDER({jetzt, O, G, X});
window.MITT = window.MITTEILUNG?.({S, SL, O, G, T, X, LIVE, NF, jetzt, esc, sp, zahl, farbe, logo, url, runde, zeige: b => zeige(b)});  // Mitteilungen aufs Geraet
navigator.serviceWorker?.addEventListener('message', e => { if (/^#[a-z0-9-]*$/i.test(e.data?.seite || '')) location.hash = e.data.seite; });  // Mitteilung angetippt
window.NLG = window.NFLLIGA({SL, NFLF, jetzt, esc, url, logo, farbe, sp, spielerBild, PR, nflLogo: NF.nflLogo, zeige: b => zeige(b)});
window.SU = window.SUCHE({SL, G, O, T, D, TITEL, RETRO, ANZEIGE, datei, jetzt, saisons, woche, url, esc, logo, farbe, sp, posi, bowl, X, TC, NF});
window.SP = window.PLAYS({NF, NFLF, esc, sp, zahl, zeige: b => zeige(b), LB});
zeige(); X.start(); ladeLive(); setInterval(ladeLive, 60000); addEventListener('bnfl-aufstellung', ladeLive); document.addEventListener('visibilitychange', ladeLive);
}
