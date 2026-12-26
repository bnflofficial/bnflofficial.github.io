'use strict';
// Trade-Center: Spielerwerte nach den Regeln der BNFL, Trade Evaluator, Team-Analyse und aktuelle Kader.
// Quellen (oeffentlich, ohne Schluessel): Sleeper fuer Kader, Stats und Prognosen, FantasyCalc fuer Marktwerte.
window.TRADE = A => {
  const {S, SL, X, esc, url, logo, farbe, posi, zeige, zahl} = A, C = window.Cloud;
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], FLEX = ['RB', 'WR', 'TE'], KEEPER = 3, RUNDEN = 15, KEY = 'bnfl-markt', FRISCH = 36e5, VERSION = 3;
  const PNAME = {QB: 'Quarterback', RB: 'Running Back', WR: 'Wide Receiver', TE: 'Tight End', K: 'Kicker', DEF: 'Defense', DL: 'Defensive Line'};
  const sum = (l, f = x => x) => l.reduce((s, x) => s + f(x), 0), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), seite = () => document.getElementById('inhalt');
  const saison = Math.max(0, ...Object.keys(SL?.liga || {}).map(Number)), teamVon = Object.fromEntries(Object.entries(SL?.roster?.[saison] || {}).map(([i, t]) => [i, t])), TEAMS = Object.values(teamVon).sort();

  // ---------- Daten holen, im Browser eine Stunde merken
  let M = null, laedt = null, fehler = '';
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
  const wochenstand = () => new Promise(ok => { const s = document.createElement('script'); s.src = 'werte.js?t=' + Math.floor(Date.now() / FRISCH); s.onload = s.onerror = () => { s.remove(); ok(); }; document.head.append(s); });
  function lade(neu) {
    if (laedt || M && !neu && Date.now() - M.z < FRISCH) return laedt;
    if (!M && !neu) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v === VERSION && x.saison === saison && Date.now() - x.z < FRISCH) return laedt = wochenstand().then(() => { M = rechne(x); }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); }); } catch {}
    fehler = ''; return laedt = Promise.all([hole(), wochenstand()]).then(([x]) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} M = rechne(x); }).catch(e => { console.warn('Trade-Center:', e); fehler = M ? '' : 'Die Daten von Sleeper sind gerade nicht erreichbar.'; }).finally(() => { laedt = null; if (location.hash.startsWith('#trade')) zeige(true); });
  }

  // ---------- Werte nach BNFL-Regeln. Alles auf der Skala der Marktwerte, die Anzeige geht von 0 bis 100
  // PUSH: QBs und TEs sind knapp. MARKT: Anteil der Marktwerte (aktuell, langfristig), bei QBs klein, weil der Markt sie fuer die BNFL zu niedrig ansetzt. PLATZ: so viele Spieler je Position sind vergeben, bevor nur noch Ersatz uebrig ist. FRUEHER: Gewicht der letzten beiden Jahre
  const PUSH = {QB: 1.6, TE: 1.3}, MARKT = {QB: [.2, .25]}, PLATZ = {QB: 26, TE: 21, K: 16, DEF: 16, DL: 16}, FRUEHER = [.3, .15], GEWICHT = {K: .3, DEF: .3, DL: .4}, skill = x => !GEWICHT[x.p];
  const faktor = i => i <= 36 ? 1 : i <= 72 ? 1 - .7 * (i - 36) / 36 : i <= 110 ? .3 - .15 * (i - 72) / 38 : .15;
  // zahlen(id) liefert die Grundlagen: Punkte, Spiele, Saisonprognose, Wochenprognose, Verletzung, Marktwerte und die beiden Vorjahre
  function bewerte(spieler, zahlen) {
    const alle = spieler.map(x => { const [pts = 0, gp = 0, vor = 0, wp = 0, inj = '', mr = 0, md = 0, tr = 0, a = 0, p1 = 0, g1 = 0, p2 = 0, g2 = 0] = zahlen(x) || []; return {id: x.id, p: x.p, pts, gp, vor, wp, inj, mr, md, tr, a, p1, g1, p2, g2}; }), je = Object.fromEntries(POS.map(p => [p, alle.filter(x => x.p === p)])), markt = alle.filter(x => x.mr).length > 50;
    // Erwartete Punkte pro Spiel: diese Saison zaehlt am meisten, dazu Prognosen und mit kleinerem Gewicht die letzten beiden Jahre
    for (const p of POS) {
      const l = je[p].filter(x => x.gp > 3 || x.g1 > 8).map(x => x.gp > 3 ? x.pts / x.gp : x.p1 / x.g1).sort((a, b) => b - a).slice(0, 32), mitte = l.length ? sum(l) / l.length : 0;
      for (const x of je[p]) { const w1 = x.g1 * FRUEHER[0], w2 = x.g2 * FRUEHER[1], alt = (x.g1 ? x.p1 / x.g1 * w1 : 0) + (x.g2 ? x.p2 / x.g2 * w2 : 0);
        if (GEWICHT[p]) x.e = (x.pts + alt + mitte * (x.gp + w1 ? 6 : 2) * (x.gp + w1 ? 1 : .6)) / (x.gp + w1 + w2 + (x.gp + w1 ? 6 : 2));
        else { const gv = x.vor ? 4 : 2, gw = x.wp ? 3 : 0; x.e = (x.pts + alt + x.vor / 17 * gv + x.wp * gw) / (x.gp + w1 + w2 + gv + gw); }
        x.je = x.e * (/^(IR|PUP|NFI|Sus|DNR|NA)/i.test(x.inj) ? .3 : /^Out/i.test(x.inj) ? .75 : 1); }
      je[p].sort((a, b) => b.e - a.e);
    }
    // Ersatzniveau: 16 Teams stellen je 2 RB, 2 WR und 1 FLEX auf, dazu kommen die Plaetze aus PLATZ
    const n = {...PLATZ, RB: 32, WR: 32}, fl = {RB: 32, WR: 32, TE: 16}; for (let i = 0; i < 16; i++) { const p = FLEX.reduce((a, b) => (je[b][fl[b]]?.e || 0) > (je[a][fl[a]]?.e || 0) ? b : a); fl[p]++; if (p !== 'TE') n[p]++; }
    const ersatz = Object.fromEntries(POS.map(p => [p, je[p][Math.min(je[p].length - 1, Math.round(n[p] * (p === 'RB' || p === 'WR' ? 1.15 : 1)))]?.e || 0]));
    const kurve = alle.map(x => x.mr).filter(Boolean).sort((a, b) => b - a); if (kurve.length < 50) kurve.splice(0, 99, ...Array.from({length: 190}, (_, i) => 10400 * Math.exp(-i / 42)));
    const amRang = i => kurve[i] ?? kurve.at(-1) * Math.exp(-(i - kurve.length + 1) / 25), plus = (x, f) => { const v = x[f] - ersatz[x.p]; return v > 0 ? v * (GEWICHT[x.p] || 1) : v; };
    for (const [f, z] of [['e', 'mg'], ['je', 'mj']]) [...alle].sort((a, b) => plus(b, f) - plus(a, f)).forEach((x, i) => x[z] = amRang(i));
    for (const x of alle) {
      const P = PUSH[x.p] || 1, [ma, ml] = MARKT[x.p] || [.5, .55], misch = m => skill(x) ? (markt ? m * (1 - ma) + x.mr * ma : m) * P : m * (x.e > ersatz[x.p] ? 1 : .4), gesund = misch(x.mg);
      x.now = misch(x.mj); x.L = !skill(x) ? gesund * .35 : markt ? ml * x.md * P + (1 - ml) * gesund : gesund;
    }
    // Zukunft: 16 Teams halten je 3 Keeper. Wer nicht unter die besten rund 48 faellt, landet wieder im Draft und ist im Tausch kaum etwas wert
    alle.sort((a, b) => b.L - a.L).forEach((x, i) => { x.kr = i + 1; x.fut = x.L * faktor(i + 1); });
    const top = f => Math.max(1, ...alle.map(f)); return {alle, ersatz, markt, max: {jetzt: top(x => x.now), zukunft: top(x => x.fut), beides: top(x => (x.now + x.fut) / 2)}};
  }
  function rechne(d) {
    const alle = Object.entries(d.P).map(([id, p]) => Object.assign(p, {id})), je = Object.fromEntries(POS.map(p => [p, alle.filter(x => x.p === p)])), W = window.WERTE?.sp ? window.WERTE : null;
    for (const p of POS) je[p].sort((a, b) => b.pts - a.pts).forEach((x, i) => x.r = i + 1);
    // Grundlage ist der Wochenstand aus werte.js. Fehlt er, zaehlen die Livedaten ohne Vorjahre
    const b = bewerte(alle, x => W ? W.sp[x.id] : [x.pts, x.gp, x.vor, x.wp, x.inj, x.mr, x.md, x.tr, x.a]), v = W?.alt?.sp && bewerte(alle, x => W.alt.sp[x.id]), va = v && Object.fromEntries(v.alle.map(x => [x.id, x]));
    for (const y of b.alle) { const x = d.P[y.id]; for (const k of ['e', 'je', 'mg', 'mj', 'now', 'L', 'kr', 'fut', 'p1', 'g1', 'p2', 'g2', 'tr']) x[k] = y[k]; x.a = y.a || x.a;
      if (v) { const o = va[x.id]; x.alt = {jetzt: o.now / v.max.jetzt * 100, zukunft: o.fut / v.max.zukunft * 100, beides: (o.now + o.fut) / 2 / v.max.beides * 100}; } }
    d.ersatz = b.ersatz; d.max = b.max; d.markt = b.markt; d.stand = W && {ab: W.ab, woche: W.woche, s: W.saison}; const l = b.alle, ph = X.phase?.().p.k; d.phase = ph; d.rks = {};
    // RKS zaehlt nur fuer das Team, das den Rookie seit vor Week 6 hat. Beim Tausch wandert er nur davor mit
    for (const x of X.rksListe?.() || []) if (x.ok && d.P[x.id]) d.rks[x.id] = x;
    d.rksMit = ph === 'rs' && d.w > 0 && d.w < 6;
    // Picks: Vor Runde 1 sind 48 Spieler weg, denn jedes Team fuellt seine 3 Plaetze mit Keepern oder im Pre-Draft. Dazu kommt je Team hoechstens ein RKS
    d.weg = 16 * KEEPER + new Set(Object.values(d.rks).filter(x => l.findIndex(y => y.id === x.id) < 120).map(x => x.t)).size;
    const frei = l.filter(x => skill(x)); d.pickRang = r => d.weg + (r - 1) * 16 + 1; d.pick = r => { const i = d.pickRang(r) - 1; return sum(frei.slice(i, i + 16), x => x.L) / 16 * .75; };
    d.preDraft = (frei[39]?.L || 0) * .9;  // was ein leerer Keeper-Platz im Pre-Draft etwa bringt
    d.j = Math.max(...d.picks.map(x => x[0]), d.saison + (ph === 'zu' ? 1 : 0)); if (d.picks.some(x => x[0] === d.saison + 1)) d.j = d.saison + 1;
    d.alle = alle; d.je = je; return d;
  }
  const MODI = {zukunft: ['Keeper und Zukunft', 'Zählt, wer als Keeper taugt und was die Picks im nächsten Draft bringen.'], beides: ['Ausgewogen', 'Halb diese Saison, halb Keeper und Draft.'], jetzt: ['Nur diese Saison', 'Zählt nur, was ein Spieler bis zum Brezel Bowl bringt.']};
  let modus = '';
  const mo = () => modus || (M?.phase === 'rs' ? 'beides' : 'zukunft'), roh = x => mo() === 'jetzt' ? x.now : mo() === 'zukunft' ? x.fut : (x.now + x.fut) / 2;
  const istPick = i => i.startsWith('pick:'), PK = i => { const [, j, r, von] = i.split(':'); return {j: +j, r: +r, von}; };
  const wert = i => { let v; if (istPick(i)) { const p = PK(i), z = M.pick(p.r) * .85 ** Math.max(0, p.j - M.j); v = mo() === 'jetzt' ? 0 : mo() === 'zukunft' ? z : z / 2; } else v = M.P[i] ? roh(M.P[i]) : 0; return v / M.max[mo()] * 100; };
  const diff = i => { const x = M.P[i]; return x?.alt ? wert(i) - x.alt[mo()] : null; }, pfeil = i => { const d = diff(i); return d === null || Math.abs(d) < .5 ? '' : `<i class="tcpf ${d > 0 ? 'gut' : 'schlecht'}" title="Veränderung zur Vorwoche">${d > 0 ? '▲' : '▼'} ${zahl(Math.abs(d), Math.abs(d) < 9.95 ? 1 : 0)}</i>`; };
  const wz = v => v >= 9.95 ? zahl(v, 0) : zahl(v, 1), pickName = i => { const p = PK(i); return `${p.r}. Runde ${p.j}`; };
  const picksVon = t => Array.from({length: RUNDEN}, (_, k) => k + 1).flatMap(r => { const g = M.picks.filter(x => x[0] === M.j && x[1] === r); return [...(g.some(x => x[2] === t && x[3] !== t) ? [] : [t]), ...g.filter(x => x[3] === t && x[2] !== t).map(x => x[2])].map(von => `pick:${M.j}:${r}:${von}`); });
  const kaderVon = t => (M.kader[t]?.l || []).filter(i => M.P[i]);

  // Beste Aufstellung: erwartete Punkte pro Woche. Fehlt eine Position, zaehlt ein Spieler vom Waiver
  function elf(ids, feld = 'je') {
    const l = Object.fromEntries(POS.map(p => [p, ids.map(i => M.P[i]).filter(x => x?.p === p).sort((a, b) => b[feld] - a[feld])])), n = {QB: 1, RB: 2, WR: 2, TE: 1, K: 1, DEF: 1, DL: 1}, je = {}; let ges = 0;
    for (const p of POS) { const g = Array.from({length: n[p]}, (_, k) => Math.max(l[p][k]?.[feld] || 0, M.ersatz[p])); je[p] = sum(g); ges += je[p]; }
    const f = FLEX.flatMap(p => l[p].slice(n[p])).sort((a, b) => b[feld] - a[feld]); je.FLEX = Math.max(f[0]?.[feld] || 0, Math.max(...FLEX.map(p => M.ersatz[p]))); return {ges: ges + je.FLEX, je, bank: f.slice(1), start: new Set([...POS.flatMap(p => l[p].slice(0, n[p])), f[0]].filter(Boolean).map(x => x.id))};
  }
  // Die drei besten Keeper und der beste Rookie Keeper Spot
  function trio(ids, t) { const l = ids.map(i => M.P[i]).filter(Boolean).sort((a, b) => b.L - a.L), kern = k => sum([0, 1, 2], i => Math.max(k[i]?.L || 0, M.preDraft)); let best = {k: l.slice(0, KEEPER), r: null, w: kern(l)};
    for (const x of l) { const r = M.rks[x.id]; if (!r || r.t !== t && !M.rksMit) continue; const k = l.filter(y => y !== x).slice(0, KEEPER), w = kern(k) + x.L - M.pick(r.pick.r || RUNDEN); if (w > best.w) best = {k, r: x, w}; } return best; }
  const nutzen = (l, t) => { const g = mo() === 'jetzt' ? 1 : mo() === 'zukunft' ? 0 : .5, sp = l.filter(i => !istPick(i)); return g * elf(sp).ges * 700 + (1 - g) * (g < 1 ? trio(sp, t).w + sum(l.filter(istPick), i => M.pick(PK(i).r)) : 0); };

  // ---------- Bausteine
  const V = {a: '', b: '', ga: [], gb: [], t: '', p: '', sort: 'wert', ab: true};
  const bild = (id, p) => `<span class="sf ${p === 'DEF' ? 'def' : ''}"><img loading="lazy" alt="" src="${p === 'DEF' ? `https://sleepercdn.com/images/team_logos/nfl/${esc(id.toLowerCase())}.png` : `https://sleepercdn.com/content/nfl/players/${esc(id)}.jpg`}" onerror="this.remove()"></span>`;
  const INJ = {Questionable: 'fraglich', Doubtful: 'sehr fraglich', Out: 'fällt aus', IR: 'verletzt (IR)', PUP: 'verletzt (PUP)', Sus: 'gesperrt', NA: 'nicht dabei'}, verl = x => x.inj ? `<span class="tcv">${esc(INJ[x.inj] || x.inj)}</span>` : '';
  const kopf = (an, arg) => `<nav class="wahl tcn" aria-label="Trade-Center">${[['', 'Trade Evaluator'], ['analyse', 'Meine Team-Analyse'], ['kader', 'Kader und Stats']].map(([k, n]) => `<a href="${url('trade', ...(k ? [k] : []))}" ${an === k ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const modusWahl = () => `<div class="tcm"><div class="wahl" role="group" aria-label="Was zählt?">${Object.entries(MODI).map(([k, [n]]) => `<button type="button" data-tc="modus" data-v="${k}" aria-pressed="${mo() === k}">${n}</button>`).join('')}</div><p class="leise">${MODI[mo()][1]}</p></div>`;
  const quelle = () => `<p class="leise tcq">${M.stand ? `Trade-Werte vom ${new Date(M.stand.ab + 'T12:00').toLocaleDateString('de-DE', {day: 'numeric', month: 'long'})}${M.stand.woche ? `, nach Week ${M.stand.woche}` : ''}. Neue Werte gibt es jeden Dienstag. ` : ''}Kader und Stats von heute, ${new Date(M.z).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr. Kader, Stats und Prognosen: Sleeper. Marktwerte: <a href="https://fantasycalc.com" target="_blank" rel="noopener">FantasyCalc</a>${M.markt ? '' : ' (gerade nicht erreichbar, es zählt nur die eigene Rechnung)'}. <button type="button" class="tcl" data-tc="neu">Neu laden</button></p>`;
  const optionen = (wahl, l = TEAMS) => l.map(t => `<option ${t === wahl ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const zeile = (i, an, attr) => { const v = wz(wert(i)); if (istPick(i)) { const p = PK(i); return `<li><button type="button" ${attr} aria-pressed="${an}"><span class="tcr">R${p.r}</span><span><b>${pickName(i)}</b><small>ca. Spieler ${M.pickRang(p.r)} bis ${M.pickRang(p.r) + 15}${p.von !== V.a && p.von !== V.b || !attr.includes(`data-s="${p.von === V.a ? 'a' : 'b'}"`) ? `, von ${esc(p.von)}` : ''}</small></span><em>${v}</em></button></li>`; }
    const x = M.P[i]; return `<li><button type="button" ${attr} aria-pressed="${an}">${bild(i, x.p)}<span><b>${esc(x.n)}</b><small>${posi(x.p)} ${esc(x.p === 'DEF' ? '' : x.v)} ${x.gp ? zahl(x.pts / x.gp, 1) + ' Pkt/Spiel' : ''}${M.rks[i] ? ' · RKS' : ''} ${verl(x)}</small></span><em>${v}${pfeil(i)}</em></button></li>`; };
  const name = i => istPick(i) ? pickName(i) : M.P[i]?.n || i;

  // ---------- Trade Evaluator
  function urteil() {
    const {a, b, ga, gb} = V, sa = sum(ga, wert), sb = sum(gb, wert), d = sb - sa, max = Math.max(sa, sb), q = max ? Math.abs(d) / max : 0, vorn = d > 0 ? a : b, klein = Math.abs(d) < 2;
    const stufe = klein || q < .07 ? ['fair', 'Fairer Trade', 'Beide Seiten bekommen praktisch gleich viel.'] : q < .15 ? ['leicht', `Leichter Vorteil für ${vorn}`, 'Noch im Rahmen, eine Kleinigkeit gleicht es aus.'] : q < .3 ? ['klar', `Klarer Vorteil für ${vorn}`, 'Hier sollte noch etwas draufgelegt werden.'] : ['schief', `Einseitig zugunsten von ${vorn}`, 'So sollte dieser Trade nicht zustande kommen.'];
    const nach = (t, weg, rein) => { const alt = kaderVon(t), neu = alt.filter(i => !weg.includes(i)).concat(rein.filter(i => !istPick(i))), e0 = elf(alt), e1 = elf(neu), t0 = trio(alt, t), t1 = trio(neu, t); return {t, d: e1.ges - e0.ges, e0, e1, t0, t1, dk: (t1.w - t0.w) / M.max.zukunft * 100, n: neu.length - alt.length}; };
    return {sa, sb, d, q, stufe, vorn, A: nach(a, ga, gb), B: nach(b, gb, ga)};
  }
  // NRP-Regel: Ein per Trade geholter Spieler darf in derselben Saison nicht zum alten Team zurueck
  const nrp = (i, von, zu) => !istPick(i) && (SL.transfers?.[saison] || []).some(x => x[1] === 'trade' && x[3].find(y => y[0] === von)?.[1].includes(i) && x[3].find(y => y[0] === zu)?.[2].includes(i));
  const vz = (x, n = 1) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${zahl(Math.abs(x), n)}`;
  function hinweise(u) {
    const l = [], {a, b, ga, gb} = V, ph = X.phase?.().p;
    if (ph && !ph.offen) l.push(['warn', `${ph.name}: Gerade sind keine Trades möglich. Du kannst aber schon planen.`]);
    if (ph?.k === 'vd') l.push(['', 'Bis zum Draft dürfen nur Keeper und Draft-Picks getauscht werden.']);
    for (const [von, zu, g] of [[a, b, ga], [b, a, gb]]) for (const i of g) if (nrp(i, von, zu)) l.push(['warn', `NRP-Regel: ${name(i)} kam per Trade von ${zu} und darf in dieser Saison nicht dorthin zurück.`]);
    for (const x of [u.A, u.B]) {
      if (mo() !== 'zukunft' && Math.abs(x.d) >= .3) l.push([x.d > 0 ? 'gut' : 'schlecht', `${x.t}: Die beste Aufstellung bringt ${vz(x.d)} Punkte pro Woche.`]);
      const neu = [...x.t1.k, x.t1.r].filter(y => y && ![...x.t0.k, x.t0.r].includes(y)); if (mo() !== 'jetzt' && neu.length) l.push(['gut', `${x.t}: ${neu.map(y => y.n).join(' und ')} ${neu.length > 1 ? 'rücken' : 'rückt'} in die Keeper-Auswahl.`]);
      const raus = [...x.t0.k, x.t0.r].filter(y => y && ![...x.t1.k, x.t1.r].includes(y) && !(x.t === a ? ga : gb).includes(y.id)); if (mo() !== 'jetzt' && raus.length) l.push(['', `${x.t}: ${raus.map(y => y.n).join(' und ')} ${raus.length > 1 ? 'haben' : 'hat'} danach keinen Keeper-Platz mehr. Es sind nur 3 plus RKS erlaubt.`]);
      const schwach = ['QB', 'RB', 'WR', 'TE'].filter(p => u && x.e1.je[p] < x.e0.je[p] - 1.5 && x.e1.je[p] <= M.ersatz[p] * (p === 'RB' || p === 'WR' ? 2 : 1) * 1.08); if (mo() !== 'zukunft') schwach.forEach(p => l.push(['schlecht', `${x.t}: Auf ${PNAME[p]} bleibt danach nur noch Waiver-Niveau.`]));
      if (x.n > 0) l.push(['', `${x.t} bekommt ${x.n} Spieler mehr, als abgegeben ${x.n > 1 ? 'werden' : 'wird'}, und muss dafür Platz im Kader schaffen.`]);
    }
    for (const i of [...ga, ...gb]) if (M.rks[i] && !M.rksMit) l.push(['warn', `${name(i)} ist nur bei ${M.rks[i].t} RKS-berechtigt. Nach einem Tausch zählt ${name(i)} als normaler Keeper.`]);
    for (const i of [...ga, ...gb]) { const x = M.P[i]; if (x && /^(IR|PUP|Out|Sus)/.test(x.inj)) l.push(['warn', `${x.n} ${INJ[x.inj] || x.inj}.`]); }
    return l;
  }
  // Was vom bevorzugten Team noch dazukommen koennte
  function ausgleich(u) { if (u.stufe[0] === 'fair' || !V.ga.length && !V.gb.length) return []; const s = u.vorn === V.a ? 'a' : 'b', t = V[s], da = V['g' + s], z = Math.abs(u.d); return [...kaderVon(t), ...picksVon(t)].filter(i => !da.includes(i)).map(i => ({i, s, w: wert(i)})).filter(x => x.w > z * .6 && x.w < z * 1.3).sort((x, y) => Math.abs(x.w - z) - Math.abs(y.w - z)).slice(0, 4); }
  function evaluator() {
    if (!TEAMS.includes(V.a)) V.a = C?.wer?.team && TEAMS.includes(C.wer.team) ? C.wer.team : TEAMS[0]; if (!TEAMS.includes(V.b) || V.b === V.a) V.b = TEAMS.find(t => t !== V.a);
    for (const s of ['a', 'b']) V['g' + s] = V['g' + s].filter(i => istPick(i) ? picksVon(V[s]).includes(i) : kaderVon(V[s]).includes(i));
    const spalte = s => { const t = V[s], g = V['g' + s], sort = (x, y) => wert(y) - wert(x); return `<section class="tcs" style="${farbe(t)}"><header>${logo(t, 90)}<label><span>${s === 'a' ? 'Team 1 gibt ab' : 'Team 2 gibt ab'}</span><select data-tcs="${s}">${optionen(t)}</select></label><b title="Summe">${wz(sum(g, wert))}</b></header>
      <div class="tcg">${g.length ? g.map(i => `<button type="button" data-tc="weg" data-s="${s}" data-i="${esc(i)}" aria-label="${esc(name(i))} entfernen">${esc(name(i))}<em>${wz(wert(i))}</em><span aria-hidden="true">×</span></button>`).join('') : '<p class="leise">Tippe unten auf Spieler oder Picks.</p>'}</div>
      <ul class="tck" data-scroll="${s}" tabindex="0" aria-label="Kader ${esc(t)}">${kaderVon(t).sort(sort).map(i => zeile(i, g.includes(i), `data-tc="wahl" data-s="${s}" data-i="${esc(i)}"`)).join('')}${mo() === 'jetzt' ? '' : `<li class="tct">Draft-Picks ${M.j}</li>${picksVon(t).map(i => zeile(i, g.includes(i), `data-tc="wahl" data-s="${s}" data-i="${esc(i)}"`)).join('')}`}</ul></section>`; };
    const da = V.ga.length + V.gb.length, u = da ? urteil() : null, anteil = u ? klemme(50 + u.d / Math.max(u.sa, u.sb, 1) * 50, 4, 96) : 50, aus = u && V.ga.length && V.gb.length ? ausgleich(u) : [];
    const effekt = x => `<div style="${farbe(x.t)}">${logo(x.t, 60)}<b>${esc(x.t)}</b><span><small>Aufstellung</small><strong class="${x.d > .05 ? 'gut' : x.d < -.05 ? 'schlecht' : ''}">${vz(x.d)}</strong><small>Pkt/Woche</small></span><span><small>Keeper-Kern</small><strong class="${x.dk > .5 ? 'gut' : x.dk < -.5 ? 'schlecht' : ''}">${vz(x.dk, 0)}</strong><small>Wert</small></span></div>`;
    return `${modusWahl()}<div class="tce">${spalte('a')}${spalte('b')}</div>
      <section class="band tcu ${u && V.ga.length && V.gb.length ? u.stufe[0] : 'leer'}" aria-live="polite">${u && V.ga.length && V.gb.length ? `<h2>${esc(u.stufe[1])}</h2><p>${u.stufe[2]}</p><div class="tcw" style="--a:${anteil}%" role="img" aria-label="${esc(V.a)} bekommt ${wz(u.sb)}, ${esc(V.b)} bekommt ${wz(u.sa)}"><i></i></div><p class="tcz"><span><b>${esc(V.a)}</b> bekommt ${wz(u.sb)}</span><span><b>${esc(V.b)}</b> bekommt ${wz(u.sa)}</span></p>
        <div class="tcf">${effekt(u.A)}${effekt(u.B)}</div>${hinweise(u).length ? `<ul class="tch">${hinweise(u).map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
        ${aus.length ? `<h3>Das würde es ausgleichen</h3><p class="leise">${esc(u.vorn)} legt eins davon drauf:</p><p class="wahl">${aus.map(x => `<button type="button" data-tc="wahl" data-s="${x.s}" data-i="${esc(x.i)}">+ ${esc(name(x.i))} (${wz(x.w)})</button>`).join('')}</p>` : ''}<p class="wahl"><button type="button" data-tc="leer">Trade leeren</button></p>` : `<h2>Stell deinen Trade zusammen</h2><p>Wähle auf beiden Seiten mindestens einen Spieler oder Pick. Das Ergebnis erscheint sofort hier.</p>`}</section>
      <details class="band tci"><summary><h2>So entstehen die Werte</h2></summary><ul><li><b>Punkte nach BNFL-Scoring:</b> Alle Stats werden mit euren echten Liga-Einstellungen gerechnet, zum Beispiel 6 Punkte je Pass-TD, 1 Punkt je Catch und eigene Punkte für DEF und DL.</li><li><b>16 Teams:</b> Ein Spieler ist so viel wert, wie er über dem Ersatz liegt, der bei 16 Teams noch zu haben wäre. Aktuell sind das ${['QB', 'RB', 'WR', 'TE'].map(p => `${p} ${zahl(M.ersatz[p], 1)}`).join(', ')} Punkte pro Spiel.</li><li><b>Push für QB und TE:</b> Gute QBs und TEs sind selten. QBs bekommen 60 % und TEs 30 % auf den Wert. Das passt zu euren letzten beiden Drafts: 10 und 12 der 48 Keeper- und Pre-Draft-Plätze gingen an QBs.</li><li><b>Letzte zwei Jahre:</b> Am meisten zählt die laufende Saison. Ein Spiel aus dem Vorjahr zählt 30 %, eines aus dem Jahr davor 15 %.</li><li><b>Marktwert:</b> Er zeigt, wofür Spieler gerade wirklich getauscht werden (FantasyCalc, 16 Teams, PPR). Bei RB, WR und TE macht er in dieser Saison die Hälfte aus, beim Keeper-Wert gut drei Viertel. Bei QBs sind es nur 20 % und 40 %, weil der Markt weder eure 6 Punkte je Pass-TD noch den hohen Stellenwert der QBs in der BNFL kennt. Kicker, DEF und DL haben keinen Markt und zählen vorsichtig nach Punkten.</li><li><b>3 Keeper:</b> In „Keeper und Zukunft“ zählt voll nur, wer zu den rund 48 Keepern der Liga gehören kann. Alle anderen landen wieder im Draft.</li><li><b>RKS:</b> In der Team-Analyse kostet ein berechtigter Rookie keinen Keeper-Platz, dafür wird der gestrichene Pick abgezogen. Bei einem Tausch wandert die Berechtigung nur vor Week 6 mit.</li><li><b>Picks:</b> Vor Runde 1 sind schon mindestens 48 Spieler weg, denn jedes Team füllt seine 3 Plätze mit Keepern oder im Pre-Draft. Mit den RKS sind es zurzeit etwa ${M.weg}. Ein Pick in Runde 1 bringt also ungefähr Spieler ${M.pickRang(1)} bis ${M.pickRang(1) + 15}.</li><li><b>Jede Woche neu:</b> Die Werte werden dienstags neu berechnet und bleiben dann bis zum nächsten Dienstag fest. Pfeile zeigen die Veränderung zur Vorwoche.</li></ul><p class="leise">Die Werte sind eine Hilfe und keine Garantie. 100 ist der wertvollste Spieler der Liga.</p></details>`;
  }

  // ---------- Team-Analyse
  function staerken() { const e = Object.fromEntries(TEAMS.map(t => [t, elf(kaderVon(t), 'e')])), r = {}; for (const p of ['ges', 'QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL']) { const w = t => p === 'ges' ? e[t].ges : e[t].je[p], l = [...TEAMS].sort((a, b) => w(b) - w(a)), m = (w(l[7]) + w(l[8])) / 2; TEAMS.forEach(t => (r[t] ??= {})[p] = {r: l.indexOf(t) + 1, w: w(t), d: w(t) - m}); } return r; }
  const vor = {};
  function vorschlaege(t) {
    const k = [M.z, mo(), t].join(); if (vor[k]) return vor[k]; const mein = kaderVon(t), mp = picksVon(t).filter(i => PK(i).r <= 6), alles = [...mein, ...picksVon(t)], u0 = nutzen(alles, t), out = [], gut = l => l.filter(i => wert(i) > 4 && !['K', 'DEF', 'DL'].includes(M.P[i]?.p));
    const paare = (l, p) => [...l.map(i => [i]), ...l.flatMap((i, n) => l.slice(n + 1).map(j => [i, j])), ...(mo() === 'jetzt' ? [] : l.flatMap(i => p.map(j => [i, j])))], ma = paare(gut(mein), mp).map(l => ({l, w: sum(l, wert)}));
    for (const o of TEAMS) { if (o === t) continue; const ok = kaderVon(o), oa = [...ok, ...picksVon(o)], o0 = nutzen(oa, o), l = paare(gut(ok), picksVon(o).filter(i => PK(i).r <= 6)).map(x => ({l: x, w: sum(x, wert)})); let b = null;
      for (const g of ma) for (const h of l) { if (g.l.length + h.l.length > 4 || Math.abs(g.w - h.w) > Math.max(g.w, h.w) * .1) continue;
        const d1 = nutzen(alles.filter(i => !g.l.includes(i)).concat(h.l), t) - u0; if (d1 < 60 || b && d1 * 1.3 < b.p) continue; const d2 = nutzen(oa.filter(i => !h.l.includes(i)).concat(g.l), o) - o0; if (d2 < 30 || g.l.some(i => nrp(i, t, o)) || h.l.some(i => nrp(i, o, t))) continue; const p = Math.min(d1, d2 * 1.5) + d1 * .3; if (!b || p > b.p) b = {o, g: g.l, h: h.l, d1, d2, p}; }
      if (b) out.push(b); }
    return vor[k] = out.sort((a, b) => b.p - a.p).slice(0, 5);
  }
  function bericht(t, st) {
    const s = st[t], P4 = ['QB', 'RB', 'WR', 'TE'], l = kaderVon(t), e = elf(l, 'e'), not = [...P4].sort((a, b) => s[a].d - s[b].d), schwach = not[0], stark = not.at(-1), tr = trio(l, t), wuerdig = l.map(i => M.P[i]).filter(x => x.kr <= 60).sort((a, b) => a.kr - b.kr), uebrig = wuerdig.filter(x => !tr.k.includes(x) && x !== tr.r), sx = Object.fromEntries(P4.map(p => [p, e.bank.filter(x => x.p === p && x.e > M.ersatz[p])])), voll = P4.filter(p => sx[p].length).sort((a, b) => sum(sx[b], x => x.e - M.ersatz[b]) - sum(sx[a], x => x.e - M.ersatz[a]))[0], alt = tr.k.filter(x => x.a >= (x.p === 'RB' ? 27 : x.p === 'QB' ? 34 : 29.5));
    const txt = [`Deine Aufstellung ist die Nummer ${s.ges.r} von ${TEAMS.length} mit etwa ${zahl(s.ges.w, 1)} erwarteten Punkten pro Woche.`];
    txt.push(s[schwach].d < -.5 ? `Am meisten fehlt dir auf ${PNAME[schwach]}: Platz ${s[schwach].r}, das sind ${zahl(-s[schwach].d, 1)} Punkte pro Woche unter dem Schnitt der Liga. Hier solltest du zuerst traden.` : `Du hast auf QB, RB, WR und TE keine echte Baustelle. Ein Trade lohnt sich nur, wenn er dich auf einer Position klar nach oben bringt.`);
    if (s[stark].d > .5) txt.push(`Deine Stärke ist ${PNAME[stark]}: Platz ${s[stark].r}, ${zahl(s[stark].d, 1)} Punkte über dem Schnitt.`);
    if (voll && voll !== schwach) txt.push(`Auf ${PNAME[voll]} sitzt Qualität auf deiner Bank (${sx[voll].slice(0, 3).map(x => x.n).join(', ')}). Das ist dein bestes Tauschmaterial.`);
    if (uebrig.length) txt.push(`Du hast ${wuerdig.length} Spieler, die als Keeper taugen, aber nur 3 Plätze${tr.r ? ' plus RKS' : ''}. Mach aus ${uebrig.slice(0, 2).map(x => x.n).join(' und ')} vor dem Keeperday lieber einen Pick oder einen besseren Keeper.`);
    else if (wuerdig.length < 3) txt.push(`Dir fehlen starke Keeper: Nur ${wuerdig.length} ${wuerdig.length === 1 ? 'Spieler gehört' : 'Spieler gehören'} zu den besten 60 der Liga. Teams mit zu vielen guten Keepern sind deine besten Partner.`);
    if (alt.length) txt.push(`${alt.map(x => `${x.n} (${Math.floor(x.a)})`).join(' und ')} ${alt.length > 1 ? 'sind' : 'ist'} für die Position schon älter. Der Tauschwert sinkt meist schneller als die Leistung.`);
    return {txt, schwach, stark, tr, wuerdig, uebrig};
  }
  function analyse() {
    const w = C?.wer; if (!w) return `<section class="band tcu leer"><h2>Nur für Coaches</h2><p>Logge dich mit deinem Team ein. Dann siehst du hier deinen Kader, deine Stärken und Schwächen und konkrete Trade-Vorschläge.</p><p class="wahl"><a class="knopf voll" href="#anmelden">Zum Coach-Login</a></p></section>`;
    const t = w.team || (TEAMS.includes(V.t) ? V.t : TEAMS[0]), st = staerken(), b = bericht(t, st), l = vorschlaege(t), s = st[t], bal = p => { const x = s[p], k = x.r <= 5 ? 'gut' : x.r >= 12 ? 'schlecht' : ''; return `<li class="${k}"><b>${p}</b><span class="tcb"><i style="width:${(17 - x.r) / 16 * 100}%"></i></span><strong>${x.r}.</strong><small>${zahl(x.w, 1)} Pkt</small></li>`; };
    const kk = (x, r) => `<li>${bild(x.id, x.p)}<span><b>${esc(x.n)}</b><small>${posi(x.p)} ${esc(x.v)}${x.a ? `, ${Math.floor(x.a)} Jahre` : ''}</small></span><em>${r ? 'RKS' : `Nr. ${x.kr}`}</em></li>`;
    return `<section class="band held tca" style="${farbe(t)}"><div>${logo(t, 220)}<div><h2>${esc(t)}</h2>${w.team ? '' : `<label class="wahl">Team <select data-tcs="t">${optionen(t)}</select></label>`}${b.txt.map(x => `<p>${esc(x)}</p>`).join('')}</div></div></section>${modusWahl()}
      <div class="g2 tcx"><section class="band"><h2>Stärke je Position</h2><p class="leise">Platz unter ${TEAMS.length} Teams, nach erwarteten Punkten der besten Aufstellung.</p><ul class="tcp">${['QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'].map(bal).join('')}</ul></section>
      <section class="band"><h2>Beste Keeper</h2><p class="leise">Empfehlung nach heutigem Stand. Die Nummer ist der Platz unter allen Keeper-Kandidaten der NFL.</p><ul class="tckk">${b.tr.k.map(x => kk(x)).join('')}${b.tr.r ? kk(b.tr.r, true) : ''}</ul>${b.uebrig.length ? `<h3>Darüber hinaus</h3><ul class="tckk">${b.uebrig.slice(0, 3).map(x => kk(x)).join('')}</ul>` : ''}</section></div>
      <section class="band"><h2>Trade-Vorschläge</h2><p class="leise">Vom Wert her fair und für beide Teams eine Verbesserung. Tippe auf einen Vorschlag, um ihn im Evaluator zu prüfen.</p>${l.length ? `<div class="tcv2">${l.map((x, i) => `<button type="button" data-tc="vorschlag" data-t="${esc(t)}" data-n="${i}" style="${farbe(x.o)}">${logo(x.o, 60)}<span><small>Du bekommst von ${esc(x.o)}</small><b>${x.h.map(i => esc(name(i))).join(' + ')}</b><small>Du gibst ab</small><b>${x.g.map(i => esc(name(i))).join(' + ')}</b></span><em>Prüfen</em></button>`).join('')}</div>` : '<p>Gerade gibt es keinen Tausch, der beiden Seiten klar hilft. Probiere oben eine andere Gewichtung.</p>'}</section>
      <section class="band"><h2>Mein Kader</h2>${tabelle(kaderVon(t).map(i => M.P[i]), '')}</section><p class="leise tcq">Die Analyse ist eine Rechnung aus Stats, Prognosen und Marktwerten nach den Regeln der BNFL, keine Garantie.</p>`;
  }

  // ---------- Kader und Stats
  const yd = k => x => x.s[k] || 0, S1 = {QB: [['Pass-Yds', yd('pass_yd')], ['Pass-TD', yd('pass_td')], ['INT', yd('pass_int')], ['Lauf-Yds', yd('rush_yd')], ['Lauf-TD', yd('rush_td')]], RB: [['Läufe', yd('rush_att')], ['Lauf-Yds', yd('rush_yd')], ['Lauf-TD', yd('rush_td')], ['Catches', yd('rec')], ['Fang-Yds', yd('rec_yd')], ['Fang-TD', yd('rec_td')]], WR: [['Targets', yd('rec_tgt')], ['Catches', yd('rec')], ['Fang-Yds', yd('rec_yd')], ['Fang-TD', yd('rec_td')]], K: [['FG', yd('fgm')], ['Versuche', yd('fga')], ['FG 50+', x => (x.s.fgm_50_59 || 0) + (x.s.fgm_60p || 0) || x.s.fgm_50p || 0], ['XP', yd('xpm')]], DEF: [['Sacks', yd('sack')], ['INT', yd('int')], ['Fumbles', yd('fum_rec')], ['TD', yd('def_td')], ['Punkte zugel.', yd('pts_allow')]], DL: [['Tackles', yd('idp_tkl')], ['Sacks', yd('idp_sack')], ['TFL', yd('idp_tkl_loss')], ['FF', yd('idp_ff')], ['INT', yd('idp_int')]]}; S1.TE = S1.WR;
  const besitzer = i => TEAMS.find(t => M.kader[t]?.l.includes(i)) || '';
  function tabelle(l, pos, mitTeam) {
    const sp = [['wert', 'BNFL-Wert', x => wert(x.id), 0], ...(l.some(x => x.alt) ? [['diff', 'Woche ±', x => diff(x.id) ?? 0, 1]] : []), ['gp', 'Spiele', x => x.gp, 0], ['pts', 'Punkte', x => x.pts, 1], ['avg', 'Schnitt', x => x.gp ? x.pts / x.gp : 0, 1], ['r', 'Rang', x => -x.r, 0], ...(S1[pos] || []).map(([n, f]) => [n, n, f, 0]), ...(M.w ? [['wp', `Prognose W${M.w}`, x => x.wp, 1]] : [])], akt = sp.find(x => x[0] === V.sort) || sp[0];
    return `<div class="scroll"><table class="tctab"><thead><tr><th class="l" scope="col">Spieler</th>${mitTeam ? '<th class="l" scope="col">Team</th>' : ''}${sp.map(([k, n]) => `<th scope="col" ${k === akt[0] ? `aria-sort="${V.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" data-tc="sort" data-v="${esc(k)}">${esc(n)}</button></th>`).join('')}</tr></thead><tbody>${l.sort((a, b) => (akt[2](b) - akt[2](a)) * (V.ab ? 1 : -1)).map(x => { const t = mitTeam && besitzer(x.id); return `<tr><th class="l" scope="row"><button type="button" class="tcsp" data-tc="spieler" data-i="${esc(x.id)}">${posi(x.p)}<span><b>${esc(x.n)}</b><small>${x.p === 'DEF' ? '' : esc(x.v || 'ohne Team')} ${verl(x)}</small></span></button></th>${mitTeam ? `<td class="l">${t ? `<a href="${url('trade', 'kader', t)}">${esc(t)}</a>` : 'frei'}</td>` : ''}${sp.map(([k, , f, n]) => `<td>${k === 'r' ? x.gp ? `${x.p} ${x.r}` : '–' : k === 'wert' ? `<b>${wz(f(x))}</b>` : k === 'diff' ? pfeil(x.id) || '–' : zahl(f(x), n)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  }
  function kader(arg) {
    const t = arg === 'alle' || arg === 'frei' || TEAMS.includes(arg) ? arg : C?.wer?.team || TEAMS[0], inTeams = new Set(TEAMS.flatMap(x => M.kader[x]?.l || []));
    let l = t === 'alle' ? M.alle.filter(x => inTeams.has(x.id)) : t === 'frei' ? M.alle.filter(x => !inTeams.has(x.id) && x.v && x.pts > 15) : kaderVon(t).map(i => M.P[i]); if (V.p) l = l.filter(x => x.p === V.p); if (t === 'frei') l = l.sort((a, b) => b.pts - a.pts).slice(0, 80);
    const k = M.kader[t]; return `<section class="band" ${k ? `style="${farbe(t)}"` : ''}><div class="kopf"><h2 class="tcteam">${k ? logo(t, 90) : ''}${t === 'alle' ? 'Alle Kader' : t === 'frei' ? 'Freie Spieler' : esc(t)}</h2><label>Kader <select data-tcs="kader"><option value="alle" ${t === 'alle' ? 'selected' : ''}>Alle Teams</option><option value="frei" ${t === 'frei' ? 'selected' : ''}>Freie Spieler</option>${optionen(t)}</select></label></div>
      <div class="wahl" role="group" aria-label="Position"><button type="button" data-tc="pos" data-v="" aria-pressed="${!V.p}">Alle</button>${POS.map(p => `<button type="button" data-tc="pos" data-v="${p}" aria-pressed="${V.p === p}">${p}</button>`).join('')}</div>
      <p class="leise">Saison ${M.statS}, Punkte nach BNFL-Scoring für alle NFL-Spiele. Tippe auf einen Spieler für alle Stats${V.p ? '' : ' oder auf eine Position für mehr Spalten'}.</p>${l.length ? tabelle(l, V.p, !k) : '<p>Kein Spieler auf dieser Position.</p>'}</section>`;
  }

  // ---------- Fenster mit allen Stats eines Spielers
  const NAMEN = {pass_att: 'Pässe', pass_cmp: 'Angekommen', cmp_pct: 'Quote in %', pass_yd: 'Pass-Yards', pass_td: 'Pass-TD', pass_int: 'Interceptions', pass_int_td: 'Pick Six', pass_sack: 'Sacks kassiert', pass_rtg: 'Passer Rating', pass_ypa: 'Yards je Pass', pass_lng: 'Längster Pass', pass_fd: 'First Downs (Pass)', pass_2pt: '2-Punkte (Pass)', pass_rz_att: 'Red-Zone-Pässe', pass_air_yd: 'Air Yards (Pass)', rush_att: 'Läufe', rush_yd: 'Lauf-Yards', rush_td: 'Lauf-TD', rush_ypa: 'Yards je Lauf', rush_lng: 'Längster Lauf', rush_fd: 'First Downs (Lauf)', rush_yac: 'Yards nach Kontakt', rush_btkl: 'Gebrochene Tackles', rush_rz_att: 'Red-Zone-Läufe', rush_2pt: '2-Punkte (Lauf)', rush_40p: 'Läufe 40+', rec_tgt: 'Targets', rec: 'Catches', rec_yd: 'Fang-Yards', rec_td: 'Fang-TD', rec_ypr: 'Yards je Catch', rec_ypt: 'Yards je Target', rec_lng: 'Längster Catch', rec_fd: 'First Downs (Fang)', rec_yar: 'Yards nach Catch', rec_air_yd: 'Air Yards (Fang)', rec_drop: 'Drops', rec_rz_tgt: 'Red-Zone-Targets', rec_2pt: '2-Punkte (Fang)', rec_40p: 'Catches 40+', fum: 'Fumbles', fum_lost: 'Fumbles verloren', off_snp: 'Snaps', gs: 'Startelf', fgm: 'Field Goals', fga: 'FG-Versuche', fgmiss: 'FG verfehlt', fgm_pct: 'FG-Quote in %', fgm_lng: 'Längstes FG', fgm_0_19: 'FG 0 bis 19', fgm_20_29: 'FG 20 bis 29', fgm_30_39: 'FG 30 bis 39', fgm_40_49: 'FG 40 bis 49', fgm_50_59: 'FG 50 bis 59', fgm_60p: 'FG 60+', fgm_50p: 'FG 50+', xpm: 'Extrapunkte', xpa: 'XP-Versuche', xpmiss: 'XP verfehlt', sack: 'Sacks', int: 'Interceptions', fum_rec: 'Fumbles erobert', ff: 'Fumbles erzwungen', def_td: 'Defense-TD', def_st_td: 'Special-Teams-TD', safe: 'Safeties', blk_kick: 'Geblockte Kicks', tkl_loss: 'Tackles for Loss', qb_hit: 'QB-Hits', pts_allow: 'Punkte zugelassen', yds_allow: 'Yards zugelassen', pts_allow_0: 'Spiele zu 0', pts_allow_1_6: 'Spiele 1 bis 6 Pkt', pts_allow_7_13: 'Spiele 7 bis 13 Pkt', pts_allow_14_20: 'Spiele 14 bis 20 Pkt', pts_allow_21_27: 'Spiele 21 bis 27 Pkt', pts_allow_28_34: 'Spiele 28 bis 34 Pkt', pts_allow_35p: 'Spiele 35+ Pkt', def_4_and_stop: '4th-Down-Stopps', def_3_and_out: '3 and Out', def_pass_def: 'Pässe verteidigt', idp_tkl: 'Tackles', idp_tkl_solo: 'Solo-Tackles', idp_tkl_ast: 'Assist-Tackles', idp_tkl_loss: 'Tackles for Loss', idp_sack: 'Sacks', idp_sack_yd: 'Sack-Yards', idp_qb_hit: 'QB-Hits', idp_ff: 'Fumbles erzwungen', idp_fum_rec: 'Fumbles erobert', idp_int: 'Interceptions', idp_pass_def: 'Pässe verteidigt', idp_def_td: 'Touchdowns', idp_safe: 'Safeties', def_snp: 'Snaps', kr_yd: 'Kick-Return-Yards', pr_yd: 'Punt-Return-Yards', st_td: 'Special-Teams-TD'};
  const kurzStat = (p, s) => ({QB: [['pass_yd', 'Yds'], ['pass_td', 'TD'], ['pass_int', 'INT'], ['rush_yd', 'Lauf-Yds'], ['rush_td', 'Lauf-TD']], RB: [['rush_att', 'Läufe'], ['rush_yd', 'Yds'], ['rush_td', 'TD'], ['rec', 'Catches'], ['rec_yd', 'Fang-Yds'], ['rec_td', 'Fang-TD']], K: [['fgm', 'FG'], ['fga', 'Versuche'], ['xpm', 'XP']], DEF: [['pts_allow', 'Pkt zugelassen'], ['sack', 'Sacks'], ['int', 'INT'], ['fum_rec', 'Fumbles'], ['def_td', 'TD']], DL: [['idp_tkl', 'Tackles'], ['idp_sack', 'Sacks'], ['idp_tkl_loss', 'TFL'], ['idp_ff', 'FF']]}[p] || [['rec_tgt', 'Targets'], ['rec', 'Catches'], ['rec_yd', 'Yds'], ['rec_td', 'TD']]).filter(([k]) => s[k] || k === 'pts_allow').map(([k, n]) => `${zahl(s[k] || 0, 0 + (s[k] % 1 ? 1 : 0))} ${n}`).join(', ');
  async function spieler(i) {
    const x = M.P[i], t = besitzer(i), d = document.createElement('dialog'); d.className = 'tcd'; d.setAttribute('aria-label', x.n); document.body.append(d);
    d.innerHTML = `<div style="${t ? farbe(t) : ''}"><header>${bild(i, x.p)}<div><h2>${esc(x.n)}</h2><p>${posi(x.p)} ${x.p === 'DEF' ? '' : esc(x.v || 'ohne Team')}${x.a ? `, ${Math.floor(x.a)} Jahre` : ''}${x.y === 0 ? ', Rookie' : ''} ${verl(x)}</p><p class="leise">${t ? esc(t) : 'Freier Spieler'}${M.rks[i] ? ', RKS möglich' : ''}</p></div><button type="button" class="knopf" data-tczu="1">Schließen</button></header>
      <dl class="tcdl">${[['Punkte', zahl(x.pts, 1)], ['Schnitt', x.gp ? zahl(x.pts / x.gp, 1) : '–'], ['Rang', x.gp ? `${x.p} ${x.r}` : '–'], ['Wert diese Saison', wz(x.now / M.max.jetzt * 100)], ['Wert als Keeper', wz(x.fut / M.max.zukunft * 100)], ...(x.g1 ? [[`Schnitt ${M.stand.s - 1}`, zahl(x.p1 / x.g1, 1)]] : []), ...(x.g2 ? [[`Schnitt ${M.stand.s - 2}`, zahl(x.p2 / x.g2, 1)]] : []), ...(diff(i) !== null ? [['Wert zur Vorwoche', pfeil(i) || 'gleich']] : []), ['Markt, 30 Tage', x.tr ? `${x.tr > 0 ? '▲' : '▼'} ${zahl(Math.abs(x.tr), 0)}` : '–']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <h3>Woche für Woche</h3><div data-wochen aria-live="polite"><p class="leise">Wird geladen …</p></div><h3>Alle Stats ${M.statS}</h3><dl class="tcst">${Object.entries(NAMEN).filter(([k]) => x.s[k]).map(([k, n]) => `<div><dt>${n}</dt><dd>${zahl(x.s[k], x.s[k] % 1 ? 1 : 0)}</dd></div>`).join('') || '<p class="leise">Keine Einsätze in dieser Saison.</p>'}</dl></div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-tczu]')) d.close(); }); d.addEventListener('close', () => d.remove()); d.showModal();
    const z = d.querySelector('[data-wochen]');
    try { const w = await fetch(`https://api.sleeper.com/stats/nfl/player/${encodeURIComponent(i)}?season_type=regular&season=${M.statS}&grouping=week`).then(r => { if (!r.ok) throw r.status; return r.json(); });
      const l = Object.entries(w).filter(([, y]) => y?.stats?.gp).map(([n, y]) => { let q = 0; for (const k in M.R) if (M.R[k] && y.stats[k]) q += y.stats[k] * M.R[k]; return {n: +n, q, o: y.opponent || '', s: y.stats}; }), hi = Math.max(1, ...l.map(y => y.q));
      z.innerHTML = l.length ? `<ol class="tcwo">${l.map(y => `<li><b>W${y.n}</b><small>${esc(y.o)}</small><span class="tcb"><i style="width:${klemme(y.q / hi * 100, 0, 100)}%"></i></span><strong>${zahl(y.q, 1)}</strong><p>${kurzStat(x.p, y.s)}</p></li>`).join('')}</ol>` : '<p class="leise">Noch keine Spiele.</p>'; } catch { z.innerHTML = '<p class="leise">Die einzelnen Wochen sind gerade nicht erreichbar.</p>'; }
  }

  // ---------- Seite und Bedienung
  S.trade = (ansicht = '', arg) => {
    const an = ['analyse', 'kader'].includes(ansicht) ? ansicht : '', h = `<section class="band b"><h1>Trade-Center</h1><p>Spielerwerte nach den Regeln der BNFL: 16 Teams, 6 Punkte je Pass-TD, 3 Keeper und RKS.</p></section>${kopf(an)}`;
    if (!SL?.liga) return h + '<section class="band"><p>Die Daten von Sleeper fehlen gerade.</p></section>'; lade();
    if (!M) return h + `<section class="band" aria-live="polite"><p>${fehler ? `${fehler} <button type="button" class="knopf" data-tc="neu">Noch einmal versuchen</button>` : 'Kader, Stats und Marktwerte werden geladen …'}</p></section>`;
    return `<div class="tc">${h}${an === 'analyse' ? analyse() : an === 'kader' ? kader(arg) : evaluator()}${quelle()}</div>`;
  };
  const neu = fokus => { const o = Object.fromEntries([...seite().querySelectorAll('[data-scroll]')].map(e => [e.dataset.scroll, e.scrollTop])), x = seite().querySelector('.tctab')?.parentNode.scrollLeft; zeige(true); for (const s in o) { const e = seite().querySelector(`[data-scroll="${s}"]`); if (e) e.scrollTop = o[s]; } const y = seite().querySelector('.tctab')?.parentNode; if (y && x) y.scrollLeft = x; if (fokus) seite().querySelector(fokus)?.focus({preventScroll: true}); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tc]'); if (!b) return; const {tc, v, s, i} = b.dataset, q = `[data-tc="${tc}"]` + (v !== undefined ? `[data-v="${CSS.escape(v)}"]` : '') + (i ? `[data-s="${s}"][data-i="${CSS.escape(i)}"]` : '');
    if (tc === 'modus') { modus = v; if (v === 'jetzt') { V.ga = V.ga.filter(x => !istPick(x)); V.gb = V.gb.filter(x => !istPick(x)); } return neu(q); }
    if (tc === 'wahl') { const g = V['g' + s]; V['g' + s] = g.includes(i) ? g.filter(x => x !== i) : [...g, i]; return neu(q); }
    if (tc === 'weg') { V['g' + s] = V['g' + s].filter(x => x !== i); return neu(); }
    if (tc === 'leer') { V.ga = []; V.gb = []; return neu(); }
    if (tc === 'pos') { V.p = v; return neu(q); }
    if (tc === 'sort') { V.ab = V.sort === v ? !V.ab : true; V.sort = v; return neu(q); }
    if (tc === 'neu') { lade(true); b.disabled = true; b.textContent = 'Wird geladen …'; return; }
    if (tc === 'spieler') return spieler(i);
    if (tc === 'vorschlag') { const x = vorschlaege(b.dataset.t)[+b.dataset.n]; Object.assign(V, {a: b.dataset.t, b: x.o, ga: [...x.g], gb: [...x.h]}); location.hash = url('trade'); }
  });
  document.addEventListener('change', e => { const s = e.target.dataset?.tcs; if (!s) return; const v = e.target.value; if (s === 'kader') { location.hash = url('trade', 'kader', v); return; } if (s === 't') { V.t = v; return neu('[data-tcs="t"]'); }
    const o = s === 'a' ? 'b' : 'a'; if (V[o] === v) { [V.a, V.b, V.ga, V.gb] = [V.b, V.a, V.gb, V.ga]; } else { V[s] = v; V['g' + s] = []; } neu(`[data-tcs="${s}"]`); });
  return {get M() { return M; }, wert, vorschlaege, staerken, trio, elf, urteil, V};
};
