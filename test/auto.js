'use strict';
// Fuellt fehlende Ergebnisse aus Sleeper und rechnet Tabellen, Titel und Rekorde nach. Laeuft vor app.js.
// Vorhandene Ergebnisse, Markierungen und Titel in daten.js gehen immer vor.
window.ergaenze = (B, SL, AW) => {
  awards(B, AW);
  if (!B || !SL?.w) return {gefuellt: 0};
  const uniq = a => [...new Set(a)], sum = (a, f) => a.reduce((s, x) => s + f(x), 0), r2 = x => Math.round(x * 100) / 100;
  const RS = s => B.spiele.filter(g => g[0] === s && g[2] === 'RS'), DIV = {};
  B.div.forEach(([s, t, d, c]) => (DIV[s] ??= {})[t] = {d, c: c && c !== '–' ? c : null});
  const paar = (a, b) => [a, b].sort().join('|'), sieger = g => g[5] === g[6] ? null : g[5] > g[6] ? g[3] : g[4], verlierer = g => g[5] === g[6] ? null : g[5] > g[6] ? g[4] : g[3];
  const punkte = (s, w, t) => w <= (SL.fertig[s] || 0) ? SL.w[s]?.[w]?.[t]?.[0] : null;
  const neu = [], rsNeu = new Set(B.rsWeg ? [B.rsWeg] : []), jahre = Object.keys(SL.liga).map(Number).sort();

  // ---------- TNF, MNF und Match of the Week: nur wenn die Art in dieser Woche noch nicht vergeben ist
  for (const [s, ws] of Object.entries(SL.wahl || {})) for (const [w, arten] of Object.entries(ws)) {
    const l = [...B.spiele.filter(g => g[0] === +s && g[1] === +w).map(g => [g, 10]), ...B.offen.filter(g => g[0] === +s && g[1] === +w).map(g => [g, 5])];
    for (const [art, p] of Object.entries(arten)) {
      if (l.some(([g, i]) => (g[i] || '').split(' ').includes(art))) continue;
      const x = l.find(([g]) => paar(g[3], g[4]) === paar(...p)); if (x) { x[0][x[1]] = `${art} ${x[0][x[1]] || ''}`.trim(); (x[0].auto ??= []).push(art); }
    }
  }

  // ---------- Ergebnisse
  const fuelle = ([s, w, typ, a, b, tag], auto) => {
    const pa = punkte(s, w, a), pb = punkte(s, w, b); if (!(pa > 0) || !(pb > 0)) return false;
    const g = [s, w, typ, a, b, pa, pb, typ === 'PO' && w === 17 ? 1 : 0, a, b, tag || '']; g.auto = auto; B.spiele.push(g); neu.push(g); if (typ === 'RS') rsNeu.add(s); return true;
  };
  B.offen = B.offen.filter(o => !fuelle(o, o.auto));

  // ---------- Tabellen: Siege, dann Conference (Division: Division Record), dann direkter Vergleich, dann erzielte Punkte
  function werte(s) {
    const l = RS(s), v = {};
    for (const t of Object.keys(DIV[s] || {})) v[t] = {t, w: 0, n: 0, pf: 0, dw: 0, dn: 0, cw: 0, cn: 0};
    for (const g of l) for (const [t, o, p, q] of [[g[3], g[4], g[5], g[6]], [g[4], g[3], g[6], g[5]]]) { const x = v[t], i = DIV[s]?.[t], j = DIV[s]?.[o]; if (!x || !j) continue;
      const e = p > q ? 1 : p === q ? .5 : 0; x.n++; x.pf += p; if (p > q) x.w++;
      if (i.d === j.d) { x.dw += e; x.dn++; } if (i.c && i.c === j.c) { x.cw += e; x.cn++; } }
    return {v, l};
  }
  function sortiere(teams, {v, l}, division) {
    const quote = (w, n) => n ? w / n : 0;
    const stufen = [
      () => t => division ? quote(v[t].dw, v[t].dn) : quote(v[t].cw, v[t].cn),
      gr => { // zaehlt nur, wenn jedes Team der Gruppe gegen jedes andere gespielt hat
        const h = l.filter(g => gr.includes(g[3]) && gr.includes(g[4])), da = new Set(h.map(g => paar(g[3], g[4])));
        if (da.size < gr.length * (gr.length - 1) / 2) return null;
        return t => { const m = h.filter(g => g[3] === t || g[4] === t); return quote(sum(m, g => g[5] === g[6] ? .5 : sieger(g) === t ? 1 : 0), m.length); };
      },
      () => t => r2(v[t].pf)];
    const teile = (gr, f) => uniq(gr.map(f)).sort((a, b) => b - a).map(k => gr.filter(t => f(t) === k));
    const loese = gr => {
      if (gr.length < 2) return gr;
      for (const st of stufen) { const f = st(gr); if (!f) continue; const k = teile(gr, t => Math.round(f(t) * 1e6)); if (k.length > 1) return k.flatMap(loese); }
      return gr;
    };
    return teile(teams, t => v[t].w).flatMap(loese);
  }
  function tabellen(s) {
    const x = werte(s), alle = Object.keys(x.v); if (alle.length < 2) return;
    // Bisherige Reihenfolge als Ausgangspunkt, falls wirklich alles gleich ist
    const alt = B.order[s] || [], start = [...alle].sort((a, b) => alt.indexOf(a) - alt.indexOf(b)), gr = {};
    for (const c of ['AFC', 'BFC']) { const l = start.filter(t => DIV[s][t].c === c); if (l.length) gr[c] = sortiere(l, x); }
    for (const d of ['NORTH', 'SOUTH', 'WEST', 'EAST']) { const l = start.filter(t => DIV[s][t].d === d); if (l.length) gr[d] = sortiere(l, x, true); }
    B.order[s] = sortiere(start, x);
    B.gruppen[s] = gr;
  }
  rsNeu.forEach(tabellen);
  const rsKomplett = s => RS(s).length >= Object.keys(DIV[s] || {}).length / 2 * 13 && !B.offen.some(o => o[0] === s && o[2] === 'RS');

  // ---------- Postseason nach den Regeln der BNFL, nicht nach den Paarungen von Sleeper. Nur was noch nicht eingetragen ist.
  // Week 14: je Conference spielen die vier besten Teams hinter den Division-Siegern 3 gegen 6 und 4 gegen 5.
  // Week 15: der beste Division-Sieger gegen den schlechtesten Gewinner, der andere gegen den besseren. Week 16: Conference-Finale. Week 17: Brezel Bowl.
  // Draftoff: Week 15 die vier Teams ohne Playoffs (bestes gegen schlechtestes) und die Verlierer aus Week 14,
  // Week 16 Sieger gegen Sieger und Verlierer gegen Verlierer, dazu die Playoff-Verlierer aus Week 15. Verlierergruppen jeweils nach Tabellenplatz.
  window.postseason = (s, w, typ, hol) => {
    const gr = B.gruppen[s] || {}, rang = t => B.order[s].indexOf(t), nachRang = l => [...l].sort((a, b) => rang(a) - rang(b)), nachbarn = l => { const x = nachRang(l); return [[x[2], x[3]], [x[0], x[1]]]; };
    const conf = ['AFC', 'BFC'].map(c => { const l = gr[c] || [], div = l.filter(t => ['NORTH', 'SOUTH', 'WEST', 'EAST'].some(d => gr[d]?.[0] === t)), rest = l.filter(t => !div.includes(t)); return {l, div, wild: rest.slice(0, 4), raus: rest.slice(4)}; });
    if (conf.some(c => c.div.length !== 2 || c.wild.length !== 4 || c.raus.length !== 2)) return [];
    const raus = conf.flatMap(c => c.raus), sg = (w, t) => hol(w, t).map(sieger), vl = (w, t) => hol(w, t).map(verlierer), voll = (l, n) => l.length === n && l.every(Boolean);
    if (typ === 'PO') {
      if (w === 14) return conf.flatMap(({wild: x}) => [[x[0], x[3]], [x[1], x[2]]]);
      if (w === 15) { const g = sg(14, 'PO'); return voll(g, 4) ? conf.flatMap(({l, div}) => { const x = l.filter(t => g.includes(t)); return [[div[0], x[1]], [div[1], x[0]]]; }) : []; }
      if (w === 16) { const g = sg(15, 'PO'); return voll(g, 4) ? conf.map(({l}) => l.filter(t => g.includes(t))) : []; }
      const g = sg(16, 'PO'); return voll(g, 2) ? [g] : [];
    }
    if (w === 15) { const x = nachRang(raus), v = vl(14, 'PO'); return voll(v, 4) ? [[x[0], x[3]], [x[1], x[2]], ...nachbarn(v)] : []; }
    if (w === 16) { const d = hol(15, 'DO').filter(g => raus.includes(g[3]) && raus.includes(g[4])), v = vl(15, 'PO'); return voll(v, 4) && voll(d.map(sieger), 2) ? [d.map(sieger), d.map(verlierer), ...nachbarn(v)] : []; }
    return [];
  };
  for (const s of jahre) { if (!rsKomplett(s) || !B.gruppen[s]) continue;
    for (const w of [14, 15, 16, 17]) for (const typ of ['PO', 'DO']) {
      if ([...B.spiele, ...B.offen].some(g => g[0] === s && g[1] === w && g[2] === typ)) continue;
      const hol = (ww, t) => B.spiele.filter(g => g[0] === s && g[1] === ww && g[2] === t);
      for (const [a, b] of window.postseason(s, w, typ, hol)) { const o = [s, w, typ, a, b, '']; if (!fuelle(o)) B.offen.push(o); }
    } }
  if (!neu.length) return {gefuellt: 0};

  // ---------- Titel: nur leere Felder
  // Zeile: Saison, Brezel Bowl, Finalist, Regular Season, AFC, BFC, North, South, West, East
  for (const s of uniq(neu.map(g => g[0]))) {
    let z = B.titel.find(x => x[0] === s); if (!z) B.titel.push(z = [s, ...Array(9).fill(null)]);
    const setze = (i, t) => { if (t && !z[i]) z[i] = t; }, gr = B.gruppen[s] || {}, po = w => B.spiele.filter(g => g[0] === s && g[1] === w && g[2] === 'PO');
    if (rsKomplett(s)) { setze(3, B.order[s]?.[0]); ['NORTH', 'SOUTH', 'WEST', 'EAST'].forEach((d, i) => setze(6 + i, gr[d]?.[0])); }
    po(16).forEach(g => setze(DIV[s]?.[g[3]]?.c === 'AFC' ? 4 : 5, sieger(g)));
    po(17).forEach(g => { setze(1, sieger(g)); setze(2, verlierer(g)); });
  }

  // ---------- Bilanzen der Teams bei MOTW, MNF und TNF
  for (const g of B.spiele) for (const [art, i] of [['MOTW', 0], ['MNF', 2], ['TNF', 4]]) {
    if (!(g[10] || '').split(' ').includes(art) || !neu.includes(g) && !g.auto?.includes(art) || !sieger(g)) continue;
    for (const [t, k] of [[sieger(g), i], [verlierer(g), i + 1]]) { const p = B.primetime[t] ??= Array(11).fill(0); p[k] = (p[k] || 0) + 1; }
  }
  if (SL.stand > B.stand) B.stand = SL.stand;
  const rk = rekorde(B, DIV, rsKomplett), da = new Set();
  B.rekorde = B.rekorde.map(x => { const n = x[0] === 'neu' && rk[x[2]]; if (n) da.add(x[2]); return n ? ['neu', x[1], x[2], ...n] : x; });
  return {gefuellt: neu.length, rekorde: da.size};

  // ---------- Rekorde seit 2020. Rueckgabe je Rekord: [Team, Wert, Saison, Woche, Typ, Text]
  function rekorde(B, DIV, komplett) {
    const de = (x, n = 2) => x.toLocaleString('de-DE', {minimumFractionDigits: n, maximumFractionDigits: n}), pr = x => de(x * 100, 1) + ' %', R = {};
    const G = B.spiele.filter(g => g[0] >= 2020).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const Z = G.flatMap(g => [[g[3], g[4], g[5], g[6]], [g[4], g[3], g[6], g[5]]].map(([t, o, p, q]) => ({t, o, p, q, s: g[0], w: g[1], typ: g[2], bb: g[7], d: r2(p - q)})));
    const best = (l, f) => l.reduce((b, x) => b == null || f(x) > f(b) ? x : b, null);  // bei Gleichstand zaehlt der aeltere
    const spiel = (n, l, f, wert) => { const x = best(l, f); if (x) R[n] = [x.t, r2(wert ? wert(x) : f(x)), `${x.s}`, `${x.w}`, x.typ, `vs ${x.o}  (${de(x.p)} : ${de(x.q)})`]; };
    const S = Z.filter(x => x.d > 0), N = Z.filter(x => x.d < 0), P = Z.filter(x => x.typ === 'PO'), nach = (l, v) => l.filter(x => v.includes(x));
    spiel('Höchster Score', Z, x => x.p); spiel('Niedrigster Score', Z, x => -x.p, x => x.p);
    spiel('Höchster Score in einer Niederlage', N, x => x.p); spiel('Niedrigster Score in einem Sieg', S, x => -x.p, x => x.p);
    spiel('Höchster Sieg (Differenz)', S, x => x.d); spiel('Knappster Sieg (Differenz)', S, x => -x.d, x => x.d);
    spiel('Meiste Punkte in einem Spiel (beide Teams)', S, x => r2(x.p + x.q)); spiel('Wenigste Punkte in einem Spiel (beide Teams)', S, x => -r2(x.p + x.q), x => x.p + x.q);
    spiel('Höchster Score in den Playoffs', P, x => x.p); spiel('Höchster Score im Draftoff', Z.filter(x => x.typ === 'DO'), x => x.p);
    spiel('Höchster Score im Brezel Bowl', Z.filter(x => x.bb), x => x.p); spiel('Höchster Sieg im Brezel Bowl', S.filter(x => x.bb), x => x.d);
    spiel('Höchster Playoff-Sieg (Differenz)', nach(S, P), x => x.d); spiel('Knappster Playoff-Sieg (Differenz)', nach(S, P), x => -x.d, x => x.d);
    spiel('Niedrigster Score in den Playoffs', P, x => -x.p, x => x.p); spiel('Niedrigster Score eines Playoff-Siegers', nach(S, P), x => -x.p, x => x.p);
    spiel('Höchster Score in einer Playoff-Niederlage', nach(N, P), x => x.p); spiel('Meiste Punkte in einem Playoff-Spiel (beide Teams)', nach(S, P), x => r2(x.p + x.q));

    // Saisonwerte je Team, Regular Season. Schnitte, Quoten und Tiefstwerte zaehlen erst, wenn die Regular Season durch ist.
    const JA = [], je = {}; for (const x of Z) if (x.typ === 'RS') { const k = x.s + '|' + x.t; if (!je[k]) JA.push(je[k] = {t: x.t, s: x.s, l: []}); je[k].l.push(x); }
    for (const x of JA) { const i = DIV[x.s]?.[x.t] || {}, b = l => [l.filter(y => y.d > 0).length, l.filter(y => y.d < 0).length, l.filter(y => !y.d).length];
      const art = y => { const o = DIV[x.s]?.[y.o] || {}; return o.d === i.d ? 'D' : i.c && o.c === i.c ? 'C' : 'I'; };
      Object.assign(x, i, {n: x.l.length, pf: r2(sum(x.l, y => y.p)), pa: r2(sum(x.l, y => y.q)), b: b(x.l), D: b(x.l.filter(y => art(y) === 'D')), I: b(x.l.filter(y => art(y) === 'I')), X: x.l.filter(y => art(y) !== 'D')}); x.q = quote(x.b); x.diff = r2(x.pf - x.pa); }
    function quote(b) { const n = b[0] + b[1] + b[2]; return n ? (b[0] + b[2] / 2) / n : 0; }
    const bil = b => `${b[0]}-${b[1]}${b[2] ? '-' + b[2] : ''}`, F = JA.filter(x => komplett(x.s) || x.s < Math.max(...JA.map(y => y.s)));
    const saison = (n, l, f, wert, info) => { const x = best(l, f); if (x) R[n] = [x.t, wert(x), `${x.s}`, null, 'RS', info(x)]; };
    const i1 = x => `Bilanz ${bil(x.b)}  |  PF ${de(x.pf)} : PA ${de(x.pa)}`, i2 = x => `Bilanz ${bil(x.b)}  |  ${x.n} Spiele`, i3 = x => `W% ${pr(x.q)}  |  PF ${de(x.pf)}`;
    saison('Beste Saisonbilanz (RS)', F, x => x.q + x.pf / 1e7, x => bil(x.b), i3); saison('Schlechteste Saisonbilanz (RS)', F, x => -x.q - x.pf / 1e7, x => bil(x.b), i3);
    saison('Meiste Punkte in einer Saison (RS)', JA, x => x.pf, x => x.pf, i2); saison('Wenigste Punkte in einer Saison (RS)', F, x => -x.pf, x => x.pf, i2);
    saison('Höchster Punkteschnitt einer Saison (RS, PF/G)', F, x => x.pf / x.n, x => Math.round(x.pf / x.n * 1e4) / 1e4, x => `Bilanz ${bil(x.b)}  |  PF ${de(x.pf)}`);
    saison('Beste Punktedifferenz einer Saison (RS)', JA, x => x.diff, x => x.diff, i1); saison('Schlechteste Punktedifferenz einer Saison (RS)', JA, x => -x.diff, x => x.diff, i1);
    saison('Meiste Punkte gegen in einer Saison (RS)', JA, x => x.pa, x => x.pa, i1); saison('Wenigste Punkte gegen in einer Saison (RS)', F, x => -x.pa, x => x.pa, i1);
    saison('Meiste 50+ Siege in einer Saison (RS)', JA, x => x.l.filter(y => y.d >= 50).length, x => x.l.filter(y => y.d >= 50).length, i1);
    saison('Meiste 150+ Spiele in einer Saison (RS)', JA, x => x.l.filter(y => y.p >= 150).length, x => x.l.filter(y => y.p >= 150).length, i1);

    // Karriere je Team, bei Gleichstand alle genannt
    const teams = B.teams.map(t => t.n), von = Object.fromEntries(teams.map(t => [t, Z.filter(x => x.t === t)])), js = f => t => uniq(von[t].filter(f).map(x => x.s)).length;
    const karriere = (n, f, info, typ = null, wert = x => x, l = teams) => { const v = l.map(t => [t, f(t)]).filter(x => x[1] > 0), m = Math.max(...v.map(x => x[1])), wer = v.filter(x => x[1] === m).map(x => x[0]);
      if (wer.length) R[n] = [wer.length > 1 ? `${wer.length} Teams` : wer[0], wert(m), null, null, typ, (wer.length > 1 ? wer.join(' / ') + '  ·  ' : '') + info]; };
    const z = f => t => von[t].filter(f).length;
    karriere('Meiste Siege (gesamt)', z(x => x.d > 0), 'alle Spiele RS + PO + DO'); karriere('Meiste Regular-Season-Siege', z(x => x.d > 0 && x.typ === 'RS'), 'Regular Season');
    karriere('Meiste Playoff-Siege', z(x => x.d > 0 && x.typ === 'PO'), 'Playoffs inkl. Brezel Bowl'); karriere('Meiste Playoff-Teilnahmen', js(x => x.typ === 'PO'), 'Saisons mit Playoff-Spiel');
    karriere('Meiste 50+ Siege', z(x => x.d >= 50), 'Siege mit ≥ 50 Punkten Vorsprung'); karriere('Meiste 100+ Siege', z(x => x.d >= 100), 'Siege mit ≥ 100 Punkten Vorsprung');
    karriere('Meiste 50+ Niederlagen (Negativrekord)', z(x => x.d <= -50), 'Niederlagen mit ≥ 50 Punkten Rückstand'); karriere('Meiste 150+ Spiele', z(x => x.p >= 150), 'Spiele mit ≥ 150 Punkten');
    karriere('Meiste Punkte (Karriere, alle Spiele)', t => r2(sum(von[t], x => x.p)), 'Punkte gesamt RS + PO + DO');
    const v26 = teams.filter(t => von[t].length >= 26);
    karriere('Höchster Punkteschnitt (Karriere, min. 26 Spiele)', t => Math.round(sum(von[t], x => x.p) / von[t].length * 1e4) / 1e4, 'Punkte pro Spiel', null, x => x, v26);
    karriere('Beste Siegquote (Karriere, min. 26 Spiele)', t => sum(von[t], x => x.d > 0 ? 1 : x.d ? 0 : .5) / von[t].length, 'Siegquote alle Spiele', null, pr, v26);
    karriere('Meiste Saisons mit positiver Bilanz (RS)', t => JA.filter(x => x.t === t && x.b[0] > x.b[1]).length, 'Saisons mit mehr Siegen als Niederlagen');
    const ti = B.titel.filter(x => x[0] >= 2020);
    karriere('Meiste Brezel-Bowl-Titel', t => ti.filter(x => x[1] === t).length, 'Brezel Bowl gewonnen'); karriere('Meiste Division-Titel', t => sum(ti, x => x.slice(6).filter(y => y === t).length), 'Division Champion');
    karriere('Meiste Titel gesamt', t => sum(ti, x => x.filter((y, i) => i > 0 && i !== 2 && y === t).length), 'Brezel Bowl + RS + Conference + Division');

    // Laengste Serien ueber Saisongrenzen hinweg, Regular Season
    for (const [n, f] of [['Längste Siegesserie (RS)', x => x.d > 0], ['Längste Niederlagenserie (RS)', x => x.d < 0]]) { let b = null;
      for (const t of teams) { let k = 0; for (const x of von[t]) if (x.typ === 'RS') { k = f(x) ? k + 1 : 0; if (k && (!b || k > b[1])) b = [t, k, x]; } }
      if (b) R[n] = [b[0], b[1], `${b[2].s}`, `${b[2].w}`, 'RS', `Serie endet in Saison ${b[2].s}, Woche ${b[2].w}`]; }

    // Divisionen und Conferences, nur fertige Saisons
    const grp = k => { const l = []; for (const s of uniq(F.map(x => x.s))) for (const d of uniq(F.filter(x => x.s === s).map(x => x[k])).filter(Boolean)) { const m = F.filter(x => x.s === s && x[k] === d), q = m.flatMap(x => k === 'd' ? x.X : x.l.filter(y => DIV[s]?.[y.o]?.c !== d)); const b = [q.filter(y => y.d > 0).length, q.filter(y => y.d < 0).length, q.filter(y => !y.d).length]; l.push({t: d, s, b, q: quote(b), avg: sum(m, x => x.pf) / sum(m, x => x.n)}); } return l; };
    const DV = grp('d'), CO = grp('c').filter(x => x.b[0] + x.b[1]);
    saison('Stärkste Division einer Saison (Inter-Div-Quote)', DV, x => x.q, x => pr(x.q), x => `Inter ${bil(x.b)}  |  PF/G ${de(x.avg)}`); saison('Schwächste Division einer Saison (Inter-Div-Quote)', DV, x => -x.q, x => pr(x.q), x => `Inter ${bil(x.b)}  |  PF/G ${de(x.avg)}`);
    saison('Höchster Punkteschnitt einer Division (Saison, RS)', DV, x => x.avg, x => Math.round(x.avg * 1e4) / 1e4, x => `Inter ${bil(x.b)}  (${pr(x.q)})`);
    const andere = {AFC: 'BFC', BFC: 'AFC'}; saison('Beste Conference-Saison (INCON-Quote)', CO, x => x.q, x => pr(x.q), x => `${x.t} vs ${andere[x.t]}: ${bil(x.b)}  |  PF/G ${de(x.avg)}`);
    const DF = F.filter(x => x.D[0] + x.D[1]), IF = F.filter(x => x.c && x.I[0] + x.I[1]), di = x => `Division ${x.d}  |  Gesamt ${bil(x.b)}`;
    saison('Bester Division-Record eines Teams (Saison)', DF, x => quote(x.D) + x.D[0] / 1e3, x => bil(x.D), di); saison('Schlechtester Division-Record eines Teams (Saison)', DF, x => -quote(x.D) + x.D[1] / 1e3, x => bil(x.D), di);
    saison('Bester INCON-Record eines Teams (Saison)', IF, x => quote(x.I) + x.I[0] / 1e3, x => bil(x.I), x => `Conference ${x.c}  |  Gesamt ${bil(x.b)}`);
    const dk = t => JA.filter(x => x.t === t).reduce((a, x) => a.map((y, i) => y + x.D[i]), [0, 0, 0]);
    karriere('Meiste Division-Siege (Karriere)', t => dk(t)[0], 'Siege gegen Division-Rivalen (RS)', 'RS');
    karriere('Beste Div-Siegquote (Karriere, min. 12 Div-Sp.)', t => quote(dk(t)), 'Siegquote gegen Division-Rivalen (RS)', 'RS', pr, teams.filter(t => sum(dk(t), x => x) >= 12));
    return R;
  }
};

