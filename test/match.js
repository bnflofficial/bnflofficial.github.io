'use strict';
// Match-Seite: beide Aufstellungen nebeneinander wie in Sleeper, bewusst ohne Spielerbilder. Oben stehen alle Matches der Week, gewechselt wird per Tipp oder Wischen.
// Der Endstand kommt immer aus daten.js. Aufstellungen gibt es seit 2025 aus sleeper.js, Bank und laufende Spiele live von Sleeper.
window.MATCH = ({nflTw, S, siegt, zeige, pktKlick, profil, SL, G, O, jetzt, esc, url, logo, farbe, nameIn, vorher, runde, sp, posi, spielerBild, pkt, zahl, twVon, mitte, schild, pickText, TAG, LIVE, gz}) => {
  const PLATZ = FAN.PLATZ, POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], summe = l => l.reduce((a, x) => a + x[1], 0);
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

  const ART = p => /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p;
  const seite = (g, t, x, art, o) => {
    if (!x) return `<div class="st-m ${art} weg"></div>`; const [id, p] = x; if (!id || id === '0') return `<div class="st-m ${art} leer" style="${farbe(t, gz(g))}"><span class="st-n"><b>Nicht besetzt</b></span></div>`;
    const [n, q, v] = sp(id), heute = g.s === jetzt, tw = !g.offen && o.tw?.find(y => (y.pos === q || y.pos === o.platz || y.pos === 'FX') && Math.abs(y.p - p) < .051 && n.toLowerCase().includes(y.n.toLowerCase().split(' ').pop()));
    return `<div class="st-m ${art} ${o.klasse || 'start'}${o.sieg ? ' vorn' : ''}${o.top === id ? ' top' : ''}" style="${farbe(t, gz(g))}">${spielerBild(id, q, t)}<span class="st-n${q !== 'DEF' && n.split(' ').slice(1).join(' ').length > (g.offen && heute && ST.verl(id, g.w) ? 6 : 9) ? ' lang' : ''}"><b${profil(id)}>${n === id ? 'Spieler' : q === 'DEF' ? `<span class="dv">${esc(n.split(' ').slice(0, -1).join(' '))} </span>${esc(n.split(' ').pop())}` : ST.name(id)}${g.offen && heute ? ST.verlL(id, g.w) : ''}</b><small>${posi(ART(q))}${NK(id, g.s, g.w)}${tw ? schild(tw) || '<i class="mtw" title="Team of the Week">TOTW</i>' : ''}</small></span>${ST.wert(id, t, g.w, p, g.s, !!g.offen)}<span class="st-l"${heute && g.offen ? ` data-stl="${esc(id)}|${g.w}"` : ''}>${heute ? ST.lage(id, g.w) : ''}</span></div>`;
  };
  const zeilen = (g, A, B, n, platz, o) => Array.from({length: n}, (_, i) => { const x = A[i], y = B[i], d = x && y && (!g.offen || x[1] && y[1]) ? x[1] - y[1] : 0, p = platz?.[i]; return `<li>${seite(g, g.a, x, 'l', {...o, platz: p, tw: o.ta, sieg: d > 0})}<span class="st-p">${o.klasse === 'ir' ? ST.kreuz : p ? posi(p) : ''}</span>${seite(g, g.b, y, 'r', {...o, platz: p, tw: o.tb, sieg: d < 0})}</li>`; }).join('');
  const titel = g => g.typ === 'PO' ? runde(g.s, g.w, g.typ) || 'Playoffs' : g.typ === 'DO' ? 'Draftoff' : g.typ === 'TEST' ? 'Testwoche, zählt nicht mit' : 'Regular Season';

  // Wie viele Starter schon gespielt haben, gerade spielen oder noch kommen. ESPN ist schneller, Sleeper dient als Ersatz
  function einsaetze(g, t, x) {
    if (!g.offen || !x?.t[t]) return [{}, []]; const z = {post: 0, in: 0, pre: 0}, l = [];
    for (const [id] of x.t[t].st) { if (id === '0') continue; const [, q, v] = sp(id), k = q === 'DEF' ? id : v, y = g.s === jetzt && window.NF?.inWoche(g.w, k), s = y ? y.st : {complete: 'post', pre_game: 'pre'}[x.nfl[k]] || (x.nfl[k] ? 'in' : ''); if (z[s] == null) continue; z[s]++; l.push(s); }
    l.sort((a, b) => 'post in pre'.indexOf(a) - 'post in pre'.indexOf(b));
    return [z, l];
  }
  const kaestchen = l => `<i aria-hidden="true">${l.map(s => `<u class="${s}"></u>`).join('')}</i>`;
  function einsatz(g, t, x) {
    const [z, l] = einsaetze(g, t, x);
    return l.length ? `<em class="mei">${kaestchen(l)}<span><b>${z.post}</b> gespielt</span>${z.in ? `<span class="li"><b>${z.in}</b> live</span>` : ''}<span><b>${z.pre}</b> offen</span></em>` : '';
  }
  const hoch = (g, t, x) => { if (!g.offen || g.s !== jetzt || !x?.t[t]) return ''; const l = x.t[t].st, j = ST.hoch(l.map(y => y[0]), t, g.w, Object.fromEntries(l)); return j == null ? '' : `<em class="st-j">Proj <span data-stj="${esc(t)}|${g.w}">${zahl(j, 1)}</span></em>`; };
  function kopf(g, x) {
    const lp = g.offen && x && [g.a, g.b].some(t => x.t[t]?.punkte > 0), punkte = t => g.offen ? lp ? zahl(x.t[t]?.punkte) : '–' : pkt(t === g.a ? g.pa : g.pb, g.s), sieger = g.offen || g.pa === g.pb ? '' : g.pa > g.pb ? g.a : g.b;
    const half = (t, k) => `<a class="mh ${k}${sieger ? sieger === t ? ' sieg' : ' verl' : ''}" style="${farbe(t, gz(g))}" href="${url('team', t)}">${logo(t, 300, gz(g))}<span><b>${esc((t === g.a ? g.na : g.nb) || nameIn(t, gz(g)))}</b><small>${vorher(t, g, true)} vor dem Spiel</small><strong${g.offen && g.s === jetzt ? ` data-stg="${esc(t)}|${g.w}"` : ''}>${punkte(t)}</strong>${hoch(g, t, x)}${einsatz(g, t, x)}</span></a>`;
    const chips = [pickText(g), ...(g.tag || '').split(' ').map(y => TAG[y])].filter(Boolean);
    return `<div class="mk">${half(g.a, 'l')}${half(g.b, 'r')}${mitte(g) || '<span class="mitte vs0">VS</span>'}</div><p class="mt">${esc(titel(g))}${chips.map(y => `<span class="chip">${y}</span>`).join('')}${lp ? `<span class="chip live${Object.values(x.nfl).some(y => !/pre_game|complete/.test(y)) ? ' an' : ''}">${Object.values(x.nfl).every(y => y === 'complete') ? 'Vorläufig' : 'Zwischenstand'}</span>` : ''}</p>`;
  }
  function koerper(g, x, fertig) {
    const A = x?.t[g.a], B = x?.t[g.b], ta = twVon(g, g.a), tb = twVon(g, g.b);
    if (!A || !B) {  // aeltere Saisons: nur die Spieler aus dem Team of the Week
      if (!ta.length && !tb.length) return `<p class="mhin">${fertig ? g.offen && !SL?.liga[g.s] ? `Die Aufstellungen erscheinen, sobald die Saison ${g.s} bei Sleeper angelegt ist.` : g.s < 2025 ? 'Die Aufstellungen liegen erst ab der Saison 2025 vor.' : 'Die Aufstellungen sind gerade nicht erreichbar.' : 'Aufstellungen werden geladen …'}</p>`;
      const f = l => l.map(y => [y, y.p]), alt = (t, y, k) => y ? `<span class="ms ${k}" style="${farbe(t, gz(g))}"><span class="mn"${y.pos === 'DEF' ? '' : profil(vonName(y.n))}><b>${esc(y.n)}</b><small>${posi(y.pos)}${(k => k ? `<i class="nt">${esc(k)}</i>` : '')(nflTw(y))}${schild(y)}</small></span><b class="mp">${zahl(y.p)}</b></span>` : `<span class="ms ${k} leer" style="${farbe(t, gz(g))}"></span>`;
      return `<h3>Team of the Week</h3><ol class="mz alt">${Array.from({length: Math.max(ta.length, tb.length)}, (_, i) => `<li>${alt(g.a, f(ta)[i]?.[0], 'l')}<span class="mpl"></span>${alt(g.b, f(tb)[i]?.[0], 'r')}</li>`).join('')}</ol><p class="mhin">Komplette Aufstellungen liegen erst ab der Saison 2025 vor. Hier stehen die Spieler aus diesem Match, die es ins Team of the Week geschafft haben.</p>`;
    }
    const alle = [...A.st, ...B.st], best = alle.reduce((m, y) => y[1] > m[1] ? y : m, ['', 0]), o = {top: best[0], ta, tb}, n = Math.max(A.st.length, B.st.length), platz = A.st.length === PLATZ.length && B.st.length === PLATZ.length ? PLATZ : null;
    const ordne = l => [...l].sort((a, b) => b[1] - a[1] || POS.indexOf(sp(a[0])[1]) - POS.indexOf(sp(b[0])[1])), diff = g.offen ? [0, 0] : [g.pa - summe(A.st), g.pb - summe(B.st)].map(d => Math.abs(d) < .006 ? 0 : d), dz = d => d ? `${d > 0 ? '+' : '−'}${zahl(Math.abs(d))}` : '';
    const res = g.offen && g.s === jetzt ? [ST.ir(g.a), ST.ir(g.b)] : [[], []], bk = [A.bank, B.bank].map((l, i) => ordne((l || []).filter(y => !res[i].includes(y[0])))), irl = [A.bank, B.bank].map((l, i) => (l || []).filter(y => res[i].includes(y[0])));
    const teiler = (a, name, b) => `<h3><span>${a}</span>${name}<span>${b}</span></h3>`;
    return `<p class="mtip">Punkte oder Namen antippen für Details</p><ol class="st-r">${zeilen(g, A.st, B.st, n, platz, o)}</ol>${diff.some(Boolean) ? `<p class="mkorr"><span>${dz(diff[0])}</span>Korrektur am Endstand<span>${dz(diff[1])}</span></p>` : ''}
      ${A.bank ? `${teiler(summe(bk[0]) ? zahl(summe(bk[0])) : '', 'Bank', summe(bk[1]) ? zahl(summe(bk[1])) : '')}<ol class="st-r">${zeilen(g, bk[0], bk[1], Math.max(bk[0].length, bk[1].length), null, {klasse: 'bank'})}</ol>` : ''}
      ${irl.some(l => l.length) ? `${teiler('', 'Injured Reserve', '')}<ol class="st-r">${zeilen(g, irl[0], irl[1], Math.max(irl[0].length, irl[1].length), null, {klasse: 'ir'})}</ol>` : ''}`;
  }


  // ---------- Seite #match-Saison-Week-Team
  const stand = {}, key = g => [g.s, g.w, g.a, g.typ === 'TEST' ? 't' : ''].join('|'), test = g => g.typ === 'TEST', adresse = g => test(g) ? url('testwoche', g.a) : url('match', g.s, g.w, g.a), hier = () => /^#(match|testwoche)(-|$)/.test(location.hash); let offen = null, zuletzt = '', richtung = 0;
  const alle = [...G, ...O], woche = (s, w) => alle.filter(g => g.s === s && g.w === w).sort((a, b) => (b.typ === 'PO') - (a.typ === 'PO')), nachbarn = g => test(g) ? window.TESTW.spiele() : woche(g.s, g.w);  // Testwoche: eigene Liste, nie im Spielplan
  const heute = () => { const t = window.Cloud?.wer?.team, m = woche(jetzt, window.WOCHE); return m.find(g => g.a === t || g.b === t) || window.TESTW?.spiel(t) || m[0] || alle[0]; };
  addEventListener('bnfl-aufstellung', e => { const x = stand[`${jetzt}|${e.detail.w}`]; if (x) x.z = 0; });
  async function hol(g) {
    const k = `${g.s}|${g.w}`, x = stand[k] ??= {z: 0, d: null};  // ein Abruf gilt fuer alle Matches der Week
    if (x.l || x.fertig || Date.now() - x.z < 55e3) return; x.l = true; x.z = Date.now();
    if (g.s === jetzt) window.NF?.lade(g.w).then(() => ST.neu(), () => {});
    try { if (SL?.liga[g.s]) { x.d = await lade(g) || x.d; x.fertig = !g.offen; } } catch {} x.l = false; x.da = true; if (offen && `${offen.s}|${offen.w}` === k && hier()) zeige(true); bannerNeu();
  }
  // Banner ueber der Aufstellung: Gegner, Spielstand und je Starter ein Kaestchen (gespielt, live, offen). Ein Tipp oeffnet das Match
  const spielFuer = (t, w) => alle.find(g => g.s === jetzt && g.w === w && (g.a === t || g.b === t)) || window.TESTW?.spiel(t, w); let bWer = null, bAlt = '';
  function bannerHtml(t, g) {
    const x = stand[`${g.s}|${g.w}`]?.d || ausDatei(g), o = g.a === t ? g.b : g.a, p = y => g.offen ? x?.t[y]?.punkte || (LIVE.w === g.w && LIVE.p?.[y]) || 0 : y === g.a ? g.pa : g.pb, da = !g.offen || p(t) > 0 || p(o) > 0, txt = y => da ? zahl(p(y)) : '–';
    const half = (y, k, z) => { const [n, l] = einsaetze(g, y, x); return [`<span class="mah ${k}${da && p(y) > p(z) ? ' vorn' : ''}" style="${farbe(y)}">${logo(y, 160)}<b>${esc(nameIn(y, jetzt))}</b><strong${g.offen ? ` data-stg="${esc(y)}|${g.w}"` : ''}>${txt(y)}</strong>${l.length ? kaestchen(l) : ''}</span>`, `${nameIn(y, jetzt)} ${txt(y)}${l.length ? `, ${n.post + n.in} von ${l.length} Spielern waren im Einsatz` : ''}`]; }, [ha, la] = half(t, 'l', o), [hb, lb] = half(o, 'r', t);
    return `<a class="mbn" href="${adresse(g)}" aria-label="${esc(`Week ${g.w}: ${la}. ${lb}. Zum Match`)}">${ha}${hb}<small${window.BL.finale(g) ? ' class="mitbowl"' : ''}>${window.BL.logo(g)}${test(g) ? 'Test, ' : ''}Week ${g.w}</small></a>`;
  }
  function banner(t, w) { const g = spielFuer(t, w) || spielFuer(t, window.NF?.stand?.w); bWer = g ? [t, g] : null; if (!g) return ''; hol(g); return bAlt = bannerHtml(t, g); }
  function bannerNeu() { const e = document.querySelector('.mbn'); if (!e || !bWer) return; const h = bannerHtml(...bWer); if (h !== bAlt) { bAlt = h; e.outerHTML = h; } }
  S.match = (s, w, a) => zeichne(alle.find(g => g.s === +s && g.w === +w && (g.a === a || g.b === a)) || +s === jetzt && window.TESTW?.spiel(a, w) || woche(+s, +w)[0] || heute());
  const zeichne = g => {
    offen = g; const k = key(g), l = nachbarn(g), i = l.indexOf(g), leiste = document.querySelector('.st-ls'), links = leiste?.dataset.w === `${g.s}|${g.w}${test(g) ? '|t' : ''}` && zuletzt === k ? leiste.scrollLeft : null;
    hol(g); const L = stand[`${g.s}|${g.w}`], x = {d: L.d || ausDatei(g), da: L.da}, ws = [...new Set(alle.filter(y => y.s === g.s).map(y => y.w))].sort((a, b) => a - b), wi = ws.indexOf(g.w), zurW = w => { const m = woche(g.s, w), n = m.find(y => [y.a, y.b].includes(g.a)) || m[0]; return adresse(n); }, laeuft = window.NF?.stand && g.s === jetzt ? y => LIVE.st && window.NF.liste(g.w).some(n => n.st === 'in' && [...(LIVE.st[y.a] || []), ...(LIVE.st[y.b] || [])].some(id => { const t = window.NF.team(id); return t && (n.a.k === t || n.h.k === t); })) : () => false;
    const chip = y => { const p = t => y.offen ? g.s === jetzt ? `<b data-stg="${esc(t)}|${y.w}">${LIVE.w === y.w && LIVE.p?.[t] > 0 ? zahl(LIVE.p[t]) : '–'}</b>` : '<b>–</b>' : `<b>${pkt(t === y.a ? y.pa : y.pb, y.s)}</b>`; return `<a href="${adresse(y)}" data-mw ${y === g ? 'aria-current="page"' : ''} aria-label="${esc(y.a)} gegen ${esc(y.b)}">${[y.a, y.b].map(t => `<span style="${farbe(t, gz(y))}"${!y.offen && siegt(y, t) > 0 ? ' class="s"' : ''}>${logo(t, 90, gz(y))}${p(t)}</span>`).join('')}${y.offen && laeuft(y) ? '<i>Live</i>' : ''}</a>`; };
    const pfeil = (y, z) => y ? `<a class="knopf" href="${adresse(y)}" data-mw>${z < 0 ? '‹ ' : ''}${esc(nameIn(y.a, gz(y)))} – ${esc(nameIn(y.b, gz(y)))}${z > 0 ? ' ›' : ''}</a>` : '<span></span>', neu = zuletzt && zuletzt !== k; zuletzt = k;
    requestAnimationFrame(() => { const e = document.querySelector('.st-ls'), c = e?.querySelector('[aria-current]'); if (c) e.scrollLeft = links ?? c.offsetLeft - (e.clientWidth - c.offsetWidth) / 2; });
    const html = `<section class="band st-s${neu && richtung ? richtung > 0 ? ' vr' : ' vl' : ''}"><div class="st-o">${test(g) ? `<span></span><h1>Testwoche <small>Week ${g.w}</small></h1><span></span>` : `${wi > 0 ? `<a href="${zurW(ws[wi - 1])}" data-mw aria-label="Week ${ws[wi - 1]}">‹</a>` : '<span></span>'}<h1><button type="button" class="st-wk" data-wochen aria-haspopup="dialog" aria-label="Week ${g.w}, Saison ${g.s}, andere Week wählen">Week ${g.w} <small>Saison ${g.s}</small><i aria-hidden="true"></i></button></h1>${wi < ws.length - 1 ? `<a href="${zurW(ws[wi + 1])}" data-mw aria-label="Week ${ws[wi + 1]}">›</a>` : '<span></span>'}`}</div>
      <nav class="st-ls" data-w="${g.s}|${g.w}${test(g) ? '|t' : ''}" aria-label="Matches der Week">${l.map(chip).join('')}</nav><div class="st-b">${kopf(g, x.d)}${koerper(g, x.d, x.da || !SL?.liga[g.s])}</div>
      <div class="st-u">${pfeil(l[i - 1], -1)}<a class="knopf voll" href="${url('duell', g.a, g.b)}">Direktes Duell</a>${pfeil(l[i + 1], 1)}</div></section>`; richtung = 0; return html;
  };
  // Tipp auf die Week: Fenster mit allen Weeks der Saison. Im eigenen Match folgt es dem eigenen Team, sonst dem links gezeigten
  function wochen() {
    if (!offen || document.querySelector('dialog[open]')) return; const g = offen, ich = window.Cloud?.wer?.team, t = [g.a, g.b].includes(ich) ? ich : g.a, ws = [...new Set(alle.filter(y => y.s === g.s).map(y => y.w))].sort((a, b) => a - b), d = document.createElement('dialog');
    const feld = w => { const m = woche(g.s, w), y = m.find(z => z.a === t || z.b === t), n = y || m[0], o = y && (y.a === t ? y.b : y.a), z = y && !y.offen ? siegt(y, t) : null, p = q => pkt(q === y.a ? y.pa : y.pb, y.s);
      return `<a href="${adresse(n)}" data-mw class="${z > 0 ? 'sieg' : z < 0 ? 'nied' : ''}" ${w === g.w ? 'aria-current="page"' : ''} ${y ? `style="${farbe(o, gz(y))}"` : ''}>${y ? logo(o, 120, gz(y)) : ''}<b>Week ${w}${window.BL.logo(y)}</b><span>${y ? esc(nameIn(o, gz(y))) : 'Kein Match'}</span><small>${!y ? 'Alle Matches' : y.offen ? w === window.NF?.stand?.w && g.s === jetzt ? 'Aktuell' : 'Offen' : `${p(t)} : ${p(o)}`}</small></a>`; };
    d.className = 'pkd wod'; d.setAttribute('aria-label', 'Week wählen'); d.innerHTML = `<div class="woh"><h2>Week wählen</h2><p>${esc(nameIn(t, g.s))}, Saison ${g.s}</p><button type="button" data-wozu aria-label="Schließen">×</button></div><nav aria-label="Alle Weeks">${ws.map(feld).join('')}</nav>`;
    const zu = () => d.close(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-wozu],a')) zu(); }); addEventListener('hashchange', zu, {once: true});
    d.addEventListener('close', () => { removeEventListener('hashchange', zu); d.remove(); document.querySelector('[data-wochen]')?.focus({preventScroll: true}); });
    document.body.append(d); d.showModal(); const c = d.querySelector('[aria-current]'); c?.focus({preventScroll: true}); c?.scrollIntoView({block: 'nearest'});
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-wochen]')) wochen(); });
  // Wechsel zwischen den Matches ersetzt die Adresse, damit Zurueck wieder dorthin fuehrt, wo man herkam
  const geh = g => { location.hash = adresse(g); }, wechsel = (h, r = 0) => { richtung = r; history.replaceState(history.state, '', h); zeige(true); };
  const schritt = n => { if (!offen) return; const l = nachbarn(offen), y = l[l.indexOf(offen) + n]; if (y) wechsel(adresse(y), n); };
  document.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; const w = e.target.closest('a[data-mw]'); if (w && hier()) { e.preventDefault(); const l = offen ? nachbarn(offen).map(adresse) : [], h = w.getAttribute('href'), n = l.indexOf(h) - l.indexOf(adresse(offen)); return wechsel(h, l.includes(h) ? Math.sign(n) : 0); }
    const a = e.target.closest('a[data-m]'), g = a && spielVon(a.dataset.m); if (g) { e.preventDefault(); a.closest('dialog')?.close(); geh(g); } });
  document.addEventListener('keydown', e => { if (!hier() || document.querySelector('dialog[open]') || e.target.closest?.('input,select,textarea,.st-ls') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft') schritt(-1); if (e.key === 'ArrowRight') schritt(1); });
  let t0 = null; document.addEventListener('touchstart', e => { t0 = hier() && e.touches.length === 1 && e.target.closest('.st-b') && !document.querySelector('dialog[open]') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, {passive: true});
  document.addEventListener('touchend', e => { if (!t0) return; const x = e.changedTouches[0].clientX - t0[0], y = e.changedTouches[0].clientY - t0[1]; t0 = null; if (Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2) schritt(x < 0 ? 1 : -1); }, {passive: true});
  setInterval(() => { if (document.hidden) return; if (offen?.offen && hier()) hol(offen); else if (bWer?.[1].offen && document.querySelector('.mbn')) { hol(bWer[1]); bannerNeu(); } }, 10000);
  return {banner, zeichne, geh, lade, ausDatei, spielVon};
};
