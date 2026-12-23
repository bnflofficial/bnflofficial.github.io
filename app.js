'use strict';
{
const D = window.BNFL, main = document.getElementById('inhalt');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uniq = a => [...new Set(a)], sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const T = Object.fromEntries(D.teams.map(t => [t.n, t]));
const K = Object.fromEntries(D.teams.map(t => [t.k, t.n]));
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
const farbe = t => `--tb:${esc(T[t]?.bg)};--tf:${esc(T[t]?.fg)}`;
// Adressen wie #saison-2025-playoffs oder #team-CHEESIES, damit sich jede Seite verlinken laesst
const kurz = x => String(x).replace(/[^A-Za-z0-9]/g, ''), LANG = Object.fromEntries(D.teams.map(t => [kurz(t.n), t.n]));
const url = (...p) => '#' + p.map(kurz).join('-');

function logo(t, px = 28) {
  const x = T[t]; if (!x) return '';
  if (x.logo) return `<img class="logo" src="${esc(x.logo)}" alt="" width="${px}" height="${px}">`;
  return `<svg class="logo" viewBox="0 0 100 112" width="${px}" height="${px}" aria-hidden="true"><path d="M50 3 95 16v44c0 25-21 40-45 49C26 100 5 85 5 60V16Z" fill="${esc(x.bg)}" stroke="${esc(x.fg)}" stroke-width="6"/><text x="50" y="66" text-anchor="middle" font-size="33" font-weight="700" fill="${esc(x.fg)}">${esc(x.k)}</text></svg>`;
}
const team = (t, name, px) => t ? `<a class="t" href="${url('team', t)}">${logo(t, px)}${esc(name || t)}</a>` : '–';
const teamOhne = (t, name) => `<span class="t">${logo(t)}${esc(name || t)}</span>`;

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
    if (x.afc === t || x.bfc === t) r.push([+s, 'Conference-Champion', 2]);
    for (const [d, v] of Object.entries(x.div)) if (v === t) r.push([+s, 'Division-Champion ' + d, 1]);
  }
  return r;
}

