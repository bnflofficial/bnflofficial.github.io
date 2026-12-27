'use strict';
// Match-Fenster: ein Klick auf ein Spiel zeigt beide Aufstellungen mit Bildern und Punkten.
// Der Endstand kommt immer aus daten.js. Aufstellungen gibt es seit 2025 aus sleeper.js, Bank und laufende Spiele live von Sleeper.
window.MATCH = ({pktKlick, profil, SL, G, O, jetzt, esc, url, logo, farbe, nameIn, vorher, runde, sp, posi, spielerBild, pkt, zahl, twVon, mitte, schild, pickText, TAG, LIVE, gz}) => {
  const PLATZ = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'], POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], summe = l => l.reduce((a, x) => a + x[1], 0);
  const hole = u => fetch('https://api.sleeper.app/' + u).then(r => { if (!r.ok) throw r.status; return r.json(); }), lager = {};
  const vonName = (() => { let m; return n => (m ??= new Map(Object.entries(SL?.spieler || {}).map(([id, x]) => [x[0].toLowerCase(), id]))).get(n.toLowerCase()); })();
  const spielVon = m => { const [s, w, a, b] = m.split('|'); return [...G, ...O].find(g => g.s === +s && g.w === +w && g.a === a && g.b === b); };

  // Team -> {st: [[Spieler, Punkte], ...], bank, punkte}. Beendete Wochen bleiben im Speicher, laufende werden neu geholt
  async function lade(g) {
    const k = `${g.s}|${g.w}`, id = SL?.liga[g.s]; if (!id) return null; if (lager[k]) return lager[k];
    const [m, plan] = await Promise.all([hole(`v1/league/${id}/matchups/${g.w}`), g.offen ? hole(`schedule/nfl/regular/${g.s}`).catch(() => []) : []]), x = {t: {}, nfl: {}};
    plan.filter(y => y.week === g.w).forEach(y => { x.nfl[y.home] = x.nfl[y.away] = y.status; });
    m.forEach(y => { const eil = g.offen && g.w === LIVE.w && Object.keys(LIVE.pp || {}).length ? LIVE.pp : null, pp = {...y.players_points, ...eil}, st = y.starters || []; x.t[SL.roster[g.s][y.roster_id]] = {st: st.map(q => [q, pp[q] || 0]), bank: (y.players || []).filter(q => !st.includes(q)).map(q => [q, pp[q] || 0]), punkte: +(y.custom_points ?? (eil ? LIVE.p[SL.roster[g.s][y.roster_id]] : y.points) ?? 0)}; });
    if (!g.offen) lager[k] = x; return x;
  }
  const ausDatei = g => { const w = SL?.w[g.s]?.[g.w]; return w?.[g.a] && w[g.b] ? {t: Object.fromEntries([g.a, g.b].map(t => [t, {st: w[t][2], punkte: w[t][0]}])), nfl: {}} : null; };

  const seite = (g, t, x, art, o) => {
    if (!x) return `<span class="ms ${art} leer" style="${farbe(t, gz(g))}"></span>`;
    const [id, p] = x, leer = id === '0', [n, q, v] = leer ? ['Nicht besetzt', '', ''] : sp(id), nfl = o.nfl[q === 'DEF' ? id : v], wartet = g.offen && (nfl === 'pre_game' || !nfl && !p), laeuft = g.offen && nfl && !/pre_game|complete/.test(nfl);
    const tw = !g.offen && o.tw?.find(y => (y.pos === q || y.pos === o.platz || y.pos === 'FX') && Math.abs(y.p - p) < .051 && n.toLowerCase().includes(y.n.toLowerCase().split(' ').pop()));
    return `<span class="ms ${art}${o.sieg ? ' vorn' : ''}${o.top === id ? ' top' : ''}" style="${farbe(t, gz(g))}">${leer ? '' : spielerBild(id, q, t)}<span class="mn"${leer ? '' : profil(id)}><b>${esc(n === id ? 'Spieler' : n)}</b><small>${posi(o.platz && o.platz !== 'FLEX' ? o.platz : /^(LB|DE|DT)$/.test(q) ? 'DL' : q)}${g.s === jetzt && q !== 'DEF' && v ? `<i>${esc(v)}</i>` : ''}${laeuft ? '<i class="ml">Live</i>' : ''}${tw ? schild(tw) || '<i class="mtw" title="Team of the Week">TOTW</i>' : ''}</small></span>${wartet && (y => y && y.st === 'pre')(o.nw?.(q === 'DEF' ? id : v)) ? `<b class="mp mzt">${window.NF.wann(o.nw(q === 'DEF' ? id : v)).replace(/^(\S+) /, '<i>$1</i> ')}</b>` : `<b class="mp${laeuft ? ' lv' : ''}"${wartet || leer ? '' : pktKlick(id, g.s, g.w, t)}>${wartet || leer ? '–' : zahl(p)}</b>`}</span>`;
  };
  const zeilen = (g, A, B, n, platz, o) => Array.from({length: n}, (_, i) => { const x = A[i], y = B[i], d = x && y && (!g.offen || x[1] && y[1]) ? x[1] - y[1] : 0, p = platz?.[i]; return `<li>${seite(g, g.a, x, 'l', {...o, platz: p, tw: o.ta, sieg: d > 0})}<span class="mpl">${platz ? posi(platz[i]) : ''}</span>${seite(g, g.b, y, 'r', {...o, platz: p, tw: o.tb, sieg: d < 0})}</li>`; }).join('');
  const titel = g => [g.typ === 'PO' ? runde(g.s, g.w, g.typ) : g.typ === 'DO' ? 'Draftoff' : '', `Week ${g.w}`, `Saison ${g.s}`].filter(Boolean).join(', ');

  // Wie viele Starter schon gespielt haben, gerade spielen oder noch kommen. ESPN ist schneller, Sleeper dient als Ersatz
  function einsatz(g, t, x) {
    if (!g.offen || !x?.t[t]) return ''; const z = {post: 0, in: 0, pre: 0}, l = [];
    for (const [id] of x.t[t].st) { if (id === '0') continue; const [, q, v] = sp(id), k = q === 'DEF' ? id : v, y = g.s === jetzt && window.NF?.inWoche(g.w, k), s = y ? y.st : {complete: 'post', pre_game: 'pre'}[x.nfl[k]] || (x.nfl[k] ? 'in' : ''); if (z[s] == null) continue; z[s]++; l.push(s); }
    l.sort((a, b) => 'post in pre'.indexOf(a) - 'post in pre'.indexOf(b));
    return l.length ? `<em class="mei"><i aria-hidden="true">${l.map(s => `<u class="${s}"></u>`).join('')}</i><span><b>${z.post}</b> gespielt</span>${z.in ? `<span class="li"><b>${z.in}</b> live</span>` : ''}<span><b>${z.pre}</b> offen</span></em>` : '';
  }
  function kopf(g, x) {
    const lp = g.offen && x && [g.a, g.b].some(t => x.t[t]?.punkte > 0), punkte = t => g.offen ? lp ? zahl(x.t[t]?.punkte) : '–' : pkt(t === g.a ? g.pa : g.pb, g.s), sieger = g.offen || g.pa === g.pb ? '' : g.pa > g.pb ? g.a : g.b;
    const half = (t, k) => `<a class="mh ${k}${sieger ? sieger === t ? ' sieg' : ' verl' : ''}" style="${farbe(t, gz(g))}" href="${url('team', t)}">${logo(t, 300, gz(g))}<span><b>${esc((t === g.a ? g.na : g.nb) || nameIn(t, gz(g)))}</b><small>${vorher(t, g)} vor dem Spiel</small><strong>${punkte(t)}</strong>${einsatz(g, t, x)}</span></a>`;
    const chips = [pickText(g), ...(g.tag || '').split(' ').map(y => TAG[y])].filter(Boolean);
    return `<div class="mk">${half(g.a, 'l')}${half(g.b, 'r')}${mitte(g) || '<span class="mitte vs0">VS</span>'}</div><p class="mt">${esc(titel(g))}${chips.map(y => `<span class="chip">${y}</span>`).join('')}${lp ? `<span class="chip live${Object.values(x.nfl).some(y => !/pre_game|complete/.test(y)) ? ' an' : ''}">${Object.values(x.nfl).every(y => y === 'complete') ? 'Vorläufig' : 'Zwischenstand'}</span>` : ''}</p>`;
  }
  function koerper(g, x, fertig) {
    const A = x?.t[g.a], B = x?.t[g.b], ta = twVon(g, g.a), tb = twVon(g, g.b);
    if (!A || !B) {  // aeltere Saisons: nur die Spieler aus dem Team of the Week
      if (!ta.length && !tb.length) return `<p class="mhin">${fertig ? g.offen && !SL?.liga[g.s] ? `Die Aufstellungen erscheinen, sobald die Saison ${g.s} bei Sleeper angelegt ist.` : g.s < 2025 ? 'Die Aufstellungen liegen erst ab der Saison 2025 vor.' : 'Die Aufstellungen sind gerade nicht erreichbar.' : 'Aufstellungen werden geladen …'}</p>`;
      const f = l => l.map(y => [y, y.p]), alt = (t, y, k) => y ? `<span class="ms ${k}" style="${farbe(t, gz(g))}">${y.pos === 'DEF' ? '' : (id => id ? spielerBild(id, y.pos, t) : '')(vonName(y.n))}<span class="mn"${y.pos === 'DEF' ? '' : profil(vonName(y.n))}><b>${esc(y.n)}</b><small>${posi(y.pos)}${schild(y)}</small></span><b class="mp">${zahl(y.p)}</b></span>` : `<span class="ms ${k} leer" style="${farbe(t, gz(g))}"></span>`;
      return `<h3>Team of the Week</h3><ol class="mz alt">${Array.from({length: Math.max(ta.length, tb.length)}, (_, i) => `<li>${alt(g.a, f(ta)[i]?.[0], 'l')}<span class="mpl"></span>${alt(g.b, f(tb)[i]?.[0], 'r')}</li>`).join('')}</ol><p class="mhin">Komplette Aufstellungen liegen erst ab der Saison 2025 vor. Hier stehen die Spieler aus diesem Match, die es ins Team of the Week geschafft haben.</p>`;
    }
    const alle = [...A.st, ...B.st], best = alle.reduce((m, y) => y[1] > m[1] ? y : m, ['', 0]), nw = g.offen && g.s === jetzt ? k => window.NF?.inWoche(g.w, k) : null, o = {nfl: x.nfl, nw, top: best[0], ta, tb}, n = Math.max(A.st.length, B.st.length), platz = A.st.length === 10 && B.st.length === 10 ? PLATZ : null;
    const ordne = l => [...l].sort((a, b) => b[1] - a[1] || POS.indexOf(sp(a[0])[1]) - POS.indexOf(sp(b[0])[1])), diff = g.offen ? [0, 0] : [g.pa - summe(A.st), g.pb - summe(B.st)].map(d => Math.abs(d) < .006 ? 0 : d), dz = d => d ? `${d > 0 ? '+' : '−'}${zahl(Math.abs(d))}` : '';
    const teiler = (a, name, b) => `<h3><span>${a}</span>${name}<span>${b}</span></h3>`;
    return `<p class="mtip">Punktzahl antippen: So kamen die Punkte zustande</p><ol class="mz">${zeilen(g, A.st, B.st, n, platz, o)}</ol>${diff.some(Boolean) ? `<p class="mkorr"><span>${dz(diff[0])}</span>Korrektur am Endstand<span>${dz(diff[1])}</span></p>` : ''}
      ${A.bank ? `${teiler(g.offen && !summe(A.bank) ? '' : zahl(summe(A.bank)), 'Bank', g.offen && !summe(B.bank) ? '' : zahl(summe(B.bank)))}<ol class="mz bank">${zeilen(g, ordne(A.bank), ordne(B.bank), Math.max(A.bank.length, B.bank.length), null, {nfl: x.nfl, nw})}</ol>` : ''}`;
  }

  function zeig(g) {
    if (document.querySelector('dialog[open]')) return;
    const d = document.createElement('dialog'); d.className = 'mtd'; d.setAttribute('aria-label', `${g.a} gegen ${g.b}, ${titel(g)}`); let x = ausDatei(g), uhr = 0;
    d.innerHTML = `<div class="mf"><div class="mks" aria-hidden="true"></div><div data-mk></div><div data-mb></div></div><div class="mu"><a class="knopf" href="${url('duell', g.a, g.b)}">Direktes Duell</a><button type="button" class="knopf voll" data-mzu>Schließen</button></div>`; document.body.append(d);
    const mf = d.querySelector('.mf'), mks = d.querySelector('.mks'), oben = () => mks.classList.toggle('da', (d.querySelector('.mh strong')?.getBoundingClientRect().bottom ?? 1e9) < mf.getBoundingClientRect().top + 24); mf.addEventListener('scroll', oben, {passive: true});  // schmale Leiste, sobald der grosse Kopf weggescrollt ist
    const male = fertig => { d.querySelector('[data-mk]').innerHTML = kopf(g, x); d.querySelector('[data-mb]').innerHTML = koerper(g, x, fertig);
      mks.innerHTML = `<div>${[g.a, g.b].map((t, i) => `<p style="${farbe(t, gz(g))}">${logo(t, 120, gz(g))}<b>${esc((i ? g.nb : g.na) || nameIn(t, gz(g)))}</b><strong>${d.querySelectorAll('.mh strong')[i].textContent}</strong></p>`).join('')}</div>`; oben(); };
    const frisch = async () => { try { x = await lade(g) || x; } catch {} if (d.open) male(true); };
    const zu = () => d.close(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-mzu]') || e.target.closest('a')) zu(); });
    addEventListener('hashchange', zu, {once: true}); d.addEventListener('close', () => { clearInterval(uhr); removeEventListener('hashchange', zu); d.remove(); });
    d.showModal(); male(!SL?.liga[g.s]); d.querySelector('.mf').scrollTop = 0; d.querySelector('[data-mzu]').focus({preventScroll: true}); if (SL?.liga[g.s]) frisch(); if (g.offen && g.s === jetzt) window.NF?.lade(g.w).then(() => { if (d.open) male(true); }, () => {}); if (g.offen) uhr = setInterval(() => { if (!document.hidden) frisch(); }, 60000);
  }
  document.addEventListener('click', e => { const a = e.target.closest('a[data-m]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; const g = spielVon(a.dataset.m); if (g) { e.preventDefault(); zeig(g); } });
  return {zeig, lade, ausDatei, spielVon};
};
