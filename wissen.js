'use strict';
// Wissenswertes fuer die LED-Anzeige, wenn keine Spiele laufen: Liga-Rekorde, Bestwerte der Saison, Spieler, direkte Vergleiche und fruehere Sieger.
// runde(n) liefert je Durchlauf der Anzeige eine andere Auswahl, aus jedem Bereich hoechstens einen Eintrag
window.WISSEN = ({D, G, O, T, SL, LIVE, TITEL, jetzt, bowl, zahl, nameIn, sp, url}) => {
  const max = (l, f) => l.reduce((a, b) => !a || f(b) > f(a) ? b : a, null), sieg = g => g.pa >= g.pb ? [g.a, g.b, g.pa, g.pb] : [g.b, g.a, g.pb, g.pa], wo = (s, w) => [s, w && `Week ${w}`].filter(Boolean).join(', '), pk = (x, s) => zahl(x, s < 2020 ? 0 : 2);
  const punkte = (t, id) => LIVE.pp?.[id] ?? LIVE.m?.[t]?.pp?.[id] ?? 0, name = id => sp(id)[1] === 'DEF' ? `${id} Defense` : sp(id)[0], mein = () => window.Cloud?.wer?.rolle === 'coach' ? Cloud.wer.team : '';
  const starter = () => Object.entries(SL.w?.[jetzt] || {}).flatMap(([w, ts]) => Object.entries(ts).flatMap(([t, x]) => (x?.[2] || []).map(([id, p]) => ({w: +w, t, id, p})))).filter(x => x.id && x.id !== '0');
  const saison = () => G.filter(g => g.s === jetzt), offen = () => O.filter(g => g.s === jetzt && g.w === LIVE.w);
  const rekorde = () => D.rekorde.filter(r => r[0] === 'neu' && T[r[3]]).map(([, , n, t, v, s, w, , i]) => {
    const j = +s || 0, gegen = /^vs (\S+)/.exec(i || '')?.[1];
    return {kopf: 'Rekord', art: 'rekord', t, n: nameIn(t, j), titel: n.replace(/ \((?:RS|gesamt|Differenz|RS, PF\/G|beide Teams)\)/g, '').replace(/ \(Karriere[^)]*\)/, ', Karriere').replace('Brezel-Bowl-Titel', 'Brezel Bowls'), wert: typeof v === 'number' ? zahl(v, Number.isInteger(v) ? 0 : 2) : String(v), text: [gegen && `gegen ${T[gegen] ? nameIn(gegen, j) : gegen}`, (/serie/.test(n) ? 'bis ' : '') + wo(s, w)].filter(Boolean).join(', ') || 'Alle Saisons', href: '#rekorde'};
  });
  function bestwerte() {  // laufende Saison: Matches und Serien
    const l = saison(); if (!l.length) return []; const aus = [], dazu = (titel, g, wert, i = 0) => { const s = sieg(g); aus.push({kopf: `${jetzt}`, art: 'saison', t: s[i], n: nameIn(s[i], jetzt), titel, wert, text: `gegen ${nameIn(s[1 - i], jetzt)}, Week ${g.w}`, href: url('match', g.s, g.w, g.a)}); };
    const hoch = max(l, g => Math.max(g.pa, g.pb)), klar = max(l, g => Math.abs(g.pa - g.pb)), eng = max(l.filter(g => g.pa !== g.pb), g => -Math.abs(g.pa - g.pb)), pech = max(l, g => Math.min(g.pa, g.pb));
    dazu('Höchster Score der Saison', hoch, zahl(sieg(hoch)[2])); dazu('Höchster Sieg der Saison', klar, '+' + zahl(Math.abs(klar.pa - klar.pb))); if (eng) dazu('Knappster Sieg der Saison', eng, '+' + zahl(Math.abs(eng.pa - eng.pb))); dazu('Höchster Score ohne Sieg', pech, zahl(sieg(pech)[3]), 1);
    const je = {}; for (const g of [...l].sort((a, b) => b.w - a.w)) for (const t of [g.a, g.b]) { const e = g.pa === g.pb ? 'x' : sieg(g)[0] === t ? 's' : 'n', x = je[t] ??= {t, e, n: 0, zu: false}; if (x.e !== e) x.zu = true; if (!x.zu) x.n++; }
    for (const [e, titel] of [['s', 'Längste aktuelle Siegesserie'], ['n', 'Längste aktuelle Niederlagenserie']]) { const x = max(Object.values(je).filter(y => y.e === e), y => y.n); if (x?.n > 2) aus.push({kopf: `${jetzt}`, art: 'saison', t: x.t, n: nameIn(x.t, jetzt), titel, wert: `${x.n}`, text: `${x.e === 's' ? 'Siege' : 'Niederlagen'} in Folge`, href: url('team', x.t)}); }
    return aus;
  }
  const mitNfl = (id, text) => sp(id)[1] === 'DEF' || !sp(id)[2] ? text : `${sp(id)[2]}, ${text}`;
  function spieler() {  // Starter der laufenden Saison: Bestwert der Week, beste Einzelleistung, meiste Punkte je Position
    const aus = [], dazu = (kopf, titel, id, t, p, text, href) => T[t] && aus.push({kopf, art: 'spieler', t, n: name(id), titel, wert: zahl(p), text: mitNfl(id, text), href});
    const woche = max(Object.entries(LIVE.st || {}).flatMap(([t, ids]) => ids.map(id => ({t, id, p: punkte(t, id)}))), x => x.p); if (woche?.p > 0) dazu('Spieler', `Bester Starter in Week ${LIVE.w}`, woche.id, woche.t, woche.p, woche.t, url('team', woche.t));
    const alle = starter(); if (!alle.length) return aus;
    const top = max(alle, x => x.p); dazu('Spieler', 'Beste Leistung der Saison', top.id, top.t, top.p, `${top.t}, Week ${top.w}`, url('team', top.t));
    const je = {}; for (const x of alle.sort((a, b) => a.w - b.w)) { const y = je[x.id] ??= {id: x.id, p: 0}; y.p += x.p; y.t = x.t; }
    for (const [pos, n] of [['QB', 'Quarterback'], ['RB', 'Running Back'], ['WR', 'Wide Receiver'], ['TE', 'Tight End'], ['K', 'Kicker'], ['DEF', 'Defense']]) { const y = max(Object.values(je).filter(z => sp(z.id)[1] === pos), z => z.p); if (y) dazu(pos, `Meiste Punkte als Starter: ${n}`, y.id, y.t, y.p, `${y.t}, Saison ${jetzt}`, url('team', y.t)); }
    return aus;
  }
  function eigene() {  // nur fuer eingeloggte Coaches: die eigenen Starter
    const t = mein(); if (!T[t]) return []; const aus = [], dazu = (titel, id, p, text) => aus.push({kopf: 'Dein Team', art: 'mein', t, n: name(id), titel, wert: zahl(p), text: mitNfl(id, text), href: url('aufstellung')});
    const w = (LIVE.st?.[t] || []).map(id => ({id, p: punkte(t, id)})).filter(x => x.p > 0).sort((a, b) => b.p - a.p); w.slice(0, 3).forEach((x, i) => dazu(`Dein ${["bester", "zweitbester", "drittbester"][i]} Starter in Week ${LIVE.w}`, x.id, x.p, sp(x.id)[1] === 'DEF' ? 'Defense' : sp(x.id)[1]));
    const l = starter().filter(x => x.t === t); if (l.length) { const h = max(l, x => x.p); dazu('Deine beste Einzelleistung der Saison', h.id, h.p, `Week ${h.w}`); const je = {}; l.forEach(x => { je[x.id] = (je[x.id] || 0) + x.p; }); Object.entries(je).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([id, p], i) => dazu(`Dein ${["bester", "zweitbester", "drittbester"][i]} Punktesammler`, id, p, `Saison ${jetzt}`)); }
    const g = G.filter(y => y.s === jetzt && (y.a === t || y.b === t)); if (g.length) { const p = y => y.a === t ? y.pa : y.pb, h = max(g, p); aus.push({kopf: 'Dein Team', art: 'mein', t, n: nameIn(t, jetzt), titel: 'Dein höchster Score der Saison', wert: zahl(p(h)), text: `gegen ${nameIn(h.a === t ? h.b : h.a, jetzt)}, Week ${h.w}`, href: url('match', h.s, h.w, h.a)}); }
    return aus;
  }
  const ewig = () => [...D.totw].filter(x => T[x[1]]).sort((a, b) => b[3] - a[3]).slice(0, 12).map(([pos, t, n, p, w, s], i) => ({kopf: `Top ${i + 1}`, art: 'rekord', t, n: `${n}`, titel: 'Beste Einzelleistungen seit 2021', wert: zahl(p), text: `${(k => k ? k + ', ' : '')(window.NFLTW?.({pos, t, n, p, w, s}))}${nameIn(t, s)}, ${wo(s, w)}`, href: '#ruhmeshalle'}));
  const duelle = () => offen().map(m => {  // direkter Vergleich der Matches dieser Week
    const l = G.filter(g => (g.a === m.a && g.b === m.b) || (g.a === m.b && g.b === m.a)); if (!l.length) return null; const z = {[m.a]: 0, [m.b]: 0}; l.forEach(g => { if (g.pa !== g.pb) z[sieg(g)[0]]++; }); const [a, b] = z[m.a] >= z[m.b] ? [m.a, m.b] : [m.b, m.a];
    return {kopf: 'Duell', art: 'duell', t: a, n: nameIn(a, jetzt), titel: 'Direkter Vergleich', wert: `${z[a]}:${z[b]}`, text: `gegen ${nameIn(b, jetzt)}`, href: url('duell', m.a, m.b)};
  }).filter(Boolean);
  const sieger = () => Object.keys(TITEL).map(Number).filter(s => s < jetzt && TITEL[s].bb).map(s => { const g = G.find(g => g.s === s && g.bb), [t, o, p, q] = g ? sieg(g) : [TITEL[s].bb, TITEL[s].fin]; return {kopf: 'Sieger', art: 'titel', t, n: `Saison ${s}`, titel: bowl(s), wert: nameIn(t, s), text: g ? `${pk(p, s)}:${pk(q, s)} gegen ${nameIn(o, s)}` : `gegen ${nameIn(o, s)}`, href: url('saison', s, 'playoffs')}; });
  const mische = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, folge = {}, merk = {n: -1, k: '', l: []};
  // Die Reihenfolge je Bereich wird einmal gemischt und dann der Reihe nach gezeigt, damit sich nichts zu frueh wiederholt
  const zieh = (name, l, n) => { if (!l.length) return null; const k = x => x.titel + x.t + x.kopf, da = new Map(l.map(x => [k(x), x])), f = folge[name] = [...(folge[name] || []).filter(y => da.has(y)), ...mische([...da.keys()].filter(y => !folge[name]?.includes(y)))]; return da.get(f[n % f.length]); };
  function runde(n) {
    const k = `${mein()}|${LIVE.w}|${Object.keys(LIVE.st || {}).length > 0}|${!!SL.w?.[jetzt]}`; if (merk.n === n && merk.k === k) return merk.l; const aus = [];
    for (const [name, f] of Object.entries({rekorde, eigene, spieler, bestwerte, duelle, ewig, sieger})) try { aus.push(zieh(name, f(), n)); } catch {}
    try { aus.push(zieh('rekorde', rekorde(), n + 20)); } catch {}
    return Object.assign(merk, {n, k, l: aus.filter(Boolean)}).l;
  }
  return {runde, alle: () => ({eigene: eigene(), rekorde: rekorde(), spieler: spieler(), bestwerte: bestwerte(), duelle: duelle(), ewig: ewig(), sieger: sieger()})};
};
