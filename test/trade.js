'use strict';
// Trade-Center: Spielerwerte nach den Regeln der BNFL, ein Ranking fuer alles, Trade Evaluator, Team-Analyse und aktuelle Kader.
// Quellen (oeffentlich, ohne Schluessel): Sleeper fuer Kader, Stats und Prognosen, FantasyCalc fuer das Alter. Ins Ranking gehen nur Punkte, Stats, Spiele und das Alter ein.
window.TRADE = A => {
  const {S, SL, X, esc, url, logo, farbe, posi, zeige, zahl} = A, C = window.Cloud;
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], FLEX = ['RB', 'WR', 'TE'], KEEPER = 3, RUNDEN = 15, KEY = 'bnfl-markt', FRISCH = 36e5, VERSION = 3;
  const PNAME = {QB: 'Quarterback', RB: 'Running Back', WR: 'Wide Receiver', TE: 'Tight End', K: 'Kicker', DEF: 'Defense', DL: 'Defensive Line'};
  const sum = (l, f = x => x) => l.reduce((s, x) => s + f(x), 0), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), seite = () => document.getElementById('inhalt');
  const saison = Math.max(0, ...Object.keys(SL?.liga || {}).map(Number)), teamVon = Object.fromEntries(Object.entries(SL?.roster?.[saison] || {}).map(([i, t]) => [i, t])), TEAMS = Object.values(teamVon).sort();

  // ---------- Daten holen, im Browser eine Stunde merken
  let M = null, ROH = null, laedt = null, fehler = '', wieder = 0;  // wieder: nach einem Fehlschlag fruehestens dann noch einmal
  const setze = x => { ROH = structuredClone(x); return rechne(x); };
  // Nach Trades und Zugaengen in dieser App: Kader und Picks austauschen und neu rechnen, ohne alles neu zu laden
  addEventListener('bnfl-markt', () => { if (!ROH || !MARKT.d) return; const d = MARKT.d; for (const n in d.kader) ROH.kader[teamVon[n]] = {l: [...d.kader[n], ...d.ir[n]], s: (ROH.kader[teamVon[n]]?.s || []).filter(i => d.kader[n].includes(i)), ir: [...d.ir[n]]}; if (d.picks) ROH.picks = d.picks.map(([j, r, v, b]) => [j, r, teamVon[v], teamVon[b]]); M = rechne(structuredClone(ROH)); if (location.hash.startsWith('#trade') && !document.querySelector('dialog[open]')) neu(); });
  const WEG = /^(pos_rank|rank_|gms_active|bonus_|adp|first_td|anytime|fan_pts|h1_|q1_|penalty|tm_|pts_(std|ppr|half_ppr|idp)$)/;
  async function hole() {
    const web = (u, frei) => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { if (frei) return null; throw e; });
    const api = 'https://api.sleeper.app/v1/', id = SL.liga[saison], fc = d => web(`https://api.fantasycalc.com/values/current?isDynasty=${d}&numQbs=1&numTeams=16&ppr=1`, true);
    const st = await web(api + 'state/nfl'), statS = st.season_has_scores === false ? +st.previous_season : +st.season, w = st.season_type === 'regular' && st.week >= 1 && st.week <= 18 ? st.week : 0;
    const [liga, roster, picks, stats, pre, wo, mr, md] = await Promise.all([web(`${api}league/${id}`), web(`${api}league/${id}/rosters`), web(`${api}league/${id}/traded_picks`),
      web(`https://api.sleeper.com/stats/nfl/${statS}?season_type=regular&${POS.map(p => 'position[]=' + p).join('&')}`), web(`${api}projections/nfl/regular/${st.season}`, true), w ? web(`${api}projections/nfl/regular/${st.season}/${w}`, true) : null, fc(false), fc(true)]);
    // Die Saisonsumme von Sleeper hinkt nach: Spiele der letzten beiden Wochen nachtragen, die am Spieltag noch fehlten
    const POSQ = POS.map(p => 'position[]=' + p).join('&'), je = Object.fromEntries(stats.map(x => [x.player_id, x]));
    if (w) for (const l of await Promise.all([w - 1, w].filter(x => x > 0).map(x => web(`https://api.sleeper.com/stats/nfl/${statS}/${x}?season_type=regular&${POSQ}`, true)))) for (const x of l || []) {
      const s = je[x.player_id]; if (!x.stats?.gp || !x.date || s && !(s.updated_at < x.updated_at && s.updated_at < Date.parse(x.date) + 30 * 36e5)) continue;
      if (!s) { stats.push(je[x.player_id] = x); continue; } const a = s.stats ||= {};
      for (const [k, z] of Object.entries(x.stats)) if (typeof z === 'number' && !/(_pct|_rtg|_yp[a-z]|_per_.*)$/.test(k)) a[k] = /_lng$/.test(k) ? Math.max(a[k] || 0, z) : (a[k] || 0) + z;
      for (const [k, o, u, f] of [['cmp_pct', 'pass_cmp', 'pass_att', 100], ['pass_ypa', 'pass_yd', 'pass_att', 1], ['rush_ypa', 'rush_yd', 'rush_att', 1], ['rec_ypr', 'rec_yd', 'rec', 1], ['rec_ypt', 'rec_yd', 'rec_tgt', 1], ['fgm_pct', 'fgm', 'fga', 100]]) if (a[u]) a[k] = (a[o] || 0) / a[u] * f;
    }
    const R = liga.scoring_settings, punkte = s => { let q = 0; for (const k in R) if (R[k] && s?.[k]) q += s[k] * R[k]; return Math.round(q * 100) / 100; };
    const markt = l => Object.fromEntries((l || []).filter(x => x.player?.sleeperId).map(x => [x.player.sleeperId, x])), r = markt(mr), d = markt(md), im = new Set(roster.flatMap(x => x.players || [])), P = {};
    for (const x of stats) {
      const i = x.player_id, s = x.stats || {}, p = x.player || {}, pts = punkte(s), vor = punkte(pre?.[i]); if (!(im.has(i) || r[i] || d[i] || pts > 15 || vor > 40)) continue;
      const pos = [...(p.fantasy_positions || []), p.position].find(q => POS.includes(q)); if (!pos) continue;
      P[i] = {n: pos === 'DEF' ? `${p.first_name || ''} ${p.last_name || i}`.trim() : `${p.first_name} ${p.last_name}`, p: pos, v: p.team || '', inj: p.injury_status || '', wo: p.injury_body_part || '', y: p.years_exp, gp: s.gp || 0, pts, vor, wp: punkte(wo?.[i]), mr: r[i]?.value || 0, md: d[i]?.value || 0, tr: (r[i] || d[i])?.trend30Day || 0, a: (d[i] || r[i])?.player.maybeAge || 0, s: im.has(i) || pts > 30 ? Object.fromEntries(Object.entries(s).filter(([k, z]) => z && !WEG.test(k)).map(([k, z]) => [k, Math.round(z * 100) / 100])) : {}};
    }
    return {v: VERSION, z: Date.now(), saison, statS, w, P, R, kader: Object.fromEntries(roster.map(x => [teamVon[x.roster_id], {l: x.players || [], s: x.starters || [], ir: x.reserve || []}])), picks: picks.map(x => [+x.season, x.round, teamVon[x.roster_id], teamVon[x.owner_id]]), markt: !!(mr && md)};
  }
  const wochenstand = () => new Promise(ok => { const s = document.createElement('script'); s.src = '../werte.js?t=' + Math.floor(Date.now() / FRISCH); s.onload = s.onerror = () => { s.remove(); ok(); }; document.head.append(s); });
  function lade(neu) {
    if (laedt || M && !neu && Date.now() - M.z < FRISCH) return laedt; if (!neu && Date.now() < wieder) return Promise.resolve();
    if (!M && !neu) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v === VERSION && x.saison === saison && Date.now() - x.z < FRISCH) return laedt = wochenstand().then(() => { M = setze(x); }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); }); } catch {}
    fehler = ''; return laedt = Promise.all([hole(), wochenstand()]).then(([x]) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} M = setze(x); }).catch(e => { console.warn('Trade-Center:', e); wieder = Date.now() + 6e4; if (!M) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v === VERSION && x.saison === saison) M = setze(x); } catch {} fehler = M ? '' : 'Die Spielerdaten sind gerade nicht erreichbar.'; }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); });
  }

  // ---------- Ein Wert je Spieler: der Gesamtwert aus dem Ranking. Alle Ansichten benutzen nur ihn
  // PLATZ: so viele Spieler je Position sind in den Aufstellungen der 16 Teams und auf den Baenken gebunden, danach kommt nur noch Ersatz
  const PLATZ = {QB: 26, RB: 44, WR: 48, TE: 21, K: 16, DEF: 16, DL: 16}, skill = x => !['K', 'DEF', 'DL'].includes(x.p);
  // zahlen(id) liefert die Grundlagen: Punkte, Spiele, Prognosen, Verletzung, Alter, die beiden Vorjahre und die Stats je Saison
  function bewerte(spieler, zahlen) {
    const alle = spieler.map(x => { const [pts = 0, gp = 0, , , inj = '', , , , a = 0, p1 = 0, g1 = 0, p2 = 0, g2 = 0, ...st] = zahlen(x) || []; return {id: x.id, p: x.p, y: x.y, v: x.v, st, pts, gp, inj, a, p1, g1, p2, g2, W: 0, T: 0, kr: 9999}; }), rang = rangfolge(alle), je = new Map(alle.map(x => [x.id, x]));
    for (const e of rang) Object.assign(je.get(e.id), {W: e.ges, T: e.summe, kr: e.nr}); alle.sort((a, b) => a.kr - b.kr);
    return {alle, rang, ersatz: Object.fromEntries(POS.map(p => [p, rang.filter(e => e.p === p)[PLATZ[p] - 1]?.ges || 0]))};
  }
  // Ohne Wochenstand: die laufenden Stats in dieselbe Reihenfolge wie in werte.js bringen
  const live = s => Object.fromEntries(KAT.map((k, i) => [i, k === 'f50' ? (s.fgm_50_59 || 0) + (s.fgm_60p || 0) || s.fgm_50p : k === 'dtd' ? (s.def_td || 0) + (s.def_st_td || 0) : s[k]]).filter(x => x[1]));
  function rechne(d) {
    const alle = Object.entries(d.P).map(([id, p]) => Object.assign(p, {id})), je = Object.fromEntries(POS.map(p => [p, alle.filter(x => x.p === p)])), W = window.WERTE?.sp ? window.WERTE : null;
    for (const p of POS) je[p].sort((a, b) => b.pts - a.pts).forEach((x, i) => x.r = i + 1);
    // Grundlage ist der Wochenstand aus werte.js. Fehlt er, zaehlen die Livedaten ohne Vorjahre
    const b = bewerte(alle, x => W ? W.sp[x.id] : [x.pts, x.gp, x.vor, x.wp, x.inj, x.mr, x.md, x.tr, x.a, 0, 0, 0, 0, live(x.s)]), v = W?.alt?.sp && W.alt.saison === W.saison && Object.values(W.alt.sp).some(z => z[13]) && bewerte(alle, x => W.alt.sp[x.id]), va = v && Object.fromEntries(v.alle.map(x => [x.id, x]));
    for (const y of b.alle) { const x = d.P[y.id]; for (const k of ['W', 'T', 'kr', 'p1', 'g1', 'p2', 'g2']) x[k] = y[k]; x.a = y.a || x.a;
      if (v && W.alt.sp[x.id]) x.alt = va[x.id].W; }
    d.rang = b.rang.map(e => Object.assign(e, {x: d.P[e.id]})); d.ersatz = b.ersatz; d.stand = W && {ab: W.ab, woche: W.woche, s: W.saison}; const l = b.alle, ph = X.phase?.().p.k; d.phase = ph; d.rks = {};
    // RKS zaehlt nur fuer das Team, das den Rookie seit vor Week 6 hat. Beim Tausch wandert er nur davor mit
    for (const x of X.rksListe?.() || []) if (x.ok && d.P[x.id]) d.rks[x.id] = x;
    d.rksMit = ph === 'rs' && d.w > 0 && d.w < 6;
    // Picks: Vor Runde 1 sind 48 Spieler weg, denn jedes Team fuellt seine 3 Plaetze mit Keepern oder im Pre-Draft. Dazu kommt je Team hoechstens ein RKS
    d.weg = 16 * KEEPER + new Set(Object.values(d.rks).filter(x => l.findIndex(y => y.id === x.id) < 120).map(x => x.t)).size;
    const frei = l.filter(x => skill(x)); d.pickRang = r => d.weg + (r - 1) * 16 + 1; const pw = k => Array.from({length: RUNDEN + 1}, (_, r) => r ? sum(frei.slice(d.pickRang(r) - 1, d.pickRang(r) + 15), x => x[k]) / 16 : 0), pW = pw('W'), pT = pw('T'); d.pick = r => pW[r] || 0; d.pickT = r => pT[r] || 0;
    d.preDraft = frei[39]?.W || 0;  // was ein leerer Keeper-Platz im Pre-Draft etwa bringt
    d.platzT = frei[79]?.T || 0; d.platz = frei[79]?.W || 0;  // ein Kaderplatz: der fuenfte Spieler jedes Teams
    d.j = Math.max(...d.picks.map(x => x[0]), d.saison + (ph === 'zu' ? 1 : 0)); if (d.picks.some(x => x[0] === d.saison + 1)) d.j = d.saison + 1;
    d.alle = alle; d.je = je; return d;
  }
  const istPick = i => i.startsWith('pick:'), PK = i => { const [, j, r, von] = i.split(':'); return {j: +j, r: +r, von}; };
  const wert = i => istPick(i) ? M.pick(PK(i).r) : M.P[i]?.W || 0;
  const tausch = i => istPick(i) ? M.pickT(PK(i).r) : M.P[i]?.T || 0;  // Summe vor der Skala, fuer den Vergleich im Trade
  const diff = i => { const x = M.P[i]; return x?.alt === undefined ? null : x.W - x.alt; }, pfeil = i => { const d = diff(i); return d === null || Math.abs(d) < .05 ? '' : `<i class="tcpf ${d > 0 ? 'gut' : 'schlecht'}" title="Veränderung zur Vorwoche"><span class="nur">${d > 0 ? 'gestiegen um' : 'gefallen um'}</span><span aria-hidden="true">${d > 0 ? '▲' : '▼'}</span>${zahl(Math.abs(d), Math.abs(d) < 9.95 ? 1 : 0)}</i>`; };
  const wz = v => v >= 9.95 ? zahl(v, 0) : zahl(v, 1), pickName = i => { const p = PK(i); return `${p.r}. Runde ${p.j}`; };
  const picksVon = t => Array.from({length: RUNDEN}, (_, k) => k + 1).flatMap(r => { const g = M.picks.filter(x => x[0] === M.j && x[1] === r); return [...(g.some(x => x[2] === t && x[3] !== t) ? [] : [t]), ...g.filter(x => x[3] === t && x[2] !== t).map(x => x[2])].map(von => `pick:${M.j}:${r}:${von}`); });
  const kaderVon = t => (M.kader[t]?.l || []).filter(i => M.P[i]);

  // Beste Aufstellung nach Wert. Fehlt eine Position, zaehlt ein Spieler vom Waiver
  function elf(ids, feld = 'W') {
    const l = Object.fromEntries(POS.map(p => [p, ids.map(i => M.P[i]).filter(x => x?.p === p).sort((a, b) => b[feld] - a[feld])])), n = {QB: 1, RB: 2, WR: 2, TE: 1, K: 1, DEF: 1, DL: 1}, je = {}; let ges = 0;
    for (const p of POS) { const g = Array.from({length: n[p]}, (_, k) => Math.max(l[p][k]?.[feld] || 0, M.ersatz[p])); je[p] = sum(g); ges += je[p]; }
    const f = FLEX.flatMap(p => l[p].slice(n[p])).sort((a, b) => b[feld] - a[feld]); je.FLEX = Math.max(f[0]?.[feld] || 0, Math.max(...FLEX.map(p => M.ersatz[p]))); return {ges: ges + je.FLEX, je, bank: f.slice(1), start: new Set([...POS.flatMap(p => l[p].slice(0, n[p])), f[0]].filter(Boolean).map(x => x.id))};
  }
  // Die drei besten Keeper und der beste Rookie Keeper Spot. Es zaehlt nur, was gemeinsam in die Aufstellung passt:
  // hoechstens ein QB, ein TE und je drei RB und WR (zwei plus FLEX). K, DEF und DL sind keinen Keeper-Platz wert. x = der RKS, er zaehlt mit
  const MAXK = {QB: 1, TE: 1, RB: 3, WR: 3}, behalte = (l, x) => { const n = {...MAXK}, k = []; if (x) n[x.p]--; for (const y of l) { if (y === x || !(n[y.p] > 0)) continue; n[y.p]--; if (k.push(y) === KEEPER) break; } return k; };
  function trio(ids, t) { const l = ids.map(i => M.P[i]).filter(Boolean).sort((a, b) => b.W - a.W), kern = k => sum([0, 1, 2], i => Math.max(k[i]?.W || 0, M.preDraft)); let best = {k: behalte(l), r: null, w: 0}; best.w = kern(best.k);
    for (const x of l) { const r = M.rks[x.id]; if (!r || r.t !== t && !M.rksMit) continue; const k = behalte(l, x), w = kern(k) + x.W - M.pick(r.pick.r || RUNDEN); if (w > best.w) best = {k, r: x, w}; } return best; }
  const nutzen = (l, t) => { const sp = l.filter(i => !istPick(i)); return elf(sp).ges + trio(sp, t).w + sum(l.filter(istPick), i => Math.max(0, wert(i) - M.platz)); };
  // Picks werden immer 1 zu 1 getauscht, damit jeder Coach im Draft gleich viele behaelt. Fehlt auf einer Seite einer, geht ihre letzte Runde mit
  const nPicks = l => l.filter(istPick).length, letzter = (t, weg, n) => picksVon(t).filter(i => !weg.includes(i)).sort((a, b) => PK(b).r - PK(a).r || (PK(b).von === t) - (PK(a).von === t)).slice(0, Math.max(0, n));
  const auto = (a, b, ga, gb) => { const d = nPicks(ga) - nPicks(gb); return {a: letzter(a, ga, -d), b: letzter(b, gb, d)}; }, voll = (a, b, ga, gb) => { const x = auto(a, b, ga, gb); return [[...ga, ...x.a], [...gb, ...x.b]]; };
  // Vergleich zweier Pakete. Wer weniger Spieler bekommt, behaelt Kaderplaetze frei: je Platz zaehlt M.platzT, hoechstens aber so viel wie der ueberzaehlige Spieler
  function bilanz(ga, gb) {
    const sa1 = ga.filter(i => !istPick(i)), sb1 = gb.filter(i => !istPick(i)), frei = (mehr, n) => n > 0 ? sum(mehr.map(tausch).sort((a, b) => a - b).slice(0, n), v => Math.min(v, M.platzT)) : 0, pa = frei(sb1, sb1.length - sa1.length), pb = frei(sa1, sa1.length - sb1.length), sa = sum(ga, tausch) + pa, sb = sum(gb, tausch) + pb;
    return {sa, sb, pa, pb, d: sb - sa};
  }

  // ---------- Bausteine
  // Links steht a, rechts die anderen Teams (w), b ist davon das gerade aufgeklappte. g: Team -> was es abgibt, zu: Ziel je Teil bei mehr als zwei Teams, bed: Bedingungen
  const MEHR = !!window.ANGEBOTE, V = {a: '', b: '', w: [], g: {}, zu: {}, bed: [], get ga() { return this.g[this.a] || []; }, set ga(x) { this.g[this.a] = x; }, get gb() { return this.g[this.b] || []; }, set gb(x) { this.g[this.b] = x; }, t: '', p: '', sort: 'wert', ab: true, picks: false};
  const ziel = (i, von) => { const l = [V.a, ...V.w].filter(t => t !== von); return l.length === 1 ? l[0] : l.includes(V.zu[i]) ? V.zu[i] : von === V.a ? V.w[0] : V.a; };
  // Der Trade, wie er gerade gebaut ist: alle Teams und alle Bewegungen, fehlende Picks schon ergaenzt
  function baue() {
    const par = [V.a, ...V.w], roh = par.flatMap(t => (V.g[t] || []).map(i => [i, t, ziel(i, t)])); let zg;
    if (MEHR && MARKT.d) zg = MARKT.fuelle(par, roh, V.bed).map(([i, v, z]) => [MARKT.zuTeam(i), v, z]); else { const x = auto(V.a, V.b, V.ga, V.gb); zg = [...roh, ...x.a.map(i => [i, V.a, V.b]), ...x.b.map(i => [i, V.b, V.a])]; }
    const weg = t => zg.filter(x => x[1] === t).map(x => x[0]), rein = t => zg.filter(x => x[2] === t).map(x => x[0]); return {par, zg, weg, rein, auto: t => zg.slice(roh.length).filter(x => x[1] === t), voll: par.every(t => weg(t).length && rein(t).length), da: roh.length};
  }
  const bild = (id, p) => `<span class="sf">${A.spielerBild(id, p, besitzer(id))}</span>`;
  const INJ = {Questionable: 'fraglich', Doubtful: 'sehr fraglich', Out: 'fällt aus', IR: 'verletzt (IR)', PUP: 'verletzt (PUP)', Sus: 'gesperrt', NA: 'nicht dabei'}, verl = x => x.inj ? `<span class="tcv">${esc(INJ[x.inj] || x.inj)}</span>` : '';
  const quelle = () => `<p class="leise tcq">${M.stand ? `Ranking vom ${new Date(M.stand.ab + 'T12:00').toLocaleDateString('de-DE', {day: 'numeric', month: 'long'})}${M.stand.woche ? `, nach Week ${M.stand.woche}` : ''}. Neu berechnet wird jeden Dienstag. ` : ''}Kader und Stats von heute, ${new Date(M.z).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr. Kader und Stats: Sleeper. Alter: <a href="https://fantasycalc.com" target="_blank" rel="noopener">FantasyCalc</a>. <button type="button" class="tcl" data-tc="neu">Neu laden</button></p>`;
  const optionen = (wahl, l = TEAMS) => l.map(t => `<option ${t === wahl ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const kn = x => x.p === 'DEF' ? x.n.split(' ').pop() : x.n.replace(/^(\S)\S*\s+/, '$1. '), VK = {Questionable: ['Q', 'q'], Doubtful: ['D', 'q'], Out: ['OUT', 'o'], IR: ['IR', 'o'], PUP: ['PUP', 'o'], Sus: ['SUS', 'o'], NA: ['NA', 'o']}, schild = x => VK[x.inj] ? `<i class="st-v ${VK[x.inj][1]}">${VK[x.inj][0]}</i>` : '';
  const merk = i => !MEHR ? '' : MARKT.bindung(i) ? '<i class="tvq2">Reserviert</i>' : MARKT.anhang(i).length ? '<i class="tvq2">Bedingung</i>' : '';
  const zeile = (i, s, an, oben = '', t = V[s]) => { const p = istPick(i) && PK(i), x = M.P[i], kopf = `<li><button type="button" class="tvz"${oben === 'auto' || !oben && MEHR && MARKT.bindung(i) ? ' disabled' : ` data-tc="${oben ? 'weg' : 'wahl'}" data-s="${esc(t)}" data-i="${esc(i)}" ${oben ? `aria-label="${esc(name(i))} entfernen"` : `aria-pressed="${an}"`}`}>`, w = `<em>${wz(wert(i))}</em>${oben === 'weg' ? '<i class="tvx" aria-hidden="true">×</i>' : ''}</button></li>`;
    return p ? `${kopf}<span class="tvr">R${p.r}</span><span><b>Runde ${p.r}</b><small>${oben === 'auto' ? 'Automatisch' : p.von !== t ? `von ${esc(p.von)}` : `Pick ${p.j}`}${merk(i)}</small></span>${w}` : `${kopf}${bild(i, x.p)}<span><b><u>${esc(kn(x))}</u>${schild(x)}</b><small>${posi(x.p)}${kurz(x)}${x.gp ? `<i class="tvp">${zahl(x.pts / x.gp, 1)} je Spiel</i>` : ''}${M.rks[i] ? '<i>RKS</i>' : ''}${merk(i)}</small></span>${w}`; };
  const name = i => istPick(i) ? pickName(i) : M.P[i]?.n || i;

  // ---------- Trade Evaluator
  // FAIR: bis zu diesem Unterschied ist ein Trade fair, ein leichter und ein klarer Vorteil. Gilt fuer alle Trades gleich
  const FAIR = [4, 8, 16];
  const stufeVon = (q, vorn) => q <= FAIR[0] ? ['fair', 'Fairer Trade', 'Beide Seiten bekommen praktisch gleich viel.'] : q <= FAIR[1] ? ['leicht', `Leichter Vorteil für ${vorn}`, 'Noch im Rahmen, eine Kleinigkeit gleicht es aus.'] : q <= FAIR[2] ? ['klar', `Klarer Vorteil für ${vorn}`, 'Hier sollte noch etwas draufgelegt werden.'] : ['schief', `Einseitig zugunsten von ${vorn}`, 'So sollte dieser Trade nicht zustande kommen.'];
  function urteil(B = baue()) {
    const nach = t => { const weg = B.weg(t), rein = B.rein(t), alt = kaderVon(t), neu = alt.filter(i => !weg.includes(i)).concat(rein.filter(i => !istPick(i))), e0 = elf(alt), e1 = elf(neu), t0 = trio(alt, t), t1 = trio(neu, t), z = bilanz(weg, rein); return {t, weg, rein, z, d: e1.ges - e0.ges, e0, e1, t0, t1, dk: t1.w - t0.w, dp: sum(rein.filter(istPick), wert) - sum(weg.filter(istPick), wert), picks: [...weg, ...rein].some(istPick), n: neu.length - alt.length}; };
    const l = B.par.map(nach), vorn = l.reduce((x, y) => y.z.d > x.z.d ? y : x), q = Math.max(...l.map(x => Math.abs(x.z.d))), {sa, sb, pa, pb, d} = l[0].z, stufe = stufeVon(q, vorn.t); if (l.length > 2 && stufe[0] === 'fair') stufe[2] = 'Alle Teams bekommen praktisch gleich viel.';
    return {l, sa, sb, pa, pb, d, q, stufe, vorn: vorn.t, A: l[0], B: l[1]};
  }
  // NRP-Regel: Ein per Trade geholter Spieler darf in derselben Saison nicht zum alten Team zurueck
  const nrp = (i, von, zu) => !istPick(i) && (SL.transfers?.[saison] || []).some(x => x[1] === 'trade' && x[3].find(y => y[0] === von)?.[1].includes(i) && x[3].find(y => y[0] === zu)?.[2].includes(i));
  const vz = (x, n = 1) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${zahl(Math.abs(x), n)}`;
  function hinweise(u, B) {
    const l = [], ph = X.phase?.().p, alle = B.zg.map(x => x[0]);
    for (const t of B.par) { const p = B.auto(t); if (p.length) l.push(['warn', `Picks werden 1 zu 1 getauscht: ${t} gibt automatisch die letzte Runde dazu (${p.map(x => pickName(x[0]) + (B.par.length > 2 ? ` an ${x[2]}` : '')).join(' und ')}). Du kannst stattdessen einen anderen Pick wählen.`]); } if (B.par.some(t => nPicks(B.weg(t)) !== nPicks(B.rein(t)))) l.push(['warn', 'Picks müssen 1 zu 1 getauscht werden. Bei einem Team sind dafür nicht genug Picks übrig.']);
    if (ph && !MARKT.fenster().offen) l.push(['warn', `${ph.name}: Gerade sind keine Trades möglich. Du kannst aber schon planen.`]);
    if (ph?.k === 'vd') l.push(['', 'Bis zum Draft dürfen nur Keeper und Draft-Picks getauscht werden.']);
    for (const [i, von, zu] of B.zg) if (nrp(i, von, zu)) l.push(['warn', `NRP-Regel: ${name(i)} kam per Trade von ${zu} und darf in dieser Saison nicht dorthin zurück.`]);
    for (const x of u.l) {
      const neu = [...x.t1.k, x.t1.r].filter(y => y && ![...x.t0.k, x.t0.r].includes(y)); if (neu.length) l.push(['gut', `${x.t}: ${neu.map(y => y.n).join(' und ')} ${neu.length > 1 ? 'rücken' : 'rückt'} in die Keeper-Auswahl.`]);
      const raus = [...x.t0.k, x.t0.r].filter(y => y && ![...x.t1.k, x.t1.r].includes(y) && !x.weg.includes(y.id)); if (raus.length) l.push(['', `${x.t}: ${raus.map(y => y.n).join(' und ')} ${raus.length > 1 ? 'haben' : 'hat'} danach keinen Keeper-Platz mehr. Es sind nur 3 plus RKS erlaubt.`]);
      const schwach = ['QB', 'RB', 'WR', 'TE'].filter(p => u && x.e1.je[p] < x.e0.je[p] - FAIR[0] && x.e1.je[p] <= M.ersatz[p] * (p === 'RB' || p === 'WR' ? 2 : 1) * 1.08); schwach.forEach(p => l.push(['schlecht', `${x.t}: Auf ${PNAME[p]} bleibt danach nur noch Waiver-Niveau.`]));
      if (x.n > 0) l.push(['', `${x.t} bekommt ${x.n} Spieler mehr, als abgegeben ${x.n > 1 ? 'werden' : 'wird'}, und muss dafür Platz im Kader schaffen.`]);
    }
    for (const i of alle) if (M.rks[i] && !M.rksMit) l.push(['warn', `${name(i)} ist nur bei ${M.rks[i].t} RKS-berechtigt. Nach einem Tausch zählt ${name(i)} als normaler Keeper.`]);
    for (const i of alle) { const x = M.P[i]; if (x && /^(IR|PUP|Out|Sus)/.test(x.inj)) l.push(['warn', `${x.n} ${INJ[x.inj] || x.inj}.`]); }
    return l;
  }
  // Was vom bevorzugten Team noch dazukommen koennte
  function ausgleich(u) { if (u.stufe[0] === 'fair' || !V.ga.length && !V.gb.length) return []; const s = u.vorn === V.a ? 'a' : 'b', t = V[s], da = V['g' + s], g = V[s === 'a' ? 'gb' : 'ga'], neu = i => { const b = bilanz(...voll(V.a, V.b, ...(s === 'a' ? [[...da, i], g] : [g, [...da, i]]))); return Math.abs(b.d); }; return [...kaderVon(t), ...picksVon(t)].filter(i => !da.includes(i) && !(MEHR && MARKT.bindung(i))).map(i => ({i, s, w: wert(i), z: neu(i)})).filter(x => x.z <= FAIR[0]).sort((x, y) => x.z - y.z).slice(0, 4); }
  // Schmale Leiste am unteren Rand, solange das Ergebnis oben nicht im Bild ist
  const leiste = (u, B) => `<button type="button" class="taul" data-tc="zeig">${['a', 'b'].map(s => `<span style="${farbe(V[s])}">${logo(V[s], 60)}<span><b>${esc(V[s])} gibt ab</b><small>${B.weg(V[s]).map(i => esc(name(i))).join(', ') || 'Noch niemand'}</small></span></span>`).join('')}<em class="${u ? u.stufe[0] : ''}">${u ? esc(u.stufe[1]) : 'Zur Übersicht'}</em></button>`;
  const leisteAn = () => { const l = document.querySelector('.taul'), z = document.querySelector('.tvk'); if (l && z) l.classList.toggle('da', z.getBoundingClientRect().bottom < 150); };
  addEventListener('scroll', leisteAn, {passive: true}); addEventListener('resize', leisteAn);
  function evaluator() {
    requestAnimationFrame(leisteAn);
    // Angemeldet steht links immer das eigene Team
    const links = MEHR ? AN.links() : ''; if (links && V.a !== links) { const alt = V.a; V.a = links; if (V.w.length < 2 && (V.b === links || !V.b)) { V.w = []; V.b = V.b ? alt : ''; } }
    if (!TEAMS.includes(V.a)) V.a = C?.wer?.team && TEAMS.includes(C.wer.team) ? C.wer.team : TEAMS[0]; V.w = [...new Set(V.w)].filter(t => TEAMS.includes(t) && t !== V.a); if (!V.w.length) V.w = [TEAMS.includes(V.b) && V.b !== V.a ? V.b : TEAMS.find(t => t !== V.a)]; if (!V.w.includes(V.b)) V.b = V.w[0];
    for (const t in V.g) if (t !== V.a && !V.w.includes(t)) delete V.g[t]; else V.g[t] = V.g[t].filter(i => (istPick(i) ? picksVon(t) : kaderVon(t)).includes(i) && !(MEHR && MARKT.bindung(i)));
    const par = [V.a, ...V.w], viele = par.length > 2; if (V.bed.length) { const z = baue().zg, im = z.map(x => x[0]); V.bed = V.bed.filter(({dann: d}) => d.art === 'text' || par.includes(d.von) && par.includes(d.an) && !im.includes(d.neu) && (d.art !== 'pick' || z.some(x => x[0] === d.i && x[1] === d.von))); }
    const B = baue(), an = (i, t) => viele ? `<label class="tvan">an<select data-tczu="${esc(i)}" aria-label="${esc(name(i))} geht an">${optionen(ziel(i, t), par.filter(x => x !== t))}</select></label>` : '';
    const haelfte = (t, s) => { const g = V.g[t] || [], au = B.auto(t), fest = s === 'a' ? !!links : viele, kopf = fest ? s === 'a' || !viele ? `<span class="tvn1"><b>${esc(t)}</b><small>gibt ab</small></span>` : `<button type="button" class="tvn1" data-tc="auf" data-v="${esc(t)}" aria-pressed="${t === V.b}"><b>${esc(t)}</b><small>${t === V.b ? 'Kader unten' : 'gibt ab'}</small></button><button type="button" class="tvw1" data-tc="raus" data-v="${esc(t)}" aria-label="${esc(t)} aus dem Trade nehmen">×</button>` : `<label><select data-tcs="${s}" aria-label="${s === 'a' ? 'Team 1' : 'Team 2'}">${optionen(t, links ? TEAMS.filter(x => x !== links) : TEAMS)}</select><small>gibt ab</small></label>`;
      return `<div class="tvh${viele && s === 'b' && t === V.b ? ' an' : ''}" style="${farbe(t)}"><div class="tvq">${logo(t, 120)}${kopf}</div><ul>${g.map(i => zeile(i, s, false, 'weg', t).replace(/<\/li>$/, `${an(i, t)}</li>`)).join('')}${au.map(([i, , z]) => zeile(i, s, false, 'auto', t).replace(/<\/li>$/, `${viele ? `<span class="tvan">an ${esc(z)}</span>` : ''}</li>`)).join('')}${g.length + au.length ? '' : '<li class="leer">Unten antippen</li>'}</ul></div>`; };
    const da = B.da, voll2 = B.voll, u = da ? urteil(B) : null, anteil = u ? klemme(50 + u.d / 40 * 50, 4, 96) : 50, aus = voll2 && !viele ? ausgleich(u) : [], hin = voll2 ? hinweise(u, B) : []; if (voll2 && !viele && (u.pa || u.pb)) hin.push(['', `${u.pb ? V.a : V.b} hat danach ${Math.abs(u.A.n) > 1 ? `${Math.abs(u.A.n)} Kaderplätze` : 'einen Kaderplatz'} frei. Das ist im Ergebnis schon eingerechnet.`]);
    const z = (v, an = true) => `<strong class="${!an ? '' : v > .5 ? 'gut' : v < -.5 ? 'schlecht' : ''}">${an ? vz(v, 0) : '–'}</strong>`, wirkung = x => `<div class="tvw" style="${farbe(x.t)}">${logo(x.t, 60)}<b>${esc(x.t)}</b><span><small>Aufstellung</small>${z(x.d)}</span><span><small>Keeper</small>${z(x.dk)}</span><span><small>Picks</small>${z(x.dp, x.picks)}</span></div>`;
    const spalte = s => { const t = V[s], g = V.g[t] || [], l = V.picks ? picksVon(t) : kaderVon(t).sort((x, y) => wert(y) - wert(x)); return `<ul class="tvs" style="${farbe(t)}" aria-label="${V.picks ? 'Picks' : 'Kader'} ${esc(t)}">${l.map(i => zeile(i, s, g.includes(i))).join('') || '<li class="leise">Keine Picks übrig</li>'}</ul>`; };
    const waage = viele ? `<ul class="tvm" aria-label="Gewinn je Team">${u ? u.l.map(x => `<li style="${farbe(x.t)}"><b>${esc(x.t)}</b><strong class="${x.z.d > FAIR[0] ? 'gut' : x.z.d < -FAIR[0] ? 'schlecht' : ''}">${vz(x.z.d, 0)}</strong></li>`).join('') : ''}</ul>` : `<div class="tcw" style="--a:${anteil}%" role="img" aria-label="${u ? `${esc(u.vorn)} liegt um ${zahl(u.q, 1)} vorn` : ''}"><i></i></div>`;
    return `<section class="band tvk ${voll2 ? u.stufe[0] : 'leer'}" aria-live="polite"><div class="tvo">${haelfte(V.a, 'a')}${viele ? `<div class="tvv">${V.w.map(t => haelfte(t, 'b')).join('')}</div>` : haelfte(V.b, 'b')}</div>
      ${voll2 ? `${waage}<div class="tvu"><h2>${esc(u.stufe[1])}</h2><p>${viele ? u.stufe[2] : `Unterschied ${zahl(u.q, 1)}${u.q >= .05 ? ` für ${esc(u.vorn)}` : ''}`}</p></div>` : `<p class="tvn">${viele ? 'Jedes Team muss etwas abgeben und etwas bekommen.' : 'Wähle auf beiden Seiten Spieler oder Picks.'}</p>`}
      ${MEHR ? AN.bedNeu(V.bed) : ''}${da || MEHR ? `<div class="tvb">${voll2 ? AN.knopf() : ''}${MEHR ? `<label class="knopf tvplus">+ Team<select data-tcplus aria-label="Weiteres Team"><option value="">Weiteres Team</option>${optionen('', TEAMS.filter(t => !par.includes(t)))}</select></label>` : ''}${MEHR && voll2 ? '<button type="button" class="knopf" data-tc="bed">+ Bedingung</button>' : ''}${da || viele ? '<button type="button" class="knopf" data-tc="leer">Leeren</button>' : ''}</div>` : ''}</section>
      ${MEHR ? AN.bedOffen(par) : ''}${da ? leiste(voll2 ? u : null, B) : ''}<div class="wahl plf tvf" role="group" aria-label="Auswahl">${[[0, 'Spieler'], [1, `Picks ${M.j}`]].map(([v, n]) => `<button type="button" data-tc="teil" data-v="${v}" aria-pressed="${!!v === V.picks}">${n}</button>`).join('')}${viele ? V.w.map(t => `<button type="button" data-tc="auf" data-v="${esc(t)}" aria-pressed="${t === V.b}">${esc(t)}</button>`).join('') : ''}</div>
      <div class="tvl">${spalte('a')}${spalte('b')}</div>
      ${voll2 ? `<section class="band tvd"><h2>Was der Trade verändert</h2>${u.l.map(wirkung).join('')}${aus.length ? `<h3>${esc(u.vorn)} könnte ausgleichen mit</h3><p class="wahl">${aus.map(x => `<button type="button" data-tc="wahl" data-s="${esc(V[x.s])}" data-i="${esc(x.i)}">+ ${esc(name(x.i))} (${wz(x.w)})</button>`).join('')}</p>` : ''}${hin.length ? `<ul class="tch">${hin.map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>` : ''}</section>` : ''}
      <details class="band tci"><summary><h2>So entstehen die Werte</h2></summary><ul><li><b>Ein Wert für alles:</b> Jeder Spieler hat genau einen Wert, der nur aus Punkten, Stats, Spielen und dem Alter entsteht. Er steht bei jedem Spieler unter <a href="#waiver">Players</a> und gilt überall im Trade-Center.</li><li><b>Fair oder nicht:</b> Im Trade zählt die Summe aus dem Ranking, also der echte Abstand vor der Umrechnung auf die Skala. Bis ${zahl(FAIR[0], FAIR[0] % 1 ? 1 : 0)} Punkte Unterschied ist ein Trade fair, bis ${FAIR[1]} gibt es einen leichten und bis ${FAIR[2]} einen klaren Vorteil. Darüber ist er einseitig.</li><li><b>Mehrere Spieler für einen:</b> Wer weniger Spieler bekommt, hat Plätze im Kader frei. Jeder freie Platz zählt bis zu ${wz(M.platzT)}, so viel wie die Summe des Spielers auf Platz 80. So ersetzen zwei mittlere Spieler keinen Star.</li><li><b>Picks 1 zu 1:</b> Für jeden Pick muss auch einer zurückgehen, damit jeder Coach im Draft alle Picks hat. Wer keinen auswählt, gibt automatisch seine letzte Runde ab.</li><li><b>Wert der Picks:</b> Vor Runde 1 sind schon mindestens 48 Spieler weg, denn jedes Team füllt seine 3 Plätze mit Keepern oder im Pre-Draft. Mit den RKS sind es zurzeit etwa ${M.weg}. Ein Pick in Runde 1 ist also so viel wert wie die Spieler ${M.pickRang(1)} bis ${M.pickRang(1) + 15} im Schnitt (ohne K, DEF und DL).</li><li><b>RKS:</b> Ein berechtigter Rookie kostet keinen Keeper-Platz, dafür wird der gestrichene Pick abgezogen. Bei einem Tausch wandert die Berechtigung nur vor Week 6 mit.</li><li><b>Jede Woche neu:</b> Das Ranking wird dienstags neu berechnet und bleibt dann bis zum nächsten Dienstag fest. Pfeile zeigen die Veränderung zur Vorwoche.</li></ul><p class="leise">Die Werte sind eine Hilfe und keine Garantie.</p></details>`;
  }

  const besitzer = i => TEAMS.find(t => M.kader[t]?.l.includes(i)) || '';
  // Anstoss des naechsten NFL-Spiels, sobald nfl.js den Spielplan geladen hat
  const naechst = x => window.NF?.naechstes(x.p === 'DEF' ? x.id : x.v);
  const rand = t => t ? farbe(t) : '--tb:#46548a', gzl = t => `<span class="nl">${t ? logo(t, 220) : '<img class="logo" alt="" src="img/liga/BNFL.webp">'}</span>`, kurz = x => `<i class="nk">${NFLT(x.p === 'DEF' ? x.id : x.v) || '–'}</i>`;
  // ---------- Ranking: jede Statistik wird ueber Stufen in Punkte uebersetzt und addiert
  // Stufen: die sechs Werte bringen 2, 4, 6, 8, 10 und 12 Punkte, dazwischen fliessend. Alles gilt fuer 16 Spiele
  const KAT = ['pass_cmp', 'pass_yd', 'pass_td', 'rush_att', 'rush_yd', 'rush_td', 'rec_tgt', 'rec', 'rec_yd', 'rec_td', 'fgm', 'fgm_40_49', 'f50', 'xpm', 'sack', 'int', 'fum_rec', 'dtd', 'pts_allow', 'yds_allow', 'idp_tkl', 'idp_sack', 'idp_tkl_loss', 'idp_qb_hit', 'idp_ff'];
  const PASS = [[s => s.pass_cmp, [50, 150, 200, 230, 260, 330]], [s => s.pass_yd, [500, 1500, 2500, 3200, 3800, 4100]], [s => s.pass_td, [5, 10, 15, 20, 25, 30]]];
  const LAUF = [[s => s.rush_att, [30, 80, 110, 150, 180, 210]], [s => s.rush_yd, [200, 400, 600, 800, 1000, 1200]], [s => s.rush_td, [3, 5, 7, 9, 11, 15]]];
  const FANG = [[s => s.rec_tgt, [30, 60, 80, 105, 125, 150]], [s => s.rec, [20, 40, 60, 80, 100, 120]], [s => s.rec_yd, [200, 500, 800, 1000, 1200, 1400]], [s => s.rec_td, [3, 5, 7, 9, 11, 15]]];
  const STUFEN = {QB: [...PASS, ...LAUF], RB: [...LAUF, ...FANG], WR: [...FANG, ...LAUF], TE: FANG,
    K: [[s => s.fgm, [20, 24, 27, 30, 34, 38]], [s => s.fgm_40_49, [3, 6, 7, 9, 11, 13]], [s => s.f50, [1, 3, 5, 7, 10, 12]], [s => s.xpm, [24, 29, 33, 39, 47, 56]]],
    DEF: [[s => s.sack, [30, 34, 38, 42, 46, 58]], [s => s.int, [6, 9, 12, 14, 16, 21]], [s => s.fum_rec, [4, 5.5, 7, 8, 9.5, 12]], [s => s.dtd, [1, 1.5, 2, 2.5, 3.5, 5]], [s => s.pts_allow, [430, 385, 355, 330, 295, 265]], [s => s.yds_allow, [5800, 5500, 5300, 5050, 4750, 4450]]],
    DL: [[s => s.idp_tkl, [49, 53, 57, 63, 74, 80]], [s => s.idp_sack, [7, 8, 9.5, 11, 13, 16]], [s => s.idp_tkl_loss, [10, 11, 12.5, 15, 18, 23]], [s => s.idp_qb_hit, [17, 19, 21, 23, 29, 40]], [s => s.idp_ff, [1, 1.5, 2, 2.7, 3.7, 6]]]};
  const PKTE = {K: [[90, 110, 125, 140, 155, 175], [5.5, 7, 8, 9, 10, 11]], DEF: [[230, 275, 300, 335, 365, 415], [14, 17, 19, 21, 23, 26]], DL: [[55, 65, 72, 83, 95, 105], [3.5, 4, 4.5, 5.2, 6, 6.6]]}, PKT = [[50, 100, 150, 200, 300, 400], [8, 10, 12, 15, 20, 25]];
  // JAHRE: Gewicht dieser und der letzten beiden Saisons, mal Spiele. Wer verletzt fehlt, wird staerker an den Vorjahren gemessen. NEBEN: K, DEF und DL sind leicht zu ersetzen
  // Ueber der letzten Stufe geht es gleich steil weiter, damit Ausnahmespieler herausragen.
  // Gemessen wird an den Bestmarken der letzten drei Saisons: Punkte und jede Statistik der Position (ab VOLL Spielen, hochgerechnet auf 16). ANTEIL: so viel zaehlen die wirklich gesammelten Gesamtpunkte (gemessen am Besten), der Schnitt je Spiel und die Stats
  // MAX bekommt nur, wer ueberall die Bestmarke erreicht. Die Skala haengt an keinem einzelnen Spieler
  // Einen Abzug fuer verpasste Spiele gibt es nicht, wer weniger spielt, sammelt aber weniger Gesamtpunkte. SICHER: Nur wer in drei Saisons kaum gespielt hat, zaehlt anteilig, sonst waere ein einziges gutes Spiel so viel wert wie eine ganze Saison
  // Feste Skala: Wer AB von MAX moeglichen Punkten schafft, bekommt OBEN. Darueber geht es gleichmaessig bis MAX, darunter flacher bis 0 (ENG: 1 = im selben Verhaeltnis wie die Summe, kleiner = Abstaende enger). Kein Platz und kein Spieler ist festgelegt
  // e.summe ist der Stand davor, mit den echten Abstaenden: Danach rechnet der Trade Evaluator
  // Zukunft fuer Keeper: Wie viel ihrer Punkte haben Spieler in diesem Alter zwei und drei Saisons spaeter noch geholt? Gemessen an allen Stammspielern der NFL-Saisons 2013 bis 2025
  // (QB ab 180, RB und WR ab 110, TE ab 80 BNFL-Punkten, jeder Spieler zaehlt gleich, wer aufhoert zaehlt 0), je Position verglichen mit 24-Jaehrigen, danach nie wieder steigend.
  // Erster Eintrag = 24 Jahre und juenger, dann ein Eintrag je Jahr. ZUKUNFT: so stark zaehlt das. K, DEF und DL (und Spieler ohne Alter) bekommen den Mittelwert MITTE
  const ALTER = {QB: [1, 1, 1, 1, .96, .96, .96, .96, .96, .93, .9, .9, .82, .64, .57], RB: [1, .9, .8, .69, .59, .51, .5, .48, .42], WR: [1, .9, .79, .7, .64, .6, .55, .44, .33, .29, .29, .29, .11, .02], TE: [1, .95, .95, .92, .78, .72, .72, .68, .58, .49, .48, .48, .38, .11]}, ZUKUNFT = .4, MITTE = .82;
  const zukunft = (p, a) => { const k = ALTER[p]; if (!k || !a) return MITTE; const x = klemme(a - 24, 0, k.length - 1), i = Math.floor(x); return k[i] + ((k[i + 1] ?? k[i]) - k[i]) * (x - i); };
  const OBEN = 90, AB = 70, ENG = .6;
  const MAX = 101, ANTEIL = {ges: .4, schnitt: .1, stats: .5}, VOLL = 8, SICHER = 4;
  const JAHRE = [1, .15, .05], NEBEN = .45, SPIELE = 6;
  const stufe = (v, g) => { const ab = g[5] < g[0], f = ab ? -1 : 1; v *= f; if (v < g[0] * f) return ab ? 0 : klemme(v / g[0] * 2, 0, 2); for (let i = 1; i < 6; i++) if (v < g[i] * f) return 2 * i + 2 * (v - g[i - 1] * f) / ((g[i] - g[i - 1]) * f); return Math.min(18, 12 + 2 * (v - g[5] * f) / ((g[5] - g[4]) * f)); };
  const ladeAlt = () => altLaedt ||= Promise.all([1, 2].map(k => fetch(`https://api.sleeper.app/v1/stats/nfl/regular/${M.statS - k}`).then(r => { if (!r.ok) throw r.status; return r.json(); }))).then(x => { alt = x; altFehler = false; }).catch(() => { altFehler = true; altLaedt = null; });
  function rangfolge(alle) {
    const l = [], top = {}, topP = {}, topG = {}, art = p => PKTE[p] ? p : '';
    const saisons = x => [[x.pts, x.gp], [x.p1, x.g1], [x.p2, x.g2]].map(([p, gp], i) => { const s = {_p: p, gp}; for (const k in x.st[i]) s[KAT[k]] = x.st[i][k]; return s; }), punktstufe = (p, v) => { const [a, b] = PKTE[p] || PKT; return stufe(v, a) + stufe(v / 16, b); };
    // Bestmarken: je Position die hoechste Stufe jeder Statistik. TEs werden an den WRs gemessen, die Punkte an allen von QB bis TE
    for (const x of alle) for (const s of saisons(x)) if (s.gp >= VOLL) { topP[art(x.p)] = Math.max(topP[art(x.p)] || 0, punktstufe(x.p, s._p / s.gp * 16)); for (const p of x.p === 'WR' ? ['WR', 'TE'] : [x.p]) STUFEN[p].forEach(([f, gr], i) => { (top[p] ||= [])[i] = Math.max(top[p][i] || 0, stufe((f(s) || 0) / s.gp * 16, gr)); }); }
    const gesamt = x => [x.pts, x.p1, x.p2].reduce((q, p, i) => q + (p || 0) * JAHRE[i], 0); for (const x of alle) topG[art(x.p)] = Math.max(topG[art(x.p)] || 0, gesamt(x));
    for (const x of alle) {
      const js = saisons(x), JG = JAHRE.map((w, i) => i ? w : w * (js[1].gp || js[2].gp ? Math.min(1, (x.gp || 0) / SPIELE) : 1)), g = js.map((s, i) => (s.gp || 0) * JG[i]), G = sum(g), sicher = Math.min(1, G / SICHER);
      const auf16 = f => G ? js.reduce((q, s, i) => q + (s.gp ? (f(s) || 0) * JG[i] : 0), 0) / G * 16 : 0, mal = MAX * sicher * (skill(x) ? 1 : NEBEN), p16 = auf16(s => s._p);
      if (!G) continue;
      const e = {id: x.id, y: x.y, p: x.p, v: x.v, p16, schnitt: js.map(s => s.gp ? s._p / s.gp : null), gp: x.gp, G, pges: Math.max(0, gesamt(x)) / (topG[art(x.p)] || Infinity) * ANTEIL.ges * mal, pkte: Math.min(1, punktstufe(x.p, p16) / (topP[art(x.p)] || Infinity)) * ANTEIL.schnitt * mal, stats: Math.min(1, sum(STUFEN[x.p], ([f, gr]) => stufe(auf16(f), gr)) / (sum(top[x.p] || []) || Infinity)) * ANTEIL.stats * mal}; e.fut = zukunft(x.p, x.a); e.summe = (e.pges + e.pkte + e.stats) * (1 - ZUKUNFT + ZUKUNFT * e.fut); l.push(e);
    }
    for (const e of l) e.ges = e.summe >= AB ? OBEN + (e.summe - AB) / (MAX - AB) * (MAX - OBEN) : (Math.max(0, e.summe) / AB) ** ENG * OBEN;
    for (const p of POS) l.filter(e => e.p === p).sort((a, b) => b.ges - a.ges).forEach((e, i) => { e.pr = i + 1; });
    return l.sort((a, b) => b.ges - a.ges).map((e, i) => Object.assign(e, {nr: i + 1}));
  }
  // ---------- Fenster mit allen Stats eines Spielers
  const NAMEN = {pass_att: 'Pässe', pass_cmp: 'Completions', cmp_pct: 'Quote in %', pass_yd: 'Passing Yards', pass_td: 'Passing TD', pass_int: 'Interceptions', pass_int_td: 'Pick Six', pass_sack: 'Sacks kassiert', pass_rtg: 'Passer Rating', pass_ypa: 'Yards je Pass', pass_lng: 'Längster Pass', pass_fd: 'First Downs (Pass)', pass_2pt: '2-Point (Pass)', pass_rz_att: 'Red-Zone-Pässe', pass_air_yd: 'Air Yards (Pass)', rush_att: 'Rushes', rush_yd: 'Rushing Yards', rush_td: 'Rushing TD', rush_ypa: 'Yards je Rush', rush_lng: 'Längster Rush', rush_fd: 'First Downs (Rushing)', rush_yac: 'Yards nach Kontakt', rush_btkl: 'Broken Tackles', rush_rz_att: 'Red-Zone-Rushes', rush_2pt: '2-Point (Rushing)', rush_40p: 'Rushes 40+', rec_tgt: 'Targets', rec: 'Catches', rec_yd: 'Receiving Yards', rec_td: 'Receiving TD', rec_ypr: 'Yards je Catch', rec_ypt: 'Yards je Target', rec_lng: 'Längster Catch', rec_fd: 'First Downs (Receiving)', rec_yar: 'Yards nach Catch', rec_air_yd: 'Air Yards (Receiving)', rec_drop: 'Drops', rec_rz_tgt: 'Red-Zone-Targets', rec_2pt: '2-Point (Receiving)', rec_40p: 'Catches 40+', fum: 'Fumbles', fum_lost: 'Fumbles Lost', off_snp: 'Snaps', gs: 'Starts', fgm: 'Field Goals', fga: 'FG-Versuche', fgmiss: 'FG verfehlt', fgm_pct: 'FG-Quote in %', fgm_lng: 'Längstes FG', fgm_0_19: 'FG 0 bis 19', fgm_20_29: 'FG 20 bis 29', fgm_30_39: 'FG 30 bis 39', fgm_40_49: 'FG 40 bis 49', fgm_50_59: 'FG 50 bis 59', fgm_60p: 'FG 60+', fgm_50p: 'FG 50+', xpm: 'Extra Points', xpa: 'XP-Versuche', xpmiss: 'XP verfehlt', sack: 'Sacks', int: 'Interceptions', fum_rec: 'Fumble Recoveries', ff: 'Forced Fumbles', def_td: 'Defense-TD', def_st_td: 'Special-Teams-TD', safe: 'Safeties', blk_kick: 'Blocked Kicks', tkl_loss: 'Tackles for Loss', qb_hit: 'QB-Hits', pts_allow: 'Punkte zugelassen', yds_allow: 'Yards zugelassen', pts_allow_0: 'Spiele zu 0', pts_allow_1_6: 'Spiele 1 bis 6 Pkt', pts_allow_7_13: 'Spiele 7 bis 13 Pkt', pts_allow_14_20: 'Spiele 14 bis 20 Pkt', pts_allow_21_27: 'Spiele 21 bis 27 Pkt', pts_allow_28_34: 'Spiele 28 bis 34 Pkt', pts_allow_35p: 'Spiele 35+ Pkt', def_4_and_stop: '4th-Down-Stopps', def_3_and_out: '3 and Out', def_pass_def: 'Passes Defended', idp_tkl: 'Tackles', idp_tkl_solo: 'Solo-Tackles', idp_tkl_ast: 'Assist-Tackles', idp_tkl_loss: 'Tackles for Loss', idp_sack: 'Sacks', idp_sack_yd: 'Sack-Yards', idp_qb_hit: 'QB-Hits', idp_ff: 'Forced Fumbles', idp_fum_rec: 'Fumble Recoveries', idp_int: 'Interceptions', idp_pass_def: 'Passes Defended', idp_def_td: 'Touchdowns', idp_safe: 'Safeties', def_snp: 'Snaps', kr_yd: 'Kick-Return-Yards', pr_yd: 'Punt-Return-Yards', st_td: 'Special-Teams-TD'};
  // Das Fenster selbst steht in spielerkarte.js
  const spieler = window.SPIELERKARTE({A, M: () => M, besitzer, naechst, gzl, rand, verl, wz, pfeil, diff, skill, zukunft, klemme, NAMEN});

  // ---------- Seite und Bedienung
  const AN = !window.ANGEBOTE ? {knopf: () => '', start: () => '', vergiss() {}, seite: () => '', links: () => ''} : window.ANGEBOTE({...A, TEAMS, V, baue, wz, wert, geladen: () => !!M, sp: i => SL.spieler[i] || [M?.P[i]?.n || i, M?.P[i]?.p || '', M?.P[i]?.v || ''], stufe: l => { const d = l.map(([t, weg, rein]) => [bilanz(weg, rein).d, t]), vorn = d.reduce((x, y) => y[0] > x[0] ? y : x); return stufeVon(Math.max(...d.map(x => Math.abs(x[0]))), vorn[1]); }});
  S.trade = (ansicht = '') => {
    const an = ansicht === 'angebote' ? ansicht : '', h = `<h1 class="nur">${{'': 'Trade', angebote: FAN.nur ? 'Bedingungen' : 'Trade-Angebote'}[an]}</h1>`;
    if (!SL?.liga) return h + '<section class="band"><p>Die Daten von Sleeper fehlen gerade.</p></section>'; lade();
    if (!M) return h + `<section class="band" aria-live="polite"><p>${fehler ? `${fehler} <button type="button" class="knopf" data-tc="neu">Noch einmal versuchen</button>` : 'Kader und Stats werden geladen …'}</p></section>`;
    return `<div class="tc">${h}${an === 'angebote' ? AN.seite() : evaluator()}${quelle()}</div>`;
  };
  // Oben waechst die Auswahl mit. Die angetippte Zeile bleibt trotzdem an ihrer Stelle
  const neu = fokus => { const f = () => fokus && seite().querySelector(fokus), y = f()?.getBoundingClientRect().top; zeige(true); const e = f(); if (!e) return; e.focus({preventScroll: true}); if (e.matches('.tvz')) scrollBy({top: e.getBoundingClientRect().top - y, behavior: 'instant'}); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tc]'); if (!b) return; if (b.dataset.tc === 'zeig') return document.querySelector('.tvk')?.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); const {tc, v, s, i} = b.dataset, q = `[data-tc="${tc}"]` + (v !== undefined ? `[data-v="${CSS.escape(v)}"]` : '') + (i ? `[data-s="${CSS.escape(s)}"][data-i="${CSS.escape(i)}"]` : '');
    if (tc === 'wahl') { const g = V.g[s] || []; V.g[s] = g.includes(i) ? g.filter(x => x !== i) : [...g, i]; V.zu[i] = s === V.a ? V.b : V.a; return neu(q); }
    if (tc === 'weg') { V.g[s] = (V.g[s] || []).filter(x => x !== i); return neu(); }
    if (tc === 'auf') { V.b = v; return neu(q); }
    if (tc === 'raus') { V.w = V.w.filter(t => t !== v); return neu(); }
    if (tc === 'bed') { const B = baue(); return BED.dialog({par: B.par, zg: B.zg, da: V.bed, esc, fertig: x => { V.bed = [...V.bed, x]; neu(); }}); }
    if (tc === 'bedweg') { V.bed = V.bed.filter((_, k) => k !== +v); return neu(); }
    if (tc === 'teil') { V.picks = v === '1'; return neu(q); }
    if (tc === 'leer') { AN.vergiss(); V.w = [V.b]; V.g = {}; V.bed = []; return neu(); }
    if (tc === 'neu') { lade(true); b.disabled = true; b.textContent = 'Wird geladen …'; return; }
    if (tc === 'spieler') return spieler(i);
  });
  document.addEventListener('change', e => { const D = e.target.dataset || {}, s = D.tcs, v = e.target.value; if (D.tczu) { V.zu[D.tczu] = v; return neu(`[data-tczu="${CSS.escape(D.tczu)}"]`); } if (D.tcplus !== undefined) { if (v) { V.w = [...V.w, v]; V.b = v; neu(); } return; } if (!s) return;
    const alt = V[s], o = s === 'a' ? 'b' : 'a'; if (V[o] === v) { [V.a, V.b] = [V.b, V.a]; V.w = V.w.map(t => t === V.a ? V.b : t); } else { V[s] = v; V.w = V.w.map(t => t === alt ? v : t); } neu(`[data-tcs="${s}"]`); });
  // Spielerfenster von ueberall oeffnen (Suche, News). Die Werte werden dafuer bei Bedarf erst geladen
  async function oeffne(i) { document.body.classList.add('holt'); try { await lade(); } finally { document.body.classList.remove('holt'); } if (M?.P[i]) spieler(i); else location.hash = '#waiver'; }
  // Aus der Spieleruebersicht: Trade um einen Spieler bauen, der schon vergeben ist
  // Laeuft auf der Trade-Seite schon ein Entwurf mit dem Team, kommt der Spieler dazu. Ein eigener Spieler steht links auf der eigenen Seite
  const imEntwurf = von => /^#trade$/.test(location.hash) && [V.a, ...V.w].includes(von) && [V.a, ...V.w].some(t => V.g[t]?.length), drin = (i, von) => imEntwurf(von) && !!V.g[von]?.includes(i);
  async function um(i, von, ich) { try { await lade(); } catch {} if (imEntwurf(von)) { if (!drin(i, von)) { V.g[von] = [...(V.g[von] || []), i]; V.zu[i] = von === V.a ? V.b : V.a; } if (von !== V.a) V.b = von; return zeige(true); }
    AN.vergiss(); V.picks = false; if (von === ich) { V.a = ich; if (!TEAMS.includes(V.b) || V.b === ich) V.b = TEAMS.find(t => t !== ich); V.w = [V.b]; V.bed = []; V.g = {[ich]: [i]}; if (location.hash === '#trade') zeige(true); else location.hash = '#trade'; return; }
    if (TEAMS.includes(ich)) V.a = ich; V.b = von; if (V.a === V.b) V.a = TEAMS.find(t => t !== von); V.w = [von]; V.bed = []; V.g = {[von]: [i]}; if (location.hash === '#trade') zeige(true); else location.hash = '#trade'; }
  return {um, imEntwurf, drin, angebote: AN, get M() { return M; }, lade: () => Promise.resolve(lade()), oeffne, diff: i => M ? diff(i) : null, pfeil: i => M ? pfeil(i) : '', picksVon, auto, wert, trio, elf, urteil, nutzen, V};
};