// Awards aus awards.js, nur wo in daten.js noch nichts steht. Bilanz je Team: Feld 6 Coach of the Week, Feld 7 Coach of the Month
function awards(B, AW) {
  if (!B || !AW) return;
  const zaehle = (t, i) => { const p = B.primetime[t] ??= Array(11).fill(0); p[i] = (p[i] || 0) + 1; }, wochen = new Set(B.totw.map(x => x[5] + '|' + x[4]));
  B.totw.push(...(AW.totw || []).filter(x => !wochen.has(x[5] + '|' + x[4])));
  for (const x of AW.cotw || []) if (!B.cotw.some(y => y[0] === x[0] && y[1] === x[1] && y[2] === x[2])) { B.cotw.push(x); zaehle(x[3], 6); }
  for (const x of AW.cotm || []) if (!B.cotm.some(y => y[0] === x[0] && y[1] === x[1])) { B.cotm.push(x); zaehle(x[2], 7); }
  for (const [s, i, n] of AW.mvp || []) { let z = B.mvp.find(y => y[0] === s); if (!z) B.mvp.push(z = [s, ...Array(7).fill(null)]); z[i] ??= n; }
}

// Eigene Ergebnisse: Ab der Week, seit der diese App die Liga fuehrt, zaehlen nur die Abrechnungen aus markt.js. Was Sleeper oder daten.js fuer diese Weeks melden, wird nicht benutzt
function eigene(B, SL) {
  const D = window.MARKT?.d; if (!D) return; const s = Math.max(...Object.keys(SL.liga).map(Number)), E = D.erg || {};
  const ab = D.saat?.ab ?? FAN.ab(), von = Math.min(ab, ...Object.keys(E).map(k => k.split('|').map(Number)).filter(x => x[0] === s).map(x => x[1])); let f = Math.min(SL.fertig[s] || 0, von - 1);
  for (const w in SL.w[s]) if (+w > f) delete SL.w[s][w]; for (const [k, x] of Object.entries(E)) { const [j, w] = k.split('|'); (SL.w[j] ??= {})[w] = Object.fromEntries(Object.entries(x.t).map(([n, y]) => [SL.roster[j][n], y])); }
  while (E[`${s}|${f + 1}`]) f++; SL.fertig[s] = f;
  const raus = B.spiele.filter(g => g[0] === s && g[1] >= von); B.spiele = B.spiele.filter(g => !raus.includes(g)); B.offen = B.offen.filter(o => !(o[0] === s && o[1] > von && o[2] !== 'RS'));
  for (const g of raus) if (g[2] === 'RS' || g[1] === von) B.offen.push([s, g[1], g[2], g[3], g[4], g[10] || '']); if (raus.some(g => g[2] === 'RS')) B.rsWeg = s;
  const z = B.titel.find(x => x[0] === s); if (z) { z[1] = z[2] = null; if (von <= 16) z[4] = z[5] = null; if (von <= 13) for (const i of [3, 6, 7, 8, 9]) z[i] = null; }
}
const ergStand = () => { const D = window.MARKT?.d; return D ? JSON.stringify([D.saat?.ab, Object.entries(D.erg || {}).map(([k, x]) => [k, x.t])]) : ''; };
// Kommt waehrend des Besuchs ein neues Ergebnis dazu, laedt die Seite einmal neu, sobald niemand etwas eingibt
function beiNeuem(alt) {
  const los = () => { const n = ergStand(); if (!n || n === alt) return; if (document.hidden || document.querySelector('dialog[open], main form, .tzan') || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) || window.NETZ && !NETZ.ruhig('markt')) return void setTimeout(los, 5000); try { if (sessionStorage.getItem('bnfl-erg') === n) return; sessionStorage.setItem('bnfl-erg', n); } catch { return; } location.reload(); };
  let uhr = 0; addEventListener('bnfl-markt', () => { clearTimeout(uhr); uhr = setTimeout(los, 1500); }); los();
}

