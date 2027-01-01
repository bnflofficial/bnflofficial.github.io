'use strict';
// Tradefenster, Playoff-Chance, Rookie Keeper Spot, Keeperday, Anmeldung und Verwaltung. app.js reicht seine Bausteine herein.
window.TOOLS = A => {
  const {S, T, D, G, O, SL, DIV, esc, uniq, url, logo, farbe, bg, nameIn, sp, posi, spName, bil, jetzt, zeige, tabS, gruppe, team, ligaKopf, draftVon, PICK, siegt} = A, C = window.Cloud, X = {};
  const JAHR = 31557600000, TAG = 86400000, aktive = D.teams.filter(t => t.aktiv).map(t => t.n);
  // ---------- Zeit: alles in deutscher Zeit
  const versatz = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'}).formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
  const berlin = (j, m, t, h = 0, min = 0) => { const u = Date.UTC(j, m - 1, t, h, min); return u - versatz(u - versatz(u)); };
  const teile = ms => new Date(ms + versatz(ms)), wann = (ms, uhr) => new Date(ms).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', ...(uhr ? {hour: '2-digit', minute: '2-digit'} : {})}) + (uhr ? ' Uhr' : '');
  const feld = ms => ms ? teile(ms).toISOString().slice(0, 16) : '', vonFeld = v => { const m = v.match(/^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/); return m ? berlin(...m.slice(1).map(Number)) : null; };
  const nter = (j, m, wt, n) => 1 + (wt - new Date(Date.UTC(j, m - 1, 1)).getUTCDay() + 7) % 7 + 7 * (n - 1);  // n-ter Wochentag im Monat, 0 = Sonntag
  const nflDo = (j, w) => { const l = nter(j, 9, 1, 1); return [j, 9, l + 3 + 7 * (w - 1)]; };  // Donnerstag der NFL-Woche: Week 1 beginnt nach dem Labor Day

  // ---------- Tradefenster
  const ALLES = 'Alle Spieler aus dem kompletten Kader und Draft-Picks', wtext = {
    off: ['Off-Season-Tradefenster', true, 'Spieler aus dem kompletten Kader dürfen getradet werden. Auch der Rookie Keeper Spot ist möglich, wenn seine Bedingungen erfüllt sind.'],
    kd: ['Pause bis zum Keeperday', false, 'Am Keeperday legen alle Teams ihre Keeper fest. Direkt danach öffnet das nächste Fenster.'],
    vd: ['Tradefenster vor dem Draft', true, 'Bis zum Draft darfst du deine höchstens 3 Keeper auffüllen oder tauschen. Auch Draft-Picks sind handelbar.'],
    rs: ['Saison-Tradefenster', true, `${ALLES} dürfen getradet werden, bis zum Mittwoch vor Week 11.`],
    zu: ['Tradefenster geschlossen', false, 'Von Donnerstag vor Week 11 bis zum zweiten Sonntag im Januar sind keine Trades möglich.']};
  const termine = j => C?.termine[j] || {};
  function phasen(j) {
    const {keeperday: kd, draft} = termine(j), auf = berlin(j, 1, nter(j, 1, 0, 2)), mai = berlin(j, 5, nter(j, 5, 0, 2) + 1), w11 = berlin(...nflDo(j, 11)), ende = berlin(j + 1, 1, nter(j + 1, 1, 0, 2)), offEnde = kd ? Math.min(mai, kd) : mai;
    return [['off', auf, offEnde], ...(kd && kd <= mai ? [] : [['kd', mai, kd || null]]), ['vd', kd || null, draft || null], ['rs', draft || null, w11], ['zu', w11, ende]].map(([k, von, bis]) => ({k, von, bis, name: wtext[k][0], offen: wtext[k][1], text: wtext[k][2]}));
  }
  const saisonVon = ms => { const j = teile(ms).getUTCFullYear(); return ms >= berlin(j, 1, nter(j, 1, 0, 2)) ? j : j - 1; };
  function phase(ms = C.uhr()) {
    const j = saisonVon(ms), l = phasen(j), {keeperday: kd, draft} = termine(j), gedraftet = draftVon(j).length > 0;
    const k = ms >= l.at(-1).von ? 'zu' : ms < l[0].bis ? 'off' : (draft ? ms >= draft : gedraftet) ? 'rs' : kd && ms >= kd ? 'vd' : 'kd';
    return {j, l, p: l.find(x => x.k === k) || l[0]};
  }
  const uhrHTML = bis => `<div class="uhr" data-bis="${bis}" role="timer">${['Tage', 'Std.', 'Min.', 'Sek.'].map(x => `<span><b>--</b><small>${x}</small></span>`).join('')}</div>`;
  const spanne = p => `${p.von ? wann(p.von) : 'Termin folgt'} bis ${p.bis ? wann(p.k === 'off' || p.k === 'rs' ? p.bis - 1 : p.bis) : 'Termin folgt'}`;
  X.leiste = j => { const jetztP = phase(), l = phasen(j); return `<ol class="tfl">${l.map(p => `<li class="${p.offen ? 'auf' : 'zu'}${jetztP.j === j && jetztP.p.k === p.k ? ' an' : ''}"${jetztP.j === j && jetztP.p.k === p.k ? ' aria-current="step"' : ''}><b>${p.name}</b><span>${spanne(p)}</span><p>${p.text}</p></li>`).join('')}</ol>`; };
  X.fenster = (ganz, j) => {
    const {p, l, j: pj} = phase(), n = l[l.indexOf(p) + 1] || {name: wtext.off[0], offen: true, k: 'off'}, tag = pj === (j || pj), zeigJ = p.k === 'zu' ? pj + 1 : pj;  // sind Trades geschlossen, zaehlt schon die naechste Saison
    const was = !p.bis ? '' : n.k === 'kd' || p.k === 'kd' ? (p.k === 'kd' ? 'Keeperday in' : 'Schließt in') : p.offen && n.offen ? 'Endet mit dem Draft in' : p.offen ? 'Schließt in' : 'Öffnet in';
    const kopf = tag ? `<div class="tfk"><div><p class="tfs"><i></i>${p.offen ? 'Trades sind offen' : 'Trades sind geschlossen'}</p><h2>${p.name}</h2><p>${p.text}</p></div><div class="tfu">${p.bis ? `<small>${was}</small>${uhrHTML(p.bis)}<small>${wann(p.k === 'off' && p.bis !== termine(pj).keeperday || p.k === 'rs' ? p.bis - 1 : p.bis, p.k === 'kd' || p.k === 'vd')}</small>` : `<b class="folgt">${p.k === 'kd' ? 'Der Termin für den Keeperday folgt' : 'Der Termin für den Draft folgt'}</b>`}</div></div>` : `<h2>Tradefenster ${j}</h2>`;
    if (ganz === 'kurz') return `<div class="inf trades tf ${p.offen ? 'auf' : 'zu'}">${kopf}<p class="wahl"><a class="knopf" href="${url('trade')}">Zum Trade-Center</a><a class="knopf" href="${url('saison')}">Alle Tradefenster</a></p></div>`;
    return `<section class="band tf ${tag ? p.offen ? 'auf' : 'zu' : ''}">${kopf}${ganz ? X.leiste(j || zeigJ) : `<h3 class="tfj">Alle Tradefenster ${zeigJ}</h3>${X.leiste(zeigJ)}`}</section>`;
  };
  function ticke() {
    document.querySelectorAll('[data-bis]').forEach(e => { const r = e.dataset.bis - C.uhr(), s = Math.max(0, Math.floor(r / 1000)), z = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; e.querySelectorAll('b').forEach((b, i) => { const t = String(z[i]).padStart(2, '0'); if (b.textContent !== t) b.textContent = t; });
      if (r <= 0 && !e.dataset.um) { e.dataset.um = 1; const auto = e.dataset.show; setTimeout(async () => { if (auto) { await holeKeeper(+auto); } if (!main().querySelector('form')) zeige(true); if (auto && C.keeper[auto] && location.hash.startsWith('#keeperday')) show(+auto); }, 1200); } });
  }
  const main = () => document.getElementById('inhalt');
  setInterval(ticke, 1000); // Anzeige oben: eingeloggt als Team (Logo) oder Commish, sonst Login
  let geladen = false;
  const zeigeWer = () => {
    const a = document.getElementById('wer'); if (!a) return; a.hidden = !C?.bereit || !geladen; if (a.hidden) return;
    const w = C.wer, t = w?.team, art = !w ? 'aus' : t || 'commish'; if (a.dataset.art === art) return; a.dataset.art = art; a.className = w ? 'an' : '';
    a.href = !w ? '#anmelden' : t ? '#coach' : '#verwaltung'; a.title = !w ? 'Nicht eingeloggt' : `Eingeloggt als ${t || 'Commissioner'}`; a.setAttribute('aria-label', !w ? 'Nicht eingeloggt, zum Coach-Login' : `Eingeloggt als ${t || 'Commissioner'}, Menü öffnen`);
    a.innerHTML = !w ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/></svg><span>Login</span>' : t ? logo(t, 60) : '<span>Commish</span>';
  };
  X.nachher = () => { ticke(); zeigeWer(); };

  // ---------- Playoff-Chance: ab Week 10, seit dem heutigen Format mit 16 Teams und 12 Playoff-Plaetzen
  const CH = {}, rsVon = s => [...G, ...O].filter(g => g.s === s && g.typ === 'RS');
  const wochen = s => { const l = rsVon(s); if (s < 2025 || !l.length || Object.keys(DIV[s] || {}).length !== 16) return []; const o = l.filter(g => g.offen).map(g => g.w), letzte = Math.max(...l.map(g => g.w)), naechste = o.length ? Math.min(...o) : letzte; return Array.from({length: letzte - 9}, (_, i) => 10 + i).filter(w => w <= naechste); };
  X.hatChance = s => wochen(s).length > 0;
  X.chanceOffen = () => X.hatChance(jetzt) && rsVon(jetzt).some(g => g.offen);
  function rechne(s, w) {
    const k = s + '|' + w; if (CH[k]) return CH[k];
    const n = Object.keys(DIV[s]), i = t => n.indexOf(t), l = rsVon(s), daten = {teams: n.map(t => DIV[s][t]), spiele: l.filter(g => !g.offen && g.w < w).map(g => [i(g.a), i(g.b), g.pa, g.pb]), offen: l.filter(g => g.w >= w).map(g => [g.w, i(g.a), i(g.b)]), woche: w};
    return CH[k] = new Promise((gut, schlecht) => { const v = document.querySelector('script[src^="chance.js"]').src; let a; try { a = new Worker(v); } catch { return setTimeout(() => gut(window.chanceRechne(daten)), 30); } a.onmessage = e => { a.terminate(); gut(e.data); }; a.onerror = () => { a.terminate(); try { gut(window.chanceRechne(daten)); } catch (e) { schlecht(e); } }; a.postMessage(daten); }).then(r => ({n, r: Object.fromEntries(r.map((x, j) => [n[j], x]))}));
  }
  const pz = (x, e) => e?.sicher ? '100 %' : e?.raus ? '0 %' : x >= .995 ? '> 99 %' : x < .005 ? '< 1 %' : Math.round(x * 100) + ' %';
  const ton = x => `--q:${Math.round(x * 100)}%;--h:${Math.round(x * 135)}`;
  const stand = (s, w) => { const v = {}; for (const t in DIV[s]) v[t] = {t, w: 0, l: 0}; G.filter(g => g.s === s && g.typ === 'RS' && g.w < w).forEach(g => [g.a, g.b].forEach(t => { const e = siegt(g, t); if (e > 0) v[t].w++; else if (e < 0) v[t].l++; })); return v; };
  const satz = (l, t, s, n) => l.map(([a, b]) => n[a] === t ? `Sieg gegen ${esc(nameIn(n[b], s))}` : n[b] === t ? `Niederlage gegen ${esc(nameIn(n[a], s))}` : `${esc(nameIn(n[a], s))} schlägt ${esc(nameIn(n[b], s))}`).map(x => `<b>${x}</b>`).join(' und ');
  const wenn = (titel, l, t, s, n, k) => l.length ? `<div class="pcw ${k}"><h4>${titel}</h4><ul>${l.slice(0, 4).map(x => `<li>${x.length ? satz(x, t, s, n) : 'In jedem Fall'}</li>`).join('')}</ul>${l.length > 4 ? `<p class="leise">Dazu ${l.length - 4} weitere Kombinationen.</p>` : ''}</div>` : '';
  function karte(t, s, w, e, n, v) {
    const rest = e.siege.length - 1, st = e.sicher ? ['ja', 'Sicher dabei'] : e.raus ? ['nein', 'Raus'] : ['', '']; const j = e.jetzt;
    const kopf = `<summary>${logo(t, 104, s)}<span class="pcn"><b>${esc(nameIn(t, s))}</b><small>${bil(v.w, v.l)}${st[1] ? ` <i class="${st[0]}">${st[1]}</i>` : ''}</small></span><span class="pcb"><i></i></span><strong>${pz(e.po, e)}</strong></summary>`;
    const inhalt = `<div class="pci">${j && !e.sicher && !e.raus ? `<div class="pcj"><p>Week ${w} gegen <b>${esc(nameIn(n[j.g], s))}</b></p><div><span style="${ton(j.sieg)}"><small>Bei Sieg</small><b>${pz(j.sieg)}</b></span><span style="${ton(j.nieder)}"><small>Bei Niederlage</small><b>${pz(j.nieder)}</b></span></div></div>` : ''}
      ${rest && !e.sicher && !e.raus ? `<div><h4>So viele Siege ${rest === 1 ? 'aus dem letzten Spiel' : `aus den letzten ${rest} Spielen`}</h4><div class="pcs">${e.siege.map((x, i) => x == null ? '' : `<span style="${ton(x)}"><small>${i} ${i === 1 ? 'Sieg' : 'Siege'}</small><b>${pz(x)}</b></span>`).reverse().join('')}</div></div>` : ''}
      ${wenn(`Nach Week ${w} sicher dabei, wenn eins davon eintritt`, e.sicherWenn, t, s, n, 'ja')}${wenn(`Nach Week ${w} raus, wenn eins davon eintritt`, e.rausWenn, t, s, n, 'nein')}
      ${!e.sicher && !e.raus && e.hilfe.length ? `<div class="pcw"><h4>Diese Ergebnisse helfen</h4><ul>${e.hilfe.map(([a, b, d]) => `<li><b>${esc(nameIn(n[a], s))} schlägt ${esc(nameIn(n[b], s))}</b> <span class="plus">+${Math.round(d * 100)} %</span></li>`).join('')}</ul></div>` : ''}
      <p class="leise">${e.raus ? 'Die Playoffs sind nicht mehr erreichbar.' : `${e.sicher ? 'Kein Ergebnis kann dieses Team noch aus den Playoffs werfen. ' : ''}Chance auf den Division-Titel und damit ein Freilos in Week 14: ${pz(e.div)}`}</p></div>`;
    return `<details class="pc ${st[0]}" style="${farbe(t, s)};${ton(e.po)}">${kopf}${inhalt}</details>`;
  }
  X.chance = (s, arg) => {
    const l = wochen(s), w = l.includes(+arg) ? +arg : l.at(-1); if (!w) return `<p>Die Playoff-Chance erscheint, sobald Week 9 gespielt ist.</p>`;
    rechne(s, w).then(({n, r}) => { const ziel = document.getElementById('pch'); if (!ziel || ziel.dataset.k !== s + '|' + w) return; const v = stand(s, w);
      ziel.innerHTML = ['AFC', 'BFC'].map(c => `<div>${ligaKopf(c, `${c === 'AFC' ? 'Altenriet' : 'Brezel'} Football Conference`)}<div class="pcl">${n.filter(t => DIV[s][t].c === c).sort((a, b) => (r[b].sicher - r[a].sicher) || r[b].po - r[a].po || r[b].div - r[a].div || v[b].w - v[a].w).map(t => karte(t, s, w, r[t], n, v[t])).join('')}</div></div>`).join('');
    }).catch(() => { const z = document.getElementById('pch'); if (z) z.innerHTML = '<p>Die Berechnung hat nicht geklappt. Bitte lade die Seite neu.</p>'; });
    return `<h2>Playoff-Chance vor Week ${w}</h2><p>Je Conference kommen die beiden Division-Sieger und die vier besten übrigen Teams weiter. Tippe auf ein Team, um seine Szenarien zu sehen.</p>
    <nav class="wahl wochen" aria-label="Stand">${l.map(x => `<a href="${url('saison', s, 'chance', x)}" ${x === w ? 'aria-current="true"' : ''}>Vor Week ${x}</a>`).join('')}</nav><div class="g2 pch" id="pch" data-k="${s}|${w}" aria-live="polite"><p class="leise">Die restlichen Spiele werden gerade 12.000-mal durchgespielt …</p></div>
    <p class="leise" style="margin-top:22px">So wird gerechnet: Der Rest der Regular Season wird 12.000-mal durchgespielt. Teams mit mehr Punkten in dieser Saison gewinnen dabei häufiger, der Zufall spielt mit. Danach gelten die Tie Breaker der BNFL. „Sicher dabei“ und „Raus“ stehen nur da, wenn es rechnerisch feststeht.</p>`;
  };
  X.chanceStart = () => { if (!X.chanceOffen()) return ''; const w = wochen(jetzt).at(-1);
    rechne(jetzt, w).then(({n, r}) => { const z = document.getElementById('pcstart'); if (z) z.innerHTML = [...n].sort((a, b) => r[b].po - r[a].po).map(t => `<a href="${url('saison', jetzt, 'chance')}" style="${farbe(t)};${ton(r[t].po)}">${logo(t, 60)}<span>${esc(t)}</span><b>${pz(r[t].po, r[t])}</b></a>`).join(''); });
    return {titel: `Playoff-Chance vor Week ${w}`, link: [url('saison', jetzt, 'chance'), 'Alle Szenarien'], html: '<div class="pcg" id="pcstart"><p class="leise">Wird berechnet …</p></div>'}; };

  // ---------- Rookie Keeper Spot
  const rksSaison = Math.max(0, ...Object.keys(SL?.draft || {}).filter(s => SL.draft[s].length && SL.rookies?.[s]).map(Number));
  X.hatRKS = s => s === rksSaison && rksSaison > 0;
  function pickFuer(t, runde, s) {  // eigener oder ertradeter Pick; fehlt er, die naechste Runde mit einem Pick
    const p = (SL.picks || []).filter(x => x[0] === s), hat = r => { const l = p.filter(x => x[1] === r && x[3] === t).map(x => x[2]); if (!p.some(x => x[1] === r && x[2] === t && x[3] !== t)) l.unshift(t); return l; };
    for (let r = runde; r <= 15; r++) { const l = hat(r); if (l.length) return {r, l, soll: runde}; } return {r: 0, l: [], soll: runde};
  }
  let rksCache; addEventListener('bnfl-markt', () => { rksCache = undefined; });
  const rks = () => rksCache ??= (() => {
    const s = rksSaison; if (!s) return []; const [j, m, t] = nflDo(s, 6), frist = berlin(j, m, t + 1, 2, 15), neu = new Set(SL.rookies[s]), fertig = (SL.fertig[s] || 0) >= 17 || saisonVon(C.uhr()) > s;
    const tx = Object.entries(SL.transfers).filter(([y]) => +y >= s).flatMap(x => x[1]).sort((a, b) => a[0] - b[0]);
    return Object.entries(SL.kader).flatMap(([tm, k]) => k.flat().filter(id => neu.has(id)).map(id => {
      const d = SL.draft[s].find(x => x[3] === id), runde = !d || d[1] > 15 ? 0 : d[1], vorab = d && d[1] > 15, rein = tx.filter(x => x[3].some(y => y[0] === tm && y[1].includes(id))).at(-1), ok = !rein || rein[0] < frist;
      const soll = vorab || runde === 1 ? 1 : runde >= 2 && runde <= 7 ? runde : 8;
      return {t: tm, id, ok, fertig, seit: rein?.[0], art: rein?.[1], woche: rein?.[2], von: d ? vorab ? 'Pre-Draft' : `Runde ${runde}` : 'Undrafted', pick: pickFuer(tm, soll, s + 1)};
    }));
  })();
  const pickText = p => p.r ? `${p.r}. Runde${p.l.length > 1 ? ' (der hintere Pick)' : ''}` : 'kein Pick mehr';
  const foto = (id, t) => `<span class="sf">${A.spielerBild(id, sp(id)[1], t || Object.keys(SL.kader || {}).find(x => SL.kader[x].flat().includes(id)))}</span>`;
  X.foto = foto;
  const RK = {t: ''};
  X.rks = () => {
    const l = rks(), s = rksSaison, ja = l.filter(x => x.ok), fertig = l[0]?.fertig, sort = (a, b) => a.pick.soll - b.pick.soll || sp(a.id)[0].localeCompare(sp(b.id)[0]), dat = ms => new Date(ms).toLocaleDateString('de-DE', {day: 'numeric', month: 'short'});
    const teams = Object.keys(SL.kader).sort().filter(t => !RK.t || t === RK.t);
    const zeile = x => `<li class="${x.ok ? 'ja' : 'nein'}">${foto(x.id, x.t)}<div>${spName(x.id)}<small>${x.von}${x.seit ? `, im Kader seit ${dat(x.seit)}${x.art === 'trade' ? ' (Trade)' : ''}` : ', seit dem Draft im Kader'}</small></div><p>${x.ok ? `<small>kostet</small><b>${pickText(x.pick)}</b>${x.pick.r && x.pick.r !== x.pick.soll ? `<small>statt Runde ${x.pick.soll}</small>` : ''}` : '<b>Nein</b><small>kam nach Beginn von Week 6</small>'}</p></li>`;
    return `<div class="kopf"><h2>Rookie Keeper Spot ${s + 1}</h2><label>Team <select id="rksteam"><option value="">Alle Teams</option>${Object.keys(SL.kader).sort().map(t => `<option ${t === RK.t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
    <p>${ja.length} Rookies kommen ${fertig ? '' : 'nach heutigem Stand '}für den RKS infrage, ${l.length - ja.length} nicht. Ein Rookie muss vor Beginn von Week 6 im Kader gewesen sein und ohne Unterbrechung bis zum Saisonende bleiben.${fertig ? '' : ' Wer ihn vorher abgibt, verliert die Berechtigung.'}</p>
    <div class="rks">${teams.map(t => { const a = l.filter(x => x.t === t && x.ok).sort(sort), b = l.filter(x => x.t === t && !x.ok).sort(sort); return `<section style="${farbe(t)}"><h3>${logo(t, 60)}<a href="${url('team', t)}">${esc(t)}</a><small>${a.length} möglich</small></h3>${a.length + b.length ? `<ul>${[...a, ...b].map(zeile).join('')}</ul>` : '<p class="leise">Keine Rookies im Kader.</p>'}</section>`; }).join('')}</div>
    <p class="leise" style="margin-top:20px">Der genannte Pick wird im Draft ${s + 1} gestrichen. Getauschte Picks sind berücksichtigt: Fehlt der Pick in der passenden Runde, zählt die nächste Runde, in der das Team noch einen hat. Pro Team ist höchstens ein RKS zusätzlich zu 3 Keepern möglich. <a href="#regeln">Zu den Regeln</a></p>`;
  };

  // ---------- Keeperday
  const kSaison = () => { const j = saisonVon(C.uhr()); return phase().p.k === 'zu' ? j + 1 : j; };
  const kaderVon = t => SL?.kader[t]?.flat() || [], POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], ordne = l => [...l].sort((a, b) => POS.indexOf(sp(a)[1]) - POS.indexOf(sp(b)[1]) || sp(a)[0].localeCompare(sp(b)[0]));
  const holeKeeper = async s => { for (let i = 0; i < 3 && !await C.alleKeeper(s); i++) await new Promise(r => setTimeout(r, 1500)); };
  const zeigTeam = (t, w, s) => `<section style="${farbe(t)}"><h3>${logo(t, 60)}<a href="${url('team', t)}">${esc(t)}</a></h3>${w && w.k.length + !!w.r ? `<div class="kkl">${w.k.map(id => kkarte(id, '', s, t)).join('')}${w.r ? kkarte(w.r, t, s, t) : ''}</div>` : '<p class="leise">Keine Keeper gemeldet.</p>'}</section>`;
  const kkarte = (id, rt, s, tm) => { const [n, p, v] = sp(id), r = rt && rks().find(x => x.id === id && x.t === rt); return `<div class="kk${rt ? ' rk' : ''}">${foto(id, tm)}<b>${esc(n)}</b><small>${esc(p)}${v && p !== 'DEF' ? ', ' + esc(v) : ''}</small>${rt ? `<em>RKS${r ? ', ' + pickText(r.pick) : ''}</em>` : ''}</div>`; };
  S.keeperday = () => {
    const s = kSaison(), {keeperday: kd} = termine(s), da = C.abgaben[s] || {}, vorbei = kd && C.uhr() >= kd, k = C.keeper[s], n = aktive.filter(t => da[t]).length;
    if (vorbei && !k) holeKeeper(s).then(() => { if (C.keeper[s] && location.hash.startsWith('#keeperday')) zeige(true); });
    const ich = C.wer?.rolle === 'coach' ? `<a class="knopf voll" href="#coach">Meine Keeper${vorbei ? '' : da[C.wer.team] ? ' ändern' : ' auswählen'}</a>` : C.bereit && !C.wer && !vorbei ? '<a class="knopf voll" href="#anmelden">Als Coach anmelden</a>' : '';
    return `<section class="band kday"><p class="tfs"><i></i>${vorbei ? 'Die Keeper stehen fest' : 'Die Auswahl bleibt geheim'}</p><h1>Keeperday ${s}</h1>${vorbei ? `<p>Alle Teams, alle Keeper. Starte die Show oder sieh dir unten gleich die Übersicht an.</p><p class="wahl">${k ? '<button type="button" class="knopf voll" data-kshow="1">Show starten</button>' : '<span class="leise">Die Keeper werden geladen …</span>'}<a class="knopf" href="${url('draft', s)}">Zum Draftboard</a></p>`
      : kd ? `<p>Die Enthüllung beginnt am ${wann(kd, true)}.</p>${uhrHTML(kd).replace('data-bis', `data-show="${s}" data-bis`)}<p class="wahl">${ich}</p>` : `<p>Der Termin folgt. Sobald er feststeht, läuft hier der Countdown.</p><p class="wahl">${ich}</p>`}</section>
    ${vorbei ? k ? `<section class="band"><h2>Alle Keeper ${s}</h2><div class="kalle">${aktive.map(t => zeigTeam(t, k[t], s)).join('')}</div></section>` : '' : `<section class="band"><h2>${n} von ${aktive.length} Teams haben abgegeben</h2><div class="kst">${aktive.map(t => `<div class="${da[t] ? 'ja' : ''}" style="${farbe(t)}">${logo(t, 104)}<b>${esc(t)}</b><small>${da[t] ? 'Abgegeben' : 'Noch offen'}</small></div>`).join('')}</div><p class="leise">Welche Spieler gewählt wurden, zeigt die Website erst ab dem Keeperday.</p></section>`}`;
  };
  // Show: Team fuer Team, die Karten drehen sich nacheinander um
  function show(s, muster) {
    const k = muster || C.keeper[s]; if (!k || document.getElementById('kshow')) return; const tab = D.order[Math.max(...Object.keys(D.order).filter(x => x < s))] || [], l = aktive.filter(t => k[t]).sort((a, b) => (tab.includes(b) ? tab.indexOf(b) : 99) - (tab.includes(a) ? tab.indexOf(a) : 99)); if (!l.length) return;
    const d = document.createElement('dialog'); d.id = 'kshow'; d.setAttribute('aria-label', `Keeperday ${s}`); document.body.append(d); let i = -1, uhr, pause = false;
    const zu = () => { clearTimeout(uhr); d.close(); d.remove(); };
    const male = () => { clearTimeout(uhr); if (i >= l.length) return zu(); const t = l[i], w = i < 0 ? null : k[t], n = w ? w.k.length + !!w.r : 0;
      d.style.cssText = i < 0 ? '' : farbe(t); d.innerHTML = `<div class="ksb">${i < 0 ? `<div class="ksi"><img src="img/liga/BNFL.webp" alt=""><h2>Keeperday ${s}</h2><p>${l.length} Teams, ${l.reduce((q, x) => q + k[x].k.length + !!k[x].r, 0)} Keeper</p></div>` : `<div class="kst2">${logo(t, 220)}<h2>${esc(t)}</h2></div><div class="ksk">${n ? w.k.map(id => kkarte(id, '', s, t)).join('') + (w.r ? kkarte(w.r, t, s, t) : '') : '<p>Keine Keeper gemeldet.</p>'}</div>`}</div>
      <div class="ksf"><span>${i < 0 ? '' : `${i + 1} / ${l.length}`}</span><button type="button" data-ks="zurueck" ${i < 1 ? 'disabled' : ''}>Zurück</button><button type="button" data-ks="pause">${pause ? 'Abspielen' : 'Pause'}</button><button type="button" data-ks="weiter">${i === l.length - 1 ? 'Fertig' : 'Weiter'}</button><button type="button" data-ks="zu">Schließen</button></div>`;
      d.querySelectorAll('.kk').forEach((x, j) => x.style.setProperty('--i', j)); plan(n); };
    const plan = n => { if (!pause) uhr = setTimeout(() => { i++; male(); }, i < 0 ? 3200 : 5200 + 900 * (n || 0)); };
    d.addEventListener('click', e => { const a = e.target.closest('[data-ks]')?.dataset.ks; if (!a) return; if (a === 'zu') return zu(); if (a === 'pause') { pause = !pause; e.target.textContent = pause ? 'Abspielen' : 'Pause'; clearTimeout(uhr); return plan(0); } i += a === 'weiter' ? 1 : -1; male(); d.querySelector(`[data-ks="${a}"]`)?.focus(); });
    d.addEventListener('cancel', e => { e.preventDefault(); zu(); }); d.showModal(); male(); d.querySelector('[data-ks=weiter]').focus();
  }

  // ---------- Coach: Keeper auswaehlen
  let W = null;  // {s, t, k: [...], r, alt}
  S.coach = () => {
    if (C.wer?.rolle !== 'coach') return S.anmelden(); const t = C.wer.team, s = kSaison(), {keeperday: kd} = termine(s), zu = !kd || C.uhr() >= kd;
    if (!W || W.s !== s || W.t !== t) { const w = W = {s, t, k: [], r: null, laedt: true}; C.meineKeeper(s).then(x => { const da = kaderVon(t); w.k = (x?.k || []).filter(i => da.includes(i)); w.r = da.includes(x?.r) ? x.r : null; w.alt = JSON.stringify([w.k, w.r]); }).catch(() => { w.alt = '[[],null]'; w.fehler = 'Deine letzte Auswahl konnte nicht geladen werden.'; }).finally(() => { w.laedt = false; if (w === W && main().querySelector('[data-kspeichern]')) zeige(true); }); }
    const r = Object.fromEntries(rks().filter(x => x.t === t).map(x => [x.id, x])), geaendert = JSON.stringify([W.k, W.r]) !== W.alt, ab = C.abgaben[s]?.[t];
    const karte = id => { const [n, p, v] = sp(id), k = W.k.includes(id), rr = W.r === id; return `<li class="${k ? 'k' : rr ? 'r' : ''}">${foto(id)}<div>${posi(p)}<b>${esc(n)}</b><small>${esc(v || '')}${r[id] ? r[id].ok ? `, RKS möglich: ${pickText(r[id].pick)}` : ', Rookie ohne RKS' : ''}</small></div><p><button type="button" data-kw="${esc(id)}" aria-pressed="${k}" ${zu || !k && W.k.length >= 3 ? 'disabled' : ''}>Keeper</button>${r[id]?.ok ? `<button type="button" data-rw="${esc(id)}" aria-pressed="${rr}" ${zu ? 'disabled' : ''}>RKS</button>` : ''}</p></li>`; };
    return `<section class="band held" style="${farbe(t)}"><div>${logo(t, 220)}<div><h1>${esc(t)}</h1><p>${!kd ? `Die Auswahl öffnet, sobald der Termin für den Keeperday ${s} feststeht.` : zu ? `Die Auswahl für ${s} ist geschlossen.` : `Wähle bis ${wann(kd, true)} bis zu 3 Keeper und höchstens einen Rookie Keeper Spot. Du kannst sie bis dahin jederzeit ändern.`}</p><p class="wahl"><a class="knopf voll" href="#aufstellung">Aufstellungs-Check</a><a class="knopf" href="#keeperday">Zum Keeperday</a>${FAN.nur ? '<a class="knopf" href="#waiver">Zum Markt</a>' : '<a class="knopf" href="#einstellungen">Einstellungen</a>'}<button type="button" data-ab="1">Abmelden</button></p></div></div></section>
    <section class="band"><h2>Mein Kader</h2>${W.laedt ? '<p class="leise">Wird geladen …</p>' : `<ul class="kwl">${ordne(kaderVon(t)).map(karte).join('')}</ul>`}</section>
    <div class="kbar" role="status"><span><b>${W.k.length} von 3</b> Keeper</span><span><b>${W.r ? 1 : 0} von 1</b> RKS</span><small>${W.fehler ? esc(W.fehler) : geaendert ? 'Noch nicht gespeichert' : ab ? `Abgegeben am ${wann(ab, true)}` : 'Noch nichts abgegeben'}</small><button type="button" class="knopf voll" data-kspeichern="1" ${zu || W.laedt || !geaendert && ab ? 'disabled' : ''}>Geheim abgeben</button></div>`;
  };

  // ---------- Anmeldung und Verwaltung
  const N = {text: '', art: ''}, melde = (text, art = 'gut') => { N.text = text; N.art = art; const e = document.getElementById('meldung'); if (e) { e.textContent = text; e.className = art; } }, meldung = () => { const h = `<p id="meldung" class="${N.art}" role="status">${esc(N.text)}</p>`; N.text = ''; return h; };
  let LA = 'coach', LT = '';
  S.anmelden = () => {
    if (C.wer) return S[C.wer.rolle === 'admin' ? 'verwaltung' : 'coach']();
    if (!C.bereit) return '<section class="band b"><h1>Anmelden</h1><p>Die Anmeldung ist noch nicht eingerichtet.</p></section>';
    if (LA === 'admin') return `<section class="band b"><h1>Commissioner</h1></section><section class="band login"><form id="login"><label>Passwort<input name="geheim" type="password" autocomplete="current-password" ${C.probe ? '' : 'required'}></label><button class="knopf voll">Anmelden</button>${meldung()}</form>${C.probe ? '<p class="leise">In der Testversion geht es ohne Passwort.</p>' : ''}<p class="wahl"><button type="button" data-la="coach">Zurück zu den Teams</button></p></section>`;
    if (LT) { const da = C.vergeben[LT]; return `<section class="band held" style="${farbe(LT)}"><div>${logo(LT, 220)}<div><h1>${esc(LT)}</h1>${window.NETZ && LT === FAN.HAUPT ? '<p><b>Commissioner:</b> Die Rechte gehören zu diesem Team. Nach dem Login findest du alles oben am Teamlogo.</p>' : ''}<p>${da ? 'Gib deine PIN ein.' : window.TEST ? 'Denk dir für den Test eine PIN mit 6 Ziffern aus, zum Beispiel 111111. Nimm nicht deine echte PIN, sie gilt nur auf der Testseite. Mit ihr kommst du auch auf anderen Geräten wieder an dein Team.' : 'Denk dir eine PIN mit 6 Ziffern aus und merke sie dir. Damit kommst du später wieder an deine Auswahl.'}</p><form id="login" class="pin"><label>${da ? 'Deine PIN' : 'Neue PIN'}<input name="geheim" type="${da ? 'password' : 'text'}" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" title="6 Ziffern" autocomplete="${da ? 'current-password' : 'off'}" placeholder="••••••" required></label><button class="knopf voll">${da ? 'Zu meinem Kader' : 'PIN festlegen'}</button>${meldung()}</form>${da ? '<p class="leise">PIN vergessen? Der Commissioner kann sie zurücksetzen.</p>' : ''}<p class="wahl"><button type="button" data-lt="">Anderes Team</button></p></div></div></section>`; }
    return `<section class="band b"><h1>Coach-Login</h1><p>Tippe auf dein Team.</p><p class="wahl lcom"><button type="button" ${window.NETZ ? `data-lt="${esc(FAN.HAUPT)}"` : 'data-la="admin"'}>Als Commissioner anmelden</button></p></section><section class="band"><div class="lteams">${[...aktive].sort().map(t => `<button type="button" data-lt="${esc(t)}" style="${farbe(t)}">${logo(t, 90)}<b>${esc(t)}</b></button>`).join('')}</div></section>`;
  };
  let RE = null;
  const grund = () => D.regeln.map(r => ({t: r.t, p: r.p.join('\n\n')}));
  X.regeln = () => C?.regeln?.length ? C.regeln : grund();
  S.verwaltung = () => {
    if (FAN.nur ? C.wer?.rolle !== 'admin' : !FAN.commish()) return S.anmelden(); const s = kSaison(), t = termine(s), da = C.abgaben[s] || {}; RE ??= X.regeln().map(x => ({...x}));
    return `<section class="band b"><div class="kopf" style="margin:0"><div><h1>Verwaltung</h1><p>Termine, Regeln und Zugänge der Coaches. ${C.probe && !FAN.nur ? 'In Version 2 bleibt alles vorerst nur in diesem Browser.' : 'Gespeicherte Änderungen sehen alle Besucher sofort.'}</p></div>${FAN.nur ? '' : '<a class="knopf" href="#einstellungen">Zu den Einstellungen</a>'}${C.wer.rolle === 'admin' ? '<button type="button" class="knopf" data-ab="1">Abmelden</button>' : ''}</div>${meldung()}</section>
    <section class="band"><h2>Termine ${s}</h2><form id="vtermine" class="vform" data-s="${s}"><label>Keeperday<input type="datetime-local" name="keeperday" value="${feld(t.keeperday)}"></label><label>Draft<input type="datetime-local" name="draft" value="${feld(t.draft)}"></label><button class="knopf voll">Termine speichern</button></form><p class="leise">Uhrzeiten gelten in deutscher Zeit. Alle anderen Tradefenster rechnen sich selbst aus: zweiter Sonntag im Januar und Mai sowie Mittwoch vor Week 11.</p></section>
    <section class="band"><h2>Keeperday ${s}: ${aktive.filter(x => da[x]).length} von ${aktive.length} abgegeben</h2><p>${aktive.filter(x => !da[x]).length ? `Es fehlen: ${aktive.filter(x => !da[x]).map(esc).join(', ')}` : 'Alle Teams haben abgegeben.'}</p><p class="leise">Auch hier siehst du nur, wer abgegeben hat, nicht wen.</p></section>
    <section class="band"><h2>PINs der Coaches</h2><p>Jeder Coach legt seine PIN beim ersten Anmelden selbst fest. Hat jemand sie vergessen, setze sie zurück. Der Coach wählt dann eine neue PIN und gibt seine Keeper noch einmal ab.</p><div id="vco">${coaches()}</div></section>
    <section class="band"><h2>Regeln</h2><form id="vregeln" class="vregeln">${RE.map((r, i) => `<fieldset><legend>Abschnitt ${i + 1}</legend><label>Überschrift<input name="t" value="${esc(r.t)}"></label><label>Text<textarea name="p" rows="${Math.min(16, 3 + Math.ceil(r.p.length / 70) + r.p.split('\n').length)}">${esc(r.p)}</textarea></label><p class="wahl"><button type="button" data-rz="hoch" data-i="${i}" ${i ? '' : 'disabled'}>Nach oben</button><button type="button" data-rz="runter" data-i="${i}" ${i < RE.length - 1 ? '' : 'disabled'}>Nach unten</button><button type="button" data-rz="weg" data-i="${i}">Entfernen</button></p></fieldset>`).join('')}<p class="wahl"><button type="button" data-rz="neu">Abschnitt hinzufügen</button><button class="knopf voll">Regeln speichern</button><button type="button" data-rz="alt">Ursprüngliche Regeln einsetzen</button></p></form></section>
    ${C.probe ? `<section class="band"><h2>Probebetrieb</h2><p>Nur in der Testversion: Stelle die Uhr vor, um Tradefenster und Keeperday auszuprobieren. Alles wird nur in diesem Browser gespeichert.</p><form id="vuhr" class="vform"><label>Uhrzeit der Website<input type="datetime-local" name="uhr" value="${feld(C.uhr())}"></label><button class="knopf voll">Uhr stellen</button></form><p class="wahl"><button type="button" data-pr="echt">Echte Uhrzeit</button><button type="button" data-pr="fuell">Beispiel-Keeper für alle Teams</button><button type="button" data-pr="leer">Probedaten löschen</button></p></section>` : ''}`;
  };
  const coaches = () => `<ul class="vco">${aktive.map(t => `<li style="${farbe(t)}">${logo(t, 60)}<b>${esc(t)}</b><small>${C.vergeben[t] ? 'PIN festgelegt' : 'Noch keine PIN'}</small>${C.vergeben[t] ? `<button type="button" data-pin="${esc(t)}">Zurücksetzen</button>` : ''}</li>`).join('')}</ul>`;
  const merkeRegeln = () => { const f = document.getElementById('vregeln'); if (f) RE = [...f.querySelectorAll('fieldset')].map(x => ({t: x.querySelector('[name=t]').value.trim(), p: x.querySelector('[name=p]').value.replace(/\r/g, '').trim()})); };
  const tu = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { melde(e.message || 'Das hat nicht geklappt.', 'schlecht'); } finally { b.disabled = false; } };
  document.addEventListener('submit', e => {
    const f = e.target, b = f.querySelector('.voll'); if (!['login', 'vtermine', 'vregeln', 'vuhr'].includes(f.id)) return; e.preventDefault();
    tu(b, async () => {
      if (f.id === 'login') { await C.anmelden(LA, f.geheim.value.trim(), LT); LT = ''; LA = 'coach'; W = null; const z = C.wer.rolle === 'admin' ? '#verwaltung' : '#coach'; if (location.hash === z) zeige(); else location.hash = z; }
      if (f.id === 'vtermine') { const s = +f.dataset.s, kd = vonFeld(f.keeperday.value), dr = vonFeld(f.draft.value); if (kd && dr && dr <= kd) throw Error('Der Draft muss nach dem Keeperday liegen.'); for (const x of [kd, dr]) if (x && teile(x).getUTCFullYear() !== s) throw Error(`Die Termine müssen im Jahr ${s} liegen.`); await C.setzeTermine(s, {keeperday: kd, draft: dr}); merkeRegeln(); melde('Termine gespeichert.'); zeige(true); }
      if (f.id === 'vregeln') { merkeRegeln(); RE = RE.filter(r => r.t || r.p); if (!RE.length) throw Error('Mindestens ein Abschnitt muss bleiben.'); await C.setzeRegeln(RE); melde('Regeln gespeichert.'); zeige(true); scrollTo(0, 0); }
      if (f.id === 'vuhr') { C.stelleUhr(vonFeld(f.uhr.value)); rksCache = null; melde('Uhr gestellt.'); zeige(true); }
    });
  });
  document.addEventListener('change', e => { if (e.target.id === 'rksteam') { RK.t = e.target.value; zeige(true); document.getElementById('rksteam')?.focus(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, neu = sel => { zeige(true); document.querySelector(sel)?.focus({preventScroll: true}); };
    if (d.la) { LA = d.la; zeige(true); scrollTo(0, 0); document.querySelector('#login input')?.focus(); }
    if ('lt' in d) { LT = d.lt; zeige(true); scrollTo(0, 0); document.querySelector('#login input')?.focus(); }
    if (d.ab) { C.abmelden(); W = RE = null; location.hash = '#anmelden'; zeige(); }
    if (d.kshow) show(kSaison());
    if (d.kw) { const id = d.kw; W.k = W.k.includes(id) ? W.k.filter(x => x !== id) : [...W.k, id].slice(0, 3); if (W.r === id) W.r = null; neu(`[data-kw="${id}"]`); }
    if (d.rw) { const id = d.rw; W.r = W.r === id ? null : id; W.k = W.k.filter(x => x !== id); neu(`[data-rw="${id}"]`); }
    if (d.kspeichern) tu(b, async () => { try { await C.setzeKeeper(W.s, {k: W.k, r: W.r}); W.alt = JSON.stringify([W.k, W.r]); W.fehler = ''; } catch (x) { W.fehler = x.message; } zeige(true); });
    if (d.pin) { if (b.dataset.sicher) tu(b, async () => { await C.neuePin(d.pin); document.getElementById('vco').innerHTML = coaches(); }); else { b.dataset.sicher = '1'; b.textContent = 'Wirklich zurücksetzen?'; } }
    if (d.rz) { merkeRegeln(); const i = +d.i; if (d.rz === 'neu') RE.push({t: '', p: ''}); if (d.rz === 'weg') RE.splice(i, 1); if (d.rz === 'alt') RE = grund(); if (d.rz === 'hoch') RE.splice(i - 1, 0, ...RE.splice(i, 1)); if (d.rz === 'runter') RE.splice(i + 1, 0, ...RE.splice(i, 1)); zeige(true); melde(d.rz === 'alt' ? 'Ursprüngliche Regeln eingesetzt. Zum Übernehmen bitte speichern.' : ''); }
    if (d.pr === 'echt') { C.stelleUhr(null); rksCache = null; zeige(true); }
    if (d.pr === 'leer') { C.leeren(); W = RE = null; location.hash = '#anmelden'; zeige(); }
    if (d.pr === 'fuell') tu(b, async () => { const s = kSaison(); for (const t of aktive) { const l = kaderVon(t).filter(id => ['QB', 'RB', 'WR', 'TE'].includes(sp(id)[1])), r = rks().filter(x => x.t === t && x.ok && l.includes(x.id)).sort((x, y) => x.pick.soll - y.pick.soll)[0]?.id || null; await C.setzeKeeper(s, {k: l.filter(x => x !== r).slice(0, 3), r}, t); } melde('Beispiel-Keeper für alle Teams abgegeben.'); zeige(true); });
  });

  // ---------- Vorschau auf das naechste Draftboard: Keeper, RKS und getauschte Picks
  const vs = Math.max(0, ...Object.keys(SL?.draft || {}).filter(s => SL.draft[s].length).map(Number)) + 1;
  X.vorschau = SL?.picks ? vs : 0;
  function reihenfolge(s) {  // nach Draftoff und Playoffs der Vorsaison; neue Teams waehlen zuletzt
    const l = G.filter(g => g.s === s - 1 && g.typ !== 'RS'), sg = g => g.pa > g.pb ? g.a : g.b, vl = g => g.pa > g.pb ? g.b : g.a, r = []; if (!l.some(g => g.bb)) return null;
    for (const g of l) { const p = PICK.get(g); if (p?.length === 1) { r[p[0] - 1] = sg(g); r[p[0]] = vl(g); } }
    const f = l.find(g => g.bb), h = l.filter(g => g.typ === 'PO' && g.w === f.w - 1).map(vl).sort((a, b) => D.order[s - 1].indexOf(b) - D.order[s - 1].indexOf(a)); r.push(...h, vl(f), sg(f));
    const da = [...r].filter(t => aktive.includes(t)); const ganz = [...da, ...aktive.filter(t => !da.includes(t))]; return uniq(ganz).length === aktive.length && da.length >= aktive.length - 4 ? ganz : null;
  }
  X.reihenfolge = reihenfolge;
  // Grundlage fuer Draftboard und Draft Room: Reihenfolge, getauschte Picks, Keeper und gestrichene Picks
  X.draftPlan = s => {
    const {keeperday: kd, draft} = termine(s), vorbei = kd && C.uhr() >= kd, k = C.keeper[s]; if (vorbei && !k) holeKeeper(s).then(() => { if (C.keeper[s] && /^#draft/.test(location.hash)) zeige(true); });
    const fest = reihenfolge(s), l = fest || [...aktive].sort(), besitz = {}; for (const [y, r, von, an] of SL.picks || []) if (y === s) besitz[r + von] = an;
    // Nach dem Keeperday getauschte Spieler stehen beim neuen Team
    const wo = {}; for (const [t, x] of Object.entries(SL.kader)) x.flat().forEach(id => wo[id] = t); const ke = Object.fromEntries(l.map(t => [t, []])), rk = {}, weg = {};
    if (k) for (const [t, w] of Object.entries(k)) { w.k.forEach(id => ke[wo[id] || t]?.push(id)); if (w.r) { rk[t] = w.r; const p = rks().find(x => x.id === w.r && x.t === t)?.pick; if (p?.r) weg[p.r + (fest && p.l.length > 1 ? [...p.l].sort((a, b) => l.indexOf(b) - l.indexOf(a))[0] : p.l[0])] = w.r; } }
    return {fest: !!fest, l, besitz, ke, rk, weg, k, kd, draft};
  };
  X.draftVorschau = s => {
    const {fest, l, besitz, ke, rk, weg, k, kd, draft} = X.draftPlan(s);
    const kz = (id, c, r) => `<div class="dz d${esc(sp(id)[1])}" style="grid-column:${c + 1};${farbe(l[c])}"><b>${esc(sp(id)[0])}</b><span>${esc(sp(id)[1])}${NK(id)}<i>${r ? 'RKS' : 'K'}</i></span></div>`, reihen = Math.max(3, ...l.map(t => ke[t].length)), leer = (c, x) => `<div class="dz frei" style="grid-column:${c + 1}">${x}</div>`;
    const keeperZeilen = k ? Array.from({length: reihen}, (_, i) => l.map((t, c) => ke[t][i] ? kz(ke[t][i], c) : leer(c, '<span>Frei</span>')).join('')).join('') + (Object.keys(rk).length ? `<div class="dab"><span>Rookie Keeper Spot</span></div>${l.map((t, c) => rk[t] ? kz(rk[t], c, true) : leer(c, '')).join('')}` : '') : '';
    const runden = Array.from({length: 15}, (_, i) => i + 1).map(r => l.map((t, c) => { const an = besitz[r + t] || t, x = weg[r + t]; return `<div class="dz frei${an !== t ? ' neu' : ''}${x ? ' weg' : ''}" style="grid-column:${c + 1};${farbe(an)}" ${x ? `title="Gestrichen für ${esc(sp(x)[0])} (RKS)"` : ''}><em>${r}${fest ? '.' + String(c + 1).padStart(2, '0') : ''}</em>${x ? '<span>RKS</span>' : an !== t ? `<small>${logo(an, 22)}${esc(an)}</small>` : ''}</div>`; }).join('')).join('');
    return `<div class="kopf dkopf"><h2>Draftboard ${s}</h2><a class="knopf" href="#keeperday">Zum Keeperday</a></div><p>${k ? 'Die Keeper sind eingetragen, gestrichene Picks für den RKS auch.' : `Die Keeper erscheinen hier nach dem Keeperday${kd ? ` am ${wann(kd, true)}` : ''}.`} Getauschte Picks zeigen schon das neue Team.${draft ? ` Der Draft beginnt am ${wann(draft, true)}.` : ''}</p><p class="leise">${fest ? 'Die Reihenfolge ergibt sich aus Draftoff und Playoffs der letzten Saison.' : 'Die Reihenfolge der Teams steht erst nach dem Brezel Bowl fest. Bis dahin sind sie alphabetisch sortiert.'}</p>
    <div class="scroll dscroll" tabindex="0" role="region" aria-label="Draftboard ${s}"><div class="dboard" style="--n:${l.length}">${l.map(t => `<div class="dk" style="${farbe(t)}">${logo(t, 60)}<b>${esc(t)}</b></div>`).join('')}${k ? `<div class="dab"><span>Keeper</span></div>${keeperZeilen}` : ''}<div class="dab"><span>Draft</span></div>${runden}</div></div>`;
  };
  // Termine und Regeln nachladen. Formulare bleiben dabei unberuehrt.
  X.start = () => { const a = document.getElementById('konto'); if (a) a.hidden = !C.bereit; C.lade().finally(() => { geladen = true; zeigeWer(); }).then(() => { if (!main().querySelector('form')) zeige(true); else if (C.wer && location.hash.startsWith('#anmelden')) zeige(true); else if (location.hash.match(/^#(verwaltung|coach)/)) zeige(true); }).catch(e => console.warn('Termine:', e)); };
  X.phase = phase; X.show = show; X.zeit = {phase, nflDo, berlin, uhrHTML}; X.rksListe = rks;  // fuer das Trade-Center (trade.js)
  return X;
};
