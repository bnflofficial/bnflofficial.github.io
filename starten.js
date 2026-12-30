'use strict';
// "Who should I start?": vergleicht zwei bis vier beliebige Spieler fuer die kommende Week, dazu eine Rangliste aller Spieler. In v1 und v2 gleich, nur lesend.
// Erwartung in BNFL-Punkten = 50 % Projection (Sleeper), 25 % Rang der ESPN-Experten, 25 % Form mal Matchup.
// Gewichte und Prozentangabe (KF) sind an den Weeks 6 und 9 bis 16 der Saison 2026 geeicht: Bei RB, WR und TE stimmten 65 von 100 Vergleichen, bei Kickern nur rund 50
window.STARTEN = ({S, esc, url, logo, farbe, posi, sp, spielerBild, profil, zahl, jetzt, zeige}) => {
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], FLEX = ['RB', 'WR', 'TE'], GEW = {P: .5, E: .25, F: .25}, KF = {QB: .07, RB: .14, WR: .14, TE: .14, K: .03, DEF: .1, DL: .15}, ENDE = 17, MAX = 4;
  const api = 'https://api.sleeper.com', Q = POS.map(p => `&position[]=${p}`).join(''), hole = (u, o) => fetch(u, o).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const hier = () => /^#starten(-|$)/.test(location.hash), ich = () => window.Cloud?.wer?.team || '', klemme = (x, a, b) => Math.max(a, Math.min(b, x));
  const V = {pos: 'FLEX', stat: 'alle', q: '', mehr: 30}, D = {z: 0, w: 0, l: [], P: {}};
  const projW = () => { const w = NF.stand.w, l = NF.liste(w); return w < ENDE && l.length && l.filter(g => g.st === 'post').length > l.length / 2 ? w + 1 : w; };
  const kz = k => ({WSH: 'WAS', JAC: 'JAX', LA: 'LAR'})[k] || k, glatt = s => String(s).toLowerCase().normalize('NFD').replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '').replace(/[^a-z]/g, '');

  // ---------- Quellen
  // Rang der ESPN-Experten je Position. Die Antwort ist gross, gemerkt wird nur das Noetige fuer zwei Stunden
  const EP = {1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K', 16: 'DEF'}, MERK = 'bnfl-experten';
  async function experten(w) {
    try { const x = JSON.parse(localStorage.getItem(MERK)); if (x?.j === jetzt && x.w === w && Date.now() - x.z < 72e5) return x.l; } catch {}
    const f = {players: {filterSlotIds: {value: [0, 2, 4, 6, 16, 17]}, limit: 420, offset: 0, sortPercOwned: {sortPriority: 1, sortAsc: false}, filterRanksForScoringPeriodIds: {value: [w]}, filterRanksForRankTypes: {value: ['PPR']}, filterStatsForTopScoringPeriodIds: {value: 1, additionalValue: [`11${jetzt}${w}`]}}};
    const j = await hole(`https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${jetzt}/segments/0/leaguedefaults/3?scoringPeriodId=${w}&view=kona_player_info`, {headers: {'x-fantasy-filter': JSON.stringify(f)}}), l = {};
    for (const {player: p} of j.players || []) { const pos = EP[p.defaultPositionId]; if (!pos) continue; const r = (p.rankings?.[w] || []).filter(x => x.rankSourceId && x.rank).map(x => x.rank); l[`${pos}|${glatt(pos === 'DEF' ? p.fullName.replace(' D/ST', '') : p.fullName)}`] = [r.length ? Math.round(r.reduce((a, b) => a + b) / r.length * 10) / 10 : 0, r.length ? Math.min(...r) : 0, r.length ? Math.max(...r) : 0, r.length, Math.round(p.ownership?.percentStarted || 0)]; }
    if (Object.values(l).some(x => x[3])) try { localStorage.setItem(MERK, JSON.stringify({j: jetzt, w, z: Date.now(), l})); } catch {} return l;
  }
  // Wettquoten: So viele Punkte trauen die Buchmacher jedem NFL-Team zu
  async function quoten(w) {
    const j = await hole(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${jetzt}&seasontype=2&week=${w}`), o = {};
    for (const e of j.events || []) { const c = e.competitions[0], q = c.odds?.find(Boolean), g = +q?.overUnder; if (!g) continue; const m = /^([A-Z]+) (-?[\d.]+)$/.exec(q.details || ''), vor = m ? Math.abs(m[2]) : 0; for (const t of c.competitors) { const k = kz(t.team.abbreviation); o[k] = m && kz(m[1]) === k ? (g + vor) / 2 : (g - vor) / 2; } }
    return o;
  }
  const posVon = p => [...(p.fantasy_positions || []), p.position].find(q => POS.includes(q));
  function lade() {
    if (!NF.stand) { NF.bereit().then(() => { if (hier()) zeige(true); }, () => { D.fehler = true; }); return; }
    if (NF.stand.jahr !== jetzt || NF.stand.w > ENDE || D.p) return; const w = projW(); if (D.w === w && Date.now() - D.z < 9e5) return;
    const wochen = [1, 2, 3, 4, 5].map(i => w - i).filter(x => x > 0), still = p => p.catch(() => null);
    D.p = Promise.all([hole(`${api}/projections/nfl/${jetzt}/${w}?season_type=regular${Q}`), hole(`${api}/stats/nfl/${jetzt}?season_type=regular${Q}`), Promise.all(wochen.map(v => still(hole(`${api}/stats/nfl/${jetzt}/${v}?season_type=regular${Q}`)))), still(experten(w)), still(quoten(w)), still(NF.lade(w)), still(MARKT.d && MARKT.planDa() ? Promise.resolve() : MARKT.lauf())]).then(([pr, st, wo, ex, qu]) => { rechne(w, pr, st, wochen, wo, ex, qu); D.fehler = false; D.w = w; D.z = Date.now(); }, () => { D.fehler = !D.l.length; D.w = w; D.z = Date.now() - 87e4; }).then(() => { D.p = null; if (hier()) zeige(true); });
  }

  // ---------- Rechnung
  function rechne(w, pr, st, wochen, wo, ex, qu) {
    const m = {}, erl = {}, neu = (y, p, pos) => m[y.player_id] ??= {id: y.player_id, pos, n: `${p.first_name || ''} ${p.last_name || ''}`.trim(), k: kz(pos === 'DEF' ? y.player_id : p.team || ''), P: 0, pkt: 0, gp: 0, h: []};
    for (const y of pr) { const p = y.player, pos = p && posVon(p); if (!pos) continue; const x = neu(y, p, pos); x.P = FAN.rechne(y.stats || {}); x.v = p.injury_status || ''; SP(x, p); }
    for (const y of st) { const p = y.player, pos = p && posVon(p); if (!pos) continue; if (pos === 'DEF' && y.stats?.gp) erl[kz(y.player_id)] = y.stats; const x = m[y.player_id] || y.stats?.gp && neu(y, p, pos); if (x) { x.pkt = FAN.rechne(y.stats || {}); x.gp = y.stats?.gp || 0; SP(x, p); } }
    wo.forEach((l, i) => { for (const y of l || []) if (y.stats?.gp && m[y.player_id]) m[y.player_id].h.push([wochen[i], FAN.rechne(y.stats)]); });
    // Was jede Defense der Position zulaesst: Verhaeltnis zum Schnitt der NFL und Platz (1 = laesst am meisten zu)
    const MU = {}; for (const p of ['QB', ...FLEX, 'K', 'DEF']) { const l = Object.entries(erl).map(([k, s]) => [k, (s[`fan_pts_allow_${p.toLowerCase()}`] || 0) / s.gp]).sort((a, b) => b[1] - a[1]), av = l.reduce((a, b) => a + b[1], 0) / (l.length || 1); MU[p] = Object.fromEntries(l.map(([k, v], i) => [k, {v, f: av ? v / av : 1, r: i + 1, n: l.length}])); }
    D.ex = !!ex && Object.values(ex).some(x => x[3]); const l = Object.values(m).filter(x => (x.P || x.pkt) && x.k);
    const kurve = {}; for (const p of POS) kurve[p] = l.filter(x => x.pos === p && x.P > 0).map(x => x.P).sort((a, b) => b - a);
    for (const x of l) {
      const g = x.k && NF.inWoche(w, x.k), geg = g && (g.h.k === x.k ? g.a.k : g.h.k), e = ex?.[`${x.pos}|${glatt(x.pos === 'DEF' ? x.n.split(' ').pop() : x.n)}`];
      x.g = g || null; x.geg = geg ? `${g.h.k === x.k ? 'vs' : '@'} ${geg}` : ''; x.frei = !g && NF.geladen(w); x.mu = MU[x.pos]?.[geg] || null; x.q = qu?.[x.k] || 0; x.e = e?.[3] ? {r: e[0], a: e[1], b: e[2], n: e[3]} : null; x.start = e ? e[4] : null;
      x.S = x.gp ? x.pkt / x.gp : null; x.h.sort((a, b) => b[0] - a[0]); const h = x.h.slice(0, 4); x.L = h.length ? h.reduce((a, b) => a + b[1], 0) / h.length : null;
      // Expertenrang als Punkte: so viel, wie die Projection dem Spieler auf diesem Rang der Position gibt
      const c = kurve[x.pos], r = x.e && c.length ? Math.min(c.length - 1, x.e.r - 1) : null, E = r === null ? x.P : c[Math.floor(r)] + ((c[Math.ceil(r)] ?? c[Math.floor(r)]) - c[Math.floor(r)]) * (r % 1), F = x.S === null ? null : (x.L === null ? x.S : .4 * x.L + .6 * x.S) * (1 + .5 * (klemme(x.mu?.f ?? 1, .6, 1.4) - 1));
      x.aus = x.frei ? 'Spielfrei' : {Out: 'Fällt aus', DNR: 'Fällt aus', COV: 'Fällt aus', NA: 'Nicht verfügbar', IR: 'IR', PUP: 'IR', Sus: 'Gesperrt'}[x.v] || (x.P <= 0 ? 'Kein Einsatz erwartet' : '');
      x.X = x.aus ? 0 : Math.max(0, GEW.P * x.P + GEW.E * E + GEW.F * (F ?? x.P)) * (x.v === 'Doubtful' ? .35 : 1);
    }
    for (const p of POS) l.filter(x => x.pos === p).sort((a, b) => b.X - a.X).forEach((x, i) => { x.r = i + 1; }); D.l = l.sort((a, b) => b.X - a.X); D.P = Object.fromEntries(l.map(x => [x.id, x]));
  }
  const SP = (x, p) => { window.SLEEPER.spieler[x.id] ??= [x.n, x.pos === 'DEF' ? 'DEF' : p.position, x.k]; };
  // Anteil, mit dem jeder der Verglichenen der Beste ist: bei zwei Spielern genau die gemessene Trefferquote
  function anteile(l) { const k = Math.min(...l.map(x => KF[x.pos])), da = l.filter(x => !x.aus), e = l.map(x => x.aus && da.length ? 0 : Math.exp(k * x.X)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }

  // ---------- Vergleich
  const ids = () => location.hash.replace(/^#starten-?/, '').split('-').filter(i => i && D.P[i]).slice(0, MAX), setz = l => { history.replaceState(history.state, '', '#starten' + (l.length ? '-' + l.join('-') : '')); zeige(true); };
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, PLUS = svg('<path d="M12 5v14M5 12h14"/>'), HAKEN = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), ZU = svg('<path d="m7 7 10 10M17 7 7 17"/>');
  const nach = x => x.pos === 'DEF' ? x.n.split(' ').pop() : x.n.replace(/^\S+\s+/, ''), kurz = x => x.pos === 'DEF' ? x.n : x.n.replace(/^(\S)\S*\s+/, '$1. '), t = x => MARKT.d ? MARKT.teamVon(x.id) || '' : '';
  const VK = {Questionable: ['Q', 'q'], Doubtful: ['D', 'q'], Out: ['OUT', 'o'], IR: ['IR', 'o'], PUP: ['PUP', 'o'], Sus: ['SUS', 'o'], DNR: ['OUT', 'o'], NA: ['NA', 'o'], COV: ['OUT', 'o']}, verl = x => VK[x.v] ? `<i class="st-v ${VK[x.v][1]}">${VK[x.v][0]}</i>` : '';
  const lage = x => !x.g || x.g.st === 'pre' ? '' : x.g.st === 'post' ? 'Gespielt' : 'Spielt gerade', muW = x => x.mu ? x.mu.r <= 10 ? ['Leicht', 'gut'] : x.mu.r > x.mu.n - 10 ? ['Schwer', 'schl'] : ['Mittel', ''] : ['–', ''];
  function gruende(a, b) {
    const g = [], n = esc(nach(a)), f = x => zahl(x, 1);
    if (a.e && b.e && a.pos === b.pos && b.e.r - a.e.r >= 1) g.push([(b.e.r - a.e.r) / 4, `Die Experten sehen ${n} auf ${a.pos} ${f(a.e.r)}, ${esc(nach(b))} auf ${b.pos} ${f(b.e.r)}`]);
    if (a.P - b.P >= .8) g.push([(a.P - b.P) / 2, `Projection ${f(a.P - b.P)} Punkte höher`]);
    if (a.L !== null && a.L - (b.L ?? 0) >= 1.5) g.push([(a.L - (b.L ?? 0)) / 5, `Bessere Form: ${f(a.L)} Punkte im Schnitt der letzten ${Math.min(4, a.h.length)} Spiele`]);
    if (a.mu && b.mu && a.mu.f - b.mu.f >= .08) g.push([(a.mu.f - b.mu.f) * 4, `Besseres Matchup ${esc(a.geg)}, ${a.mu.r <= 10 ? `Platz ${a.mu.r} bei zugelassenen Punkten gegen ${a.pos}` : `${f(a.mu.v)} zugelassene Punkte gegen ${a.pos}`}`]);
    if (a.pos !== 'DEF' && b.pos !== 'DEF' && a.pos !== 'DL' && b.pos !== 'DL' && a.q - b.q >= 3) g.push([(a.q - b.q) / 6, `Die Buchmacher erwarten ${f(a.q)} Punkte für ${esc(a.k)}`]);
    return g.sort((x, y) => y[0] - x[0]).map(x => x[1]);
  }
  function urteil(l) {
    const q = anteile(l), o = l.map((x, i) => [x, q[i]]).sort((a, b) => b[1] - a[1] || b[0].X - a[0].X), [a, p] = o[0], b = o[1][0]; if (l.every(x => x.aus)) return '<div class="wsu"><p><b>Keiner von ihnen spielt</b></p></div>';
    const zwei = p / (p + o[1][1]), wort = b.aus ? 'Klarer Start' : zwei < .55 ? 'Fast ein Münzwurf' : zwei < .65 ? 'Leichte Tendenz' : zwei < .78 ? 'Klare Tendenz' : 'Klarer Start', fuer = b.aus ? [`${esc(nach(b))}: ${b.aus}`] : gruende(a, b).slice(0, 3), gegen = b.aus ? [] : gruende(b, a).slice(0, 2);
    if (a.v === 'Questionable') gegen.unshift(`${esc(nach(a))} ist fraglich, vor dem Anstoß noch einmal prüfen`); if (a.v === 'Doubtful') gegen.unshift(`Einsatz von ${esc(nach(a))} ist sehr fraglich`); if (a.e && a.e.b - a.e.a >= 15) gegen.push(`Die Experten sind sich uneinig: ${a.pos} ${a.e.a} bis ${a.e.b}`);
    return `<div class="wsu" style="${farbe(t(a))}"><p class="wsw"><small>${wort}</small><b>Start ${esc(kurz(a))}</b></p>${fuer.length || gegen.length ? `<ul>${fuer.map(x => `<li class="p">${x}</li>`).join('')}${gegen.slice(0, 2).map(x => `<li class="m">${x}</li>`).join('')}</ul>` : ''}</div>`;
  }
  function vergleich(l) {
    const q = l.length > 1 ? anteile(l) : [], vorn = q.indexOf(Math.max(...q)), voll = l.length, sp4 = [...l, ...(l.length < 2 ? Array(2 - l.length).fill(null) : l.length < MAX ? [null] : [])];
    const kopf = sp4.map((x, i) => x ? `<div class="wsk${i === vorn ? ' an' : ''}" style="${farbe(t(x))}">${t(x) ? logo(t(x), 90) : ''}<button type="button" class="wsz" data-wsx="${esc(x.id)}" aria-label="${esc(x.n)} entfernen">${ZU}</button>${spielerBild(x.id, x.pos, t(x))}<b${profil(x.id)}>${esc(kurz(x))}${verl(x)}</b><small>${posi(x.pos)}${NFLT(x.k)} ${esc(x.geg || x.aus)}</small>${voll > 1 ? `<strong>${Math.round(q[i] * 100)} %</strong><i class="wsb"><i style="width:${Math.round(q[i] * 100)}%"></i></i>` : ''}</div>` : `<button type="button" class="wsk leer" data-wsn>${PLUS}<span>Spieler</span></button>`).join('');
    // je Zeile: Name, Anzeige, Vergleichswert (hoeher ist besser), Zusatz
    const Z = [['Erwartung', x => x.aus ? '0' : zahl(x.X, 1), x => x.X, x => x.aus || `${x.pos} ${x.r} der Week`],
      ['Experten', x => x.e ? `${x.pos} ${zahl(x.e.r, 1)}` : '–', x => x.e ? -x.e.r : null, x => x.e ? `${x.e.a === x.e.b ? `alle ${x.e.n} einig` : `${x.e.a} bis ${x.e.b}, ${x.e.n} Experten`}` : x.pos === 'DL' ? 'nicht bewertet' : D.ex ? 'ohne Rang' : 'kommen noch', 1],
      ['Projection', x => zahl(x.P, 1), x => x.P, () => 'Punkte BNFL'],
      ['Form', x => x.L === null ? '–' : zahl(x.L, 1), x => x.L, x => x.h.length ? `<span class="wsf" title="Letzte Spiele, links das älteste">${x.h.slice(0, 5).reverse().map(([w, p]) => `<i${profilW(x, w)}><b>${zahl(p, 0)}</b></i>`).join('')}</span>` : 'keine Spiele'],
      ['Saison', x => x.S === null ? '–' : zahl(x.S, 1), x => x.S, x => `Schnitt, ${x.gp} ${x.gp === 1 ? 'Spiel' : 'Spiele'}`],
      ['Matchup', x => `<span class="${muW(x)[1]}">${muW(x)[0]}</span>`, x => x.mu ? x.mu.f : null, x => x.mu ? `${esc(x.geg)}, lässt ${zahl(x.mu.v, 1)} zu (Platz ${x.mu.r})` : esc(x.geg) || '–'],
      ['NFL-Team', x => x.q ? zahl(x.q, 1) : '–', x => x.pos === 'DEF' || x.pos === 'DL' ? null : x.q || null, x => x.q ? 'Punkte laut Quoten' : 'keine Quote'],
      ['Gestartet', x => x.start === null ? '–' : `${x.start} %`, x => x.start, () => 'in ESPN-Ligen'],
      ['Anstoß', x => x.g ? lage(x) || esc(NF.wann(x.g)) : '–', () => null, x => esc(x.geg) || x.aus]];
    const gl = new Set(l.map(x => x.pos)).size < 2;
    return `<div class="ws${sp4.length > 3 ? ' eng' : ''}" style="--n:${sp4.length}"><div class="wsr k">${kopf}</div>${l.length > 1 ? urteil(l) : ''}${l.length ? Z.map(([n, z, v, u, nurGl]) => { const w = l.map(v), hi = l.length > 1 && (!nurGl || gl) && w.filter(y => y !== null).length > 1 && new Set(w).size > 1 ? Math.max(...w.filter(y => y !== null)) : NaN; return `<h3>${n}</h3><div class="wsr">${sp4.map((x, i) => x ? `<div class="wsd${w[i] === hi ? ' top' : ''}${n === 'Anstoß' ? ' txt' : ''}"><b>${z(x)}</b><small>${u(x)}</small></div>` : '<div class="wsd"></div>').join('')}</div>`; }).join('') : ''}</div>`;
  }
  const profilW = (x, w) => ` title="Week ${w}"`;

  // ---------- Eigenes Team: beste Aufstellung und die Entscheidungen, die am knappsten sind
  function knapp() {
    const team = ich(), n = team && MARKT.d && MARKT.nr(team); if (!n) return ''; const ir = MARKT.d.ir?.[n] || [], l = (MARKT.d.kader[n] || []).filter(i => !ir.includes(i)).map(i => D.P[i]).filter(x => x && !lage(x)).sort((a, b) => b.X - a.X), frei = [...l], start = {}, darf = (p, x) => p === 'FLEX' ? FLEX.includes(x.pos) : p === 'SFLEX' ? /^(QB|RB|WR|TE)$/.test(x.pos) : x.pos === p;
    for (const p of [...FAN.PLATZ].sort((a, b) => /FLEX/.test(a) - /FLEX/.test(b))) { const i = frei.findIndex(x => darf(p, x)); if (i >= 0) (start[p] ??= []).push(frei.splice(i, 1)[0]); }
    const paare = []; for (const p in start) { const a = start[p].at(-1), b = frei.find(x => darf(p, x) && !x.aus); if (a && b && !a.aus && !paare.some(q => q[1] === a || q[2] === b && q[0] !== 'FLEX')) paare.push([p, a, b, anteile([a, b])[0]]); }
    const k = paare.filter(x => x[0] !== 'K').sort((a, b) => a[3] - b[3]).slice(0, 3); return k.length ? `<div class="wse"><h2>Deine knappsten Entscheidungen</h2><div>${k.map(([p, a, b, q]) => `<button type="button" data-wsp="${esc(a.id)}-${esc(b.id)}">${posi(p)}<span><b>${esc(kurz(a))}</b><b>${esc(kurz(b))}</b></span><span class="r"><i>${Math.round(q * 100)} %</i><i>${Math.round(100 - Math.round(q * 100))} %</i></span></button>`).join('')}</div></div>` : '';
  }

  // ---------- Rangliste aller Spieler der Week, zugleich die Auswahl
  function liste() {
    const q = V.q.trim().toLowerCase(), team = ich(), an = ids(), l = D.l.filter(x => q ? x.n.toLowerCase().includes(q) || x.k.toLowerCase() === q : (V.pos === 'FLEX' ? FLEX.includes(x.pos) : x.pos === V.pos) && (V.stat === 'alle' || (V.stat === 'mein' ? t(x) === team && team : !t(x))));
    if (!l.length) return '<p class="leise">Dazu gibt es keinen Spieler.</p>'; let nr = 0;
    return `<ul class="pl wsl">${l.slice(0, V.mehr).map(x => { const m = an.includes(x.id), h = t(x); nr++; return `<li class="${h ? 'ver' : 'fr'}" ${h ? `style="${farbe(h)}"` : ''}><button type="button" class="pz ${m ? 'mein' : 'sofort'}" data-wsa="${esc(x.id)}" aria-pressed="${m}" title="${m ? 'Aus dem Vergleich nehmen' : 'Vergleichen'}" aria-label="${esc(x.n)} ${m ? 'aus dem Vergleich nehmen' : 'vergleichen'}">${m ? HAKEN : PLUS}</button>${spielerBild(x.id, x.pos, h)}<div class="wn"><b${profil(x.id)}>${q ? '' : `<em>${nr}</em>`}${esc(kurz(x))}${verl(x)}</b><small>${posi(x.pos)}${NFLT(x.k)} <span class="${muW(x)[1]}">${esc(x.geg || x.aus)}</span>${lage(x) ? `<i>${lage(x)}</i>` : ''}</small></div>${h ? `<a class="plt" href="${url('team', h)}" title="${esc(h)}" aria-label="Bei ${esc(h)}">${logo(h, 60)}</a>` : '<span></span>'}<span class="plw breit"><b>${zahl(x.P, 1)}</b><small>Proj</small></span><span class="plw breit"><b>${x.L === null ? '–' : zahl(x.L, 1)}</b><small>Form</small></span><span class="plw"><b>${x.e ? zahl(x.e.r, 0) : '–'}</b><small>Experten</small></span><span class="plw an rk"><b>${zahl(x.X, 1)}</b><small>Erwartung</small></span></li>`; }).join('')}</ul>${l.length > V.mehr ? `<p class="wahl"><button type="button" class="knopf" data-wsm>Mehr zeigen (${l.length - V.mehr})</button></p>` : ''}`;
  }
  const reihe = (k, l) => `<div class="wahl plf" role="group" aria-label="${k === 'pos' ? 'Position' : 'Verfügbarkeit'}">${l.map(([v, n]) => `<button type="button" data-wsc="${k}|${v}" aria-pressed="${V[k] === v}">${n}</button>`).join('')}</div>`;
  S.starten = () => {
    const kopf = x => `<div class="wko"><h1>Who should I start?</h1>${x}</div>`, huelle = x => `<section class="band wsn">${x}</section>`; lade();
    if (NF.stand && (NF.stand.jahr !== jetzt || NF.stand.w > ENDE)) return huelle(kopf('<p>Die Saison ist vorbei. Zum Kickoff der nächsten Saison ist die Hilfe wieder da.</p>'));
    if (!D.l.length) return huelle(kopf(`<p aria-live="polite">${D.fehler ? 'Die Daten sind gerade nicht erreichbar. Versuche es in einer Minute noch einmal.' : 'Projections, Experten und Matchups werden geladen …'}</p>`));
    const l = ids().map(i => D.P[i]);
    return huelle(`${kopf(`<p>Week ${D.w}. Wähle zwei bis vier Spieler, egal aus welchem Team.${D.ex ? '' : ' Die Ränge der Experten für diese Week fehlen noch, bis dahin zählt die Projection mehr.'}</p>`)}${l.length ? vergleich(l) : knapp() || vergleich(l)}${l.length ? '<p class="wahl wsq"><button type="button" class="knopf" data-wsl>Neuer Vergleich</button></p>' : ''}
      <div class="wsuche"><input type="search" data-wsq placeholder="Alle Spieler suchen" aria-label="Spieler für den Vergleich suchen" value="${esc(V.q)}"></div>${reihe('pos', [['FLEX', 'Flex'], ...POS.map(p => [p, p])])}${reihe('stat', [['alle', 'Alle'], ['frei', 'Frei'], ...(ich() ? [['mein', 'Mein Team']] : [])])}<div data-wsi>${liste()}</div>
      <details class="wsh"><summary>So entsteht die Empfehlung</summary><p>Die Erwartung in BNFL-Punkten besteht zur Hälfte aus der Projection, zu einem Viertel aus dem Rang der ESPN-Experten und zu einem Viertel aus der Form (letzte vier Spiele und Saisonschnitt), angepasst an das Matchup. Quoten und Startanteil dienen nur zur Info.</p><p>Nachgerechnet an neun Weeks der Saison 2026: Bei RB, WR und TE lag die Erwartung in 65 von 100 Vergleichen richtig, bei Kickern nur in der Hälfte. Die Prozente zeigen, wie oft ein solcher Vorsprung gehalten hat. Eine Stütze, keine Garantie.</p></details>`);
  };

  // ---------- Bedienung
  document.addEventListener('input', e => { if (!e.target.matches?.('[data-wsq]')) return; V.q = e.target.value; V.mehr = 30; document.querySelector('[data-wsi]').innerHTML = liste(); });
  const hoch = () => document.querySelector('.wsn')?.scrollIntoView({block: 'start', behavior: 'smooth'});
  document.addEventListener('click', e => {
    const z = s => e.target.closest?.(s); let b;
    // Aus dem Spielerprofil: auf dieser Seite kommt der Spieler dazu, sonst beginnt ein neuer Vergleich
    if (b = z('[data-wsd]')) { const i = b.dataset.wsd, l = hier() ? location.hash.replace(/^#starten-?/, '').split('-').filter(Boolean) : []; b.closest('dialog')?.close(); if (l.includes(i)) return; const n = [...l, i].slice(-MAX); hier() ? setz(n) : location.hash = `#starten-${n.join('-')}`; return; }
    if (!hier()) return;
    if (b = z('[data-wsa]')) {
      const i = b.dataset.wsa, alt = ids(), weg = alt.includes(i); if (!weg && alt.length >= MAX) alt.pop(); const n = weg ? alt.filter(x => x !== i) : [...alt, i], y = b.getBoundingClientRect().top; if (V.q && !weg) { V.q = ''; V.mehr = 30; } setz(n);
      if (n.length > 1 && !weg) return hoch(); const c = document.querySelector(`[data-wsa="${CSS.escape(i)}"]`); if (c) scrollBy(0, c.getBoundingClientRect().top - y); return;
    }
    if (b = z('[data-wsx]')) return setz(ids().filter(x => x !== b.dataset.wsx)); if (b = z('[data-wsp]')) { setz(b.dataset.wsp.split('-')); return hoch(); } if (z('[data-wsl]')) { setz([]); return hoch(); }
    if (z('[data-wsn]')) { const f = document.querySelector('[data-wsq]'); f.scrollIntoView({block: 'center'}); f.focus({preventScroll: true}); return; }
    if (z('[data-wsm]')) { V.mehr += 60; document.querySelector('[data-wsi]').innerHTML = liste(); return; }
    if (b = z('[data-wsc]')) { const [k, v] = b.dataset.wsc.split('|'); V[k] = v; V.mehr = 30; if (V.q) { V.q = ''; document.querySelector('[data-wsq]').value = ''; } b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); document.querySelector('[data-wsi]').innerHTML = liste(); }
  });
  addEventListener('bnfl-markt', () => { if (hier() && D.l.length && !document.activeElement?.matches?.('[data-wsq]')) zeige(true); });
  setInterval(() => { if (hier() && !document.hidden) lade(); }, 6e4);
  return {D, anteile, lade};
};
