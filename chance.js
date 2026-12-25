'use strict';
// Playoff-Chance: spielt den Rest der Regular Season sehr oft durch und sucht die Ergebnisse, mit denen ein Team sicher dabei oder raus ist.
// Laeuft als Worker im Hintergrund, damit die Seite nicht stockt. Je Conference kommen beide Division-Sieger und die vier besten uebrigen Teams weiter.
// Eingabe: {teams: [{c, d}], spiele: [[a, b, pa, pb]], offen: [[woche, a, b]], woche, laeufe}
const chanceRechne = ({teams, spiele, offen, woche, laeufe = 12000}) => {
  const N = teams.length, C = [...new Set(teams.map(t => t.c))], leer = () => ({w: Array(N).fill(0), cw: Array(N).fill(0), cn: Array(N).fill(0), dw: Array(N).fill(0), dn: Array(N).fill(0), pf: Array(N).fill(0), hw: new Uint8Array(N * N), hn: new Uint8Array(N * N)});
  const kopie = x => ({w: x.w.slice(), cw: x.cw.slice(), cn: x.cn.slice(), dw: x.dw.slice(), dn: x.dn.slice(), pf: x.pf.slice(), hw: x.hw.slice(), hn: x.hn.slice()});
  const plus = (x, a, b, e) => {  // e: 1 = a gewinnt, 0 = b gewinnt, .5 = Unentschieden (dann bekommt keiner einen Sieg)
    if (e === 1) x.w[a]++; else if (e === 0) x.w[b]++;
    if (teams[a].c === teams[b].c) { x.cw[a] += e; x.cw[b] += 1 - e; x.cn[a]++; x.cn[b]++; }
    if (teams[a].d === teams[b].d) { x.dw[a] += e; x.dw[b] += 1 - e; x.dn[a]++; x.dn[b]++; }
    x.hw[a * N + b] += 2 * e; x.hw[b * N + a] += 2 * (1 - e); x.hn[a * N + b]++; x.hn[b * N + a]++;
  };
  // Reihenfolge nach den Tie-Breakern der BNFL: Siege, Conference (Division: Division Record), direkter Vergleich, Punkte. Nach jeder Trennung wieder von vorn.
  let punkteNoetig = false;
  const teile = (gr, f) => { const v = gr.map(t => [f(t), t]).sort((a, b) => b[0] - a[0]), r = []; let k = null; for (const [q, t] of v) { if (k === null || k - q > 1e-9) r.push([]); r[r.length - 1].push(t); k = q; } return r; };
  const loese = (gr, x, div) => {
    if (gr.length < 2) return gr;
    let k = teile(gr, t => div ? (x.dn[t] ? x.dw[t] / x.dn[t] : 0) : (x.cn[t] ? x.cw[t] / x.cn[t] : 0));
    if (k.length < 2 && gr.every((a, i) => gr.every((b, j) => j <= i || x.hn[a * N + b]))) k = teile(gr, t => { let s = 0, n = 0; for (const u of gr) { s += x.hw[t * N + u]; n += x.hn[t * N + u]; } return s / n; });
    if (k.length < 2) { punkteNoetig = true; k = teile(gr, t => x.pf[t]); }
    return k.length < 2 ? gr : k.flatMap(g => loese(g, x, div));
  };
  const reihe = (gr, x, div) => teile(gr, t => x.w[t]).flatMap(g => loese(g, x, div));
  const conf = C.map(c => { const l = [...teams.keys()].filter(t => teams[t].c === c); return {l, divs: [...new Set(l.map(t => teams[t].d))].map(d => l.filter(t => teams[t].d === d))}; });
  const dabei = (c, x) => { const s = c.divs.map(d => reihe(d, x, true)[0]), r = reihe(c.l, x, false).filter(t => !s.includes(t)); return {s, p: [...s, ...r.slice(0, 4)]}; };

  const start = leer(); const gespielt = Array(N).fill(0); let summe = 0;
  for (const [a, b, pa, pb] of spiele) { plus(start, a, b, pa > pb ? 1 : pa < pb ? 0 : .5); start.pf[a] += pa; start.pf[b] += pb; gespielt[a]++; gespielt[b]++; summe += pa + pb; }
  const mitte = summe / Math.max(1, 2 * spiele.length), staerke = start.pf.map((p, t) => gespielt[t] ? .6 * p / gespielt[t] + .4 * mitte : mitte);

  // ---------- Wahrscheinlichkeiten
  let z = 20260907; const zufall = () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normal = () => Math.sqrt(-2 * Math.log(1 - zufall())) * Math.cos(2 * Math.PI * zufall()), jetzt = offen.map((g, i) => [g, i]).filter(([g]) => g[0] === woche).map(x => x[1]);
  const po = Array(N).fill(0), dv = Array(N).fill(0), rest = [...Array(N).keys()].map(t => offen.filter(g => g[1] === t || g[2] === t).length);
  const jeSieg = rest.map(n => Array.from({length: n + 1}, () => [0, 0]));  // [Playoffs, Durchlaeufe] je Anzahl weiterer Siege
  const einfluss = jetzt.map(() => [Array.from({length: N}, () => 0), Array.from({length: N}, () => 0), 0]);  // Playoffs, wenn a gewinnt / wenn b gewinnt, Siege von a
  for (let q = 0; q < laeufe; q++) {
    const x = kopie(start), aus = [];
    for (const [, a, b] of offen) { const pa = staerke[a] + 25 * normal(), pb = staerke[b] + 25 * normal(), e = pa > pb ? 1 : 0; plus(x, a, b, e); x.pf[a] += pa; x.pf[b] += pb; aus.push(e); }
    const drin = new Uint8Array(N); for (const c of conf) { const r = dabei(c, x); for (const t of r.p) drin[t] = 1; for (const t of r.s) dv[t]++; }
    for (let t = 0; t < N; t++) { po[t] += drin[t]; const j = jeSieg[t][x.w[t] - start.w[t]]; j[0] += drin[t]; j[1]++; }
    jetzt.forEach((i, k) => { const e = einfluss[k]; e[2] += aus[i]; for (let t = 0; t < N; t++) e[aus[i] ? 0 : 1][t] += drin[t]; });
  }

  // ---------- Sicher dabei oder raus. "Sicher" heisst: egal wie alles andere ausgeht, auch bei jedem Punktestand.
  const nPo = 6, ergebnis = [...Array(N).keys()].map(t => ({po: po[t] / laeufe, div: dv[t] / laeufe, siege: jeSieg[t].map(([p, n]) => n ? p / n : null), jetzt: null, sicher: false, raus: false, sicherWenn: [], rausWenn: []}));
  for (const c of conf) {
    const drin = i => c.l.includes(offen[i][1]) || c.l.includes(offen[i][2]), nah = jetzt.filter(drin), spaeter = [...offen.keys()].filter(i => offen[i][0] !== woche && drin(i)), n1 = nah.length, n2 = spaeter.length, M = c.l.length;
    const stand = (basis, spiele, bits) => { const x = kopie(basis); spiele.forEach((i, k) => plus(x, offen[i][1], offen[i][2], bits >> k & 1)); return x; };
    // Rueckgabe je Ausgang dieser Woche: Bitfelder [sicher dabei, sicher raus]
    const pruefe = x1 => {
      let ja = (1 << M) - 1, nein = ja;
      if (n1 + n2 <= 12) {  // alle Kombinationen genau durchgehen
        for (let b = 0; b < 1 << n2 && (ja || nein); b++) {
          const x = stand(x1, spaeter, b); punkteNoetig = false; const r = dabei(c, x).p;
          if (!punkteNoetig || !offen.length) { let m = 0; for (const t of r) m |= 1 << c.l.indexOf(t); ja &= m; nein &= ~m; continue; }
          c.l.forEach((t, i) => { if (!(ja >> i & 1) && !(nein >> i & 1)) return; const p = x.pf[t]; x.pf[t] = 1e9; if (dabei(c, x).p.includes(t)) nein &= ~(1 << i); x.pf[t] = -1e9; if (!dabei(c, x).p.includes(t)) ja &= ~(1 << i); x.pf[t] = p; });
        }
        return [ja, nein];
      }
      // Sonst vorsichtige Schranke: wie viele Teams koennen noch vorbeiziehen, wie viele sind nicht mehr einzuholen
      const uebrig = t => spaeter.filter(i => offen[i][1] === t || offen[i][2] === t).length; ja = nein = 0;
      c.l.forEach((t, i) => { const max = x1.w[t] + uebrig(t); if (c.l.filter(u => u !== t && x1.w[u] + uebrig(u) >= x1.w[t]).length < 5) ja |= 1 << i; if (c.l.filter(u => u !== t && x1.w[u] > max).length >= nPo) nein |= 1 << i; });
      return [ja, nein];
    };
    const A = 1 << n1, erg = Array.from({length: A}, (_, b) => pruefe(stand(start, nah, b)));
    c.l.forEach((t, i) => {
      const e = ergebnis[t]; e.sicher = erg.every(x => x[0] >> i & 1); e.raus = erg.every(x => x[1] >> i & 1);
      if (!n1) return;
      const eigen = nah.findIndex(k => offen[k][1] === t || offen[k][2] === t);
      for (const [k, feld] of [[0, 'sicherWenn'], [1, 'rausWenn']]) { if (e.sicher || e.raus) continue;
        const wahr = Uint8Array.from(erg, x => x[k] >> i & 1); if (!wahr.some(Boolean)) continue;
        // Kleinste Bedingungen: Muster mit 0, 1 oder 2 (= egal) je Spiel, in Basis 3
        const P = 3 ** n1, gut = new Uint8Array(P), pot = Array.from({length: n1}, (_, j) => 3 ** j);
        for (let m = 0; m < P; m++) { let j = 0; while (j < n1 && Math.floor(m / pot[j]) % 3 !== 2) j++; if (j === n1) { let b = 0; for (let q = 0; q < n1; q++) if (Math.floor(m / pot[q]) % 3) b |= 1 << q; gut[m] = wahr[b]; } else gut[m] = gut[m - pot[j]] & gut[m - 2 * pot[j]]; }
        const kern = []; for (let m = 0; m < P; m++) { if (!gut[m]) continue; const z = pot.map(p => Math.floor(m / p) % 3); if (z.every((v, j) => v === 2 || !gut[m + (2 - v) * pot[j]])) kern.push(z); }
        const laenge = z => z.filter(v => v !== 2).length, offenB = new Set([...wahr.keys()].filter(b => wahr[b])), wahl = [];
        kern.sort((a, b) => laenge(a) - laenge(b) || (b[eigen] !== 2) - (a[eigen] !== 2));
        while (offenB.size && kern.length) { let best = null, zahl = 0; for (const z of kern) { let n = 0; for (const b of offenB) if (z.every((v, j) => v === 2 || v === (b >> j & 1))) n++; if (n > zahl) { best = z; zahl = n; } } if (!best) break; wahl.push(best); for (const b of [...offenB]) if (best.every((v, j) => v === 2 || v === (b >> j & 1))) offenB.delete(b); }
        e[feld] = wahl.map(z => z.map((v, j) => v === 2 ? null : [offen[nah[j]][v ? 1 : 2], offen[nah[j]][v ? 2 : 1]]).filter(Boolean).sort((a, b) => b.includes(t) - a.includes(t)));  // [Sieger, Verlierer]
      }
    });
  }
  jetzt.forEach((i, k) => { const [, a, b] = offen[i], [ea, eb, n] = einfluss[k], pa = t => n ? ea[t] / n : null, pb = t => laeufe - n ? eb[t] / (laeufe - n) : null;
    for (let t = 0; t < N; t++) { const e = ergebnis[t]; if (t === a || t === b) e.jetzt = {g: t === a ? b : a, sieg: t === a ? pa(t) : pb(t), nieder: t === a ? pb(t) : pa(t)}; else { const d = pa(t) - pb(t); (e.hilfe ??= []).push(d > 0 ? [a, b, d] : [b, a, -d]); } } });
  ergebnis.forEach(e => { e.hilfe = (e.hilfe || []).filter(h => h[2] >= .02).sort((x, y) => y[2] - x[2]).slice(0, 3); });
  return ergebnis;
};
if (typeof window === 'undefined') onmessage = e => postMessage(chanceRechne(e.data)); else window.chanceRechne = chanceRechne;