// ---------- Bausteine
function spiel(g, mitSaison) {
  const z = (t, n, p, o) => `<div class="${!g.offen && p < o ? 'v' : ''}">${teamOhne(t, n)}<b>${g.offen ? '' : pkt(p, g.s)}</b></div>`;
  const info = [mitSaison ? g.s : '', 'Week ' + g.w, g.typ !== 'RS' ? runde(g.s, g.w, g.typ) : ''].filter(Boolean).join(', ');
  return `<a class="spiel" href="${url('duell', g.a, g.b)}">${z(g.a, g.na, g.pa, g.pb)}${z(g.b, g.nb, g.pb, g.pa)}<p>${esc(info)}${(g.tag || '').split(' ').filter(x => TAG[x]).map(x => `<span class="chip">${TAG[x]}</span>`).join('')}</p></a>`;
}
const spiele = (l, m) => l.length ? `<div class="spiele">${l.map(g => spiel(g, m)).join('')}</div>` : '<p class="leise">Noch keine Spiele.</p>';
function duellTafel(g, tab) {
  const seite = (t, p) => { const r = tab.find(x => x.t === t); return `<span style="${farbe(t)}">${logo(t, 170)}<b>${esc(t)}</b><small>${g.offen ? (r ? 'Bilanz ' + bil(r.w, r.l, r.x) : '') : pkt(p, g.s)}</small></span>`; };
  const d = DIV[g.s]?.[g.a]?.c, txt = g.w === 16 && g.typ === 'PO' && d ? d + ' Championship' : g.typ === 'PO' ? runde(g.s, g.w, g.typ) : 'Week ' + g.w;
  return `<a class="duell" href="${url('duell', g.a, g.b)}">${seite(g.a, g.pa)}${seite(g.b, g.pb)}<em>${esc(txt)}</em></a>`;
}
const zahlen = l => `<dl class="zahlen">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
function tabHTML(rows, kurz) {
  if (!rows.length) return '<p class="leise">Noch keine Tabelle.</p>';
  const conf = !!rows[0].c;
  return `<div class="scroll"><table><thead><tr><th class="l">#</th><th class="l">Team</th><th>W</th><th>L</th>${rows.some(r => r.x) ? '<th>T</th>' : ''}${kurz ? '' : `<th>Quote</th><th>Division</th>${conf ? '<th>Conference</th><th>Inter-Conf.</th>' : '<th>Inter-Div.</th>'}`}<th>Punkte</th>${kurz ? '' : '<th>Gegen</th><th>Diff.</th>'}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr><td class="l">${kurz ? '' : `<span class="balken ${esc(r.d)}" title="${esc(r.d)}"></span>`}${i + 1}</td><td class="l">${team(r.t, nameIn(r.t, r.s))}</td><td><b>${r.w}</b></td><td>${r.l}</td>${rows.some(r => r.x) ? `<td>${r.x}</td>` : ''}${kurz ? '' : `<td>${proz(r.q)}</td><td>${bil(...r.sp.D)}</td>${conf ? `<td>${bil(...r.sp.C)}</td>` : ''}<td>${bil(...r.sp.I)}</td>`}<td>${zahl(r.pf, 2)}</td>${kurz ? '' : `<td>${zahl(r.pa, 2)}</td><td class="${r.diff < 0 ? 'minus' : 'plus'}">${r.diff > 0 ? '+' : ''}${zahl(r.diff, 2)}</td>`}</tr>`).join('')}</tbody></table></div>`;
}
const NAMEN = {}; for (const g of G) { (NAMEN[g.s] ??= {})[g.a] = g.na; NAMEN[g.s][g.b] = g.nb; }
const nameIn = (t, s) => { const n = NAMEN[s]?.[t]; return n && n.length > 3 ? n : t; };
const gruppe = (tab, s, k) => { const o = D.gruppen[s]?.[k]; const l = tab.filter(r => r.d === k || r.c === k); return o ? l.sort((a, b) => o.indexOf(a.t) - o.indexOf(b.t)) : l; };
const tabS = s => tabelle(s).map(r => ({...r, s}));
const bild = (s, art, alt) => `<button type="button" data-gross="img/poster/${s}-${art}.jpg" aria-label="${esc(alt)} vergrößern"><img src="img/poster/${s}-${art}.jpg" alt="${esc(alt)}" loading="lazy" onerror="this.parentNode.remove()"></button>`;
const banner = () => `<div class="banner">${Object.keys(TITEL).filter(s => TITEL[s].bb).sort((a, b) => b - a).map(s => bild(s, 'banner', `${TITEL[s].bb}, Champion ${s}`)).join('')}</div>`;

// Eine Trophäe je Brezel-Bowl-Titel, 2018 und 2019 in Bronze
const trophaeen = tl => { const js = tl.filter(x => x[2] === 4).map(x => x[0]).sort((a, b) => a - b);
  return js.length ? `<span class="trophaeen">${js.map(s => `<img src="img/bowls/trophy${s < 2020 ? '-bronze' : ''}.png" alt="Trophäe ${bowl(s)}" title="${bowl(s)}, Saison ${s}">`).join('')}</span>` : ''; };
// Bowl-Logo je gewonnenem Titel; Logo: img/bowls/JAHR.png
function vitrine(t, tl) {
  const js = tl.filter(x => x[2] === 4).map(x => x[0]).sort((a, b) => a - b); if (!js.length) return '';
  return `<section class="band f"><h2>${js.length > 1 ? js.length + ' Titel' : 'Champion'} im Brezel Bowl</h2><div class="vitrine">${js.map(s => {
    const g = G.find(x => x.s === s && x.bb);
    return `<a href="${url('saison', s, 'playoffs')}"><span><img src="img/bowls/${s}.png" alt="Logo ${bowl(s)}" onerror="this.remove()"></span><b>${bowl(s)}</b><small>Saison ${s}${g ? `, ${pkt(pf(g, t), s)} : ${pkt(pa(g, t), s)} gegen ${esc(g.a === t ? g.nb : g.na)}` : ''}</small></a>`; }).join('')}</div></section>`;
}