// Ist sleeper.js aelter als drei Stunden, holt die Seite inzwischen beendete Wochen selbst. Danach startet app.js.
(async () => {
  const B = window.BNFL, SL = window.SLEEPER, quelle = document.currentScript.src, api = 'https://api.sleeper.app/';
  async function nachladen(signal) {
    if (!B || !SL?.w || Date.now() - new Date(SL.stand) < 3 * 36e5) return;
    const s = Math.max(...Object.keys(SL.liga).map(Number)), bis = SL.fertig[s] || 0, hole = u => fetch(api + u, {signal}).then(r => { if (!r.ok) throw r.status; return r.json(); });
    if (bis >= 17) return;
    const plan = await hole(`schedule/nfl/regular/${s}`); let f = bis;
    while (f < 17) { const l = plan.filter(g => g.week === f + 1); if (!l.length || l.some(g => /pre_game|in_game|in_progress/.test(g.status))) break; f++; }
    const ws = []; for (let w = bis + 1; w <= f; w++) ws.push(w); if (!ws.length) return;
    const l = await Promise.all(ws.map(w => hole(`v1/league/${SL.liga[s]}/matchups/${w}`)));
    l.forEach((m, i) => { const w = ws[i], x = {};
      m.forEach(y => { const t = SL.roster[s][y.roster_id], st = (y.starters || []).filter(q => q !== '0'), pp = y.players_points || {}; if (!t) return;
        x[t] = [+(y.custom_points ?? y.points ?? 0), sum(Object.keys(pp).filter(q => !st.includes(q)).map(q => pp[q])), st.map(q => [q, pp[q] || 0])]; });
      (SL.w[s] ??= {})[w] = x; });
    SL.fertig[s] = f; SL.stand = new Date().toISOString();
    function sum(a) { return Math.round(a.reduce((q, y) => q + y, 0) * 100) / 100; }
  }
  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 4000);
  try { await nachladen(ab.signal); } catch (e) { console.warn('Sleeper:', e); } clearTimeout(uhr);
  // Geht beim Rechnen etwas schief, bleibt der Stand aus daten.js unveraendert
  if (window.NETZ && !window.MARKT?.d) await Promise.race([MARKT.bereit().catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  const ergAlt = ergStand(); beiNeuem(ergAlt);
  try { const k = structuredClone(B); eigene(k, SL); window.AUTO = window.ergaenze(k, SL, window.AWARDS); window.BNFL = k; } catch (e) { console.warn('Auswertung:', e); }
  const a = document.createElement('script'); a.src = quelle.replace('auto.js', 'app.js'); document.body.append(a);
})();
