'use strict';
// NFL-Spielplan mit Ergebnissen und Anstosszeiten in deutscher Zeit, dazu welcher Spieler der BNFL wann spielt.
// Quelle: ESPN (oeffentlich, ohne Schluessel), Kader aus sleeper.js. Woche 1 bis 18 = Regular Season, 19 bis 22 = Playoffs
// Die BNFL spielt bis Week 17 (ENDE). Danach zeigt die Seite nur noch NFL, ohne Spieler und Teams der BNFL
window.NFLPLAN = ({matches, pktKlick, profil, LIVE, zahl, S, SL, NFLF, jetzt, esc, url, logo, farbe, sp, posi, spielerBild, uniq, bowl, zeige}) => {
  const ENDE = 17;
  const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard', RUNDE = {19: 'Wild Card', 20: 'Divisional', 21: 'Conference Finals', 22: 'Super Bowl'}, lager = {}, offen = new Set();
  const zeit = o => { const f = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', ...o}); return d => f.format(d); }, uhr = zeit({hour: '2-digit', minute: '2-digit'}), tagK = zeit({weekday: 'short'}), tagL = zeit({weekday: 'long', day: 'numeric', month: 'long'}), datum = zeit({day: 'numeric', month: 'numeric'});
  const kz = k => ({WSH: 'WAS', JAC: 'JAX', LA: 'LAR'})[k] || k;
  let stand = null, erst = null;  // stand: {jahr, w} laut ESPN, w = laufende Woche
  // Letzter Spielzug: steht hier 10 bis 30 Sekunden frueher als im Spielbericht
  const zug = c => { const z = c.situation?.lastPlay; return z && {id: String(z.id), text: z.text || '', art: z.type?.text || '', y: z.statYardage || 0, team: kz(c.competitors.find(x => x.team.id === z.team?.id)?.team.abbreviation || '')}; };
  // Wo der Ball liegt: ball = Team in Ballbesitz, weit = Yards bis zur gegnerischen Endzone
  const feld = c => { const z = c.situation, t = c.competitors.find(x => x.team.id === z?.possession); if (!z || !t) return null; const ball = kz(t.team.abbreviation), m = /^([A-Z]+) (\d+)$/.exec(z.possessionText || ''); return {ball, down: z.down, distanz: z.distance, ort: m ? `${kz(m[1])} ${m[2]}` : z.possessionText || '', weit: m ? kz(m[1]) === ball ? 100 - m[2] : +m[2] : /^50$/.test(z.possessionText) ? 50 : null, rot: !!z.isRedZone}; };
  const liste = j => (j.events || []).map(e => {
    const c = e.competitions[0], s = e.status, t = x => { const y = c.competitors.find(z => z.homeAway === x); return {k: kz(y.team.abbreviation), n: y.team.shortDisplayName || y.team.displayName, p: +y.score || 0, b: y.records?.[0]?.summary || ''}; };
    return {id: e.id, d: new Date(e.date), fest: c.timeValid !== false, st: s.type.state, art: s.type.name, uhr: s.displayClock, q: s.period, a: t('away'), h: t('home'), zug: zug(c), feld: feld(c)};
  }).sort((x, y) => x.d - y.d);
  const hole = q => fetch(API + q, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
  // Laeuft ein Spiel, gilt der Stand 4,5 Sekunden, kurz vor dem Anpfiff 18 Sekunden, alles andere eine halbe Stunde
  const frisch = x => x && Date.now() - x.z < (x.fehler ? 2e4 : x.l.some(g => g.st === 'in') ? 4500 : x.l.some(g => g.st === 'pre' && g.d < Date.now()) ? 18e3 : 18e5);
  const bereit = () => stand ? Promise.resolve(stand) : erst ??= hole('').then(j => {
    const n = j.week?.number || 1, t = j.leagues?.[0]?.season?.type?.type ?? j.season?.type; stand = {jahr: j.leagues[0].season.year, w: t === 1 ? 1 : t === 2 ? n : t === 3 ? Math.min(22, 18 + n) : 22};
    return stand; }).catch(e => { setTimeout(() => erst = null, 2e4); throw e; });
  async function lade(w) {
    const x = lager[w]; if (frisch(x)) return x.l; if (x?.p) return x.p;
    const p = bereit().then(s => hole(`?dates=${s.jahr}&seasontype=${w > 18 ? 3 : 2}&week=${w > 18 ? w - 18 : w}`)).then(j => (lager[w] = {z: Date.now(), l: liste(j)}).l).catch(e => { lager[w] = {z: Date.now(), l: x?.l || [], fehler: true}; throw e; });
    lager[w] = {...(x || {z: 0, l: []}), p}; return p;
  }
  const team = id => { const [, p, v] = sp(id); return p === 'DEF' ? kz(id) : v ? kz(v) : ''; }, hat = (g, k) => g.a.k === k || g.h.k === k;
  const gegner = (g, k) => g.h.k === k ? `vs ${g.a.k}` : `@ ${g.h.k}`, wann = g => !g.fest ? `${tagK(g.d)} offen` : `${tagK(g.d)} ${uhr(g.d)}`;
  const status = g => /POSTPONED/.test(g.art) ? 'Verschoben' : /CANCEL/.test(g.art) ? 'Abgesagt' : g.st === 'in' ? /HALFTIME/.test(g.art) ? 'Halbzeit' : !g.q ? 'Läuft' : g.q > 4 ? `Overtime ${g.uhr}` : `${g.q}. Viertel ${g.uhr}` : g.st === 'post' ? /UNBEKANNT/.test(g.art) ? 'Ergebnis folgt' : g.q > 4 ? 'Endstand n. V.' : 'Endstand' : g.fest ? `${uhr(g.d)} Uhr` : 'Zeit offen';
  // Naechstes oder laufendes Spiel eines NFL-Teams aus dieser und der naechsten Woche. Erst nach vorschau() gefuellt
  const naechstes = k => { if (!stand || !k) return null; const g = [stand.w, stand.w + 1].filter(w => w <= ENDE).flatMap(w => lager[w]?.l || []).find(g => g.st !== 'post' && hat(g, kz(k))); return g && {g, live: g.st === 'in', zeit: g.st === 'in' ? 'Live' : g.d - Date.now() > 5184e5 ? `${datum(g.d)} ${g.fest ? uhr(g.d) : 'offen'}` : wann(g), gegen: gegner(g, kz(k)), d: +g.d, nk: g.h.k === kz(k) ? g.a.k : g.h.k, nf: nf(g.h.k === kz(k) ? g.a.k : g.h.k)[0], lang: g.st === 'in' ? 'Läuft gerade' : `${tagL(g.d)}, ${g.fest ? uhr(g.d) + ' Uhr' : 'Zeit noch offen'}`}; };
  let vs = null; const vorschau = () => vs ??= bereit().then(s => Promise.all([lade(s.w), s.w < 22 ? lade(s.w + 1).catch(() => []) : []])).catch(() => { setTimeout(() => vs = null, 6e4); throw 0; });
  const inWoche = (w, k) => lager[w]?.l.find(g => hat(g, kz(k)));

  // ---------- Seite
  const kader = SL?.kader || {}, TEAMS = Object.keys(kader).sort(), wo = {};
  const ordneZu = () => { for (const id in wo) delete wo[id]; for (const t of TEAMS) kader[t].forEach((l, i) => l.forEach(id => { if (id && id !== '0') wo[id] = {t, art: i}; })); }; ordneZu(); addEventListener('bnfl-markt', ordneZu);
  // BNFL-Teams mit einem Match in dieser Week, nur deren Spieler stehen im Spielplan. Steht noch keine Paarung fest: im Finale die Teams der Conference-Finals, sonst alle
  const mitMatch = w => { const l = (v, typ) => matches.filter(g => g.w === v && (!typ || g.typ === typ)).flatMap(g => [g.a, g.b]).filter(Boolean), da = [l(w), w === ENDE ? l(w - 1, 'PO') : []].find(x => x.length) || TEAMS; return new Set(da); };
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], rang = id => (POS.indexOf(sp(id)[1]) + 8) % 8 + (wo[id].art || 0) * 10;
  // Offizielle Teamlogos direkt von ESPN, Fassung fuer dunklen Grund
  const nflLogo = (k, n = '') => !NFLF[k] ? '' : `<img class="nfo" onerror="this.remove()" alt="${esc(n)}" loading="lazy" src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${{WAS: 'wsh'}[k] || k.toLowerCase()}.png&amp;w=300&amp;h=300&amp;transparent=true">`, nf = k => NFLF[k] || ['#26345f', '#8fa0d0'];
  // Punkte der laufenden BNFL-Woche: Starter aus der Spielerstatistik, Bank aus dem Matchup-Stand
  const punkteSp = (id, t) => { const v = LIVE.pp?.[id] ?? LIVE.m?.[t]?.pp?.[id]; return v == null ? '' : zahl(v); };
  for (const e of ['bnfl-live', 'bnfl-punkte']) addEventListener(e, () => document.querySelectorAll('[data-np]').forEach(x => { x.textContent = punkteSp(...x.dataset.np.split('|')); }));
  const zeileSp = (id, mitTeam, g) => { const [n, p] = sp(id), {t, art} = wo[id], k = team(id); const mitP = g && g.st !== 'pre' && lager[LIVE.w]?.l.includes(g); return `<li style="${farbe(t)}" class="${art ? 'bank' : ''}${mitP ? ' mp1' : ''}">${mitTeam ? logo(t, 90) : ''}${spielerBild(id, p, t)}<span${profil(id)}><b>${esc(n)}</b><small>${posi(p)} ${mitTeam ? esc(t) : `${NFLT(k)}${g ? ` ${gegner(g, k)}` : ''}`}</small></span>${mitP ? `<strong class="np${g.st === 'in' ? ' lv' : ''}" data-np="${esc(id)}|${esc(t)}"${pktKlick(id, jetzt, LIVE.w, t)}>${punkteSp(id, t)}</strong>` : ''}${art ? `<i class="bk1" title="${art === 2 ? 'Injured Reserve' : 'Bank'}">${art === 2 ? 'IR' : 'B'}</i>` : ''}</li>`; };
  function karte(g, w) {
    const vorbei = g.st === 'post', half = (x, o, r) => `<div class="nfh ${r}${vorbei && x.p < o.p ? ' v' : ''}" style="--nf:${nf(x.k)[0]};--n2:${nf(x.k)[1]}">${nflLogo(x.k)}<span><b>${esc(x.n === 'TBD' ? 'Offen' : x.n)}</b><small>${esc(x.b)}</small></span>${g.st === 'pre' ? '' : `<strong>${x.p}</strong>`}</div>`;
    const ok = mitMatch(w), l = w >= stand.w && w <= ENDE ? Object.keys(wo).filter(id => ok.has(wo[id].t) && hat(g, team(id))) : [], von = k => l.filter(id => team(id) === k).sort((a, b) => rang(a) - rang(b)), sp2 = x => { const y = von(x.k); return `<div><h4>${esc(x.n)}</h4>${y.length ? `<ul class="nfl">${y.map(id => zeileSp(id, true, g)).join('')}</ul>` : '<p class="leise">Kein Spieler aus der BNFL.</p>'}</div>`; };
    const an = g.st !== 'pre' && !!window.SP, auf = offen.has(g.id), wahl = an ? SP.reiter(g.id) : 'bnfl', bnfl = !!l.length; if (an) SP.merke(g);
    return `<article class="nfg ${g.st}"><div class="nfs">${half(g.a, g.h, 'l')}<em>${g.st === 'pre' && g.fest ? `<b>${uhr(g.d)}</b><small>Uhr</small>` : `${esc(status(g)).replace(/^(.+?) (\d+:\d+)$/, "$1|$2").split("|").map((x, i) => i ? `<b>${x}</b>` : `<small>${x}</small>`).join("")}`}</em>${half(g.h, g.a, 'r')}</div>${an && bnfl && g.st === 'in' ? `<div class="nfled" data-led2="${esc(g.id)}"></div>` : ''}${bnfl || an ? `<details data-nfg="${esc(g.id)}" ${auf ? 'open' : ''}><summary>${an ? `Boxscore und Stats${bnfl ? `, ${l.length} Spieler aus der BNFL` : ''}` : `${l.length} Spieler aus der BNFL`}</summary>${!auf ? '' : `${an ? SP.leiste(g.id, bnfl) : ''}${wahl === 'bnfl' && bnfl ? `<div class="nf2">${sp2(g.a)}${sp2(g.h)}</div><p class="leise nfbk"><i class="bk1">B</i> auf der Bank, <i class="bk1">IR</i> Injured Reserve</p>` : `<div class="nfbox" data-box="${esc(g.id)}">${SP.boxHTML(g.id)}</div>`}`}</details>` : ''}</article>`;
  }
  const tage = l => uniq(l.map(g => tagL(g.d))).map(t => [t, l.filter(g => tagL(g.d) === t)]);
  function meine(t, l) {
    const ids = Object.keys(wo).filter(id => wo[id].t === t).sort((a, b) => rang(a) - rang(b)), da = new Set(), slots = uniq(l.map(g => +g.d)).map(d => [d, l.filter(g => +g.d === d)]).sort((a, b) => a[1].every(g => g.st === 'post') - b[1].every(g => g.st === 'post'));
    const teile = slots.map(([d, gs]) => { const y = ids.filter(id => gs.some(g => hat(g, team(id)))); y.forEach(id => da.add(id)); const g = gs[0]; return y.length ? `<section class="nfz"><h3><b>${g.fest ? uhr(g.d) : 'Offen'}</b><span>${tagL(g.d)}<small>${gs.some(x => x.st === 'in') ? 'Läuft' : gs.every(x => x.st === 'post') ? 'Beendet' : `${y.length} Spieler`}</small></span></h3><ul class="nfl">${y.map(id => zeileSp(id, false, gs.find(g => hat(g, team(id))))).join('')}</ul></section>` : ''; }).join(''), frei = ids.filter(id => !da.has(id));
    return `<div class="nfk" style="${farbe(t)}">${logo(t, 420)}<h2>${esc(t)}</h2><p>${da.size} von ${ids.length} Spielern im Einsatz</p></div>${teile}${frei.length ? `<section class="nfz"><h3><b>Bye</b><span>Kein Spiel in dieser Woche<small>${frei.length} Spieler</small></span></h3><ul class="nfl">${frei.map(id => zeileSp(id)).join('')}</ul></section>` : ''}`;
  }
  const hier = () => /^#nfl(-|$)/.test(location.hash);
  S.nfl = (w, t, z) => {
    if (w === 'tabellen' || w === 'stats') return window.NLG?.seite(w, t, z) || '';  // liga.js
    const kopf = (window.NLG?.reiter('') || '') + '<section class="band b"><h1>NFL-Spielplan</h1><p>Alle Spiele und Ergebnisse, Anstoßzeiten in deutscher Zeit.</p></section>', neu = () => { if (hier()) zeige(true); };
    if (!stand) { bereit().then(neu, () => { const x = document.getElementById('nfwarten'); if (x) x.textContent = 'Der NFL-Spielplan ist gerade nicht erreichbar. Versuche es in einer Minute noch einmal.'; }); return kopf + '<section class="band"><p id="nfwarten" aria-live="polite">Der Spielplan wird geladen …</p></section>'; }
    w = +w >= 1 && +w <= 22 ? +w : stand.w; const mit = w >= stand.w && w <= ENDE, MT = TEAMS.filter(y => mitMatch(w).has(y)); t = MT.includes(t) && mit ? t : ''; if (!lager[ENDE]) lade(ENDE).then(neu, () => {}); const x = lager[w]; if (!frisch(x)) lade(w).then(neu, neu); const l = x?.l || [], ich = window.Cloud?.wer?.team;
    const wahl = `<nav class="wahl wochen" aria-label="Woche">${Array.from({length: 22}, (_, i) => i + 1).map(i => `<a href="${url('nfl', i, ...(t && i >= stand.w && i <= ENDE ? [t] : []))}" ${i === w ? 'aria-current="true"' : ''} class="${i === ENDE ? 'nfe' : i > ENDE ? 'nfo2' : ''}${i === stand.w ? ' wjetzt' : ''}">${RUNDE[i] || i}${i === stand.w ? '<small>Jetzt</small>' : ''}</a>${i === ENDE ? '<span class="nfs1">Ende BNFL-Saison</span>' : ''}`).join('')}</nav>`;
    const lz = lager[ENDE]?.l.at(-1), aus = lz ? lz.st === 'post' && stand.w >= ENDE : stand.w > ENDE, tag = lz ? tagL(lz.d) : '', bb = bowl(stand.jahr);
    const grenze = `<div class="nfgr${w > ENDE ? ' nur' : ''}"><img src="img/bowls3d/${stand.jahr}.webp" alt="" onerror="this.remove()"><div>${w > ENDE ? `<b>Ab hier nur noch NFL</b><p>Die BNFL-Saison ${aus ? 'ist seit' : 'endet mit'} Week ${ENDE} und dem ${bb}${aus ? ' vorbei' : ''}. Diese Spiele zählen nicht mehr für die BNFL.</p>` : `<b>BNFL-Saison bis Week ${ENDE}</b><p>${aus ? `Der ${bb} ist gespielt, die Saison ist vorbei.` : `Sie endet mit dem ${bb}${tag ? `, letztes Spiel am ${tag}` : ''}.`}</p>`}</div></div>`;
    const teams = mit && MT.length ? `<nav class="tkteams" aria-label="Spieler eines Teams zeigen"><a class="txt" href="${url('nfl', w)}" ${t ? '' : 'aria-current="page"'}>Spiele</a>${[...MT].sort((a, b) => (b === ich) - (a === ich)).map(y => `<a style="${farbe(y)}" href="${url('nfl', w, y)}" ${t === y ? 'aria-current="page"' : ''} aria-label="Spieler von ${esc(y)}" title="${esc(y)}">${logo(y, 90)}</a>`).join('')}</nav><p class="leise nft">Tippe auf ein Logo, um zu sehen, wann die Spieler dieses Teams spielen.</p>` : '';
    // Laufende und kommende Spiele zuerst, gespielte wandern nach unten. Ist alles gespielt, bleibt die Reihenfolge der Tage
    const vorn = l.filter(g => g.st === 'in'), offenS = l.filter(g => g.st === 'pre'), fertig = l.filter(g => g.st === 'post'), gruppe = l => tage(l).map(([d, gs]) => `<h3 class="nfd">${d}</h3><div class="nfgs">${gs.map(g => karte(g, w)).join('')}</div>`).join('');
    const inhalt = l.length ? t ? meine(t, l) : vorn.length + offenS.length ? `${vorn.length ? `<h3 class="nfd nfjetzt">Jetzt live</h3><div class="nfgs">${vorn.map(g => karte(g, w)).join('')}</div>` : ''}${gruppe(offenS)}${fertig.length ? `<h3 class="nfd nfaus">Gespielt</h3><div class="nfgs">${[...fertig].reverse().map(g => karte(g, w)).join('')}</div>` : ''}` : gruppe(l) : `<p aria-live="polite">${x?.fehler ? 'Diese Woche ist gerade nicht erreichbar.' : x?.z ? 'Diese Spiele stehen noch nicht fest.' : 'Die Spiele werden geladen …'}</p>`;
    const spielfrei = l.length && !t && w <= 18 ? Object.keys(NFLF).filter(k => !l.some(g => hat(g, k))) : [];
    return `<div class="nfp">${kopf}<section class="band"><h2>${RUNDE[w] || `Week ${w}`}${w === stand.w ? ' <span class="wakt">Aktuelle Week</span>' : ''}</h2>${wahl}${grenze}${teams}${inhalt}${spielfrei.length ? `<p class="nfb"><span>Bye Week</span>${spielfrei.map(k => nflLogo(k, k)).join('')}</p>` : ''}<p class="leise">Spielplan und Ergebnisse: ESPN. Bei laufenden Spielen aktualisiert sich die Seite jede Minute.</p></section></div>`;
  };
  document.addEventListener('toggle', e => { const id = e.target.dataset?.nfg; if (!id || e.target.open === offen.has(id)) return; e.target.open ? offen.add(id) : offen.delete(id); if (e.target.open) zeige(true); }, true);
  setInterval(() => { if (!hier() || document.hidden || !stand) return; const w = +location.hash.split('-')[1] || stand.w; if (lager[w] && !lager[w].p && !frisch(lager[w])) lade(w).then(() => hier() && zeige(true), () => {}); }, 15e3);
  return {nflLogo, geladen: w => !!lager[w]?.l?.length, liste: w => lager[w]?.l || [], kader: wo, mitMatch, spiel: id => { for (const x of Object.values(lager)) { const g = x.l?.find(g => g.id === id); if (g) return g; } }, lade, bereit, vorschau, naechstes, inWoche, wann, team, get stand() { return stand; }};
};