// ---------- Seiten
const S = {};
S.start = () => {
  const tab = tabS(jetzt), t = TITEL[jetzt], offen = O.filter(g => g.s === jetzt);
  const letzte = Math.max(...G.filter(g => g.s === jetzt).map(g => g.w)), last = G.filter(g => g.s === jetzt && g.w === letzte);
  let tafel, kopf, text;
  if (t?.bb) {
    const f = G.find(g => g.s === jetzt && g.bb); tafel = [f];
    kopf = `${t.bb} gewinnen ${bowl(jetzt)}`; text = `${pkt(Math.max(f.pa, f.pb), jetzt)} zu ${pkt(Math.min(f.pa, f.pb), jetzt)} im Finale der Saison ${jetzt}.`;
  } else if (offen.length) {
    const w = Math.min(...offen.map(g => g.w)), l = offen.filter(g => g.w === w), po = l.filter(g => g.typ === 'PO');
    tafel = (po.length ? po : l.filter(g => g.tag).concat(l.filter(g => !g.tag))).slice(0, 2);
    kopf = po.length ? (w === 16 ? 'Conference Championships' : runde(jetzt, w, 'PO')) : `Week ${w}`;
    text = w === 16 ? `Vier Teams sind übrig. Die Sieger aus Week 16 spielen in Week 17 um ${bowl(jetzt)}.` : w === 17 ? `Das Finale der Saison ${jetzt}.` : `Die nächsten Spiele der Saison ${jetzt}.`;
  } else { tafel = last.slice(0, 2); kopf = `Saison ${jetzt}`; text = `Stand nach Week ${letzte}.`; }
  const sg = G.filter(g => g.s === jetzt), top = sg.reduce((m, g) => Math.max(g.pa, g.pb) > Math.max(m.pa, m.pb) ? g : m), eng = sg.reduce((m, g) => Math.abs(g.pa - g.pb) < Math.abs(m.pa - m.pb) ? g : m), hoch = sg.reduce((m, g) => Math.abs(g.pa - g.pb) > Math.abs(m.pa - m.pb) ? g : m);
  const sieger = g => g.pa > g.pb ? g.a : g.b, verl = g => g.pa > g.pb ? g.b : g.a;
  const rest = offen.filter(g => !tafel.includes(g) && g.w === tafel[0].w);
  return `<section class="band b"><h1>${esc(kopf)}</h1><p>${esc(text)}</p></section>
  <section class="duelle">${tafel.map(g => duellTafel(g, tab)).join('')}</section>
  ${rest.length ? `<section class="band"><h2>Außerdem in Week ${tafel[0].w}</h2>${spiele(rest)}</section>` : ''}
  <section class="band f"><div class="kopf"><h2>Ergebnisse aus Week ${letzte}</h2><a href="${url('saison', jetzt, 'spiele')}">Alle Spiele ${jetzt}</a></div>${spiele(last)}</section>
  <section class="band"><div class="kopf"><h2>Divisionen ${jetzt}</h2><a href="${url('saison', jetzt)}">Ganze Tabelle</a></div><div class="g2">${['NORTH', 'WEST', 'SOUTH', 'EAST'].map(d => { const l = gruppe(tab, jetzt, d); return l.length ? `<div><h3><span class="balken ${d}"></span>${l[0].c ? l[0].c + ' ' : ''}${d}</h3>${tabHTML(l, true)}</div>` : ''; }).join('')}</div></section>
  <section class="band b"><h2>Bestmarken der Saison ${jetzt}</h2>${zahlen([
    [`Höchster Score: ${esc(sieger(top))} in Week ${top.w}`, pkt(Math.max(top.pa, top.pb), jetzt)],
    [`Höchster Sieg: ${esc(sieger(hoch))} gegen ${esc(verl(hoch))}`, '+' + pkt(Math.abs(hoch.pa - hoch.pb), jetzt)],
    [`Knappster Sieg: ${esc(sieger(eng))} gegen ${esc(verl(eng))}`, '+' + pkt(Math.abs(eng.pa - eng.pb), jetzt)],
    ['Spiele seit 2018', zahl(G.length, 0)]])}</section>
  <section class="band"><div class="kopf"><h2>Die Champions</h2><a href="#ruhmeshalle">Zur Ruhmeshalle</a></div>${banner()}</section>`;
};

