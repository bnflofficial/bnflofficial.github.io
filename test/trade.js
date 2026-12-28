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
  let M = null, ROH = null, laedt = null, fehler = '';
  const setze = x => { ROH = structuredClone(x); return rechne(x); };
  // Nach Trades und Zugaengen in dieser App: Kader und Picks austauschen und neu rechnen, ohne alles neu zu laden
  addEventListener('bnfl-markt', () => { if (!ROH || !MARKT.d) return; const d = MARKT.d; for (const n in d.kader) ROH.kader[teamVon[n]] = {l: [...d.kader[n], ...d.ir[n]], s: (ROH.kader[teamVon[n]]?.s || []).filter(i => d.kader[n].includes(i)), ir: [...d.ir[n]]}; if (d.picks) ROH.picks = d.picks.map(([j, r, v, b]) => [j, r, teamVon[v], teamVon[b]]); for (const k in vor) delete vor[k]; M = rechne(structuredClone(ROH)); if (location.hash.startsWith('#trade') && !document.querySelector('dialog[open]')) neu(); });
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
    if (laedt || M && !neu && Date.now() - M.z < FRISCH) return laedt;
    if (!M && !neu) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v === VERSION && x.saison === saison && Date.now() - x.z < FRISCH) return laedt = wochenstand().then(() => { M = setze(x); }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); }); } catch {}
    fehler = ''; return laedt = Promise.all([hole(), wochenstand()]).then(([x]) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} M = setze(x); }).catch(e => { console.warn('Trade-Center:', e); fehler = M ? '' : 'Die Daten von Sleeper sind gerade nicht erreichbar.'; }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); });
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
    const b = bewerte(alle, x => W ? W.sp[x.id] : [x.pts, x.gp, x.vor, x.wp, x.inj, x.mr, x.md, x.tr, x.a, 0, 0, 0, 0, live(x.s)]), v = W?.alt?.sp && Object.values(W.alt.sp).some(z => z[13]) && bewerte(alle, x => W.alt.sp[x.id]), va = v && Object.fromEntries(v.alle.map(x => [x.id, x]));
    for (const y of b.alle) { const x = d.P[y.id]; for (const k of ['W', 'T', 'kr', 'p1', 'g1', 'p2', 'g2']) x[k] = y[k]; x.a = y.a || x.a;
      if (v) x.alt = va[x.id].W; }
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
  const diff = i => { const x = M.P[i]; return x?.alt === undefined ? null : x.W - x.alt; }, pfeil = i => { const d = diff(i); return d === null || Math.abs(d) < .5 ? '' : `<i class="tcpf ${d > 0 ? 'gut' : 'schlecht'}" title="Veränderung zur Vorwoche">${d > 0 ? '▲' : '▼'} ${zahl(Math.abs(d), Math.abs(d) < 9.95 ? 1 : 0)}</i>`; };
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
  // Dasselbe fuer die Suche nach Vorschlaegen: der Kader ist einmal nach Wert sortiert, je Tausch reicht dann ein Durchgang. K, DEF und DL bleiben gleich
  function schnell(ids, t) {
    const l = ids.filter(i => !istPick(i)).map(i => M.P[i]).sort((a, b) => b.W - a.W), pw = i => Math.max(0, wert(i) - M.platz), picks = sum(ids.filter(istPick), pw), E = M.ersatz, eflex = Math.max(...FLEX.map(p => E[p])), fest = elf(l.map(x => x.id)).je, basis = fest.K + fest.DEF + fest.DL;
    return (weg, rein) => {
      const neu = rein.filter(i => !istPick(i)).map(i => M.P[i]).sort((a, b) => b.W - a.W), n = {QB: 1, RB: 2, WR: 2, TE: 1}, top = [], je = {QB: 2, TE: 2, RB: 4, WR: 4}, rk = []; let q = basis + picks, flex = 0, a = 0, b = 0;
      for (const i of weg) if (istPick(i)) q -= pw(i); for (const i of rein) if (istPick(i)) q += pw(i);
      while (a < l.length || b < neu.length) { const x = b < neu.length && (a >= l.length || neu[b].W > l[a].W) ? neu[b++] : l[a++]; if (weg.includes(x.id)) continue;
        if (n[x.p] > 0) { n[x.p]--; q += Math.max(x.W, E[x.p]); } else if (!flex && n[x.p] === 0 && x.p !== 'QB') flex = x.W;
        if (top.length < 8 && je[x.p]-- > 0) top.push(x); const r = M.rks[x.id]; if (r && (r.t === t || M.rksMit)) rk.push([x, r]); }
      for (const p in n) q += n[p] * E[p]; q += Math.max(flex, eflex);
      const kern = k => Math.max(k[0]?.W || 0, M.preDraft) + Math.max(k[1]?.W || 0, M.preDraft) + Math.max(k[2]?.W || 0, M.preDraft); let w = kern(behalte(top));
      for (const [x, r] of rk) w = Math.max(w, kern(behalte(top, x)) + x.W - M.pick(r.pick.r || RUNDEN)); return q + w;
    };
  }
  // Picks werden immer 1 zu 1 getauscht, damit jeder Coach im Draft gleich viele behaelt. Fehlt auf einer Seite einer, geht ihre letzte Runde mit
  const nPicks = l => l.filter(istPick).length, letzter = (t, weg, n) => picksVon(t).filter(i => !weg.includes(i)).sort((a, b) => PK(b).r - PK(a).r || (PK(b).von === t) - (PK(a).von === t)).slice(0, Math.max(0, n));
  const auto = (a, b, ga, gb) => { const d = nPicks(ga) - nPicks(gb); return {a: letzter(a, ga, -d), b: letzter(b, gb, d)}; }, voll = (a, b, ga, gb) => { const x = auto(a, b, ga, gb); return [[...ga, ...x.a], [...gb, ...x.b]]; };
  // Vergleich zweier Pakete. Wer weniger Spieler bekommt, behaelt Kaderplaetze frei: je Platz zaehlt M.platzT, hoechstens aber so viel wie der ueberzaehlige Spieler
  function bilanz(ga, gb) {
    const sa1 = ga.filter(i => !istPick(i)), sb1 = gb.filter(i => !istPick(i)), frei = (mehr, n) => n > 0 ? sum(mehr.map(tausch).sort((a, b) => a - b).slice(0, n), v => Math.min(v, M.platzT)) : 0, pa = frei(sb1, sb1.length - sa1.length), pb = frei(sa1, sa1.length - sb1.length), sa = sum(ga, tausch) + pa, sb = sum(gb, tausch) + pb;
    return {sa, sb, pa, pb, d: sb - sa};
  }

  // ---------- Bausteine
  const V = {a: '', b: '', ga: [], gb: [], t: '', p: '', sort: 'wert', ab: true};
  const bild = (id, p) => `<span class="sf">${A.spielerBild(id, p, besitzer(id))}</span>`;
  const INJ = {Questionable: 'fraglich', Doubtful: 'sehr fraglich', Out: 'fällt aus', IR: 'verletzt (IR)', PUP: 'verletzt (PUP)', Sus: 'gesperrt', NA: 'nicht dabei'}, verl = x => x.inj ? `<span class="tcv">${esc(INJ[x.inj] || x.inj)}</span>` : '';
  const quelle = () => `<p class="leise tcq">${M.stand ? `Ranking vom ${new Date(M.stand.ab + 'T12:00').toLocaleDateString('de-DE', {day: 'numeric', month: 'long'})}${M.stand.woche ? `, nach Week ${M.stand.woche}` : ''}. Neu berechnet wird jeden Dienstag. ` : ''}Kader und Stats von heute, ${new Date(M.z).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr. Kader und Stats: Sleeper. Alter: <a href="https://fantasycalc.com" target="_blank" rel="noopener">FantasyCalc</a>. <button type="button" class="tcl" data-tc="neu">Neu laden</button></p>`;
  const optionen = (wahl, l = TEAMS) => l.map(t => `<option ${t === wahl ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const zeile = (i, an, attr) => { const v = wz(wert(i)); if (istPick(i)) { const p = PK(i); return `<li><button type="button" ${attr} aria-pressed="${an}"><span class="tcr">R${p.r}</span><span><b>${pickName(i)}</b><small>ca. Spieler ${M.pickRang(p.r)} bis ${M.pickRang(p.r) + 15}${p.von !== V.a && p.von !== V.b || !attr.includes(`data-s="${p.von === V.a ? 'a' : 'b'}"`) ? `, von ${esc(p.von)}` : ''}</small></span><em>${v}</em></button></li>`; }
    const x = M.P[i]; return `<li><button type="button" ${attr} aria-pressed="${an}">${bild(i, x.p)}<span><b>${esc(x.n)}</b><small>${posi(x.p)} ${kurz(x)} ${x.gp ? zahl(x.pts / x.gp, 1) + ' Pkt/Spiel' : ''}${M.rks[i] ? ' · RKS' : ''} ${verl(x)}</small></span><em>${v}${pfeil(i)}</em></button></li>`; };
  const name = i => istPick(i) ? pickName(i) : M.P[i]?.n || i;

  // ---------- Trade Evaluator
  // FAIR: bis zu diesem Unterschied ist ein Trade fair, ein leichter und ein klarer Vorteil. Gilt fuer alle Trades gleich
  const FAIR = [4, 8, 16];
  const stufeVon = (q, vorn) => q <= FAIR[0] ? ['fair', 'Fairer Trade', 'Beide Seiten bekommen praktisch gleich viel.'] : q <= FAIR[1] ? ['leicht', `Leichter Vorteil für ${vorn}`, 'Noch im Rahmen, eine Kleinigkeit gleicht es aus.'] : q <= FAIR[2] ? ['klar', `Klarer Vorteil für ${vorn}`, 'Hier sollte noch etwas draufgelegt werden.'] : ['schief', `Einseitig zugunsten von ${vorn}`, 'So sollte dieser Trade nicht zustande kommen.'];
  function urteil() {
    const {a, b} = V, [ga, gb] = voll(a, b, V.ga, V.gb), {sa, sb, pa, pb, d} = bilanz(ga, gb), q = Math.abs(d), vorn = d > 0 ? a : b, stufe = stufeVon(q, vorn);
    const nach = (t, weg, rein) => { const alt = kaderVon(t), neu = alt.filter(i => !weg.includes(i)).concat(rein.filter(i => !istPick(i))), e0 = elf(alt), e1 = elf(neu), t0 = trio(alt, t), t1 = trio(neu, t); return {t, d: e1.ges - e0.ges, e0, e1, t0, t1, dk: t1.w - t0.w, dp: sum(rein.filter(istPick), wert) - sum(weg.filter(istPick), wert), picks: [...weg, ...rein].some(istPick), n: neu.length - alt.length}; };
    return {sa, sb, pa, pb, d, q, stufe, vorn, A: nach(a, ga, gb), B: nach(b, gb, ga)};
  }
  // NRP-Regel: Ein per Trade geholter Spieler darf in derselben Saison nicht zum alten Team zurueck
  const nrp = (i, von, zu) => !istPick(i) && (SL.transfers?.[saison] || []).some(x => x[1] === 'trade' && x[3].find(y => y[0] === von)?.[1].includes(i) && x[3].find(y => y[0] === zu)?.[2].includes(i));
  const vz = (x, n = 1) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${zahl(Math.abs(x), n)}`;
  function hinweise(u) {
    const l = [], {a, b, ga, gb} = V, ph = X.phase?.().p, au = auto(a, b, ga, gb), fehlt = Math.abs(nPicks(ga) - nPicks(gb)) - au.a.length - au.b.length;
    for (const [t, p] of [[a, au.a], [b, au.b]]) if (p.length) l.push(['warn', `Picks werden 1 zu 1 getauscht: ${t} gibt automatisch die letzte Runde dazu (${p.map(pickName).join(' und ')}). Du kannst stattdessen einen anderen Pick wählen.`]); if (fehlt > 0) l.push(['warn', 'Picks müssen 1 zu 1 getauscht werden. Auf einer Seite sind dafür nicht genug Picks übrig.']);
    if (ph && !MARKT.fenster().offen) l.push(['warn', `${ph.name}: Gerade sind keine Trades möglich. Du kannst aber schon planen.`]);
    if (ph?.k === 'vd') l.push(['', 'Bis zum Draft dürfen nur Keeper und Draft-Picks getauscht werden.']);
    for (const [von, zu, g] of [[a, b, ga], [b, a, gb]]) for (const i of g) if (nrp(i, von, zu)) l.push(['warn', `NRP-Regel: ${name(i)} kam per Trade von ${zu} und darf in dieser Saison nicht dorthin zurück.`]);
    for (const x of [u.A, u.B]) {
      if (Math.abs(x.d) >= 1) l.push([x.d > 0 ? 'gut' : 'schlecht', `${x.t}: Die beste Aufstellung verändert sich um ${vz(x.d, 0)} im Wert.`]);
      const neu = [...x.t1.k, x.t1.r].filter(y => y && ![...x.t0.k, x.t0.r].includes(y)); if (neu.length) l.push(['gut', `${x.t}: ${neu.map(y => y.n).join(' und ')} ${neu.length > 1 ? 'rücken' : 'rückt'} in die Keeper-Auswahl.`]);
      const raus = [...x.t0.k, x.t0.r].filter(y => y && ![...x.t1.k, x.t1.r].includes(y) && !(x.t === a ? ga : gb).includes(y.id)); if (raus.length) l.push(['', `${x.t}: ${raus.map(y => y.n).join(' und ')} ${raus.length > 1 ? 'haben' : 'hat'} danach keinen Keeper-Platz mehr. Es sind nur 3 plus RKS erlaubt.`]);
      const schwach = ['QB', 'RB', 'WR', 'TE'].filter(p => u && x.e1.je[p] < x.e0.je[p] - FAIR[0] && x.e1.je[p] <= M.ersatz[p] * (p === 'RB' || p === 'WR' ? 2 : 1) * 1.08); schwach.forEach(p => l.push(['schlecht', `${x.t}: Auf ${PNAME[p]} bleibt danach nur noch Waiver-Niveau.`]));
      if (x.n > 0) l.push(['', `${x.t} bekommt ${x.n} Spieler mehr, als abgegeben ${x.n > 1 ? 'werden' : 'wird'}, und muss dafür Platz im Kader schaffen.`]);
    }
    for (const i of [...ga, ...gb]) if (M.rks[i] && !M.rksMit) l.push(['warn', `${name(i)} ist nur bei ${M.rks[i].t} RKS-berechtigt. Nach einem Tausch zählt ${name(i)} als normaler Keeper.`]);
    for (const i of [...ga, ...gb]) { const x = M.P[i]; if (x && /^(IR|PUP|Out|Sus)/.test(x.inj)) l.push(['warn', `${x.n} ${INJ[x.inj] || x.inj}.`]); }
    return l;
  }
  // Was vom bevorzugten Team noch dazukommen koennte
  function ausgleich(u) { if (u.stufe[0] === 'fair' || !V.ga.length && !V.gb.length) return []; const s = u.vorn === V.a ? 'a' : 'b', t = V[s], da = V['g' + s], g = V[s === 'a' ? 'gb' : 'ga'], neu = i => { const b = bilanz(...voll(V.a, V.b, ...(s === 'a' ? [[...da, i], g] : [g, [...da, i]]))); return Math.abs(b.d); }; return [...kaderVon(t), ...picksVon(t)].filter(i => !da.includes(i)).map(i => ({i, s, w: wert(i), z: neu(i)})).filter(x => x.z <= FAIR[0]).sort((x, y) => x.z - y.z).slice(0, 4); }
  // Uebersicht der Auswahl: grosse Karten beim Ergebnis, dazu eine schmale Leiste am unteren Rand, solange das Ergebnis noch nicht im Bild ist
  const auswahl = () => `<div class="tau">${['a', 'b'].map(s => { const t = V[s], au = auto(V.a, V.b, V.ga, V.gb)[s], g = [...V['g' + s], ...au]; return `<div style="${farbe(t)}"><h3>${logo(t, 60)}<span><b>${esc(t)}</b><small>gibt ab</small></span></h3>${g.length ? `<ul>${g.map(i => { const p = istPick(i), x = M.P[i], n = p ? pickName(i) : x.n; const x2 = au.includes(i); return `<li><button type="button" ${x2 ? 'disabled class="auto"' : `data-tc="weg" data-s="${s}" data-i="${esc(i)}" aria-label="${esc(n)} entfernen"`}>${p ? `<span class="tcr">R${PK(i).r}</span>` : bild(i, x.p)}<span><b>${esc(n)}</b><small>${x2 ? 'Automatisch, 1 zu 1' : p ? 'Draft-Pick' : `${posi(x.p)} ${kurz(x)} ${verl(x)}`}</small></span><em>${wz(wert(i))}</em>${x2 ? '' : '<i aria-hidden="true">×</i>'}</button></li>`; }).join('')}</ul>` : '<p>Noch niemand ausgewählt</p>'}</div>`; }).join('<span class="tauf" aria-hidden="true">⇄</span>')}</div>`;
  const leiste = u => `<button type="button" class="taul" data-tc="zeig">${['a', 'b'].map(s => `<span style="${farbe(V[s])}">${logo(V[s], 60)}<span><b>${esc(V[s])} gibt ab</b><small>${[...V['g' + s], ...auto(V.a, V.b, V.ga, V.gb)[s]].map(i => esc(name(i))).join(', ') || 'Noch niemand'}</small></span></span>`).join('')}<em class="${u ? u.stufe[0] : ''}">${u ? esc(u.stufe[1]) : 'Zur Übersicht'}</em></button>`;
  const leisteAn = () => { const l = document.querySelector('.taul'), z = document.querySelector('.tau'); if (l && z) l.classList.toggle('da', z.getBoundingClientRect().top > innerHeight - 150); };
  addEventListener('scroll', leisteAn, {passive: true}); addEventListener('resize', leisteAn);
  function evaluator() {
    requestAnimationFrame(leisteAn);
    if (!TEAMS.includes(V.a)) V.a = C?.wer?.team && TEAMS.includes(C.wer.team) ? C.wer.team : TEAMS[0]; if (!TEAMS.includes(V.b) || V.b === V.a) V.b = TEAMS.find(t => t !== V.a);
    for (const s of ['a', 'b']) V['g' + s] = V['g' + s].filter(i => istPick(i) ? picksVon(V[s]).includes(i) : kaderVon(V[s]).includes(i));
    const spalte = s => { const t = V[s], g = V['g' + s], sort = (x, y) => wert(y) - wert(x); return `<section class="tcs" style="${farbe(t)}"><header>${logo(t, 90)}<label><span>${s === 'a' ? 'Team 1 gibt ab' : 'Team 2 gibt ab'}</span><select data-tcs="${s}">${optionen(t)}</select></label><b title="Summe">${wz(sum([...g, ...auto(V.a, V.b, V.ga, V.gb)[s]], wert))}</b></header>
      <ul class="tck" data-scroll="${s}" tabindex="0" aria-label="Kader ${esc(t)}">${kaderVon(t).sort(sort).map(i => zeile(i, g.includes(i), `data-tc="wahl" data-s="${s}" data-i="${esc(i)}"`)).join('')}<li class="tct">Draft-Picks ${M.j}</li>${picksVon(t).map(i => zeile(i, g.includes(i), `data-tc="wahl" data-s="${s}" data-i="${esc(i)}"`)).join('')}</ul></section>`; };
    const da = V.ga.length + V.gb.length, u = da ? urteil() : null, anteil = u ? klemme(50 + u.d / 40 * 50, 4, 96) : 50, aus = u && V.ga.length && V.gb.length ? ausgleich(u) : [];
    const effekt = x => `<div style="${farbe(x.t)}">${logo(x.t, 60)}<b>${esc(x.t)}</b><span><small>Aufstellung</small><strong class="${x.d > .5 ? 'gut' : x.d < -.5 ? 'schlecht' : ''}">${vz(x.d, 0)}</strong><small>Wert</small></span><span><small>Keeper-Kern</small><strong class="${x.dk > .5 ? 'gut' : x.dk < -.5 ? 'schlecht' : ''}">${vz(x.dk, 0)}</strong><small>Wert</small></span>${x.picks ? `<span><small>Picks</small><strong class="${x.dp > .5 ? 'gut' : x.dp < -.5 ? 'schlecht' : ''}">${vz(x.dp, 0)}</strong><small>Wert</small></span>` : ''}</div>`;
    return `<div class="tce">${spalte('a')}${spalte('b')}</div>
      ${da ? leiste(V.ga.length && V.gb.length ? u : null) : ''}<section class="band tcu ${u && V.ga.length && V.gb.length ? u.stufe[0] : 'leer'}" aria-live="polite">${da ? auswahl() : ''}${u && V.ga.length && V.gb.length ? `<h2>${esc(u.stufe[1])}</h2><p>${u.stufe[2]}</p><div class="tcw" style="--a:${anteil}%" role="img" aria-label="${esc(u.vorn)} liegt um ${zahl(u.q, 1)} vorn"><i></i></div><p class="tcz"><span>Unterschied: <b>${zahl(u.q, 1)}</b>${u.q >= .05 ? ` für <b>${esc(u.vorn)}</b>` : ''}</span>${u.pa || u.pb ? `<span>Eingerechnet: ${esc(u.pb ? V.a : V.b)} behält ${Math.abs(u.A.n) > 1 ? `${Math.abs(u.A.n)} Kaderplätze` : 'einen Kaderplatz'} frei</span>` : ''}</p>
        <div class="tcf">${effekt(u.A)}${effekt(u.B)}</div>${hinweise(u).length ? `<ul class="tch">${hinweise(u).map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
        ${aus.length ? `<h3>Das würde es ausgleichen</h3><p class="leise">${esc(u.vorn)} legt eins davon drauf:</p><p class="wahl">${aus.map(x => `<button type="button" data-tc="wahl" data-s="${x.s}" data-i="${esc(x.i)}">+ ${esc(name(x.i))} (${wz(x.w)})</button>`).join('')}</p>` : ''}${AN.knopf()}<p class="wahl"><button type="button" data-tc="leer">Trade leeren</button></p>` : `<h2>Stell deinen Trade zusammen</h2><p>Wähle auf beiden Seiten mindestens einen Spieler oder Pick. Das Ergebnis erscheint sofort hier.</p>${da ? '<p class="wahl"><button type="button" data-tc="leer">Trade leeren</button></p>' : ''}`}</section>
      <details class="band tci"><summary><h2>So entstehen die Werte</h2></summary><ul><li><b>Ein Wert für alles:</b> Jeder Spieler hat genau einen Wert, der nur aus Punkten, Stats, Spielen und dem Alter entsteht. Er steht im <a href="${url('trade', 'ranking')}">Ranking</a> und gilt überall im Trade-Center.</li><li><b>Fair oder nicht:</b> Im Trade zählt die Summe aus dem Ranking, also der echte Abstand vor der Umrechnung auf die Skala. Bis ${zahl(FAIR[0], FAIR[0] % 1 ? 1 : 0)} Punkte Unterschied ist ein Trade fair, bis ${FAIR[1]} gibt es einen leichten und bis ${FAIR[2]} einen klaren Vorteil. Darüber ist er einseitig.</li><li><b>Mehrere Spieler für einen:</b> Wer weniger Spieler bekommt, hat Plätze im Kader frei. Jeder freie Platz zählt bis zu ${wz(M.platzT)}, so viel wie die Summe des Spielers auf Platz 80. So ersetzen zwei mittlere Spieler keinen Star.</li><li><b>Picks 1 zu 1:</b> Für jeden Pick muss auch einer zurückgehen, damit jeder Coach im Draft alle Picks hat. Wer keinen auswählt, gibt automatisch seine letzte Runde ab.</li><li><b>Wert der Picks:</b> Vor Runde 1 sind schon mindestens 48 Spieler weg, denn jedes Team füllt seine 3 Plätze mit Keepern oder im Pre-Draft. Mit den RKS sind es zurzeit etwa ${M.weg}. Ein Pick in Runde 1 ist also so viel wert wie die Spieler ${M.pickRang(1)} bis ${M.pickRang(1) + 15} im Schnitt (ohne K, DEF und DL).</li><li><b>RKS:</b> Ein berechtigter Rookie kostet keinen Keeper-Platz, dafür wird der gestrichene Pick abgezogen. Bei einem Tausch wandert die Berechtigung nur vor Week 6 mit.</li><li><b>Jede Woche neu:</b> Das Ranking wird dienstags neu berechnet und bleibt dann bis zum nächsten Dienstag fest. Pfeile zeigen die Veränderung zur Vorwoche.</li></ul><p class="leise">Die Werte sind eine Hilfe und keine Garantie.</p></details>`;
  }

  // ---------- Team-Analyse
  function staerken() { const e = Object.fromEntries(TEAMS.map(t => [t, elf(kaderVon(t))])), r = {}; for (const p of ['ges', 'QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL']) { const w = t => p === 'ges' ? e[t].ges : e[t].je[p], l = [...TEAMS].sort((a, b) => w(b) - w(a)), m = (w(l[7]) + w(l[8])) / 2; TEAMS.forEach(t => (r[t] ??= {})[p] = {r: l.indexOf(t) + 1, w: w(t), d: w(t) - m}); } return r; }
  const vor = {};
  function vorschlaege(t) {
    const k = [M.z, t].join(); if (vor[k]) return vor[k]; const mein = kaderVon(t), mp = picksVon(t).filter(i => wert(i) > M.platz), alles = [...mein, ...picksVon(t)], ich = schnell(alles, t), u0 = ich([], []), out = [], gut = l => l.filter(i => wert(i) > M.platz && !['K', 'DEF', 'DL'].includes(M.P[i]?.p));
    const paket1 = l => ({l, w: sum(l, tausch), n: l.length - nPicks(l), k: Math.min(M.platzT, ...l.filter(i => !istPick(i)).map(tausch))}), paket = (l, t) => { const x = paket1(l), z = letzter(t, l, 1); x.pk = nPicks(l); x.plus = z.length ? paket1([...l, ...z]) : null; return x; }, mehr = (x, y) => x.n > y.n ? x.k : 0;
    const paare = (l, p) => [...l.map(i => [i]), ...l.flatMap((i, n) => l.slice(n + 1).map(j => [i, j])), ...l.flatMap(i => p.map(j => [i, j]))], ma = paare(gut(mein), mp).map(l => paket(l, t));
    for (const o of TEAMS) { if (o === t) continue; const ok = kaderVon(o), oa = [...ok, ...picksVon(o)], er = schnell(oa, o), o0 = er([], []), l = paare(gut(ok), picksVon(o).filter(i => wert(i) > M.platz)).map(l => paket(l, o)); let b = null;
      for (const g0 of ma) for (const h0 of l) { if (g0.l.length + h0.l.length > 4) continue; const g = h0.pk > g0.pk ? g0.plus : g0, h = g0.pk > h0.pk ? h0.plus : h0; if (!g || !h || Math.abs(g.w + mehr(h, g) - h.w - mehr(g, h)) > FAIR[0]) continue;
        const d1 = ich(g.l, h.l) - u0; if (d1 < FAIR[0] * .6 || b && d1 * 1.3 < b.p) continue; const d2 = er(h.l, g.l) - o0; if (d2 < FAIR[0] * .4 || g.l.some(i => nrp(i, t, o)) || h.l.some(i => nrp(i, o, t))) continue; const p = Math.min(d1, d2 * 1.5) + d1 * .3; if (!b || p > b.p) b = {o, g: g.l, h: h.l, d1, d2, p}; }
      if (b) out.push(b); }
    return vor[k] = out.sort((a, b) => b.p - a.p).slice(0, 5);
  }
  const uniqP = l => [...new Set(l.map(x => x.p))].join(' und ');
  function bericht(t, st) {
    const s = st[t], P4 = ['QB', 'RB', 'WR', 'TE'], l = kaderVon(t), e = elf(l), not = [...P4].sort((a, b) => s[a].d - s[b].d), schwach = not[0], stark = not.at(-1), tr = trio(l, t), gut60 = l.map(i => M.P[i]).filter(x => x.kr <= 60).sort((a, b) => a.kr - b.kr), uebrig = gut60.filter(x => !tr.k.includes(x) && x !== tr.r), doppelt = x => !MAXK[x.p] ? `${PNAME[x.p]} gibt es im Draft spät genug` : MAXK[x.p] === 1 && [...tr.k, tr.r].some(y => y?.p === x.p) ? `Zweiter ${x.p}, nur einer kann spielen` : '', wuerdig = gut60.filter(x => !uebrig.includes(x) || !doppelt(x)), sx = Object.fromEntries(P4.map(p => [p, e.bank.filter(x => x.p === p && x.W > M.ersatz[p])])), voll = P4.filter(p => sx[p].length).sort((a, b) => sum(sx[b], x => x.W - M.ersatz[b]) - sum(sx[a], x => x.W - M.ersatz[a]))[0], alt = tr.k.filter(x => x.a >= (x.p === 'RB' ? 27 : x.p === 'QB' ? 34 : 29.5));
    const txt = [`Deine Aufstellung ist die Nummer ${s.ges.r} von ${TEAMS.length} mit einem Wert von ${zahl(s.ges.w, 0)}.`];
    txt.push(s[schwach].d < -FAIR[0] * .6 ? `Am meisten fehlt dir auf ${PNAME[schwach]}: Platz ${s[schwach].r}, der Wert liegt ${zahl(-s[schwach].d, 0)} unter dem Schnitt der Liga. Hier solltest du zuerst traden.` : `Du hast auf QB, RB, WR und TE keine echte Baustelle. Ein Trade lohnt sich nur, wenn er dich auf einer Position klar nach oben bringt.`);
    if (s[stark].d > FAIR[0] * .6) txt.push(`Deine Stärke ist ${PNAME[stark]}: Platz ${s[stark].r}, ${zahl(s[stark].d, 0)} über dem Schnitt.`);
    if (voll && voll !== schwach) txt.push(`Auf ${PNAME[voll]} sitzt Qualität auf deiner Bank (${sx[voll].slice(0, 3).map(x => x.n).join(', ')}). Das ist dein bestes Tauschmaterial.`);
    const zwei = uebrig.filter(x => MAXK[x.p] === 1 && doppelt(x)), rest = uebrig.filter(x => !doppelt(x)); if (zwei.length) txt.push(`${zwei.map(x => x.n).join(' und ')} ${zwei.length > 1 ? 'lohnen' : 'lohnt'} sich nicht als Keeper: Auf ${uniqP(zwei)} kann nur einer spielen. Das ist starkes Tauschmaterial.`);
    if (rest.length) txt.push(`Du hast ${wuerdig.length} Spieler, die als Keeper taugen, aber nur 3 Plätze${tr.r ? ' plus RKS' : ''}. Mach aus ${rest.slice(0, 2).map(x => x.n).join(' und ')} vor dem Keeperday lieber einen Pick oder einen besseren Keeper.`);
    else if (wuerdig.length < 3) txt.push(`Dir fehlen starke Keeper: Nur ${wuerdig.length} ${wuerdig.length === 1 ? 'Spieler gehört' : 'Spieler gehören'} zu den besten 60 im Ranking. Teams mit zu vielen guten Keepern sind deine besten Partner.`);
    if (alt.length) txt.push(`${alt.map(x => `${x.n} (${Math.floor(x.a)})`).join(' und ')} ${alt.length > 1 ? 'sind' : 'ist'} für die Position schon älter. Der Tauschwert sinkt meist schneller als die Leistung.`);
    return {txt, schwach, stark, tr, wuerdig, uebrig, doppelt};
  }
  function analyse() {
    const w = C?.wer; if (!w) return `<section class="band tcu leer"><h2>Nur für Coaches</h2><p>Logge dich mit deinem Team ein. Dann siehst du hier deinen Kader, deine Stärken und Schwächen und konkrete Trade-Vorschläge.</p><p class="wahl"><a class="knopf voll" href="#anmelden">Zum Coach-Login</a></p></section>`;
    const t = w.team || (TEAMS.includes(V.t) ? V.t : TEAMS[0]), st = staerken(), b = bericht(t, st), l = vorschlaege(t), s = st[t], bal = p => { const x = s[p], k = x.r <= 5 ? 'gut' : x.r >= 12 ? 'schlecht' : ''; return `<li class="${k}"><b>${p}</b><span class="tcb"><i style="width:${(17 - x.r) / 16 * 100}%"></i></span><strong>${x.r}.</strong><small>Wert ${zahl(x.w, 0)}</small></li>`; };
    // Keeper als Karten: Foto, Wert und warum er bleiben sollte
    const grund = (x, r) => { const a = x.a ? Math.floor(x.a) : 0, z = skill(x) && x.a ? zukunft(x.p, x.a) : 0; return r ? 'Rookie Keeper Spot, kostet keinen Platz' : x.W < M.preDraft ? 'Knapp: Im Pre-Draft gibt es Ähnliches' : z >= .95 ? `${a} Jahre, ${a < 25 ? 'beste Zeit kommt noch' : 'noch viele starke Saisons'}` : z >= .8 ? `${a} Jahre, noch einige starke Saisons` : z ? `${a} Jahre, stark für die nächste Saison` : 'Stark in dieser Saison'; };
    const kp = (x, r) => `<li><button type="button" data-tc="spieler" data-i="${esc(x.id)}" class="kpk${r ? ' rks' : ''}" style="${farbe(t)}">${A.spielerBild(x.id, x.p, t)}<span class="kpn"><b>${esc(x.n)}</b><small>${posi(x.p)} ${kurz(x)} ${verl(x)}</small><i>${grund(x, r)}</i></span><em><strong>${wz(x.W)}</strong><small>${r ? 'RKS' : `Nr. ${x.kr}`}</small></em></button></li>`;
    const kk = (x, r) => `<li>${bild(x.id, x.p)}<span><b>${esc(x.n)}</b><small>${posi(x.p)} ${kurz(x)}${x.a ? `, ${Math.floor(x.a)} Jahre` : ''}</small></span>${b.doppelt(x) ? `<i>${esc(b.doppelt(x))}</i>` : ''}<em>${r ? 'RKS' : `Nr. ${x.kr}`}</em></li>`;
    return `<section class="band held tca" style="${farbe(t)}"><div>${logo(t, 220)}<div><h2>${esc(t)}</h2>${w.team ? '' : `<label class="wahl">Team <select data-tcs="t">${optionen(t)}</select></label>`}${b.txt.map(x => `<p>${esc(x)}</p>`).join('')}</div></div></section>
      <div class="g2 tcx"><section class="band"><h2>Stärke je Position</h2><p class="leise">Platz unter ${TEAMS.length} Teams, nach dem Wert der besten Aufstellung.</p><ul class="tcp">${['QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'].map(bal).join('')}</ul></section>
      <section class="band"><h2>Beste Keeper</h2><p class="leise">Die drei, die zusammen in deine Aufstellung passen: höchstens ein QB und ein TE. Die Nummer ist der Platz im Ranking.</p><ul class="kps">${b.tr.k.map(x => kp(x)).join('')}${b.tr.r ? kp(b.tr.r, true) : ''}</ul>${b.uebrig.length ? `<h3>Tauschmaterial</h3><ul class="tckk">${b.uebrig.slice(0, 3).map(x => kk(x)).join('')}</ul>` : ''}</section></div>
      <section class="band"><h2>Trade-Vorschläge</h2><p class="leise">Vom Wert her fair, und beide Teams gewinnen bei Aufstellung, Keepern oder Picks. Tippe auf einen Vorschlag, um ihn im Evaluator zu prüfen.</p>${l.length ? `<div class="tcv2">${l.map((x, i) => `<button type="button" data-tc="vorschlag" data-t="${esc(t)}" data-n="${i}" style="${farbe(x.o)}">${logo(x.o, 60)}<span><small>Du bekommst von ${esc(x.o)}</small><b>${x.h.map(i => esc(name(i))).join(' + ')}</b><small>Du gibst ab</small><b>${x.g.map(i => esc(name(i))).join(' + ')}</b></span><em>Prüfen</em></button>`).join('')}</div>` : '<p>Gerade gibt es keinen Tausch, der beiden Seiten klar hilft.</p>'}</section>
      <section class="band"><h2>Mein Kader</h2>${tabelle(kaderVon(t).map(i => M.P[i]), '')}</section><p class="leise tcq">Die Analyse ist eine Rechnung aus dem Ranking, keine Garantie.</p>`;
  }

  // ---------- Kader und Stats
  const yd = k => x => x.s[k] || 0, S1 = {QB: [['Pass-Yds', yd('pass_yd')], ['Pass-TD', yd('pass_td')], ['INT', yd('pass_int')], ['Lauf-Yds', yd('rush_yd')], ['Lauf-TD', yd('rush_td')]], RB: [['Läufe', yd('rush_att')], ['Lauf-Yds', yd('rush_yd')], ['Lauf-TD', yd('rush_td')], ['Catches', yd('rec')], ['Fang-Yds', yd('rec_yd')], ['Fang-TD', yd('rec_td')]], WR: [['Targets', yd('rec_tgt')], ['Catches', yd('rec')], ['Fang-Yds', yd('rec_yd')], ['Fang-TD', yd('rec_td')]], K: [['FG', yd('fgm')], ['Versuche', yd('fga')], ['FG 50+', x => (x.s.fgm_50_59 || 0) + (x.s.fgm_60p || 0) || x.s.fgm_50p || 0], ['XP', yd('xpm')]], DEF: [['Sacks', yd('sack')], ['INT', yd('int')], ['Fumbles', yd('fum_rec')], ['TD', yd('def_td')], ['Punkte zugel.', yd('pts_allow')]], DL: [['Tackles', yd('idp_tkl')], ['Sacks', yd('idp_sack')], ['TFL', yd('idp_tkl_loss')], ['FF', yd('idp_ff')], ['INT', yd('idp_int')]]}; S1.TE = S1.WR;
  const besitzer = i => TEAMS.find(t => M.kader[t]?.l.includes(i)) || '';
  // Anstoss des naechsten NFL-Spiels, sobald nfl.js den Spielplan geladen hat
  const naechst = x => window.NF?.naechstes(x.p === 'DEF' ? x.id : x.v), spielAn = () => { window.NF?.vorschau().then(() => { if (!spielAn.da) { spielAn.da = true; if (/^#trade-(kader|analyse)/.test(location.hash)) zeige(true); } }, () => {}); return spielAn.da && window.NF.stand?.w <= 17; };  // nach Week 17 ist die BNFL-Saison vorbei
  function tabelle(l, pos, mitTeam) {
    const sp = [['wert', 'Wert', x => wert(x.id), 0], ...(l.some(x => x.alt) ? [['diff', 'Woche ±', x => diff(x.id) ?? 0, 1]] : []), ['pts', 'Punkte', x => x.pts, 1], ['avg', 'Schnitt', x => x.gp ? x.pts / x.gp : 0, 1], ['r', 'Rang', x => -x.r, 0], ['gp', 'Spiele', x => x.gp, 0], ...(S1[pos] || []).map(([n, f]) => [n, n, f, 0]), ...(M.w ? [['wp', `Prognose W${M.w}`, x => x.wp, 1]] : []), ...(spielAn() ? [['spiel', 'Nächstes Spiel', x => -(naechst(x)?.d || 9e15), 0]] : [])], akt = sp.find(x => x[0] === V.sort) || sp[0];
    const zelle = (x, [k, n, f, d]) => `<td data-l="${esc(n)}" class="${k === 'wert' ? 'w' : k === 'pts' ? 'p' : ''}${k === akt[0] ? ' an' : ''}">${k === 'wert' ? `<span class="tkz gold">${wz(f(x))}</span>` : k === 'pts' ? `<span class="tkz">${gross(f(x))}</span>` : k === 'r' ? x.gp ? `${x.p} ${x.r}` : '–' : k === 'diff' ? pfeil(x.id) || '–' : k === 'spiel' ? (y => y ? `<span class="tcns${y.live ? ' live' : ''}"><b>${y.zeit}</b><small>${y.gegen}</small></span>` : '–')(naechst(x)) : zahl(f(x), d)}</td>`;
    return `<div class="tkliste"><table class="tktab ${sp.length > 9 ? 'viel' : ''}"><thead><tr><th class="l" scope="col">Spieler</th>${mitTeam ? '<th class="l" scope="col">Team</th>' : ''}${sp.map(([k, n]) => `<th scope="col" ${k === akt[0] ? `aria-sort="${V.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" data-tc="sort" data-v="${esc(k)}">${esc(n)}</button></th>`).join('')}</tr></thead><tbody>${l.sort((a, b) => (akt[2](b) - akt[2](a)) * (V.ab ? 1 : -1)).map(x => { const t = besitzer(x.id); return `<tr style="${rand(t)}"><th scope="row"><button type="button" class="tksp" data-tc="spieler" data-i="${esc(x.id)}">${gzl(t)}${A.spielerBild(x.id, x.p, t)}<span class="tkn"><b>${esc(x.n)}</b><small>${posi(x.p)} ${kurz(x)} ${verl(x)}</small></span></button></th>${mitTeam ? `<td class="kt">${t ? `<a href="${url('trade', 'kader', t)}">${esc(t)}</a>` : '<span class="frei">frei</span>'}</td>` : ''}${sp.map(s => zelle(x, s)).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  }
  const rand = t => t ? farbe(t) : '--tb:#46548a', gzl = t => `<span class="nl">${t ? logo(t, 220) : '<img class="logo" alt="" src="img/liga/BNFL.webp">'}</span>`, kurz = x => `<i class="nk">${esc(x.p === 'DEF' ? x.id : x.v || '–')}</i>`;
  const gross = v => { const [a, b] = zahl(v, 1).split(','); return `${a}<i>,${b}</i>`; };
  function kader(arg) {
    const t = arg === 'alle' || arg === 'frei' || TEAMS.includes(arg) ? arg : C?.wer?.team || TEAMS[0], inTeams = new Set(TEAMS.flatMap(x => M.kader[x]?.l || []));
    let l = t === 'alle' ? M.alle.filter(x => inTeams.has(x.id)) : t === 'frei' ? M.alle.filter(x => !inTeams.has(x.id) && x.v && x.pts > 15) : kaderVon(t).map(i => M.P[i]); const ganz = l; if (V.p) l = l.filter(x => x.p === V.p); if (t === 'frei') l = l.sort((a, b) => b.pts - a.pts).slice(0, 80);
    const k = M.kader[t], s = k && staerken()[t], kw = k && TEAMS.map(x => [x, sum(kaderVon(x), wert)]).sort((a, b) => b[1] - a[1]), best = ganz.reduce((a, b) => wert(b.id) > wert(a.id) ? b : a, ganz[0]);
    const kopfz = k ? [[zahl(kw.find(x => x[0] === t)[1], 0), 'Kaderwert', `Platz ${kw.findIndex(x => x[0] === t) + 1}`], [zahl(s.ges.w, 0), 'Beste Aufstellung', `Platz ${s.ges.r}`], [wz(wert(best.id)), 'Wertvollster', best.n]] : [[ganz.length, t === 'frei' ? 'freie Spieler' : 'Spieler in 16 Teams', t === 'frei' && l.length < ganz.length ? `die besten ${l.length}` : ''], [wz(wert(best.id)), 'Wertvollster', best.n]];
    return `<nav class="tkteams" aria-label="Kader wählen">${[['alle', 'Alle'], ['frei', 'Frei']].map(([h, n]) => `<a class="txt" href="${url('trade', 'kader', h)}" ${t === h ? 'aria-current="page"' : ''}>${n}</a>`).join('')}${TEAMS.map(x => `<a style="${farbe(x)}" href="${url('trade', 'kader', x)}" ${t === x ? 'aria-current="page"' : ''} aria-label="${esc(x)}" title="${esc(x)}">${logo(x, 90)}</a>`).join('')}</nav>
      <section class="band tkband" ${k ? `style="${farbe(t)}"` : ''}><div class="tkkopf ${k ? 'team' : ''}">${k ? logo(t, 420) : ''}<h2>${t === 'alle' ? 'Alle Kader' : t === 'frei' ? 'Freie Spieler' : esc(t)}</h2><dl>${kopfz.map(([z, n, x]) => `<div><dt>${esc(n)}</dt><dd>${z}</dd><small>${esc(x)}</small></div>`).join('')}</dl></div>
      <div class="wahl tkpos" role="group" aria-label="Position"><button type="button" data-tc="pos" data-v="" aria-pressed="${!V.p}">Alle</button>${POS.map(p => `<button type="button" data-tc="pos" data-v="${p}" aria-pressed="${V.p === p}">${p}</button>`).join('')}</div>
      ${l.length ? tabelle(l, V.p, !k) : '<p>Kein Spieler auf dieser Position.</p>'}<p class="leise">Saison ${M.statS}, Punkte nach BNFL-Scoring für alle NFL-Spiele. Tippe auf einen Spieler für alle Stats${V.p ? '' : ' oder auf eine Position für mehr Spalten'}.</p></section>`;
  }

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
  const ladeAlt = () => altLaedt ||= Promise.all([1, 2].map(k => fetch(`https://api.sleeper.app/v1/stats/nfl/regular/${M.statS - k}`).then(r => { if (!r.ok) throw r.status; return r.json(); }))).then(x => { alt = x; altFehler = false; }).catch(() => { altFehler = true; altLaedt = null; }).finally(() => { if (location.hash.startsWith('#trade-ranking')) zeige(true); });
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
  function rangliste() {
    const alle = M.rang, l = alle.filter(e => !V.p || e.p === V.p).slice(0, V.p ? 60 : 150), j = M.statS, z1 = v => zahl(v, 1), sn = i => [`Schnitt ${j - i}`, e => e.schnitt[i] ?? -1, v => v < 0 ? '–' : z1(v)];
    const sp = [['ges', 'Wert', e => e.ges, v => `<span class="tkz gold">${wz(v)}</span>`], ['pges', 'Gesamt', e => e.pges, z1], ['pkte', 'Schnitt', e => e.pkte, z1], ['stats', 'Stats', e => e.stats, z1], ['fut', 'Zukunft', e => e.fut, v => `${zahl(v * 100, 0)} %`], ['summe', 'Summe', e => e.summe, z1], ['s0', ...sn(0)], ['gp', 'Spiele', e => e.gp, v => zahl(v, 0)]], akt = sp.find(s => s[0] === V.sort) || sp[0];
    return `<section class="band tkband"><div class="tkkopf"><h2>Ranking</h2><dl>${POS.slice(0, 4).map(p => { const e = alle.find(e => e.p === p); return `<div><dt>Bester ${p}</dt><dd>${zahl(e.ges, 0)}</dd><small>${esc(e.x.n)}</small></div>`; }).join('')}</dl></div>
      <div class="wahl tkpos" role="group" aria-label="Position"><button type="button" data-tc="pos" data-v="" aria-pressed="${!V.p}">Alle</button>${POS.map(p => `<button type="button" data-tc="pos" data-v="${p}" aria-pressed="${V.p === p}">${p}</button>`).join('')}</div>
      <div class="tkliste"><table class="tktab viel tkrang"><thead><tr><th class="l" scope="col">Spieler</th><th class="l" scope="col">Team</th>${sp.map(([k, n]) => `<th scope="col" ${k === akt[0] ? `aria-sort="${V.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" data-tc="sort" data-v="${k}">${n}</button></th>`).join('')}</tr></thead><tbody>${l.sort((a, b) => (akt[2](b) - akt[2](a)) * (V.ab ? 1 : -1)).map(e => { const x = e.x, t = besitzer(x.id); return `<tr style="${rand(t)}"><th scope="row"><button type="button" class="tksp" data-tc="spieler" data-i="${esc(x.id)}">${gzl(t)}${A.spielerBild(x.id, x.p, t)}<span class="tkn"><b>${V.p ? e.pr : e.nr}. ${esc(x.n)}</b><small>${posi(x.p)} ${kurz(x)}${x.a && skill(x) ? ` ${Math.floor(x.a)} J.` : ''} ${verl(x)}</small></span></button></th><td class="kt">${t ? `<a href="${url('trade', 'kader', t)}">${esc(t)}</a>` : '<span class="frei">frei</span>'}</td>${sp.map(([k, n, f, g]) => `<td data-l="${esc(n)}" class="${k === 'ges' ? 'w' : ''}${k === akt[0] ? ' an' : ''}">${g(f(e))}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
      <h3>So entsteht der Wert</h3><dl class="tkerk"><div><dt>Skala bis ${MAX}</dt><dd>Gesamtpunkte, Schnitt und Stats ergeben die Leistung, die Zukunft macht daraus die Summe. Eine Summe von ${AB} ist eine ${OBEN}, darunter sinkt der Wert langsamer als die Summe. Eine ${MAX} bekommt nur, wer überall die Bestmarke erreicht und jung genug ist.</dd></div><div><dt>Gesamtpunkte, ${Math.round(ANTEIL.ges * 100)} %</dt><dd>Alle BNFL-Punkte, die ein Spieler wirklich geholt hat, gemessen am Besten der Liga. Einen Abzug für verpasste Spiele gibt es nicht, wer lange fehlt, sammelt aber weniger Punkte.</dd></div><div><dt>Schnitt, ${Math.round(ANTEIL.schnitt * 100)} %</dt><dd>BNFL-Punkte je Spiel, gemessen an der besten Saison aller QBs, RBs, WRs und TEs.</dd></div><div><dt>Stats, ${Math.round(ANTEIL.stats * 100)} %</dt><dd>Yards, Touchdowns, Catches und Co., hochgerechnet auf 16 Spiele und gemessen an der Bestmarke jeder Statistik auf der Position. TEs werden an den WRs gemessen.</dd></div><div><dt>Zukunft für Keeper</dt><dd>So viel bringen Spieler in diesem Alter zwei bis drei Saisons später noch, gemessen an allen Stammspielern der NFL seit 2013. Bis 24 Jahre sind es 100 %. Bei RBs sinkt es früh, bei QBs erst spät.</dd></div></dl><p class="leise">Die Zukunft zählt zu ${Math.round(ZUKUNFT * 100)} %: Bei 60 % Zukunft bleiben ${Math.round((1 - ZUKUNFT * .4) * 100)} % der Leistung als Summe übrig. K, DEF und DL bekommen einheitlich ${Math.round(MITTE * 100)} %, weil das Alter dort nicht gemessen ist.</p>
      <p class="leise">Die Saison ${j} zählt voll, ${j - 1} zu ${Math.round(JAHRE[1] * 100)} % und ${j - 2} zu ${Math.round(JAHRE[2] * 100)} %, jeweils nach Spielen. Bei weniger als ${SPIELE} Spielen zählt die laufende Saison entsprechend weniger. K, DEF und DL werden an ihrer eigenen Position gemessen und zählen zu ${Math.round(NEBEN * 100)} %, weil sie leichter zu ersetzen sind. Für alle Spieler und Teams gelten dieselben Regeln, niemand wird von Hand auf- oder abgewertet.</p></section>`;
  }

  // ---------- Fenster mit allen Stats eines Spielers
  const NAMEN = {pass_att: 'Pässe', pass_cmp: 'Angekommen', cmp_pct: 'Quote in %', pass_yd: 'Pass-Yards', pass_td: 'Pass-TD', pass_int: 'Interceptions', pass_int_td: 'Pick Six', pass_sack: 'Sacks kassiert', pass_rtg: 'Passer Rating', pass_ypa: 'Yards je Pass', pass_lng: 'Längster Pass', pass_fd: 'First Downs (Pass)', pass_2pt: '2-Punkte (Pass)', pass_rz_att: 'Red-Zone-Pässe', pass_air_yd: 'Air Yards (Pass)', rush_att: 'Läufe', rush_yd: 'Lauf-Yards', rush_td: 'Lauf-TD', rush_ypa: 'Yards je Lauf', rush_lng: 'Längster Lauf', rush_fd: 'First Downs (Lauf)', rush_yac: 'Yards nach Kontakt', rush_btkl: 'Gebrochene Tackles', rush_rz_att: 'Red-Zone-Läufe', rush_2pt: '2-Punkte (Lauf)', rush_40p: 'Läufe 40+', rec_tgt: 'Targets', rec: 'Catches', rec_yd: 'Fang-Yards', rec_td: 'Fang-TD', rec_ypr: 'Yards je Catch', rec_ypt: 'Yards je Target', rec_lng: 'Längster Catch', rec_fd: 'First Downs (Fang)', rec_yar: 'Yards nach Catch', rec_air_yd: 'Air Yards (Fang)', rec_drop: 'Drops', rec_rz_tgt: 'Red-Zone-Targets', rec_2pt: '2-Punkte (Fang)', rec_40p: 'Catches 40+', fum: 'Fumbles', fum_lost: 'Fumbles verloren', off_snp: 'Snaps', gs: 'Startelf', fgm: 'Field Goals', fga: 'FG-Versuche', fgmiss: 'FG verfehlt', fgm_pct: 'FG-Quote in %', fgm_lng: 'Längstes FG', fgm_0_19: 'FG 0 bis 19', fgm_20_29: 'FG 20 bis 29', fgm_30_39: 'FG 30 bis 39', fgm_40_49: 'FG 40 bis 49', fgm_50_59: 'FG 50 bis 59', fgm_60p: 'FG 60+', fgm_50p: 'FG 50+', xpm: 'Extrapunkte', xpa: 'XP-Versuche', xpmiss: 'XP verfehlt', sack: 'Sacks', int: 'Interceptions', fum_rec: 'Fumbles erobert', ff: 'Fumbles erzwungen', def_td: 'Defense-TD', def_st_td: 'Special-Teams-TD', safe: 'Safeties', blk_kick: 'Geblockte Kicks', tkl_loss: 'Tackles for Loss', qb_hit: 'QB-Hits', pts_allow: 'Punkte zugelassen', yds_allow: 'Yards zugelassen', pts_allow_0: 'Spiele zu 0', pts_allow_1_6: 'Spiele 1 bis 6 Pkt', pts_allow_7_13: 'Spiele 7 bis 13 Pkt', pts_allow_14_20: 'Spiele 14 bis 20 Pkt', pts_allow_21_27: 'Spiele 21 bis 27 Pkt', pts_allow_28_34: 'Spiele 28 bis 34 Pkt', pts_allow_35p: 'Spiele 35+ Pkt', def_4_and_stop: '4th-Down-Stopps', def_3_and_out: '3 and Out', def_pass_def: 'Pässe verteidigt', idp_tkl: 'Tackles', idp_tkl_solo: 'Solo-Tackles', idp_tkl_ast: 'Assist-Tackles', idp_tkl_loss: 'Tackles for Loss', idp_sack: 'Sacks', idp_sack_yd: 'Sack-Yards', idp_qb_hit: 'QB-Hits', idp_ff: 'Fumbles erzwungen', idp_fum_rec: 'Fumbles erobert', idp_int: 'Interceptions', idp_pass_def: 'Pässe verteidigt', idp_def_td: 'Touchdowns', idp_safe: 'Safeties', def_snp: 'Snaps', kr_yd: 'Kick-Return-Yards', pr_yd: 'Punt-Return-Yards', st_td: 'Special-Teams-TD'};
  const kurzStat = (p, s) => ({QB: [['pass_yd', 'Yds'], ['pass_td', 'TD'], ['pass_int', 'INT'], ['rush_yd', 'Lauf-Yds'], ['rush_td', 'Lauf-TD']], RB: [['rush_att', 'Läufe'], ['rush_yd', 'Yds'], ['rush_td', 'TD'], ['rec', 'Catches'], ['rec_yd', 'Fang-Yds'], ['rec_td', 'Fang-TD']], K: [['fgm', 'FG'], ['fga', 'Versuche'], ['xpm', 'XP']], DEF: [['pts_allow', 'Pkt zugelassen'], ['sack', 'Sacks'], ['int', 'INT'], ['fum_rec', 'Fumbles'], ['def_td', 'TD']], DL: [['idp_tkl', 'Tackles'], ['idp_sack', 'Sacks'], ['idp_tkl_loss', 'TFL'], ['idp_ff', 'FF']]}[p] || [['rec_tgt', 'Targets'], ['rec', 'Catches'], ['rec_yd', 'Yds'], ['rec_td', 'TD']]).filter(([k]) => s[k] || k === 'pts_allow').map(([k, n]) => `${zahl(s[k] || 0, 0 + (s[k] % 1 ? 1 : 0))} ${n}`).join(', ');
  // Trikotnummer kommt je Spieler einzeln von Sleeper
  const nummern = {}, nummer = i => nummern[i] ??= fetch(`https://api.sleeper.com/players/nfl/${encodeURIComponent(i)}`).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(y => y?.team ? y.number : null).catch(() => { delete nummern[i]; return null; });
  async function spieler(i) {
    const x = M.P[i], t = besitzer(i), d = document.createElement('dialog'); d.className = 'tcd'; d.setAttribute('aria-label', x.n); document.body.append(d);
    d.innerHTML = `<div class="pfe" style="${rand(t)}"><header>${gzl(t)}${A.spielerBild(i, x.p, t, true)}<div><h2>${esc(x.n)}<b class="tnr" data-tnr hidden></b></h2><p>${posi(x.p)} ${kurz(x)}${x.a ? `, ${Math.floor(x.a)} Jahre` : ''}${x.y === 0 ? ', Rookie' : ''} ${verl(x)}</p>${t ? `<a class="pft" data-tczu="1" href="${url('trade', 'kader', t)}">${esc(t)}</a>${M.rks[i] ? '<small class="pfr">RKS möglich</small>' : ''}` : '<p>Freier Spieler</p>'}</div><button type="button" class="knopf" data-tczu="1">Schließen</button></header><p class="tcnl" data-naechst hidden></p><section class="pn0" data-news aria-live="polite"></section>
      <dl class="tcdl">${[['Punkte', zahl(x.pts, 1)], ['Schnitt', x.gp ? zahl(x.pts / x.gp, 1) : '–'], ['Punkte-Rang', x.gp ? `${x.p} ${x.r}` : '–'], ['Wert', wz(x.W), 'gold'], ['Platz im Ranking', x.kr < 9999 ? x.kr : '–', 'gold'], ...(skill(x) && x.a ? [['Zukunft', `${zahl(zukunft(x.p, x.a) * 100, 0)} %`]] : []), ...(x.g1 ? [[`Schnitt ${M.stand.s - 1}`, zahl(x.p1 / x.g1, 1)]] : []), ...(x.g2 ? [[`Schnitt ${M.stand.s - 2}`, zahl(x.p2 / x.g2, 1)]] : []), ...(diff(i) !== null ? [['Wert zur Vorwoche', pfeil(i) || 'gleich']] : [])].map(([a, b, k]) => `<div class="${k || ''}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <h3>Woche für Woche</h3><div data-wochen aria-live="polite"><p class="leise">Wird geladen …</p></div><h3>Alle Stats ${M.statS}</h3><dl class="tcst">${Object.entries(NAMEN).filter(([k]) => x.s[k]).map(([k, n]) => `<div><dt>${n}</dt><dd>${zahl(x.s[k], x.s[k] % 1 ? 1 : 0)}</dd></div>`).join('') || '<p class="leise">Keine Einsätze in dieser Saison.</p>'}</dl></div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-tczu]')) d.close(); }); d.addEventListener('close', () => d.remove()); d.showModal(); window.PR?.fenster(d.querySelector('[data-news]'), i); if (x.p !== 'DEF') nummer(i).then(n => { const e = d.querySelector('[data-tnr]'); if (n != null) { e.textContent = `#${n}`; e.hidden = false; } });
    window.NF?.vorschau().then(() => { const y = naechst(x), p = d.querySelector('[data-naechst]'); if (y && p) { p.innerHTML = `<span>Nächstes Spiel</span><b>${y.lang}</b><em>${y.gegen}</em>`; p.hidden = false; } }, () => {}); const z = d.querySelector('[data-wochen]');
    try { const w = await fetch(`https://api.sleeper.com/stats/nfl/player/${encodeURIComponent(i)}?season_type=regular&season=${M.statS}&grouping=week`).then(r => { if (!r.ok) throw r.status; return r.json(); });
      const l = Object.entries(w).filter(([, y]) => y?.stats?.gp).map(([n, y]) => { let q = 0; for (const k in M.R) if (M.R[k] && y.stats[k]) q += y.stats[k] * M.R[k]; return {n: +n, q, o: y.opponent || '', s: y.stats}; }), hi = Math.max(1, ...l.map(y => y.q));
      z.innerHTML = l.length ? `<ol class="tcwo">${l.map(y => `<li><b>W${y.n}</b><small>${esc(y.o)}</small><span class="tcb"><i style="width:${klemme(y.q / hi * 100, 0, 100)}%"></i></span><strong${A.pktKlick(i, M.statS, y.n, t, A.jetzt)}>${zahl(y.q, 1)}</strong><p>${kurzStat(x.p, y.s)}</p></li>`).join('')}</ol>` : '<p class="leise">Noch keine Spiele.</p>'; } catch { z.innerHTML = '<p class="leise">Die einzelnen Wochen sind gerade nicht erreichbar.</p>'; }
  }

  // ---------- Seite und Bedienung
  const AN = window.ANGEBOTE({...A, TEAMS, V, wz, wert, geladen: () => !!M, sp: i => SL.spieler[i] || [M?.P[i]?.n || i, M?.P[i]?.p || '', M?.P[i]?.v || ''], stufe: (a, b, ga, gb) => { const d = bilanz(ga, gb).d; return stufeVon(Math.abs(d), d > 0 ? a : b); }});
  S.trade = (ansicht = '', arg) => {
    const an = ['angebote', 'analyse', 'kader', 'ranking'].includes(ansicht) ? ansicht : '', h = `<h1 class="nur">${{'': 'Trade Evaluator', angebote: 'Trade-Angebote', analyse: 'Team-Analyse', kader: 'Kader und Stats', ranking: 'Ranking'}[an]}</h1>`;
    if (!SL?.liga) return h + '<section class="band"><p>Die Daten von Sleeper fehlen gerade.</p></section>'; lade();
    if (!M) return h + `<section class="band" aria-live="polite"><p>${fehler ? `${fehler} <button type="button" class="knopf" data-tc="neu">Noch einmal versuchen</button>` : 'Kader und Stats werden geladen …'}</p></section>`;
    return `<div class="tc">${h}${an === 'angebote' ? AN.seite() : an === 'analyse' ? analyse() : an === 'kader' ? kader(arg) : an === 'ranking' ? rangliste() : evaluator()}${quelle()}</div>`;
  };
  const neu = fokus => { const o = Object.fromEntries([...seite().querySelectorAll('[data-scroll]')].map(e => [e.dataset.scroll, e.scrollTop])), x = seite().querySelector('.tctab')?.parentNode.scrollLeft; zeige(true); for (const s in o) { const e = seite().querySelector(`[data-scroll="${s}"]`); if (e) e.scrollTop = o[s]; } const y = seite().querySelector('.tctab')?.parentNode; if (y && x) y.scrollLeft = x; if (fokus) seite().querySelector(fokus)?.focus({preventScroll: true}); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tc]'); if (!b) return; if (b.dataset.tc === 'zeig') return document.querySelector('.tau')?.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); const {tc, v, s, i} = b.dataset, q = `[data-tc="${tc}"]` + (v !== undefined ? `[data-v="${CSS.escape(v)}"]` : '') + (i ? `[data-s="${s}"][data-i="${CSS.escape(i)}"]` : '');
    if (tc === 'wahl') { const g = V['g' + s]; V['g' + s] = g.includes(i) ? g.filter(x => x !== i) : [...g, i]; return neu(q); }
    if (tc === 'weg') { V['g' + s] = V['g' + s].filter(x => x !== i); return neu(); }
    if (tc === 'leer') { AN.vergiss(); V.ga = []; V.gb = []; return neu(); }
    if (tc === 'pos') { V.p = v; return neu(q); }
    if (tc === 'sort') { V.ab = V.sort === v ? !V.ab : true; V.sort = v; return neu(q); }
    if (tc === 'neu') { lade(true); b.disabled = true; b.textContent = 'Wird geladen …'; return; }
    if (tc === 'spieler') return spieler(i);
    if (tc === 'vorschlag') { const x = vorschlaege(b.dataset.t)[+b.dataset.n]; Object.assign(V, {a: b.dataset.t, b: x.o, ga: [...x.g], gb: [...x.h]}); location.hash = url('trade'); }
  });
  document.addEventListener('change', e => { const s = e.target.dataset?.tcs; if (!s) return; const v = e.target.value; if (s === 'kader') { location.hash = url('trade', 'kader', v); return; } if (s === 't') { V.t = v; return neu('[data-tcs="t"]'); }
    const o = s === 'a' ? 'b' : 'a'; if (V[o] === v) { [V.a, V.b, V.ga, V.gb] = [V.b, V.a, V.gb, V.ga]; } else { V[s] = v; V['g' + s] = []; } neu(`[data-tcs="${s}"]`); });
  // Spielerfenster von ueberall oeffnen (Suche, News). Die Werte werden dafuer bei Bedarf erst geladen
  async function oeffne(i) { document.body.classList.add('holt'); try { await lade(); } finally { document.body.classList.remove('holt'); } if (M?.P[i]) spieler(i); else location.hash = url('trade', 'kader', M ? 'alle' : ''); }
  // Aus der Spieleruebersicht: Trade um einen Spieler bauen, der schon vergeben ist
  async function um(i, von, ich) { try { await lade(); } catch {} AN.vergiss(); if (TEAMS.includes(ich)) V.a = ich; V.b = von; if (V.a === V.b) V.a = TEAMS.find(t => t !== von); V.ga = []; V.gb = [i]; location.hash = '#trade'; }
  return {um, angebote: AN, get M() { return M; }, lade: () => Promise.resolve(lade()), oeffne, picksVon, auto, wert, vorschlaege, staerken, trio, elf, urteil, nutzen, V};
};
