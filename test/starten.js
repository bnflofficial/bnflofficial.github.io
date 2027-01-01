'use strict';
// "Who should I start?": vergleicht zwei bis vier beliebige Spieler fuer die kommende Week, dazu eine Rangliste aller Spieler. In v1 und v2 gleich, nur lesend.
// Erwartung in BNFL-Punkten = 50 % Projection (Sleeper), 25 % Rang der ESPN-Experten, 25 % Form mal Matchup.
// Gewichte und Prozentangabe (KF) sind an den Weeks 6 und 9 bis 16 der Saison 2026 geeicht: Bei RB, WR und TE stimmten 65 von 100 Vergleichen, bei Kickern nur rund 50
window.STARTEN = ({S, esc, url, logo, farbe, posi, sp, spielerBild, profil, zahl, jetzt, zeige}) => {
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], FLEX = ['RB', 'WR', 'TE'], GEW = {P: .5, E: .25, F: .25}, KF = {QB: .07, RB: .14, WR: .14, TE: .14, K: .03, DEF: .1, DL: .15}, ENDE = 17, MAX = 4;
  const api = 'https://api.sleeper.com', Q = POS.map(p => `&position[]=${p}`).join('');
  const hier = () => /^#starten(-|$)/.test(location.hash), ich = () => window.Cloud?.wer?.team || '', klemme = (x, a, b) => Math.max(a, Math.min(b, x));
  const V = {pos: 'FLEX', stat: 'alle', q: '', mehr: 30}, D = {z: 0, w: 0, l: [], P: {}};
  const projW = () => { const w = NF.stand.w, l = NF.liste(w); return w < ENDE && l.length && l.filter(g => g.st === 'post').length > l.length / 2 ? w + 1 : w; };
  const kz = k => ({WSH: 'WAS', JAC: 'JAX', LA: 'LAR'})[k] || k, glatt = s => String(s).toLowerCase().normalize('NFD').replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '').replace(/[^a-z]/g, '');

  // ---------- Quellen. Damit die Seite nie leer bleibt, gibt es vier Stufen:
  //  1. die Kopie auf diesem Geraet, sofort da   2. starthilfe.json auf unserer eigenen Website, von GitHub alle paar Stunden erneuert (.github/starthilfe.ps1)
  //  3. live von Sleeper und ESPN, jeder Abruf bis zu dreimal und bei Sleeper ueber zwei Adressen   4. fehlt live ein Teil, bleibt dieser Teil vom letzten Stand
  // Alle Stufen liefern denselben Aufbau K: {j, w, z, xz, hz, hw, sp: {id: [Name, Position, NFL-Team, Projection, Status, Punkte, Spiele, [[Week, Punkte], ...]]}, erl: {Team: [Spiele, QB, RB, WR, TE, K, DEF]}, ex: {Position|Name: [Schnitt, bester, schlechtester, Anzahl, Startanteil]}, qu: {Team: Punkte}, sl: [[Gast, Heim, Anstoss], ...]}
  const FACH = 'bnfl-start', KOPIE = '../starthilfe.json', ALT = 36e5, ERL = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'], EP = {1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K', 16: 'DEF'}, schlaf = ms => new Promise(r => setTimeout(r, ms)), still = p => Promise.resolve(p).catch(() => null), r2 = x => Math.round(x * 100) / 100;
  const einmal = (u, o, ms = 15e3) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, {...o, signal: c.signal}).then(r => { if (!r.ok) throw r.status; return r.json(); }).finally(() => clearTimeout(t)); };
  async function sicher(u, o) { let f; for (let i = 0; i < 3; i++) { if (i) await schlaf(i * 1200); try { return await einmal(i % 2 ? u.replace('//api.sleeper.com/', '//api.sleeper.app/') : u, o); } catch (e) { f = e; } } throw f; }
  // Rang auf Englisch: 1st, 2nd, 3rd, 4th, aber 11th bis 13th
  const rangEn = r => { const n = Math.round(r), e = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'; return `${n}<u>${e}</u>`; };
  // Rang der ESPN-Experten je Position. Die Antwort ist gross, behalten wird nur das Noetige
  async function experten(w) {
    const f = {players: {filterSlotIds: {value: [0, 2, 4, 6, 16, 17]}, limit: 420, offset: 0, sortPercOwned: {sortPriority: 1, sortAsc: false}, filterRanksForScoringPeriodIds: {value: [w]}, filterRanksForRankTypes: {value: ['PPR']}, filterStatsForTopScoringPeriodIds: {value: 1, additionalValue: [`11${jetzt}${w}`]}}};
    const j = await sicher(`https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${jetzt}/segments/0/leaguedefaults/3?scoringPeriodId=${w}&view=kona_player_info`, {headers: {'x-fantasy-filter': JSON.stringify(f)}}), l = {};
    for (const {player: p} of j.players || []) { const pos = EP[p.defaultPositionId]; if (!pos) continue; const r = (p.rankings?.[w] || []).filter(x => x.rankSourceId && x.rank).map(x => x.rank); l[`${pos}|${glatt(pos === 'DEF' ? p.fullName.replace(' D/ST', '') : p.fullName)}`] = [r.length ? Math.round(r.reduce((a, b) => a + b) / r.length * 10) / 10 : 0, r.length ? Math.min(...r) : 0, r.length ? Math.max(...r) : 0, r.length, Math.round(p.ownership?.percentStarted || 0)]; }
    return l;
  }
  // Wettquoten (so viele Punkte trauen die Buchmacher jedem NFL-Team zu) und Anstosszeiten
  async function quoten(w) {
    const j = await sicher(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${jetzt}&seasontype=2&week=${w}`), o = {}, sl = [];
    for (const e of j.events || []) { const c = e.competitions[0], wo = h => kz(c.competitors.find(t => t.homeAway === h).team.abbreviation); sl.push([wo('away'), wo('home'), +new Date(e.date)]); const q = c.odds?.find(Boolean), g = +q?.overUnder; if (!g) continue; const m = /^([A-Z]+) (-?[\d.]+)$/.exec(q.details || ''), vor = m ? Math.abs(m[2]) : 0; for (const t of c.competitors) { const k = kz(t.team.abbreviation); o[k] = m && kz(m[1]) === k ? (g + vor) / 2 : (g - vor) / 2; } }
    return {o, sl};
  }
  const posVon = p => [...(p.fantasy_positions || []), p.position].find(q => POS.includes(q));
  // Live geholt. Ohne Projection gibt es keinen neuen Stand, alles andere darf fehlen und kommt dann aus dem letzten (alt)
  async function live(w, alt) {
    const a = alt?.w === w ? alt : null, pr = await sicher(`${api}/projections/nfl/${jetzt}/${w}?season_type=regular${Q}`), st = await still(sicher(`${api}/stats/nfl/${jetzt}?season_type=regular${Q}`));
    const wochen = [1, 2, 3, 4, 5].map(i => w - i).filter(x => x > 0), frisch = a && Date.now() - a.hz < 432e5, hol = wochen.filter(v => !frisch || !a.hw.includes(v)), xneu = !a?.xz || Date.now() - a.xz > 72e5;
    const [wo, ex, qu] = await Promise.all([Promise.all(hol.map(v => still(sicher(`${api}/stats/nfl/${jetzt}/${v}?season_type=regular${Q}`)))), xneu ? still(experten(w)) : null, still(quoten(w))]), da = hol.filter((v, i) => wo[i]?.length), exDa = ex && Object.values(ex).some(x => x[3]);
    const K = {j: jetzt, w, z: Date.now(), xz: exDa ? Date.now() : a?.xz || 0, hz: frisch && a.hw.length ? a.hz : Date.now(), hw: [...new Set([...da, ...(a?.hw || [])])], sp: {}, erl: {}, ex: exDa ? ex : a?.ex || ex || {}, qu: {...a?.qu, ...qu?.o}, sl: qu?.sl.length ? qu.sl : a?.sl || []};
    const neu = (y, pos) => K.sp[y.player_id] ??= [`${y.player.first_name || ''} ${y.player.last_name || ''}`.trim(), pos, kz(pos === 'DEF' ? y.player_id : y.player.team || ''), 0, '', 0, 0, []];
    for (const y of pr) { const pos = y.player && posVon(y.player); if (!pos) continue; const x = neu(y, pos); x[3] = r2(FAN.rechne(y.stats || {})); x[4] = y.player.injury_status || ''; }
    if (st) { for (const y of st) { const pos = y.player && posVon(y.player); if (!pos || !y.stats?.gp) continue; if (pos === 'DEF') K.erl[kz(y.player_id)] = [y.stats.gp, ...ERL.map(p => r2(y.stats[`fan_pts_allow_${p.toLowerCase()}`] || 0))]; const x = neu(y, pos); x[5] = r2(FAN.rechne(y.stats)); x[6] = y.stats.gp; } }
    else if (alt) { K.erl = alt.erl; for (const i in alt.sp) if (K.sp[i]) { K.sp[i][5] = alt.sp[i][5]; K.sp[i][6] = alt.sp[i][6]; } }
    for (const i in K.sp) if (!(K.sp[i][3] > 0 || K.sp[i][6]) || !K.sp[i][2]) delete K.sp[i];
    hol.forEach((v, n) => { for (const y of wo[n] || []) if (y.stats?.gp) K.sp[y.player_id]?.[7].push([v, r2(FAN.rechne(y.stats))]); }); if (a) for (const i in a.sp) for (const h of a.sp[i][7]) if (!da.includes(h[0])) K.sp[i]?.[7].push(h);
    return K;
  }
  // Ein Stand wird nur uebernommen, wenn er vollstaendig ist, zur Saison passt und neuer ist als der gezeigte
  function nimm(K, merken) {
    if (!K || K.j !== jetzt || !(K.w >= 1) || Object.keys(K.sp || {}).length < 200 || D.K && (K.w < D.K.w || K.w === D.K.w && K.z <= D.K.z)) return false;
    try { rechne(K); } catch (e) { console.error('Start-Hilfe', e); return false; } D.K = K; D.w = K.w; D.z = K.z; if (merken) try { localStorage.setItem(FACH, JSON.stringify(K)); } catch {} return true;
  }
  const neu = () => { if (!hier()) return; if (document.activeElement?.matches?.('[data-wsq]')) { const e = document.querySelector('[data-wsi]'); if (e) e.innerHTML = liste(); } else zeige(true); };
  function lade() {
    if (!D.da) { D.da = true; try { nimm(JSON.parse(localStorage.getItem(FACH))); localStorage.removeItem('bnfl-experten'); } catch {} if (!MARKT.d || !MARKT.planDa()) still(MARKT.lauf()).then(neu); }
    if (D.p || Date.now() < (D.naechst || 0)) return; const jung = w => D.K && D.K.w === w && Date.now() - D.K.z < (D.ex ? ALT : 12e5);  // ohne Experten frueher noch einmal versuchen
    D.p = (async () => {
      if (!D.K || Date.now() - D.K.z > ALT) { const u = `${KOPIE}?t=${Math.floor(Date.now() / 3e5)}`; if (nimm(await still(einmal(u).catch(() => schlaf(800).then(() => einmal(u)))), true)) neu(); }
      if (!NF.stand) await still(Promise.race([NF.bereit(), schlaf(12e3)])); if (NF.stand) { if (NF.stand.jahr !== jetzt || NF.stand.w > ENDE) return; await still(Promise.race([NF.lade(NF.stand.w), schlaf(12e3)])); }
      const w = NF.stand ? projW() : D.K?.w; if (!w) throw Error('Week unbekannt'); if (jung(w)) { nochmal(); return; } if (nimm(await live(w, D.K), true)) neu();
    })().catch(e => { console.warn('Start-Hilfe: live nicht erreichbar, der letzte Stand bleibt', e); }).then(() => { const leer = !D.l.length; D.p = null; D.naechst = Date.now() + (leer ? 5e3 : 3e5); if (leer !== !!D.fehler) { D.fehler = leer; neu(); } if (leer) setTimeout(() => { if (hier()) lade(); }, 6e3); });
  }
  // Fuer andere Seiten (Players im Markt): der letzte Stand, wenn Sleeper dort nicht antwortet
  const ersatz = async () => { if (!D.K) { try { nimm(JSON.parse(localStorage.getItem(FACH))); } catch {} nimm(await still(sicher(`${KOPIE}?t=${Math.floor(Date.now() / 3e5)}`)), true); } return D.K || null; };
  const nochmal = () => { if (D.K && NF.geladen(D.K.w) && !D.plan) { D.plan = true; rechne(D.K); neu(); } };  // Spielplan kam nach den Daten
  addEventListener('online', () => { D.naechst = 0; if (hier()) lade(); });

  // ---------- Rechnung
  function rechne(K) {
    const w = K.w, plan = NF.geladen(w); D.plan = plan;
    // Ohne Spielplan von ESPN zaehlen die Anstosszeiten aus der Kopie
    const spiel = k => { if (plan) return NF.inWoche(w, k) || null; const s = K.sl.find(x => x[0] === k || x[1] === k), v = s && Date.now() - s[2]; return s ? {a: {k: s[0]}, h: {k: s[1]}, d: new Date(s[2]), fest: true, st: v < 0 ? 'pre' : v < 135e5 ? 'in' : 'post'} : null; };
    const l = Object.entries(K.sp).map(([id, [n, pos, k, P, v, pkt, gp, h]]) => ({id, n, pos, k, P, v, pkt, gp, h: [...h]})); for (const x of l) window.SLEEPER.spieler[x.id] ??= [x.n, x.pos, x.k];
    // Was jede Defense der Position zulaesst: Verhaeltnis zum Schnitt der NFL und Platz (1 = laesst am meisten zu)
    const MU = {}; ERL.forEach((p, i) => { const e = Object.entries(K.erl).map(([k, s]) => [k, s[i + 1] / s[0]]).sort((a, b) => b[1] - a[1]), av = e.reduce((a, b) => a + b[1], 0) / (e.length || 1); MU[p] = Object.fromEntries(e.map(([k, v], n) => [k, {v, f: av ? v / av : 1, r: n + 1, n: e.length}])); });
    const ex = K.ex || {}, qu = K.qu || {}; D.ex = Object.values(ex).some(x => x[3]);
    const kurve = {}; for (const p of POS) kurve[p] = l.filter(x => x.pos === p && x.P > 0).map(x => x.P).sort((a, b) => b - a);
    for (const x of l) {
      const g = spiel(x.k), geg = g && (g.h.k === x.k ? g.a.k : g.h.k), e = ex[`${x.pos}|${glatt(x.pos === 'DEF' ? x.n.split(' ').pop() : x.n)}`];
      x.g = g; x.geg = geg ? `${g.h.k === x.k ? 'vs' : '@'} ${geg}` : ''; x.frei = !g && (plan || K.sl.length > 0); x.mu = MU[x.pos]?.[geg] || null; x.q = qu[x.k] || 0; x.e = e?.[3] ? {r: e[0], a: e[1], b: e[2], n: e[3]} : null; x.start = e ? e[4] : null;
      x.S = x.gp ? x.pkt / x.gp : null; x.h.sort((a, b) => b[0] - a[0]); const h = x.h.slice(0, 4); x.L = h.length ? h.reduce((a, b) => a + b[1], 0) / h.length : null;
      // Expertenrang als Punkte: so viel, wie die Projection dem Spieler auf diesem Rang der Position gibt
      const c = kurve[x.pos], r = x.e && c.length ? Math.min(c.length - 1, x.e.r - 1) : null, E = r === null ? x.P : c[Math.floor(r)] + ((c[Math.ceil(r)] ?? c[Math.floor(r)]) - c[Math.floor(r)]) * (r % 1), F = x.S === null ? null : (x.L === null ? x.S : .4 * x.L + .6 * x.S) * (1 + .5 * (klemme(x.mu?.f ?? 1, .6, 1.4) - 1));
      x.aus = x.frei ? 'Spielfrei' : {Out: 'Fällt aus', DNR: 'Fällt aus', COV: 'Fällt aus', NA: 'Nicht verfügbar', IR: 'IR', PUP: 'IR', Sus: 'Gesperrt'}[x.v] || (x.P <= 0 ? 'Kein Einsatz erwartet' : '');
      x.X = x.aus ? 0 : Math.max(0, GEW.P * x.P + GEW.E * E + GEW.F * (F ?? x.P)) * (x.v === 'Doubtful' ? .35 : 1);
    }
    for (const p of POS) l.filter(x => x.pos === p).sort((a, b) => b.X - a.X).forEach((x, i) => { x.r = i + 1; }); D.l = l.sort((a, b) => b.X - a.X); D.P = Object.fromEntries(l.map(x => [x.id, x]));
  }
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
    if (!l.length) return '<p class="leise">Dazu gibt es keinen Spieler.</p>'; const nr = new Map(q ? D.l.map(x => [x, x.r]) : D.l.filter(x => V.pos === 'FLEX' ? FLEX.includes(x.pos) : x.pos === V.pos).map((x, i) => [x, i + 1]));  // Platz unter allen Spielern der Auswahl, bei der Suche innerhalb der eigenen Position
    return `<ul class="pl wsl">${l.slice(0, V.mehr).map(x => { const m = an.includes(x.id), h = t(x); return `<li class="${h ? 'ver' : 'fr'}" ${h ? `style="${farbe(h)}"` : ''}><button type="button" class="pz ${m ? 'mein' : 'sofort'}" data-wsa="${esc(x.id)}" aria-pressed="${m}" title="${m ? 'Aus dem Vergleich nehmen' : 'Vergleichen'}" aria-label="${esc(x.n)} ${m ? 'aus dem Vergleich nehmen' : 'vergleichen'}">${m ? HAKEN : PLUS}</button><em class="pnr${nr.get(x) > 99 ? " drei" : ""}" title="Platz ${nr.get(x)}${q || V.pos !== 'FLEX' ? ` unter den ${x.pos}` : ''}"><span class="nur">Platz </span>${nr.get(x)}</em>${spielerBild(x.id, x.pos, h)}<div class="wn"><b${profil(x.id)}>${esc(kurz(x))}${verl(x)}</b><small>${posi(x.pos)}${NFLT(x.k)} <span class="${muW(x)[1]}">${esc(x.geg || x.aus)}</span>${lage(x) ? `<i>${lage(x)}</i>` : ''}</small></div>${h ? `<a class="plt" href="${url('team', h)}" title="${esc(h)}" aria-label="Bei ${esc(h)}">${logo(h, 60)}</a>` : '<span></span>'}<span class="plw breit"><b>${zahl(x.P, 1)}</b><small>Proj</small></span><span class="plw breit"><b>${x.L === null ? '–' : zahl(x.L, 1)}</b><small>Form</small></span><span class="plw wex" title="Rang auf der Position laut ESPN-Experten"><b>${x.e ? `<i>${x.pos}</i>${rangEn(x.e.r)}` : '–'}</b><small>Experten</small></span><span class="plw an rk"><b>${zahl(x.X, 1)}</b><small>Erwartung</small></span></li>`; }).join('')}</ul>${l.length > V.mehr ? `<p class="wahl"><button type="button" class="knopf" data-wsm>Mehr zeigen (${l.length - V.mehr})</button></p>` : ''}`;
  }
  const reihe = (k, l) => `<div class="wahl plf" role="group" aria-label="${k === 'pos' ? 'Position' : 'Verfügbarkeit'}">${l.map(([v, n]) => `<button type="button" data-wsc="${k}|${v}" aria-pressed="${V[k] === v}">${n}</button>`).join('')}</div>`;
  S.starten = () => {
    const kopf = x => `<div class="wko"><h1>Who should I start?</h1>${x}</div>`, huelle = x => `<section class="band wsn">${x}</section>`; lade();
    if (NF.stand && (NF.stand.jahr !== jetzt || NF.stand.w > ENDE)) return huelle(kopf('<p>Die Saison ist vorbei. Zum Kickoff der nächsten Saison ist die Hilfe wieder da.</p>'));
    if (!D.l.length) return huelle(kopf(`<p aria-live="polite">${D.fehler ? 'Gerade keine Verbindung zum Internet. Es geht von allein weiter, sobald sie wieder da ist.' : 'Projections, Experten und Matchups werden geladen …'}</p>`));
    const l = ids().map(i => D.P[i]);
    return huelle(`${kopf(`<p>Week ${D.w}. Wähle zwei bis vier Spieler, egal aus welchem Team.${D.ex ? '' : ' Die Ränge der Experten für diese Week fehlen noch, bis dahin zählt die Projection mehr.'}${Date.now() - D.z > 108e5 ? ` Stand ${new Date(D.z).toLocaleString('de-DE', {weekday: 'short', hour: '2-digit', minute: '2-digit'})} Uhr.` : ''}</p>`)}${l.length ? vergleich(l) : knapp() || vergleich(l)}${l.length ? '<p class="wahl wsq"><button type="button" class="knopf" data-wsl>Neuer Vergleich</button></p>' : ''}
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
  return {D, anteile, lade, ersatz};
};