S.saison = (s, teil = 'tabelle', arg) => {
  s = +s || jetzt; if (!saisons.includes(s)) s = jetzt;
  const alle = [...G, ...O].filter(g => g.s === s), rs = alle.filter(g => g.typ === 'RS'), tab = tabS(s);
  let inhalt = '';
  if (teil === 'spiele') {
    const wochen = uniq(alle.map(g => g.w)).sort((a, b) => a - b), gespielt = G.filter(g => g.s === s).map(g => g.w);
    const w = +arg || (gespielt.length ? Math.max(...gespielt) : 1), l = alle.filter(g => g.w === w);
    const teile = ['RS', 'PO', 'DO'].map(t => [t, l.filter(g => g.typ === t)]).filter(x => x[1].length);
    const c = D.cotw.filter(x => x[0] === s && x[1] === w);
    inhalt = `<nav class="wahl wochen" aria-label="Woche">${wochen.map(x => `<a href="${url('saison', s, 'spiele', x)}" ${x === w ? 'aria-current="true"' : ''}>${x}</a>`).join('')}</nav>
      ${teile.map(([t, g]) => `<h2 style="margin-top:26px">Week ${w}${t === 'RS' ? '' : ', ' + esc(runde(s, w, t))}</h2>${spiele(g)}`).join('')}
      ${c.length ? `<p style="margin-top:20px">Coach of the Week: ${c.map(x => team(x[3]) + ' ' + esc(x[2])).join(' &nbsp; ')}</p>` : ''}`;
  } else if (teil === 'playoffs') {
    const po = alle.filter(g => g.typ === 'PO'), dO = alle.filter(g => g.typ === 'DO');
    const block = (l, typ) => uniq(l.map(g => g.w)).sort((a, b) => b - a).map(w => `<h3 style="margin-top:24px">${esc(typ === 'DO' ? 'Week ' + w : runde(s, w, typ) + ', Week ' + w)}</h3>${spiele(l.filter(g => g.w === w))}`).join('');
    inhalt = po.length ? `<h2>Playoffs</h2>${block(po, 'PO')}${dO.length ? `<h2 style="margin-top:44px">Draftoff</h2><p class="leise">Hier geht es um die Draft-Reihenfolge.</p>${block(dO, 'DO')}` : ''}` : '<p>Die Playoffs dieser Saison stehen noch nicht fest.</p>';
  } else {
    const confs = ['AFC', 'BFC'].filter(c => tab.some(r => r.c === c)), divs = ['NORTH', 'SOUTH', 'WEST', 'EAST'].filter(d => tab.some(r => r.d === d));
    inhalt = `${tabHTML(tab)}<p class="leise">Farbbalken: ${divs.map(d => `<span class="balken ${d}" style="height:16px;margin-left:8px"></span>${d}`).join(' ')}</p>
     ${confs.length ? `<div class="g2" style="margin-top:36px">${confs.map(c => `<div><h2><img class="logo" src="img/liga/${c}.png" alt="" width="40" height="50"> ${c === 'AFC' ? 'Altenriet' : 'Brezel'} Football Conference</h2>${tabHTML(gruppe(tab, s, c), true)}</div>`).join('')}</div>` : ''}
     <div class="g2" style="margin-top:36px">${divs.map(d => `<div><h2><img class="logo" src="img/liga/${d}.png" alt="" width="40" height="50"> ${d}</h2>${tabHTML(gruppe(tab, s, d), true)}</div>`).join('')}</div>`;
  }
  const t = TITEL[s];
  return `<section class="band b"><div class="kopf" style="margin:0"><div><h1>Saison ${s}</h1><p>${t?.bb ? `${esc(t.bb)} gewinnen ${bowl(s)}.` : t?.rs && G.some(g => g.s === s) ? `Regular-Season-Champion: ${esc(t.rs)}.` : `${rs.length} Spiele sind angesetzt.`}</p></div><label>Saison <select id="saisonwahl" data-teil="${esc(teil)}">${saisons.map(x => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div></section>
  <section class="band"><nav class="wahl" aria-label="Ansicht" style="margin-bottom:24px">${[['tabelle', 'Tabellen'], ['spiele', 'Spiele'], ['playoffs', 'Playoffs']].map(([k, n]) => `<a href="${url('saison', s, k)}" ${k === teil ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>${inhalt}</section>`;
};

S.teams = () => {
  const karte = t => { const r = stat(t.n, von(t.n)); return `<a href="${url('team', t.n)}" style="${farbe(t.n)}">${logo(t.n, 104)}<b>${esc(t.n)}<small>${bil(r.w, r.l, r.x)}</small></b></a>`; };
  const divs = ['NORTH', 'SOUTH', 'WEST', 'EAST'], alt = D.teams.filter(t => !t.aktiv);
  return `<section class="band b"><h1>Teams</h1><p>${D.teams.filter(t => t.aktiv).length} aktive Franchises, ${alt.length} ehemalige. Die Bilanz zählt alle Spiele seit 2018.</p></section>
  ${divs.map((d, i) => `<section class="band ${i % 2 ? 'f' : ''}"><h2><img class="logo" src="img/liga/${d}.png" alt="" width="40" height="50"> ${d}</h2><div class="teams">${D.teams.filter(t => t.aktiv && DIV[jetzt][t.n]?.d === d).map(karte).join('')}</div></section>`).join('')}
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
  const bb = tl.filter(x => x[2] === 4).length, aktuell = [...l.filter(g => g.s === js[0]), ...von(t, O).filter(g => g.s === js[0])];
  return `<section class="band held" style="${farbe(t)}"><div>${logo(t, 220)}<div><h1>${esc(t)}</h1><p>${T[t].aktiv ? `${DIV[jetzt][t]?.c || ''} ${DIV[jetzt][t]?.d || ''}` : `Ehemaliges Team, zuletzt ${js[0]}`}${frueher.length ? `<br>Früher: ${esc(frueher.join(', '))}` : ''}</p></div>${zahlen([['Bilanz gesamt', bil(r.w, r.l, r.x)], ['Siegquote', proz(r.q)], ['Playoff-Bilanz', bil(po.w, po.l)], ['Brezel-Bowl-Titel', trophaeen(tl) || bb]])}</div></section>
  ${vitrine(t, tl)}
  <section class="band"><div class="g2"><div><h2>Saison für Saison</h2><ul class="jahre">${js.map(s => { const x = stat(t, l.filter(g => g.s === s && g.typ === 'RS')), e = tl.filter(y => y[0] === s).sort((a, b) => b[2] - a[2]).map(y => y[1]); return `<li><a href="${url('saison', s)}">${s}</a><i title="${proz(x.q)}"><i style="width:${x.q * 100}%"></i></i><b>${bil(x.w, x.l, x.x)}</b>${e.length ? `<small>${esc(e.join(', '))}</small>` : ''}</li>`; }).join('')}</ul><p class="leise">Balken: Siegquote der Regular Season</p></div>
   <div><h2>Punkte</h2>${zahlen([['Schnitt pro Spiel', zahl(r.avg, 1)], ['Gegen pro Spiel', zahl(r.pa / r.n, 1)], ['Höchster Score', zahl(r.hi, 2)], ['Punkte gesamt', zahl(r.pf, 0)]])}
   ${pz.length ? `<h2 style="margin-top:36px">Primetime und Coach-Awards</h2><table><tbody>${[['Match of the Week', bil(pz[0], pz[1])], ['Monday Night', bil(pz[2], pz[3])], ['Thursday Night', bil(pz[4], pz[5])], ['Coach of the Week', pz[6]], ['Coach of the Month', pz[7]]].map(x => `<tr><td class="l">${x[0]}</td><td><b>${x[1] ?? 0}</b></td></tr>`).join('')}</tbody></table>` : ''}</div></div></section>
  <section class="band f"><h2>Spiele ${js[0]}</h2>${spiele(aktuell.sort((a, b) => b.w - a.w))}</section>
  <section class="band"><div class="g2"><div><h2>Bilanz gegen alle Gegner</h2><table><thead><tr><th class="l">Gegner</th><th>Bilanz</th><th>Quote</th><th>Diff.</th></tr></thead><tbody>${h2h.map(x => `<tr><td class="l"><a class="t" href="${url('duell', t, x.o)}">${logo(x.o)}${esc(x.o)}</a></td><td><b>${bil(x.w, x.l, x.x)}</b></td><td>${proz(x.q)}</td><td class="${x.diff < 0 ? 'minus' : 'plus'}">${x.diff > 0 ? '+' : ''}${zahl(x.diff, 1)}</td></tr>`).join('')}</tbody></table></div>
   <div>${mvp.length ? `<h2>MVPs und Coach of the Year</h2><table><tbody>${mvp.map(x => `<tr><td class="l">${x[0]}</td><td class="l">${x[1]}</td><td><b>${esc(x[2])}</b></td></tr>`).join('')}</tbody></table>` : ''}
   ${topS.length ? `<h2 style="margin-top:${mvp.length ? 36 : 0}px">Team of the Week</h2><table><thead><tr><th class="l">Spieler</th><th>Nominierungen</th><th>Bestwert</th></tr></thead><tbody>${topS.map(([n, p]) => `<tr><td class="l">${esc(n)}</td><td><b>${p.length}</b></td><td>${zahl(Math.max(...p))}</td></tr>`).join('')}</tbody></table>` : ''}</div></div></section>`;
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
  const sp = [['w', 'W'], ['l', 'L'], ['x', 'T'], ['q', 'Quote'], ['n', 'Spiele'], ['pf', 'Punkte'], ['avg', 'Schnitt'], ['diff', 'Diff.'], ['hi', 'Höchster'], ['bb', 'Titel']];
  const rows = D.teams.filter(t => R.alle || t.aktiv).map(t => ({...stat(t.n, von(t.n).filter(g => R.typ === 'ALLE' || g.typ === R.typ)), bb: titelVon(t.n).filter(x => x[2] === 4).length})).filter(r => r.n).sort((a, b) => (R.ab ? 1 : -1) * (b[R.sort] - a[R.sort]) || b.q - a.q);
  const f = {w: r => `<b>${r.w}</b>`, q: r => proz(r.q), pf: r => zahl(r.pf, 0), avg: r => zahl(r.avg, 1), diff: r => `<span class="${r.diff < 0 ? 'minus' : 'plus'}">${r.diff > 0 ? '+' : ''}${zahl(r.diff, 0)}</span>`, hi: r => zahl(r.hi, 2)};
  const l = D.rekorde.filter(x => x[0] === R.aera), gr = uniq(l.map(x => x[1])), TITELR = {'SPIEL-REKORDE': 'Spiele', 'SAISON- & KARRIERE-REKORDE': 'Saison und Karriere', 'DIVISION- & CONFERENCE-REKORDE': 'Divisionen und Conferences'};
  const knopf = (k, v, n) => `<button type="button" data-r="${k}" data-v="${v}" aria-pressed="${String(R[k]) === String(v)}">${n}</button>`;
  return `<section class="band b"><h1>Rekorde</h1><p>${zahl(G.length, 0)} Spiele aus ${uniq(G.map(g => g.s)).length} Saisons.</p></section>
  <section class="band"><div class="kopf"><h2>Ewige Tabelle</h2><div class="wahl">${knopf('typ', 'ALLE', 'Alle Spiele')}${knopf('typ', 'RS', TYP.RS)}${knopf('typ', 'PO', TYP.PO)}${knopf('typ', 'DO', TYP.DO)}<button type="button" data-r="alle" data-v="${!R.alle}" aria-pressed="${R.alle}">Mit Ehemaligen</button></div></div>
  <div class="scroll"><table><thead><tr><th class="l">#</th><th class="l">Team</th>${sp.map(([k, n]) => `<th ${R.sort === k ? `aria-sort="${R.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}">${n}</button></th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr><td class="l">${i + 1}</td><td class="l">${team(r.t)}</td>${sp.map(([k]) => `<td>${f[k] ? f[k](r) : r[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="band f"><div class="kopf"><h2>Liga-Rekorde</h2><div class="wahl">${knopf('aera', 'neu', 'Seit 2020')}${knopf('aera', 'alt', '2018 und 2019')}</div></div>
  <div class="g2">${gr.map(g => `<div><h3>${esc(TITELR[g] || 'Weitere Rekorde')}</h3><ul class="rek">${l.filter(x => x[1] === g).map(([, , n, t, v, s, w, , i]) => {
    const wert = typeof v === 'number' ? zahl(v, Number.isInteger(v) ? 0 : 2) : v;
    return `<li><span>${esc(n)}<br>${T[t] ? team(t) : esc(t)}</span><b>${esc(wert)}</b><small>${esc([s, w && 'Week ' + w, i].filter(Boolean).join(', '))}</small></li>`; }).join('')}</ul></div>`).join('')}</div></section>`;
};

S.ruhmeshalle = () => {
  const js = Object.keys(TITEL).map(Number).sort((a, b) => b - a), m = x => (x || '–').replace(/\((\w+)\)/g, (_, k) => `(${K[k] || k})`);
  const zt = t => t ? team(t) : '–', cnt = {}; D.totw.forEach(([pos, t, n, p]) => { const c = cnt[n] ??= {n, z: 0, hi: 0, t: {}}; c.z++; c.hi = Math.max(c.hi, p); c.t[t] = 1; });
  const top = [...D.totw].sort((a, b) => b[3] - a[3]).slice(0, 12), oft = Object.values(cnt).sort((a, b) => b.z - a.z || b.hi - a.hi).slice(0, 12);
  const fr = D.teams.map(t => { const l = titelVon(t.n); return {t: t.n, z: [4, 3, 2, 1].map(k => l.filter(x => x[2] === k).length)}; }).filter(x => sum(x.z, y => y)).sort((a, b) => { for (let i = 0; i < 4; i++) if (a.z[i] !== b.z[i]) return b.z[i] - a.z[i]; return 0; });
  return `<section class="band b"><h1>Ruhmeshalle</h1><p>Alle Sieger des Brezel Bowl seit 2018.</p><div style="margin-top:22px">${banner()}</div></section>
  <section class="band"><h2>Titel je Saison</h2><div class="scroll"><table><thead><tr><th class="l">Saison</th><th class="l">Champion</th><th class="l">Finalist</th><th>Ergebnis</th><th class="l">Regular Season</th><th class="l">NORTH</th><th class="l">SOUTH</th><th class="l">WEST</th><th class="l">EAST</th></tr></thead><tbody>${js.map(s => { const x = TITEL[s], f = G.find(g => g.s === s && g.bb); return `<tr><td class="l"><a href="${url('saison', s, 'playoffs')}">${s}</a></td><td class="l">${zt(x.bb)}</td><td class="l">${zt(x.fin)}</td><td>${f ? `${pkt(Math.max(f.pa, f.pb), s)} : ${pkt(Math.min(f.pa, f.pb), s)}` : '–'}</td><td class="l">${zt(x.rs)}</td>${['NORTH', 'SOUTH', 'WEST', 'EAST'].map(d => `<td class="l">${zt(x.div[d])}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></section>
  <section class="band f"><h2>Titel je Franchise</h2><div class="scroll"><table><thead><tr><th class="l">Team</th><th>Brezel Bowl</th><th>Regular Season</th><th>Conference</th><th>Division</th><th>Gesamt</th></tr></thead><tbody>${fr.map(x => `<tr><td class="l">${team(x.t)}</td>${x.z.map((n, i) => `<td>${i ? n || '–' : `<b>${n || '–'}</b>`}</td>`).join('')}<td><b>${sum(x.z, y => y)}</b></td></tr>`).join('')}</tbody></table></div></section>
  <section class="band"><h2>MVPs und Coach of the Year</h2><div class="scroll"><table><thead><tr><th class="l">Saison</th><th class="l">Coach</th><th class="l">QB</th><th class="l">RB</th><th class="l">WR</th><th class="l">TE</th><th class="l">Rookie</th><th class="l">Brezel-Bowl-MVP</th></tr></thead><tbody>${[...D.mvp].reverse().map(x => `<tr><td class="l">${x[0]}</td>${x.slice(1).map(y => `<td class="l">${esc(m(y)).replace(/ \(/g, '<br><span class="leise">').replace(/\)/g, '</span>').replace(/ \/ /g, '<br>')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
   ${D.cotm.length ? `<h2 style="margin-top:40px">Coach of the Month</h2><div class="scroll"><table><tbody>${uniq(D.cotm.map(x => x[0])).reverse().map(s => `<tr><td class="l">${s}</td>${D.cotm.filter(x => x[0] === s).map(x => `<td class="l"><span class="leise">${esc({'SEP.': 'September', 'OKT.': 'Oktober', 'NOV.': 'November'}[x[1]] || x[1])}</span><br>${team(x[2])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</section>
  <section class="band f"><h2>Team of the Week seit 2021</h2><div class="g2"><div><h3>Meiste Nominierungen</h3><table><thead><tr><th class="l">Spieler</th><th>Anzahl</th><th>Bestwert</th></tr></thead><tbody>${oft.map(x => `<tr><td class="l">${esc(x.n)}</td><td><b>${x.z}</b></td><td>${zahl(x.hi)}</td></tr>`).join('')}</tbody></table><p class="leise">Gezählt nach Nachnamen, gleichnamige Spieler sind zusammengefasst.</p></div><div><h3>Beste Einzelleistungen</h3><table><thead><tr><th class="l">Spieler</th><th class="l">Team</th><th>Punkte</th><th>Wann</th></tr></thead><tbody>${top.map(x => `<tr><td class="l">${esc(x[2])}</td><td class="l">${zt(x[1])}</td><td><b>${zahl(x[3])}</b></td><td>${x[5]}, W${x[4]}</td></tr>`).join('')}</tbody></table></div></div></section>
  <section class="band"><h2>Poster</h2><div class="poster">${js.flatMap(s => TITEL[s].bb ? [['champion', `Champion ${s}`], ['duell', `${bowl(s)}, ${s}`], ['mvp', `Bowl-MVP ${s}`]].filter(([a]) => a !== 'mvp' || s >= 2020).map(([a, n]) => bild(s, a, n)) : []).join('')}</div></section>`;
};

S.regeln = () => { const NAME = {'Tie Breaker': 'Tie Breaker', 'Dead Spot': 'Dead Spot'};
  return `<section class="band b"><h1>Regelwerk</h1></section>${D.regeln.map((r, i) => `<section class="band ${i % 2 ? 'f' : ''}"><h2>${esc(NAME[r.t] || r.t)}</h2>${r.p.map(p => `<p class="regel">${esc(p)}</p>`).join('')}</section>`).join('')}`; };

// ---------- Navigation
let letzteSeite = '';
function zeige(behalten) {
  const p = location.hash.replace(/^#\/?/, '').split(/[-\/]/).map(x => LANG[x] || x), k = Object.hasOwn(S, p[0]) ? p[0] : 'start';
  main.innerHTML = S[k](...p.slice(1).map(x => x || undefined));
  document.querySelectorAll('header nav a').forEach(a => { const n = a.hash.slice(1); n === k || (n === 'teams' && k === 'team') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = k === 'start' ? 'BNFL' : `${main.querySelector('h1')?.textContent || ''} | BNFL`;
  const gleich = k === 'saison' && letzteSeite === k || k === 'duell' && letzteSeite === k;
  if (!behalten && !gleich) scrollTo(0, 0);
  const w = main.querySelector('.wochen [aria-current]'); if (w) w.parentNode.scrollLeft = w.offsetLeft - w.parentNode.offsetLeft - 120;
  letzteSeite = k;
}
addEventListener('hashchange', () => { if (location.hash !== '#inhalt') zeige(); });
document.addEventListener('change', e => {
  if (e.target.id === 'saisonwahl') location.hash = url('saison', e.target.value, e.target.dataset.teil);
  if (e.target.id === 'da' || e.target.id === 'db') location.hash = url('duell', document.getElementById('da').value, document.getElementById('db').value);
});
const dlg = document.getElementById('gross');
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg || b?.id === 'zu') return dlg.close(); if (!b) return;
  if (b.dataset.gross) { const i = dlg.querySelector('img'); i.src = b.dataset.gross; i.alt = b.querySelector('img').alt; dlg.showModal(); return; }
  let wieder;
  if (b.dataset.sort) { const k = b.dataset.sort; R.ab = R.sort === k ? !R.ab : true; R.sort = k; wieder = `[data-sort="${k}"]`; }
  else if (b.dataset.r) { const {r, v} = b.dataset; R[r] = v === 'true' ? true : v === 'false' ? false : v; wieder = `[data-r="${r}"]${r === 'alle' ? '' : `[data-v="${v}"]`}`; }
  if (wieder) { zeige(true); main.querySelector(wieder)?.focus({preventScroll: true}); }
});
document.getElementById('stand').textContent = `Datenstand ${new Date(D.stand).toLocaleString('de-DE', {dateStyle: 'long', timeStyle: 'short'})} Uhr`;
zeige();
}
