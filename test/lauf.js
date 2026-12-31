'use strict';
// LED-Laufband in Pixeloptik. Sobald die Week laeuft, zeigt es die Zwischenstaende aller Matches, dazu Touchdowns aus laufenden NFL-Spielen.
// Vor dem ersten Spiel der Week kommen naechste Spiele, anstehende Matches und Termine, aber nichts, was schon im Hauptbanner steht.
// Punkte und Aufstellungen kommen aus LIVE (app.js, Sleeper), die Touchdowns aus den Spielberichten von ESPN.
// Ein Spielbericht wird nur geladen, wenn sich der Spielstand um mindestens 3 Punkte bewegt hat
window.LAUFBAND = ({typFarbe, O, G, DIV, LIVE, NF, jetzt, bg, logo, sp, zahl, bowl, TITEL, X, SG, url, ladeStat, WI}) => {
  const H = 28, TEMPO = 34, GOLD = '#ffc526', WEISS = '#ffffff', ROT = '#ff2f45', GRUEN = '#3dff86', GRAU = '#aab4d4';  // H = Reihen, TEMPO = Punkte je Sekunde
  const BERICHT = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=', ruhig = matchMedia('(prefers-reduced-motion:reduce)');
  // ---------- Pixelschrift 5 x 7: je Zeichen sieben Reihen, jede Reihe ist eine Zahl zur Basis 32
  const Z = Object.fromEntries('A ehhvhhh|B uhhuhhu|C ehggghe|D uhhhhhu|E vgguggv|F vgguggg|G ehgnhhe|H hhhvhhh|I e44444e|J 72222ic|K hikokih|L ggggggv|M hrllhhh|N hhpljhh|O ehhhhhe|P uhhuggg|Q ehhhlid|R uhhukih|S fgge11u|T v444444|U hhhhhhe|V hhhhha4|W hhhllla|X hha4ahh|Y hhha444|Z v1248gv|0 ehjlphe|1 4c4444e|2 eh1248v|3 v2421he|4 26aiv22|5 vgu11he|6 68guhhe|7 v124888|8 ehhehhe|9 ehhf12c|Ä a0ehvhh|Ö a0ehhhe|Ü a0hhhhe|. 00000cc|, 0000c48|: 0cc0cc0|- 000e000|+ 044v440|! 4444404|> 8421248|/ 01248g0|( 2488842|) 8422248|& cik8lid|% pq248bj|\' 4480000'.split('|').map(x => { const [k, v] = x.split(' '), r = [...v].map(c => parseInt(c, 32)); let a = 0, b = 4; if (!/\d/.test(k)) { const alle = r.reduce((s, y) => s | y, 0); while (!(alle >> 4 - a & 1)) a++; while (!(alle >> 4 - b & 1)) b--; } return [k, {r, a, n: b - a + 1}]; }));
  const rein = t => String(t).toUpperCase().normalize('NFD').replace(/([AOU])\u0308/g, (_, c) => ({A: 'Ä', O: 'Ö', U: 'Ü'})[c]).replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/–/g, '-');
  const breit = (t, g = 1) => [...rein(t)].reduce((s, c) => s + (c === ' ' ? 3 : Z[c] ? Z[c].n + 1 : 0), 0) * g - g;
  function text(x, t, l, y, farbe, g = 1) {
    x.fillStyle = farbe; for (const c of rein(t)) { if (c === ' ') { l += 3 * g; continue; } const z = Z[c]; if (!z) continue; z.r.forEach((r, i) => { for (let j = 0; j < z.n; j++) if (r >> 4 - z.a - j & 1) x.fillRect(l + j * g, y + i * g, g, g); }); l += (z.n + 1) * g; }
    return l - g;
  }
  // ---------- Logos in Pixeloptik: klein rechnen, harte Kanten, wenige kraeftige Farbstufen
  const pix = {}, quelle = t => t === 'BNFL' ? 'img/liga/BNFL.webp' : t.startsWith('img/') ? t : t.startsWith('nfl:') ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${{WAS: 'wsh', JAC: 'jax', LA: 'lar'}[t.slice(4)] || t.slice(4).toLowerCase()}.png&w=120&h=120&transparent=true` : (logo(t, 90).match(/src="([^"]+)"/) || [])[1];
  const leer = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return c; };
  function pixel(t) {
    const src = quelle(t); if (!src) return null; if (pix[src]) return pix[src].c; const p = pix[src] = {c: null}; const b = new Image();
    b.onload = () => { const n = H + 2; let w = b.naturalWidth, h = b.naturalHeight, c = leer(w, h), x = c.getContext('2d'); if (!w) return; x.drawImage(b, 0, 0);
      while (Math.max(w, h) > n * 2) { const d = leer(w = Math.ceil(w / 2), h = Math.ceil(h / 2)); d.getContext('2d').drawImage(c, 0, 0, w, h); c = d; }
      // Gleicher Groessenausgleich wie auf der Seite, aber nie ueber den Rand der Kachel hinaus
      const wucht = /^(BNFL$|img\/|nfl:)/.test(t) ? 1 : +(/--k:([\d.]+)/.exec(logo(t, 90)) || [])[1] || 1; let l = w, r = 0, o = h, u = 0; if (wucht !== 1) { const q = c.getContext('2d').getImageData(0, 0, w, h).data; for (let i = 3; i < q.length; i += 4) if (q[i] > 110) { const X = (i >> 2) % w, Y = (i >> 2) / w | 0; l = Math.min(l, X); r = Math.max(r, X + 1); o = Math.min(o, Y); u = Math.max(u, Y + 1); } }
      const rand = Math.max(r - l, u - o), f = n / Math.max(w, h) * (rand > 0 ? Math.min(wucht, Math.max(w, h) / rand) : 1), z = leer(n, n); x = z.getContext('2d', {willReadFrequently: true}); x.drawImage(c, (n - w * f) / 2, (n - h * f) / 2, w * f, h * f);
      const D = x.getImageData(0, 0, n, n), a = D.data; for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 110) { a[i + 3] = 0; continue; } const m = (a[i] + a[i + 1] + a[i + 2]) / 3; for (let k = 0; k < 3; k++) a[i + k] = Math.round(Math.max(0, Math.min(255, (m + (a[i + k] - m) * 1.45) * 1.18 + 10)) / 36) * 36; a[i + 3] = 255; }
      x.putImageData(D, 0, 0); p.c = z; bald(); };
    if (/^https:/.test(src)) { b.crossOrigin = 'anonymous'; b.onerror = () => setTimeout(() => { delete pix[src]; bald(); }, 6e4); }  // Logo der NFL gerade nicht da: solange steht das Kuerzel, nach einer Minute noch einmal
    b.src = src; return null;
  }
  // Teamfarbe als gedimmte Flaeche hinter Logo und Name
  const misch = (f, m) => { const v = parseInt((/^#([0-9a-f]{6})/i.exec(f) || [0, '33406e'])[1], 16); return `rgb(${[16, 8, 0].map(s => Math.round((v >> s & 255) * m)).join(',')})`; };
  const flaeche = (x, l, b, t, rechts, o = 0, h = H) => { const v = x.createLinearGradient(rechts ? l + b : l, 0, rechts ? l : l + b, 0); v.addColorStop(0, misch(bg(t), .62)); v.addColorStop(1, misch(bg(t), .1)); x.fillStyle = v; x.fillRect(l, o, b, h); };

  // ---------- Inhalt: jeder Block malt sich auf das Band und meldet seine Breite
  const woche = () => LIVE.w || Math.min(...O.filter(g => g.s === jetzt).map(g => g.w)), spiele = () => { const w = woche(); return O.filter(g => g.s === jetzt && g.w === w).sort((a, b) => (b.typ === 'PO') - (a.typ === 'PO')); };
  const art = g => g.typ === 'PO' ? g.w === 17 ? bowl(g.s) : g.w === 16 ? `${DIV[g.s]?.[g.a]?.c || 'BNFL'} Championship` : 'Playoffs' : g.typ === 'DO' ? 'Draftoff' : /MOTW/.test(g.tag) ? 'Match of the Week' : /MNF/.test(g.tag) ? 'Monday Night' : /TNF/.test(g.tag) ? 'Thursday Night' : `Week ${g.w}`;
  // Live ist ein Match nur, solange mindestens ein Starter in einem laufenden NFL-Spiel steht. Ein Spielplan, der aelter als fuenf Minuten ist, zaehlt nicht mehr
  const dabei = (g, t) => (LIVE.st?.[t] || []).some(id => { const k = NF.team(id); return k && (g.a.k === k || g.h.k === k); }), laufend = () => plan && Date.now() - planZeit < 3e5 ? plan.filter(g => g.st === 'in') : [];
  const live = () => { const l = laufend(); return l.length ? spiele().filter(m => l.some(g => dabei(g, m.a) || dabei(g, m.b))) : []; };
  // Die Week laeuft ab dem ersten Anpfiff, bis das Ergebnis eingetragen ist. Vorn stehen Matches mit Spielern auf dem Feld
  const inWeek = () => spiele().length && (plan?.some(g => g.st !== 'pre') || Object.values(LIVE.p || {}).some(p => p > 0)), spielt = m => laufend().some(g => dabei(g, m.a) || dabei(g, m.b));
  let plan = null, plan2 = null, planZeit = 0, info = false, tick = 0, tds = [], band = null, lang = 1, bloecke = [], schlange = [], schau = null;
  // ---------- Je Team: Projection, letzte Punkte und wie viele Starter gespielt haben, gerade spielen oder noch kommen
  const vonTeam = id => { const k = NF.team(id); return k && plan?.find(g => g.a.k === k || g.h.k === k); }, POS1 = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'];
  let prog = null, progZ = 0, letzte = {}, altPP = {}, ppZ = 0, vorZ = 0;
  async function holeProg() {  // Projections der Week mit den Punkteregeln der Liga, alle 15 Minuten neu
    const w = woche(); if (document.hidden || !window.PK || Date.now() - progZ < (prog?.w === w ? 9e5 : 3e4)) return; progZ = Date.now();
    try { const [R, l] = await Promise.all([PK.regel(jetzt), fetch(`https://api.sleeper.com/projections/nfl/${jetzt}/${w}?season_type=regular${POS1.map(p => `&position[]=${p}`).join('')}`).then(r => { if (!r.ok) throw r.status; return r.json(); })]), p = {}; for (const y of l) p[y.player_id] = PK.zerlege(y.stats, R).reduce((s, z) => s + z.p, 0); prog = {w, p}; bald(); } catch {}
  }
  const offenTeil = g => !g || g.st === 'post' ? 0 : g.st === 'pre' ? 1 : g.q > 4 ? 0 : Math.max(0, Math.min(1, ((4 - g.q) * 15 + (g.uhr || '0:0').split(':').reduce((m, s) => m * 60 + +s, 0) / 60) / 60));
  // Was schon da ist plus der Teil der Projection, der noch zu spielen ist. Eine Defense startet mit vollen Punkten und verliert sie, sie wird deshalb gemischt
  const projektion = t => { if (prog?.w !== woche() || LIVE.p?.[t] == null) return null; let s = LIVE.p[t]; for (const id of LIVE.st?.[t] || []) { const r = offenTeil(vonTeam(id)), v = prog.p[id] || 0; if (r) s += v * r - (sp(id)[1] === 'DEF' ? (LIVE.pp?.[id] ?? LIVE.m?.[t]?.pp?.[id] ?? 0) * r : 0); } return Math.round(s * 10) / 10; };
  const besetzung = t => { const z = {post: 0, in: 0, pre: 0}; for (const id of LIVE.st?.[t] || []) z[vonTeam(id)?.st || 'post']++; return [z.post, z.in, z.pre]; };
  function aenderung() {  // vergleicht die Punkte jedes Starters mit dem Stand davor
    const n = LIVE.pp || {}, z = LIVE.stat?.z || 0; if (z === ppZ) return; if (z - ppZ > 9e4) altPP = {}; ppZ = z;  // nach einer Pause neu ansetzen, sonst stuende dort die Summe
    for (const [t, ids] of Object.entries(LIVE.st || {})) { let b = null; for (const id of ids) { if (n[id] == null) continue; const d = altPP[id] == null ? 0 : r2(n[id] - altPP[id]); altPP[id] = n[id]; if (Math.abs(d) >= .05 && (!b || Math.abs(d) > Math.abs(b.d))) b = {d, id, z: Date.now()}; } if (b) letzte[t] = b; }
  }
  // Beim Oeffnen und nach einer Pause: letzte Punkte aus den Spielzuegen der laufenden Spiele
  async function vorher() {
    const live = laufend(); if (!window.SP || !LIVE.st || !live.length || Date.now() - vorZ < 9e4) { if (vorZ && live.length) vorZ = Date.now(); return; } vorZ = Date.now();  // laeuft alle fuenf Sekunden, holt also nur nach einer Luecke
    const aus = async g => { SP.merke(g); await SP.lade(g.id, 6e4); const j = SP.lager[g.id]?.j; if (!j) return; const uhrz = {}, je = {}; for (const d of [...(j.drives?.previous || []), ...(j.drives?.current ? [j.drives.current] : [])]) for (const p of d.plays || []) uhrz[p.id] = Date.parse(p.wallclock) || 0;
      for (const a of SP.aktionen(g.id) || []) { const t = a.sp.t, z = uhrz[a.id]; if (a.p == null || !z || !LIVE.st[t]?.includes(a.sp.id)) continue; const k = `${a.id}|${a.sp.id}`; je[k] ??= {d: 0, id: a.sp.id, z, t}; je[k].d = r2(je[k].d + a.p); }
      for (const {t, ...b} of Object.values(je)) if (Math.abs(b.d) >= .05 && !(letzte[t]?.z > b.z)) letzte[t] = b; };
    await Promise.all(live.map(g => aus(g).catch(() => {}))); bald();
  }
  // Erzielte Punkte bleiben zehn Minuten stehen. Passiert danach nichts Neues, verschwinden sie wieder
  const JUNG = 6e5, jung = z => Date.now() - z < JUNG, jungeTds = () => tds.filter(d => jung(d.wz));
  const teamStand = () => { const pj = {}, lz = Object.fromEntries(Object.entries(letzte).filter(([, b]) => jung(b.z))), bk = {}; for (const g of spiele()) for (const t of [g.a, g.b]) { pj[t] = projektion(t); bk[t] = besetzung(t); } return {pj, lz, bk}; };
  const zusatz = t => { const s = sicht(), l = s.lz?.[t], b = s.bk?.[t] || besetzung(t), j = s.pj?.[t]; return {pj: j == null ? '-' : zahl(j, 1), j, lz: l ? `${l.d > 0 ? '+' : '-'}${zahl(Math.abs(l.d))}` : '', wer: l ? sp(l.id)[1] === 'DEF' ? `${l.id} DEF` : kurzN(sp(l.id)[0]) : '', f: l?.d < 0 ? ROT : GRUEN, b}; };
  // Balken der Starter zwischen den Teams: von beiden Seiten zur Mitte, bis sie sich am VS treffen. Grau hat gespielt, rot spielt gerade, dunkel kommt noch
  function mitteVS(x, ba, bb, l, y, b, bild, by) {  // bild: beim Finale steht das Logo des Brezel Bowls an der Stelle vom VS
    const h = 3, v = bild ? 32 : breit('VS'), bw = Math.floor((b - v - 8) / 2), m = l + bw + 4, fertig = [ba, bb].every(z => !z[1] && !z[2]);
    [ba, bb].forEach((z, i) => { const n = z[0] + z[1] + z[2]; for (let k = 0; k < n; k++) { const von = Math.round(k * bw / n), bis = Math.round((k + 1) * bw / n) - (k < n - 1 ? 1 : 0); x.fillStyle = k < z[0] ? '#8790b8' : k < z[0] + z[1] ? ROT : '#2b2f4a'; x.fillRect(i ? l + b - bis : l + von, y + Math.floor((7 - h) / 2), bis - von, h); } });
    if (bild) { const c = pixel(bild); if (c) x.drawImage(c, l + Math.round((b - 32) / 2), by); } else text(x, 'VS', m, y, fertig ? GOLD : GRAU);
  }
  // Playoffs, Draftoffs und Sonderspiele tragen die Farbe ihrer Kachel auf der Website, gedimmt als Grund und aufgehellt als Schrift
  const farbK = g => typFarbe?.(g), hell = f => { const v = parseInt(f.slice(1), 16); return `rgb(${[16, 8, 0].map(s => Math.round((v >> s & 255) * .72 + 255 * .28)).join(',')})`; }, artF = g => farbK(g) ? hell(farbK(g)) : GOLD;
  // ---------- Verzoegerung gegen Spoiler: Waehrend NFL-Spiele laufen, zeigt die Anzeige den Stand von vor wahl.v Sekunden.
  // Der Puffer merkt sich dafuer jede Aenderung der letzten drei Minuten, Einblendungen warten in der Schlange genauso lange
  const MAXV = 180, puffer = []; let faellig = null;
  const merkStand = () => { if (!plan || !Object.keys(LIVE.p || {}).length) return; const s = {p: {...LIVE.p}, tds: jungeTds(), status, news, lv: spiele().filter(spielt).map(g => g.a), ...teamStand(), live: laufend().length > 0}, k = JSON.stringify(s), a = puffer[puffer.length - 1]; if (a?.k === k) return; puffer.push({...s, k, z: Date.now()}); while (puffer[1] && puffer[1].z < Date.now() - MAXV * 1000 - 5000) puffer.shift(); };
  const alterStand = () => { let s = null; for (const x of puffer) if (x.z <= Date.now() - wahl.v * 1000) s = x; return s; };
  const sicht = () => { const s = wahl.v ? alterStand() : null; return !wahl.v || !(laufend().length || s?.live) ? {p: LIVE.p || {}, tds: jungeTds(), status, news, lv: null, ...teamStand()} : s || {p: null, tds: [], status: [], news: [], lv: null}; };
  const pw = t => sicht().p?.[t], pz = t => { const {p} = sicht(); return p ? zahl(p[t] ?? 0) : spiele().some(g => (g.a === t || g.b === t) && spielt(g)) ? '-' : zahl(LIVE.p?.[t] ?? 0); }, laeuftBei = g => { const {lv} = sicht(); return lv ? lv.includes(g.a) : spielt(g); };
  const melde = (...l) => schlange.push(...l.map(d => ({d, z: Date.now()}))), dran = () => schlange.length && schlange[0].z + wahl.v * 1000 <= Date.now();
  setInterval(() => { if (!wahl.v || document.hidden) return; const s = alterStand(); if (s !== faellig) { faellig = s; baue(); } }, 1000);
  function kopfBlock(x, l) { const c = pixel('BNFL'), a = info ? `Saison ${jetzt}` : `Week ${woche()}`; if (c) x.drawImage(c, l + 2, -1); if (info) { text(x, 'BNFL', l + 34, 3, WEISS, 2); text(x, a, l + 34, 20, GOLD); return 34 + Math.max(breit('BNFL', 2), breit(a)) + 10; } text(x, 'BNFL', l + 34, 3, WEISS); text(x, a, l + 34, 12, GOLD); const lt = live().length ? wahl.v ? `Live +${wahl.v} s` : 'Live' : ''; if (lt) text(x, lt, l + 34, 20, ROT); return 34 + Math.max(breit(a), breit('BNFL'), breit(lt)) + 10; }
  const FL = g => window.BL.finale(g) && window.BL.bild(g.s), VSF = 34, VH = g => FL(g) ? VSF : info ? 0 : VSH, VM = () => Math.max(0, ...tafeln.filter(k => k[0] === matchBlock).map(k => VH(k[1])));  // Logo des Brezel Bowls beim Finale
  function matchBlock(x, l, g) {
    const p = [pw(g.a), pw(g.b)], z = info ? ['', ''] : [pz(g.a), pz(g.b)], name = [g.na || g.a, g.nb || g.b], wb = i => Math.max(breit(name[i]), breit(z[i], 2), 20), zt = info ? 'VS' : laeuftBei(g) ? 'LIVE' : plan?.length && plan.every(y => y.st === 'post') ? 'Vorläufig' : 'Zwischenstand', fl = FL(g), fs = info ? 0 : Math.max(breit(art(g)), breit(zt) + 8) + 4, m = fl ? 2 * fs + 32 + 14 : Math.max(breit(art(g)), breit(zt) + 8, info ? 0 : 78) + 14, u = info ? null : [zusatz(g.a), zusatz(g.b)], ub = i => u ? Math.max(breit(`Proj ${u[i].pj}`), u[i].lz ? breit(u[i].lz) + 4 + breit(u[i].wer) : 0) + 10 : 0, a = 36 + wb(0) + 6 + ub(0), b = 36 + wb(1) + 6 + ub(1);
    flaeche(x, l, a, g.a); flaeche(x, l + a + m, b, g.b, true); const A = pixel(g.a), B = pixel(g.b); if (A) x.drawImage(A, l + 1, -1); if (B) x.drawImage(B, l + a + m + b - H - 3, -1);
    const vorn = i => (p[i] ?? 0) >= (p[1 - i] ?? 0) ? GOLD : WEISS, y = z[0] ? 2 : 11, re = l + a + m + b - 36;
    text(x, name[0], l + 36, y, WEISS); text(x, z[0], l + 36, 12, vorn(0), 2); text(x, name[1], re - breit(name[1]), y, WEISS); if (z[1]) text(x, z[1], re - breit(z[1], 2), 12, vorn(1), 2);
    if (u) u.forEach((v, i) => { const q = i ? l + a + m + 6 : l + 36 + wb(0) + 10, e = text(x, 'Proj', q, 4, GRAU); text(x, v.pj, e + 4, 4, (v.j ?? 0) >= (u[1 - i].j ?? 0) ? GOLD : WEISS); if (v.lz) text(x, v.wer, text(x, v.lz, q, 16, v.f) + 4, 16, WEISS); });
    if (fl) {  // Finale: Logo in der Mitte, die Balken laufen von beiden Seiten darauf zu
      const k = farbK(g), li = l + a + 7 + fs / 2 - 2, r = l + a + m - 7 - fs / 2 + 2, w = breit(zt); if (k) { x.fillStyle = misch(k, .3); x.fillRect(l + a, 0, m, H); x.fillStyle = misch(k, .6); x.fillRect(l, 0, 1, H); x.fillRect(l + a + m + b - 1, 0, 1, H); }
      if (info) { const f = pixel(fl); if (f) x.drawImage(f, l + a + 7, -1); return a + m + b; }
      text(x, art(g), Math.round(li - breit(art(g)) / 2), 5, artF(g)); if (zt === 'LIVE') { x.fillStyle = ROT; x.fillRect(Math.round(r - w / 2) - 4, 4, w + 8, 9); } text(x, zt, Math.round(r - w / 2), 5, zt === 'LIVE' ? WEISS : GRAU);
      mitteVS(x, u[0].b, u[1].b, l + a + 7, 18, m - 14, fl, -1); return a + m + b;
    }
    const c = l + a + m / 2, k = farbK(g), w = breit(zt), y1 = info ? 4 : 1, y2 = info ? 16 : 10; if (k) { x.fillStyle = misch(k, .3); x.fillRect(l + a, 0, m, info ? 14 : 9); x.fillStyle = misch(k, .6); x.fillRect(l, 0, 1, H); x.fillRect(l + a + m + b - 1, 0, 1, H); }
    text(x, art(g), Math.round(c - breit(art(g)) / 2), y1, artF(g)); if (zt === 'LIVE') { x.fillStyle = ROT; x.fillRect(Math.round(c - w / 2) - 4, y2 - 1, w + 8, 9); text(x, zt, Math.round(c - w / 2), y2, WEISS); } else text(x, zt, Math.round(c - w / 2), y2, GRAU);
    if (u) mitteVS(x, u[0].b, u[1].b, l + a + 7, 20, m - 14);
    return a + m + b;
  }
  const kurzN = n => n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV)$/, '').split(' ').slice(1).join(' ') || n, nflN = n => Object.values(window.SLEEPER?.spieler || {}).find(y => y[0] === n && y[1] !== 'DEF')?.[2], wer = d => d.wer.map(n => [kurzN(n), nflN(n)].filter(Boolean).join(' ')).join(' + ');
  const nameN = d => { const [, p, v] = d.nfl || !d.id ? [] : sp(d.id); return v && p !== 'DEF' ? `${d.name} ${v}` : d.name; };  // Name samt NFL-Team
  function tdBlock(x, l, d) {
    const pk = '+' + zahl(d.p), a = 36 + Math.max(breit(d.t), breit(pk, 2)) + 10, i = Math.max(breit(wer(d)), breit(d.was)) + 8; let q = l;
    x.fillStyle = d.fg ? '#0b7a3b' : ROT; x.fillRect(q, 0, 30, H); text(x, d.fg ? 'FG' : 'TD', q + 4, 7, WEISS, 2); q += 30; flaeche(x, q, a + i, d.t); const c = pixel(d.t); if (c) x.drawImage(c, q + 1, -1);
    text(x, d.t, q + 36, 2, WEISS); text(x, pk, q + 36, 12, GRUEN, 2); text(x, wer(d), q + a, 4, GOLD); text(x, d.was, q + a, 16, WEISS); return 30 + a + i;
  }
  // ---------- Meldungen (presse.js): OUT, fraglich und News. Neue Ausfaelle von Startern unterbrechen das Band kurz
  // NFL-Spiel: links und rechts die Teamlogos, dazwischen Tag und Anstoss. Laedt ein Logo nicht, steht dort das Kuerzel
  const nflLogo = (x, k, l, y) => { const c = pixel('nfl:' + k); if (c) x.drawImage(c, l, y); else text(x, k, l + Math.round((30 - breit(k)) / 2), y + 12, WEISS); };
  const nflMitte = g => { const t = [tagK(+g.d), g.fest ? zeitK(+g.d) : '']; return {t, m: Math.max(...t.map(z => breit(z))) + 8}; }, nflBreit = g => nflMitte(g).m + 62;
  function nflPaar(x, l, g) { const {t, m} = nflMitte(g), q = l + 31 + m / 2; nflLogo(x, g.a.k, l + 1, -1); nflLogo(x, g.h.k, l + 31 + m, -1); mittig(x, t[0], q, t[1] ? 5 : 11, GOLD); if (t[1]) mittig(x, t[1], q, 16, WEISS); }
  const MF = {aus: ROT, frag: '#b86a00', news: '#1d4a8f', mein: '#0b7a3b', nfl: '#0f3f8c', trade: '#a8480e', draft: '#5b2a9d'}; let status = [], news = [], meldZeit = 0, meldLauf = false;
  const ruhigGrund = (x, t, l, o, b, h) => { const v = x.createLinearGradient(l, 0, l + Math.min(b, 170), 0); v.addColorStop(0, misch(bg(t), .5)); v.addColorStop(.3, misch(bg(t), .2)); v.addColorStop(1, misch(bg(t), .09)); x.fillStyle = v; x.fillRect(l, o, b, h); };  // hinter viel Text dunkler
  function meldBlock(x, l, d) {
    const kg = d.kopf.length < 2 ? 2 : 1, k = breit(d.kopf, kg) + 10, e = d.q && !d.nfl ? breit(d.q) + 10 : 0, n = breit(nameN(d)), nk = d.nfl && d.q, r = d.nfl && !nk ? 6 : 36, b = r + Math.max(n + 7 + breit(d.t) + e, breit(d.text)) + 8; x.fillStyle = MF[d.art]; x.fillRect(l, 0, k, H); text(x, d.kopf, l + 5, kg > 1 ? 7 : 11, WEISS, kg); ruhigGrund(x, d.t, l + k, 0, b, H); const c = !d.nfl && pixel(d.t), i = l + k + r; if (c) x.drawImage(c, l + k + 1, -1); if (nk) nflLogo(x, d.q, l + k + 3, -1);
    text(x, nameN(d), i, 4, GOLD); text(x, d.t, i + n + 7, 4, WEISS); if (d.q && !d.nfl) text(x, d.q, i + n + 7 + breit(d.t) + 10, 4, GRAU); text(x, d.text, i, 16, WEISS); return k + b;
  }
  // Nur BNFL-Teams, die noch ein Match vor sich haben oder gerade spielen. Week 14: Teams mit Bye sind auch noch dabei. null: keine Einschraenkung (Off-Season)
  const nochTeams = () => {
    const w = woche(), fertig = plan?.length && plan.every(g => g.st === 'post'), l = O.filter(g => g.s === jetzt), k = l.filter(g => g.w > w || g.w === w && !fertig), s = new Set((k.length ? k : l).flatMap(g => [g.a, g.b])); if (!s.size) return null;
    if (w === 14 && !l.some(g => g.w > w)) { const da = new Set([...O, ...G].filter(g => g.s === jetzt && g.w === w).flatMap(g => [g.a, g.b])); Object.keys(LIVE.st || {}).forEach(t => { if (!da.has(t)) s.add(t); }); } return s;
  };
  // Keine Meldung laeuft laenger als zwei Tage. News zaehlen ab Erscheinen. Ein Status (OUT, Q) zaehlt ab dem ersten Auftauchen in dieser Week, gemerkt auf dem Geraet, denn Sleeper erneuert dessen Datum staendig
  const GES = 'bnfl-led-gesehen'; let gesehen = {}, gezeigt = []; const liesM = () => { try { gesehen = JSON.parse(localStorage.getItem(GES)) || {}; } catch {} }; liesM();
  const ZWEI = 48 * 36e5, istStand = d => d.art === 'aus' || d.art === 'frag', keyM = d => `${d.id}|${d.kopf}|${woche()}`, frischM = d => Date.now() - (istStand(d) && gesehen[keyM(d)] || d.z || Date.now()) < ZWEI;
  function merkM() {
    const l = gezeigt.filter(istStand); if (!l.length) return; liesM(); const u = Date.now(); for (const d of l) gesehen[keyM(d)] ||= Math.min(d.z || u, u);
    for (const k in gesehen) if (!(u - gesehen[k] < 10 * 864e5)) delete gesehen[k]; try { localStorage.setItem(GES, JSON.stringify(gesehen)); } catch {}
  }
  // Laeuft ein NFL-Spiel, bleiben nur Ausfaelle und frische News, keine Spielberichte
  const meldListe = () => { const s = sicht(), aus = plan?.length && plan.every(g => g.st === 'post'), noch = d => vonTeam(d.id) && vonTeam(d.id).st !== 'post'; return [...s.status.filter(noch), ...s.news.filter(d => !d.leistung && (aus || noch(d)) && (!laufend().length || d.z > Date.now() - 3 * 36e5))].filter(frischM); };
  async function holeMeld() {
    const live = laufend().length > 0; if (meldLauf || document.hidden || !window.PR?.led || !LIVE.st || Date.now() - meldZeit < (live ? 18e4 : 6e5)) return; meldLauf = true; meldZeit = Date.now();
    try { const m = await PR.led(woche(), live, nochTeams()); status = m.status; news = m.news; melde(...m.eilig); bald(); } catch {} finally { meldLauf = false; }
  }
  // ---------- Abwechslung ohne Live-Spiele: Wissenswertes (wissen.js), News zu den eigenen Spielern und grosse NFL-News. Nach jedem Durchlauf kommen andere
  const WF = {rekord: '#6a3fc0', saison: '#0b6b62', spieler: '#a8480e', duell: '#8f1f4a', titel: '#8a6a00', mein: '#0b7a3b'}; let durchlauf = Math.floor(Math.random() * 400), extra = {eigen: [], gross: [], liga: []}, extraZeit = 0, extraWer = '', extraLauf = false;
  function wissenBlock(x, l, d) {
    const k = breit(d.kopf) + 10, w = breit(d.wert, 2), b = 36 + Math.max(breit(d.titel), w + 8 + Math.max(breit(d.n), breit(d.text))) + 8, i = l + k + 36, c = pixel(d.t); x.fillStyle = WF[d.art]; x.fillRect(l, 0, k, H); text(x, d.kopf, l + 5, 11, WEISS); flaeche(x, l + k, b, d.t); if (c) x.drawImage(c, l + k + 1, -1);
    text(x, d.titel, i, 2, GOLD); text(x, d.wert, i, 12, WEISS, 2); text(x, d.n, i + w + 8, 11, WEISS); text(x, d.text, i + w + 8, 20, GRAU); return k + b;
  }
  const mein = () => C?.wer?.rolle === 'coach' ? C.wer.team : '', drei = l => l.length <= 3 ? l : [0, 1, 2].map(i => l[(durchlauf * 3 + i) % l.length]).filter((y, i, a) => a.indexOf(y) === i);
  async function holeExtra() {
    const t = mein(); if (!info || !plan || extraLauf || document.hidden || !window.PR?.extra || (t === extraWer && Date.now() - extraZeit < 6e5)) return; extraLauf = true; extraWer = t; extraZeit = Date.now();
    try { extra = await PR.extra(t, nochTeams()); bald(); } catch {} finally { extraLauf = false; }
  }
  setInterval(holeExtra, 5000);
  // ---------- Zufaellige Reihenfolge: Das Band startet jedes Mal mit etwas anderem, und nach jedem Durchlauf wird neu gemischt.
  // bandfolge = Eintraege [Baustein, Daten, Match] in der Reihenfolge des Bandes. Was gerade zu sehen ist, bleibt beim Neubau an seinem Platz
  let bandfolge = [], fest = new Set(), wuerfeln = true;
  const zufall = n => Math.floor(Math.random() * n), keyB = ([f, d]) => f === kopfBlock ? 'kopf' : f === meldBlock ? `x|${d.kopf}|${d.id}` : f === matchBlock ? `m|${d.a}|${d.b}` : f === nflBlock ? `n|${d.a.k}|${d.h.k}` : f === uhrBlock ? `u|${d.titel}` : f === titelBlock ? `t|${d.titel}` : `w|${d.titel}|${d.t}|${d.n}`;
  const teamsB = ([, d]) => [d.t, d.a, d.b].filter(t => t && typeof t === 'string'), nebenan = (a, b) => !a || !b || a[0] !== b[0] && !teamsB(a).some(t => teamsB(b).includes(t));  // nie zweimal dieselbe Art oder dasselbe Team hintereinander, wenn es geht
  const imBild = () => { const w = weg % lang; return new Set(buehne ? tafeln.slice(0, wp ? (wp.c + 1) * wp.r : 0).map(keyB) : bloecke.filter(b => [b.l - w, b.l - w + lang].some(x => x > -b.b && x < spalten)).map(b => b.k)); };
  function mische(l, vor) {
    l = l.slice(); const aus = []; while (l.length) {
      const je = new Map(); l.forEach(e => je.set(e[0], (je.get(e[0]) || 0) + 1)); const [viel, n] = [...je].sort((a, b) => b[1] - a[1])[0], ok = l.filter(e => nebenan(vor, e)), eng = n * 2 > l.length ? ok.filter(e => e[0] === viel) : [], art = l.filter(e => e[0] !== vor?.[0]);
      const wahl = [eng, ok, art, l].find(x => x.length); vor = wahl[zufall(wahl.length)]; l.splice(l.indexOf(vor), 1); aus.push(vor);
    } return aus;
  }
  function ordne(l) {
    const neu = new Map(l.map(e => [keyB(e), e])); bandfolge = bandfolge.map(e => { const k = keyB(e), n = neu.get(k); neu.delete(k); return n || (fest.has(k) ? e : null); }).filter(Boolean); const rest = [...neu.values()];
    if (!bandfolge.length || rest.length > bandfolge.length) { bandfolge = [...bandfolge, ...mische(rest, bandfolge[bandfolge.length - 1])]; return bandfolge; }
    const da = imBild(); for (const e of mische(rest)) { const frei = bandfolge.map((_, i) => i + 1).filter(i => !(da.has(keyB(bandfolge[i - 1])) && da.has(keyB(bandfolge[i % bandfolge.length])))), gut = frei.filter(i => nebenan(bandfolge[i - 1], e) && nebenan(e, bandfolge[i % bandfolge.length])), w = gut.length ? gut : frei; bandfolge.splice(w.length ? w[zufall(w.length)] : bandfolge.length, 0, e); }
    return bandfolge;
  }
  const weiter = () => { if (!info) return; fest = imBild(); bandfolge = bandfolge.filter(e => fest.has(keyB(e))); durchlauf++; baue(); };
  // Kommt man nach einer Pause zurueck, startet das Band ebenfalls neu
  let weggelegt = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { weggelegt = Date.now(); return; } if (!weggelegt || Date.now() - weggelegt < 3e4 || !band) return; bandfolge = []; fest = new Set(); wuerfeln = true; durchlauf = zufall(400); baue(); });
  // ---------- Ohne Live-Spiele: Countdowns, naechste NFL-Spiele, anstehende Matches und Titel
  const C = window.Cloud, uhr = () => C?.uhr?.() ?? Date.now(), dt = (ms, o) => new Date(ms).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', ...o}), tagK = ms => `${dt(ms, {weekday: 'short'}).replace('.', '')} ${dt(ms, {day: 'numeric', month: 'numeric'})}`, zeitK = ms => dt(ms, {hour: '2-digit', minute: '2-digit'});
  const rest = ms => { const s = Math.max(0, Math.floor((ms - uhr()) / 1000)), t = Math.floor(s / 86400), z = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); return (t ? `${t} ${t === 1 ? 'Tag' : 'Tage'} ` : '') + z; };
  function uhrBlock(x, l, e) {
    const r = rest(e.ms), c = pixel(e.bild || 'BNFL'), a = 36 + Math.max(breit(e.titel), breit(r, 2)) + 10, i = e.nfl ? nflBreit(e.nfl) + 4 : Math.max(breit(e.o), breit(e.u)) + 8, v = x.createLinearGradient(l, 0, l + a + i, 0); v.addColorStop(0, '#2c2380'); v.addColorStop(1, '#0d0b28'); x.fillStyle = v; x.fillRect(l, 0, a + i, H);
    if (c) x.drawImage(c, l + 2, -1); text(x, e.titel, l + 36, 2, GOLD); text(x, r, l + 36, 12, WEISS, 2); if (e.nfl) { nflPaar(x, l + a, e.nfl); return a + i; } text(x, e.o, l + a, 4, WEISS); text(x, e.u, l + a, 16, GRAU); return a + i;
  }
  function titelBlock(x, l, e) { const b = 36 + Math.max(breit(e.titel), breit(e.t, 2)) + 8, c = pixel(e.t); flaeche(x, l, b, e.t); if (c) x.drawImage(c, l + 1, -1); text(x, e.titel, l + 36, 2, GOLD); text(x, e.t, l + 36, 12, WEISS, 2); return b; }
  function nflBlock(x, l, g) { const b = 32 + nflBreit(g) + 3; x.fillStyle = '#12305e'; x.fillRect(l, 0, b, H); x.fillStyle = '#1d4a8f'; x.fillRect(l, 0, 28, H); text(x, 'NFL', l + 6, 10, WEISS); nflPaar(x, l + 32, g); return b; }
  function termine() {  // alle kuenftigen Termine der Liga, der naechste zuerst
    const Z = X.zeit, u = uhr(), l = [], dazu = (ms, titel, unten, href, bild) => { if (ms && ms > u) l.push({ms, titel, o: tagK(ms), u: unten || `${zeitK(ms)} Uhr`, href, bild}); }; if (!Z) return l;
    const {j, p, l: ph} = Z.phase(u), z = TITEL[jetzt] || {}, saison = O.some(g => g.s === jetzt), f = Object.fromEntries(ph.map(y => [y.k, y]));
    if (saison && !z.bb) { dazu(Z.berlin(...Z.nflDo(jetzt, 14)), `Playoffs ${jetzt}`, 'Week 14', url('saison', jetzt, 'playoffs')); const start = woche() === 16 && plan2?.length ? Math.min(...plan2.map(g => +g.d)) : woche() === 17 && plan?.length ? Math.min(...plan.map(g => +g.d)) : Z.berlin(...Z.nflDo(jetzt, 17)); dazu(start, bowl(jetzt), 'Week 17', url('saison', jetzt, 'playoffs'), `img/bowls3d/${jetzt}.webp`); }
    if (p.k === 'zu') dazu(p.bis, 'Trades öffnen', 'Off-Season', url('trade')); if (p.k === 'off' && !(C?.termine[j]?.keeperday <= f.off.bis)) dazu(p.bis, 'Tradefenster schließt', 'Off-Season', url('trade')); if (p.k === 'rs') dazu(p.bis, 'Trade Deadline', 'Week 11', url('trade'));
    for (const s of [j, j + 1]) { const t = C?.termine[s] || {}; dazu(t.keeperday, `Keeperday ${s}`, '', '#keeperday'); dazu(t.draft, `Draft ${s}`, '', '#draft'); if ((s > jetzt || !saison) && !l.some(e => e.href === '#nfl')) dazu(Z.berlin(...Z.nflDo(s, 1)), `Kickoff ${s}`, 'Week 1', '#nfl'); }
    return l.sort((a, b) => a.ms - b.ms).slice(0, 5);
  }
  function infos() {  // Was ohne Live-Spiele laeuft. Die Reihenfolge mischt ordne()
    const u = Date.now(), vor = l => (l || []).filter(g => g.st === 'pre' && +g.d > u).sort((a, b) => a.d - b.d), offen = vor(plan), kommt = offen.length ? offen : vor(plan2), w = offen.length ? woche() : woche() + 1, l = [];
    const n = offen.find(g => Object.keys(LIVE.st || {}).some(t => dabei(g, t))) || kommt[0]; if (n) l.push([uhrBlock, {ms: +n.d, titel: `Weiter mit Week ${w}`, nfl: n, o: `${n.a.k} - ${n.h.k}`, u: `${tagK(+n.d)} ${n.fest ? zeitK(+n.d) : ''}`, href: '#nfl'}]);
    const m = offen.length && !inWeek() ? spiele() : [], wichtig = m.filter(g => g.typ === 'PO' || g.tag); (wichtig.length ? wichtig : m).forEach(g => l.push([matchBlock, g, g])); kommt.filter(g => g !== n).slice(0, 4).forEach(g => l.push([nflBlock, {...g, href: '#nfl'}]));
    const imBanner = SG.alle().map(y => y.name || ''), t = termine().filter(e => !imBanner.some(n => n && (n.includes(e.titel) || e.titel.includes(n)))).map(e => [uhrBlock, e]), alt = TITEL[jetzt - 1]?.bb, s = (TITEL[jetzt]?.bb || !alt ? [] : [{t: alt, titel: `Titelverteidiger ${bowl(jetzt - 1)}`}]).map(e => [titelBlock, {t: e.t, titel: e.titel, href: url('team', e.t)}]);
    const f = (WI?.runde(durchlauf) || []).map(e => [wissenBlock, e]); for (let i = 0; i < Math.max(t.length, s.length, f.length); i++) for (const y of [f, s, t]) if (y[i]) l.push(y[i]); return l;
  }
  const trenner = (x, l) => { x.fillStyle = '#5a49d8'; for (let i = 0; i < 4; i++) { x.fillRect(l + 5 - i, 10 + i, 1 + 2 * i, 1); x.fillRect(l + 5 - i, 17 - i, 1 + 2 * i, 1); } return 11; };
  function baue() {
    const vorher = info, l = inWeek() ? spiele().filter(laeuftBei) : []; info = !l.length; if (info !== vorher) { weg = 0; bandfolge = []; fest = new Set(); wuerfeln = true; } if (kasten.hidden) { kasten.hidden = false; ort(); }
    const c = band || leer(9000, H), x = c.getContext('2d'); x.clearRect(0, 0, 9000, H); let q = 0; const neuS = wuerfeln, w0 = weg % lang, alt = info && !neuS && bloecke.find(b => b.l + b.b > w0), rand = alt ? alt.l - weg % lang : 0;
    const rein = (f, g, ...y) => { if (q > 8300) return; const b = f(x, q, ...y); bloecke.push({l: q, b, g, href: y[0]?.href, k: y[0] && keyB([f, y[0]])}); q += b + 3; q += trenner(x, q) + 3; };
    let s; const dazu = meldListe(); if (info) {
      const n = infos(), da = new Set(dazu.map(d => d.id)), m = [...dazu, ...drei(extra.eigen.filter(d => !da.has(d.id) && frischM(d))), ...drei(extra.gross.filter(d => !da.has(d.id) && frischM(d) && !extra.eigen.some(y => y.id === d.id))), ...drei((extra.liga || []).filter(d => !da.has(d.id) && frischM(d)))];
      const o = ordne([[kopfBlock, {}], ...n, ...m.map(d => [meldBlock, d, null])]); dazu.splice(0, dazu.length, ...o.filter(e => e[0] === meldBlock).map(e => e[1])); tafeln = o.filter(e => e[0] !== meldBlock && e[0] !== kopfBlock); bloecke = []; o.forEach(([f, d, g]) => rein(f, g, d)); s = n.map(([f, d]) => f === wissenBlock ? `${d.titel}: ${d.wert}, ${d.n}, ${d.text}` : f === uhrBlock ? `${d.titel}: ${d.o}, ${d.u}` : f === titelBlock ? `${d.titel}: ${d.t}` : f === nflBlock ? `${d.a.k} gegen ${d.h.k}` : `${art(d)}: ${d.na || d.a} gegen ${d.nb || d.b}`).join('. ') + '.'; }
    else { bloecke = []; rein(kopfBlock); tafeln = l.map(g => [matchBlock, g]); l.forEach(g => rein(matchBlock, g, g)); sicht().tds.slice(0, 6).forEach(d => rein(tdBlock, l.find(g => g.a === d.t || g.b === d.t), d)); s = l.map(g => `${g.na || g.a} ${pz(g.a)} gegen ${g.nb || g.b} ${pz(g.b)}`).join(', ') + '.'; }
    if (!info) dazu.forEach(d => rein(meldBlock, null, d)); gezeigt = [...dazu]; merkM(); if (dazu.length) s += ' ' + dazu.map(d => `${d.kopf}: ${[d.name, d.t || d.q].filter(Boolean).join(", ")}. ${d.text}`).join(' ').replace(/([^.]) (?=News:|OUT:|[QD]:|Dein Team:|NFL:|Trade:|Draft:)/g, '$1. ');
    // Zweites Band fuer die LED-Wand: ohne die Matches, denn die stehen dort auf den Tafeln
    tickBl = []; tickLang = 0; if (buehne) { const y = tickBand ??= leer(9000, H), v = y.getContext('2d'); v.clearRect(0, 0, 9000, H); let p = 0; const l2 = [...(info ? [] : sicht().tds.slice(0, 6).map(d => [tdBlock, d])), ...dazu.map(d => [meldBlock, d])]; if (l2.length) for (const [f, d] of [[kopfBlock], ...l2]) { if (p > 8300) break; tickBl.push(p); p += f(v, p, d) + 3; p += trenner(v, p) + 3; } tickLang = p; }
    band = c; lang = q; wuerfeln = false; const hier = alt && bloecke.find(b => b.k === alt.k); if (hier) weg = (hier.l - rand + lang) % lang; else if (neuS) weg = info ? 0 : bloecke[zufall(bloecke.length)]?.l || 0;
    if (lesen.textContent !== s) lesen.textContent = s; neuMalen = true; if (buehne) wandMasse();
  }
  let sammel = 0; const bald = () => { aenderung(); merkStand(); clearTimeout(sammel); sammel = setTimeout(baue, 80); };

  // ---------- Anzeige
  const kasten = document.createElement('section'); kasten.id = 'laufband'; kasten.hidden = true; kasten.setAttribute('aria-label', 'Laufband mit den Spielständen');
  const IK = (d, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  kasten.innerHTML = `<p></p><div class="lbt"><canvas aria-hidden="true"></canvas></div><div class="lbk"><button type="button" data-led="rad" aria-expanded="false" aria-label="LED-Anzeige einstellen" title="LED-Anzeige einstellen"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.47.47 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.47.47 0 0 0-.59.22L2.74 8.87a.47.47 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.47.47 0 0 0-.12-.61zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg></button><button type="button" data-led="ton"></button><button type="button" data-led="voll" aria-label="LED-Anzeige im Vollbild öffnen" title="Vollbild">${IK('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>')}</button></div>`;
  kasten.insertAdjacentHTML('beforeend', `<button type="button" class="lbz" data-led="klapp"><span>LED</span>${IK('<path d="m6 9 6 6 6-6"/>', 17)}</button>`);
  document.body.append(kasten); const lesen = kasten.firstChild, platz = kasten.querySelector('.lbt'), tafel = platz.firstChild, bild = tafel.getContext('2d', {alpha: false});
  // Einstellungen: Groesse und Position, gemerkt in diesem Browser
  const GROESSE = {klein: ['Klein', .7], mittel: ['Mittel', 1], gross: ['Groß', 1.5], riesig: ['Sehr groß', 2.1]}, ORT = {spitze: 'Oben', boden: 'Unten'}, SCHL = 'bnfl-led';  // Oben: ueber dem Kopf, unten: unter dem Menue
  // Von Haus aus haengt das Band unten. Die Position wird nur gespeichert, wenn sie auf diesem Geraet selbst gewaehlt wurde; dann gilt sie immer vor dem Standard
  let ortEigen = false; const wahl = {g: 'mittel', o: 'boden', n: 2, ton: false, laut: 70, v: 0, zu: false}; try { const x = JSON.parse(localStorage.getItem(SCHL)); if (GROESSE[x?.g]) wahl.g = x.g; const o = {oben: 'spitze', unten: 'boden'}[x?.o] || x?.o; if (x?.n === 2 && ORT[o]) { wahl.o = o; ortEigen = true; } wahl.ton = x?.ton === true; wahl.zu = x?.zu === true; if (x?.laut >= 0 && x.laut <= 100) wahl.laut = +x.laut; if (x?.v > 0 && x.v <= MAXV) wahl.v = Math.round(x.v / 10) * 10; } catch {}
  const merke = () => { try { localStorage.setItem(SCHL, JSON.stringify({...wahl, o: ortEigen ? wahl.o : undefined})); } catch {} }, ton = window.JUBEL?.({wahl, merke});
  const hauptbalken = document.querySelector('body > header'), wurzel = document.documentElement; let buehne = null;
  // Oben haengt das Band direkt unter dem Hauptbalken, gleich breit und mit gleicher Rundung. Bei Mittel ist es auch gleich hoch. Unten geht es ueber die ganze Seite
  const hoehe = r => { const h = r.height - (parseFloat(getComputedStyle(wurzel).getPropertyValue('--st')) || 0); return Math.round((h > 80 ? 84 : h) * (wahl.g === 'mittel' ? 1 : h > 80 ? {klein: .64, gross: 1.3, riesig: 1.6}[wahl.g] : GROESSE[wahl.g][1])); };  // ohne den Rand fuer Uhr und Kamera
  // Zugeklappt sitzt die kleine Lasche immer am Kopf oder am Menue
  const stelle = () => wahl.zu ? {spitze: 'oben', boden: 'unten'}[wahl.o] || wahl.o : wahl.o;
  function ort() {
    const an = !kasten.hidden, o = stelle(), oben = o === 'oben' || o === 'spitze'; wurzel.classList.toggle('ledspitze', an && o === 'spitze'); wurzel.classList.toggle('ledboden', an && o === 'boden'); kasten.classList.toggle('spitze', o === 'spitze'); wurzel.classList.toggle('mitband', an && !oben); wurzel.classList.toggle('bandoben', an && oben); kasten.classList.toggle('oben', oben); kasten.classList.toggle('zu', wahl.zu);
    if (wahl.zu) { const r = hauptbalken.getBoundingClientRect(); kasten.style.cssText = oben ? `left:${r.left + 14}px;top:${r.bottom + 2}px` : ''; wurzel.style.setProperty('--band', kasten.offsetHeight + 'px'); return; }
    if (o === 'spitze' || o === 'boden') { kasten.style.cssText = `height:calc(${hoehe(hauptbalken.getBoundingClientRect())}px + var(--ledrand,0px))`; return; }
    if (oben) { const r = hauptbalken.getBoundingClientRect(); kasten.style.cssText = `left:${r.left}px;width:${r.width}px;top:${r.bottom + 2}px;height:${hoehe(r)}px;border-radius:${Math.min(parseFloat(getComputedStyle(hauptbalken).borderRadius) || 26, r.height / 2)}px`; } else kasten.style.cssText = '';
  }
  let P = 3, fein = 1, spalten = 0, maske = null, weg = 0, letzt = 0, halt = false, neuMalen = true, blatt = 0;
  function masse() {
    if (buehne) { wandMasse(); return; }
    ort(); if (wahl.zu) return; const d = devicePixelRatio || 1, b = platz.clientWidth; if (!b) return;
    P = Math.max(1, 1.6 * d, Math.round((innerWidth < 700 || innerHeight < 500 ? 1.6 : 3) * GROESSE[wahl.g][1] * d) || 2); const oben = stelle() !== 'unten'; if (oben) P = (hoehe(hauptbalken.getBoundingClientRect()) - 4) * d / H; fein = 1;
    // Passt kein ganzer Bildpunkt in die Hoehe, wird groesser gemalt und verkleinert gezeigt, damit das Bild die Anzeige ausfuellt
    const ganz = Math.floor(P + .05); if (oben && (ganz < 2 || ganz / P < .95)) { const z = Math.max(3, Math.ceil(P)); fein = P / z; P = z; } else P = Math.max(2, oben ? ganz : Math.round(P));
    spalten = Math.ceil(b * d / P / fein);
    tafel.width = spalten * P; tafel.height = H * P; tafel.style.width = tafel.width * fein / d + 'px'; tafel.style.height = tafel.height * fein / d + 'px'; kasten.classList.toggle('flach', H * P * fein / d < 80); wurzel.style.setProperty('--band', kasten.offsetHeight + 'px');
    // Schwarzes Raster mit runden Loechern macht aus jedem Pixel eine Leuchtdiode
    maske = lochmaske(P, tafel.width, tafel.height); neuMalen = true;
  }
  function lochmaske(P, b, h) {
    const k = leer(P, P), x = k.getContext('2d'); if (P >= 5) { x.fillStyle = '#000000d0'; x.beginPath(); x.rect(0, 0, P, P); x.moveTo(P * .97, P / 2); x.arc(P / 2, P / 2, P * .47, 0, 7, true); x.fill('evenodd'); } else { x.fillStyle = '#00000088'; x.fillRect(P - 1, 0, 1, P); x.fillRect(0, P - 1, P - 1, 1); }
    const f = leer(b, h), m = f.getContext('2d'); m.fillStyle = m.createPattern(k, 'repeat'); m.fillRect(0, 0, b, h); return f;
  }
  const grund = () => { bild.fillStyle = '#0b0b12'; bild.fillRect(0, 0, tafel.width, tafel.height); bild.imageSmoothingEnabled = false; }, raster = () => bild.drawImage(maske, 0, 0);
  function maleBand() { grund(); for (let q = -(Math.floor(weg) % lang); q < spalten; q += lang) { const a = Math.max(0, -q), n = Math.min(lang - a, spalten - Math.max(0, q)); if (n > 0) bild.drawImage(band, a, 0, n, H, (q + a) * P, 0, n * P, H * P); } raster(); }
  // Touchdown: TOUCHDOWN oeffnet sich in der Teamfarbe (auftritt), dann gleiten Team, Punkte und Spieler durch
  function starteTD(d) {
    const x0 = leer(1400, H).getContext('2d'), b = (d.meld ? meldBlock : tdBlock)(x0, 0, d); schau = {d, c: x0.canvas, b, t: 0, x: null, halt: 0, stand: -1}; if (!d.fg && !d.meld) ton?.jubel({...d, wer: d.wer.map(n => { const m = /^(\S+) \1 Defense$/.exec(n), g = m && plan?.find(g => g.a.k === m[1] || g.h.k === m[1]); return m ? `${g ? (g.a.k === m[1] ? g.a : g.h).n : m[1]} Defense` : n; })});
  }
  // Field Goal (d.fg): Der Ball fliegt zwischen die Torstangen, dann steht FIELD GOAL, danach Team, Punkte und Kicker
  const FLUG = 1.9, FGTEXT = 3.8;
  function tor(x, m, unten, k) {  // k = Groesse, das Tor ist 24 k breit und 27 k hoch
    x.fillStyle = GOLD; x.fillRect(m - k, unten - 9 * k, 2 * k, 9 * k); x.fillRect(m - 12 * k, unten - 11 * k, 24 * k, 2 * k); x.fillRect(m - 12 * k, unten - 27 * k, 2 * k, 17 * k); x.fillRect(m + 10 * k, unten - 27 * k, 2 * k, 17 * k);
    x.fillStyle = '#fff3c4'; x.fillRect(m - 12 * k, unten - 27 * k, 2 * k, k); x.fillRect(m + 10 * k, unten - 27 * k, 2 * k, k);
  }
  function ball(x, cx, cy, r, w) {  // r = halbe Laenge, w = Drehung
    const c = Math.cos(w), s = Math.sin(w), q = r * .62; for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const u = (i * c + j * s) / r, v = (j * c - i * s) / q; if (Math.abs(v) > 1 - u * u) continue; x.fillStyle = r >= 4 && (Math.abs(v) < .16 && Math.abs(u) < .4 || Math.abs(Math.abs(u) - .66) < .1) ? WEISS : v < -.25 ? '#c8703a' : '#9a4a20'; x.fillRect(Math.round(cx + i), Math.round(cy + j), 1, 1); }
  }
  const fgGrund = (x, t, b, h, a) => verlauf(misch(bg(t), a), misch(bg(t), a * .4))(x, 0, 0, b, h);
  function maleFlug(x, d, t, l, o, b, h, wand) {
    const p = Math.min(1, t / FLUG), k = wand ? Math.max(1, Math.floor(Math.min(h * .72 / 27, b * .7 / 24))) : 1, m = wand ? Math.round(l + b / 2) : Math.round(l + b * .62), u = o + h, ziel = u - 19 * k; tor(x, m, u, k);
    if (wand) { const r0 = Math.min(b, h) * .16, r = r0 + (3 * k - r0) * p; ball(x, m + Math.sin(p * Math.PI) * b * .07, u + r0 + (ziel - u - r0) * (1 - (1 - p) ** 1.7), Math.max(2, r), p * 13); }
    else ball(x, l + (m - l) * p, u - 3 - (u - 3 - ziel) * p - Math.sin(p * Math.PI) * 6, 6 - 2.5 * p, p * 13);
  }
  // Auftritt eines grossen Wortes auf der Anzeige: Von der Mitte aus fuellt die Teamfarbe das Band, die Logos gleiten von aussen herein, danach zieht ein Lichtstreif durch die Schrift. Nichts blinkt
  const weich = v => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;
  function auftritt(x, t, wort, z, b, h, o = 0, hoch = h, g = 0) {
    const p = ruhig.matches ? 1 : weich(z / .7), q = ruhig.matches ? 1 : weich((z - .25) / .8), halb = Math.ceil(p * b / 2), m = Math.floor(b / 2); verlauf(misch(bg(t), .95), misch(bg(t), .45))(x, m - halb, 0, halb * 2, h); x.fillStyle = WEISS; if (p < .97) { x.fillRect(m - halb, 0, 1, h); x.fillRect(m + halb - 1, 0, 1, h); }
    g ||= breit(wort, 3) <= b - 4 ? 3 : 2; const w = breit(wort, g), l = Math.round((b - w) / 2), y = o + Math.round((hoch - 7 * g) / 2), lg = pixel(t); if (lg && h === H) for (const [a, r] of [[l - 40, -1], [l + w + 9, 1], [l - 84, -1], [l + w + 53, 1]]) x.drawImage(lg, Math.round(a + r * (1 - q) * 90), -1);
    const c = leer(b, h), y2 = c.getContext('2d'), offen = Math.ceil(q * w / 2); text(y2, wort, l + 1, y + 1, '#000000', g); text(y2, wort, l, y, GOLD, g); if (offen) x.drawImage(c, m - offen - 1, 0, offen * 2 + 2, h, m - offen - 1, 0, offen * 2 + 2, h);
    const s = Math.round(l - 14 + (z - 1) / .75 * (w + 28)); if (!ruhig.matches && s > l - 14 && s < l + w + 4) { const e = leer(b, h); text(e.getContext('2d'), wort, l, y, WEISS, g); const a = Math.max(0, s), n = Math.min(12, b - a); if (n > 0) x.drawImage(e, a, 0, n, h, a, 0, n, h); }
  }
  function maleBandFG(s) {
    const c = leer(spalten, H), x = c.getContext('2d'), d = s.d; if (s.t < FLUG) { fgGrund(x, d.t, spalten, H, .4); maleFlug(x, d, s.t, 0, 0, spalten, H, false); }
    else auftritt(x, d.t, 'FIELD GOAL', s.t - FLUG, spalten, H);
    grund(); bild.drawImage(c, 0, 0, spalten, H, 0, 0, spalten * P, H * P); raster();
  }
  function maleTD(dt) {
    const s = schau; s.t += dt; const ruhe = ruhig.matches; if (s.d.fg && ruhe && s.t < FLUG) s.t = FLUG; if (s.d.fg && s.t < FGTEXT) return maleBandFG(s);
    if (!s.d.fg && !s.d.meld && s.t < 2.6) {
      if (ruhe && s.stand === 0) return; s.stand = 0; const c = leer(spalten, H); auftritt(c.getContext('2d'), s.d.t, 'TOUCHDOWN', s.t, spalten, H); grund(); bild.drawImage(c, 0, 0, spalten, H, 0, 0, spalten * P, H * P); raster(); return;
    }
    const mitte = Math.max(4, Math.round((spalten - s.b) / 2)), passt = s.b <= spalten - 8; s.x ??= ruhe ? mitte : spalten;
    if (!ruhe && s.x > mitte) s.x = Math.max(mitte, s.x - Math.max(12, (s.x - mitte) * 4.5) * dt); else if (s.halt < (passt ? 5 : 2)) s.halt += dt; else if (ruhe) { schau = null; neuMalen = true; return; } else if (passt) { s.v = Math.min(900, (s.v || 20) + dt * 700); s.x -= dt * s.v; } else s.x -= dt * TEMPO * 1.8;
    if (s.x < -s.b) { schau = null; neuMalen = true; return; }
    grund(); bild.drawImage(s.c, 0, 0, s.b, H, Math.round(s.x) * P, 0, s.b * P, H * P); raster();
  }
  // ---------- Vollbild: LED-Wand, die den ganzen Bildschirm fuellt. Jedes Match ist eine Tafel, Zahl und Groesse der Tafeln richten sich nach dem Bildschirm
  let tafeln = [], wp = null, tickBand = null, tickLang = 0, tickBl = [];  // wp = {b, h: Punkte der Wand, l, o, w, t: Bereich ohne Kerbe, c, r: Tafeln neben- und untereinander}
  const passend = (t, b, max) => { let g = max; while (g > 1 && breit(t, g) > b) g--; return g; }, mittig = (x, t, m, y, f, g = 1) => text(x, t, Math.round(m - breit(t, g) / 2), y, f, g);
  const LU = 5, VSH = 9;  // Luecke zwischen den Matches und Hoehe der Zeile mit dem VS
  function wandMasse() {
    const d = devicePixelRatio || 1, B = Math.round(innerWidth * d), T = Math.round(innerHeight * d), s = getComputedStyle(buehne), [io, ir, iu, il] = ['Top', 'Right', 'Bottom', 'Left'].map(k => (parseFloat(s['padding' + k]) || 0) * d), n = Math.max(1, tafeln.length);
    const tb = Math.max(104, ...tafeln.filter(k => k[0] === matchBlock).flatMap(([, g]) => info ? [g.na || g.a, g.nb || g.b].map(t => 40 + breit(t)) : [g.a, g.b].map((t, i) => 40 + Math.max(breit(i ? g.nb || t : g.na || t), wandBreit(t, 2))))), th = info || !tafeln.some(k => k[0] === matchBlock) ? 67 + VM() : 95 + VM(), tick = tickLang ? H + 2 : 0; let best = null;
    for (let c = 1; c <= 6; c++) for (let r = 1; r <= 8; r++) { const p = Math.min((B - il - ir) / (c * tb + LU * (c - 1)), (T - io - iu) / (r * th + LU * (r - 1) + tick)), note = p * Math.min(1, c * r / n) ** .6 - (c * r > n ? .001 * (c * r - n) : 0); if ((c * r === 1 || p >= 2.3 * d) && (!best || note > best.note)) best = {c, r, p, note}; }
    const p = Math.max(2, Math.floor(best.p)), b = Math.ceil(B / p), h = Math.ceil(T / p), l = Math.ceil(il / p), o = Math.ceil(io / p);
    const r = Math.min(best.r, n); wp = {c: Math.min(best.c, Math.ceil(n / r)), r, b, h, l, o, w: Math.floor((B - ir) / p) - l, t: Math.floor((T - iu) / p) - o - tick}; P = p; fein = 1; spalten = b;
    if (tafel.width !== b * p || tafel.height !== h * p) { tafel.width = b * p; tafel.height = h * p; maske = lochmaske(p, b * p, h * p); } tafel.style.width = b * p / d + 'px'; tafel.style.height = h * p / d + 'px'; neuMalen = true;
  }
  // Neben den Punkten steht die Projection, darunter die letzten Punkte
  const wandBreit = (t, z) => { const v = zusatz(t); return Math.max(breit(pz(t), z) + 8 + Math.max(breit('Proj'), breit(v.pj)), v.lz ? breit(v.lz) + 4 + breit(v.wer) : 0); };
  // Alle Matches der Wand sehen gleich aus: Name und Punkte nebeneinander nur, wenn das bei jedem Team passt
  let art1 = {n: 1, z: 0, status: false};
  function wandArt(b, h) {
    const l = tafeln.filter(k => k[0] === matchBlock).map(k => k[1]), t = l.flatMap(g => [[g.na || g.a, info ? '' : pz(g.a)], [g.nb || g.b, info ? '' : pz(g.b)]]), geht = (n, z) => t.every(([a, p]) => breit(a, n) + (p ? breit(p, z) + 8 : 0) <= b - 38), u = Math.floor((h - 11 - VM()) / 2);
    if (!info) { const p = [[2, 3], [1, 3], [2, 2]].find(([n, z]) => 7 * n + 7 * z + 14 <= u && t.every(([a]) => breit(a, n) <= b - 38) && l.every(g => [g.a, g.b].every(t => wandBreit(t, z) <= b - 38))) || [1, 2]; art1 = {n: p[0], z: p[1], status: l.every(g => breit(art(g)) + breit('Zwischenstand') + 12 <= b)}; return; }
    const [n, z] = [[2, 3], [1, 3], [2, 2], [1, 2]].find(([n, z]) => (z < 3 || u >= 30) && geht(n, z)) || [1, 0]; art1 = {n, z, status: l.every(g => breit(art(g)) + breit('Zwischenstand') + 12 <= b)};
  }
  function wandZeile(x, t, name, z, f, l, o, b, h) {  // eine Teamzeile: Logo, Name, Punkte
    flaeche(x, l, b, t, false, o, h); const m = o + Math.round((h - H) / 2), c = pixel(t), i = l + 35; if (c) x.drawImage(c, l + 2, m - 1);
    if (!info) {
      const {n: g, z: q} = art1, v = zusatz(t), gegner = spiele().find(y => y.a === t || y.b === t), r = l + b - 3; v.vorn = (v.j ?? 0) >= (zusatz(gegner?.a === t ? gegner.b : gegner?.a).j ?? 0); let y = o + Math.max(1, Math.round((h - 7 * g - 7 * q - 13) / 2)); text(x, name, i, y, WEISS, g); y += 7 * g + 3; text(x, z, i, y, f, q);
      const p = y + Math.floor((7 * q - 14) / 2) ; text(x, 'Proj', r - breit('Proj'), p - 1, GRAU); text(x, v.pj, r - breit(v.pj), p + 7 + (q > 2 ? 1 : 0), v.vorn ? GOLD : WEISS); y += 7 * q + 3; if (v.lz) text(x, v.wer, text(x, v.lz, i, y, v.f) + 4, y, WEISS); return;
    }
    const {n: g, z: q} = art1; if (!z || q) text(x, name, i, m + (g > 1 ? 7 : 11), WEISS, g); if (!z) return;
    if (q) text(x, z, l + b - 3 - breit(z, q), m + (q > 2 ? 4 : 7), f, q);
    else { text(x, name, i, m + 2, WEISS); text(x, z, i, m + 12, f, 2); }
  }
  function wandMatch(x, g, l, o, b, h) {
    const p = [pw(g.a), pw(g.b)], z = info ? ['', ''] : [pz(g.a), pz(g.b)], lv = !info && laeuftBei(g), zt = info ? '' : lv ? 'LIVE' : plan?.length && plan.every(y => y.st === 'post') ? 'Vorläufig' : 'Zwischenstand', f = i => (p[i] ?? 0) >= (p[1 - i] ?? 0) ? GOLD : WEISS, fl = FL(g), vs = VH(g), u = Math.floor((h - 11 - vs) / 2), k = farbK(g);
    const rand = lv ? breit(zt) + 12 : 4, a = breit(art(g)) + rand <= b ? art(g) : art(g).split(' ').pop(); x.fillStyle = k ? misch(k, .3) : '#17182a'; x.fillRect(l, o, b, 11); text(x, a, l + 3, o + 2, artF(g));
    if (lv) { x.fillStyle = ROT; x.fillRect(l + b - breit(zt) - 8, o, breit(zt) + 8, 11); text(x, zt, l + b - breit(zt) - 4, o + 2, WEISS); } else if (art1.status) text(x, zt, l + b - breit(zt) - 3, o + 2, GRAU);
    wandZeile(x, g.a, g.na || g.a, z[0], f(0), l, o + 11, b, u); wandZeile(x, g.b, g.nb || g.b, z[1], f(1), l, o + 11 + u + vs, b, h - 11 - u - vs); if (vs) { x.fillStyle = '#0d0e1a'; x.fillRect(l, o + 11 + u, b, vs); const my = o + 11 + u; if (!info) mitteVS(x, zusatz(g.a).b, zusatz(g.b).b, l + 4, fl ? my + 13 : my + 1, b - 8, fl, my + 1); else { const c = pixel(fl); if (c) x.drawImage(c, l + Math.round((b - 32) / 2), my + 1); } }
    x.fillStyle = k ? misch(k, .5) : '#2a2d48'; x.fillRect(l, o + 11, 1, h - 11); x.fillRect(l + b - 1, o + 11, 1, h - 11); x.fillRect(l, o + h - 1, b, 1);
  }
  const umbruch = (t, b) => t.split(' ').reduce((l, w) => { const z = l.length ? `${l[l.length - 1]} ${w}` : w; if (l.length && breit(z) > b) l.push(w); else l.splice(-1, 1, z); return l; }, []);
  function wandInfo(x, zeilen, bildT, farbe, l, o, b, h) {  // Termin, Titel, NFL-Spiel oder Touchdown: Logo oben, Zeilen darunter
    farbe(x, l, o, b, h); zeilen = zeilen.flatMap(z => umbruch(z[0], b - 6).map(t => [t, z[1], z[2]])); const c = bildT && pixel(bildT), g = zeilen.map(([t, , max]) => passend(t, b - 6, max || 1)), hoch = g.reduce((s, v) => s + 7 * v + 3, 0) - 3, mitLogo = !!bildT && hoch + 32 <= h; let y = o + Math.max(1, Math.round((h - hoch - (mitLogo ? 32 : 0)) / 2));
    if (mitLogo) { if (c) x.drawImage(c, Math.round(l + b / 2 - 15), y); y += 32; } zeilen.forEach(([t, f], i) => { mittig(x, t, l + b / 2, y, f, g[i]); y += 7 * g[i] + 3; });
  }
  // LED-Wand: NFL-Spiel mit beiden Logos in einer Reihe, darueber und darunter Text. Ist die Tafel zu klein, bleibt es beim Text
  function wandNfl(x, oben, g, unten, farbe, l, o, b, h) {
    const masse = [oben, unten].map(z => z.map(([t, f, max]) => [t, f, passend(t, b - 6, max || 1)])), hoch = 32 + masse.flat().reduce((s, z) => s + 7 * z[2] + 3, 0); if (hoch > h || b < 72 || masse.flat().some(z => breit(z[0], z[2]) > b)) return false;
    farbe(x, l, o, b, h); let y = o + Math.round((h - hoch) / 2); const zeile = ([t, f, k]) => { mittig(x, t, l + b / 2, y, f, k); y += 7 * k + 3; }, m = Math.round(l + b / 2), a = Math.min(14, Math.floor((b - 64) / 2)); masse[0].forEach(zeile); nflLogo(x, g.a.k, m - a - 30, y - 1); nflLogo(x, g.h.k, m + a, y - 1); if (a > 5) mittig(x, '-', l + b / 2, y + 11, WEISS); y += 32; masse[1].forEach(zeile); return true;
  }
  const verlauf = (a, z) => (x, l, o, b, h) => { const v = x.createLinearGradient(l, o, l, o + h); v.addColorStop(0, a); v.addColorStop(1, z); x.fillStyle = v; x.fillRect(l, o, b, h); }, teamGrund = t => verlauf(misch(bg(t), .62), misch(bg(t), .14));
  function wandTafel(x, [f, d], ...r) {
    if (f === matchBlock) return wandMatch(x, d, ...r);
    const nz = g => `${tagK(+g.d)} ${g.fest ? zeitK(+g.d) : ''}`.trim();
    if (f === uhrBlock && d.nfl && wandNfl(x, [[d.titel, GOLD], [rest(d.ms), WEISS, 2]], d.nfl, [[nz(d.nfl), GRAU]], verlauf('#2c2380', '#0d0b28'), ...r) || f === nflBlock && wandNfl(x, [], d, [[nz(d), GOLD]], verlauf('#1d4a8f', '#0b1c38'), ...r)) return;
    if (f === uhrBlock) return wandInfo(x, [[d.titel, GOLD], [rest(d.ms), WEISS, 2], [`${d.o}, ${d.u}`.trim(), GRAU]], d.bild || 'BNFL', verlauf('#2c2380', '#0d0b28'), ...r);
    if (f === wissenBlock) return wandInfo(x, [[d.titel, GOLD], [d.wert, WEISS, 2], [d.n, WEISS], [d.text, GRAU]], d.t, teamGrund(d.t), ...r);
    if (f === titelBlock) return wandInfo(x, [[d.titel, GOLD], [d.t, WEISS, 2]], d.t, teamGrund(d.t), ...r);
    if (f === nflBlock) return wandInfo(x, [['NFL', GRAU], [`${d.a.k} - ${d.h.k}`, WEISS, 2], [`${tagK(+d.d)} ${d.fest ? zeitK(+d.d) : ''}`.trim(), GOLD]], '', verlauf('#1d4a8f', '#0b1c38'), ...r);
    if (f === tdBlock) return wandInfo(x, [[`${d.fg ? 'Field Goal' : 'Touchdown'} ${d.t}`, GOLD], ['+' + zahl(d.p), GRUEN, 2], [wer(d), WEISS]], d.t, teamGrund(d.t), ...r);
    wandInfo(x, [['BNFL', WEISS, 2], [info ? `Saison ${jetzt}` : `Week ${woche()}`, GOLD]], 'BNFL', verlauf('#2c2380', '#0d0b28'), ...r);
  }
  // Die Tafeln ziehen als endloses Band durch: quer nach links, hochkant nach oben. Unten laufen Touchdowns, Ausfaelle und News
  let zug = null, zugWeg = 0, tickWeg = 0, zugAlt = -1, tickAlt = -1, sprung = 0;
  function baueZug() {
    const {c, r, w, t} = wp, hoch = c === 1, k = tafeln.slice(), dazu = info ? [[kopfBlock]] : [[kopfBlock], ...sicht().tds.slice(0, 6).map(d => [tdBlock, d])]; if (!hoch) for (let i = 0; k.length % r && i < dazu.length; i++) k.push(dazu[i]);  // freier Platz in der letzten Spalte
    const W = Math.ceil((w + LU) / c) - LU, T = Math.ceil((t + LU) / r) - LU, n = Math.ceil(k.length / (hoch ? 1 : r)), z = hoch ? leer(w, n * (T + LU)) : leer(n * (W + LU), t), x = z.getContext('2d'); wandArt(W, T);
    k.forEach((y, i) => { const q = hoch ? i : i % r, s = hoch ? 0 : Math.floor(i / r); x.save(); x.beginPath(); x.rect(s * (W + LU), q * (T + LU), W, T); x.clip(); wandTafel(x, y, s * (W + LU), q * (T + LU), W, T); x.restore(); });
    zug = {z, hoch, lang: hoch ? z.height : z.width, schritt: (hoch ? T : W) + LU, steht: k.length < 2};
  }
  const rasterTeil = (y, h) => bild.drawImage(maske, 0, y * P, tafel.width, h * P, 0, y * P, tafel.width, h * P);
  function bahn(q, von, breite, hoehe, l, o, ganz) {  // zeigt ein endloses Band ab der Stelle von
    for (let a = -(von % ganz); a < breite; a += ganz) { const s = Math.max(0, -a), n = Math.min(ganz - s, breite - Math.max(0, a)); if (n > 0) bild.drawImage(q, s, 0, n, hoehe, (l + a + s) * P, o * P, n * P, hoehe * P); }
  }
  function maleZug() {
    const {l, o, w, t} = wp, {z, hoch, lang: g} = zug, v = zugAlt % g; bild.fillStyle = '#0b0b12'; bild.fillRect(0, 0, tafel.width, (o + t) * P); bild.imageSmoothingEnabled = false;
    if (!hoch) bahn(z, v, w, Math.min(t, z.height), l, o, g); else for (let a = -v; a < t; a += g) { const s = Math.max(0, -a), n = Math.min(g - s, t - Math.max(0, a)); if (n > 0) bild.drawImage(z, 0, s, w, n, l * P, (o + a + s) * P, w * P, n * P); }
    rasterTeil(0, o + t);
  }
  function maleTicker() { const {l, o, w, t, h} = wp, y = o + t; bild.fillStyle = '#0b0b12'; bild.fillRect(0, y * P, tafel.width, (h - y) * P); bild.imageSmoothingEnabled = false; if (tickLang) bahn(tickBand, tickAlt, w, H, l, y + 2, tickLang); rasterTeil(y, h - y); }
  function wandLauf(dt) {
    if (neuMalen) baueZug(); if (ruhig.matches) { if ((sprung += dt) > 8) { sprung = 0; zugWeg = (Math.floor(zugWeg / zug.schritt) + 1) * zug.schritt; const b = tickBl.find(b => b > tickWeg % (tickLang || 1)); tickWeg = b || 0; } } else { zugWeg += dt * (zug.hoch ? 9 : 13); tickWeg += dt * 30; }
    if (zug.steht) zugWeg = 0; if (zugWeg >= zug.lang) { zugWeg %= zug.lang; weiter(); } if (tickLang) tickWeg %= tickLang; const a = Math.floor(zugWeg), b = Math.floor(tickWeg); if (a !== zugAlt || neuMalen) { zugAlt = a; maleZug(); } if (b !== tickAlt || neuMalen) { tickAlt = b; maleTicker(); } neuMalen = false;
  }
  function maleWandTD(dt) {  // Touchdown ueber die ganze Wand: TOUCHDOWN oeffnet sich, dann stehen Team, Punkte und Spieler
    const s = schau; s.t += dt; const fg = s.d.fg; if (fg && ruhig.matches && s.t < FLUG) s.t = FLUG; if (s.t > (fg ? 9.8 : 8.6)) { schau = null; neuMalen = true; return; }
    if (fg && s.t < FLUG) { const {b, h, l, o, w, t} = wp, z = leer(b, h), x = z.getContext('2d'); fgGrund(x, s.d.t, b, h, .45); maleFlug(x, s.d, s.t, l, o, w, t, true); grund(); bild.drawImage(z, 0, 0, b * P, h * P); raster(); s.stand = -1; return; }
    if (!s.d.meld && !ruhig.matches && s.t < (fg ? FGTEXT : 2.6)) { const {b, h, o, w, t} = wp, z = leer(b, h), wort = fg ? 'FIELD GOAL' : 'TOUCHDOWN', c = pixel(s.d.t), k = Math.max(1, Math.floor(Math.min(t * .5 / 30, w * .6 / 30))), y = o + Math.round((t - 30 * k) * .28), g = passend(wort, w - 8, 9), zeit = fg ? s.t - FLUG : s.t; const x = z.getContext('2d'); auftritt(x, s.d.t, wort, zeit, b, h, y + 30 * k, Math.max(7 * g + 8, 24), g); x.imageSmoothingEnabled = false; if (c) { const q = weich((zeit - .2) / .9), n = Math.round(30 * k * q); if (n) x.drawImage(c, 0, 0, 30, Math.max(1, Math.round(30 * q)), Math.round(b / 2 - 15 * k), y + 30 * k - n, 30 * k, n); } grund(); bild.drawImage(z, 0, 0, b * P, h * P); raster(); s.stand = -1; return; }
    const i = s.d.meld ? 2 : fg ? s.t < FGTEXT ? 1 : 2 : s.t < 2.6 ? ruhig.matches ? 0 : Math.floor(s.t * 4) % 2 : 2; if (i === s.stand && !neuMalen) return; s.stand = i; neuMalen = false;
    const {b, h, l, o, w, t} = wp, z = leer(b, h), x = z.getContext('2d'), d = s.d, c = pixel(d.t), a = i === 1 ? 1 : .4; verlauf(misch(bg(d.t), a), misch(bg(d.t), a * .5))(x, 0, 0, b, h);
    const zeilen = i < 2 ? [[fg ? 'FIELD GOAL' : 'TOUCHDOWN', i && !fg ? WEISS : GOLD, 9], [d.t, WEISS, 5]] : d.meld ? [[d.kopf, MF[d.art], 8], [nameN(d), WEISS, 5], [d.t, GOLD, 4], ...umbruch(d.text, (w - 8) / 2).map(v => [v, GRAU, 2])] : [[d.t, GOLD, 5], ['+' + zahl(d.p), GRUEN, 7], [wer(d), WEISS, 4], [d.was, GRAU, 3]], hz = y => 7 * y + 6; let g = zeilen.map(([v, , m]) => passend(v, w - 8, m)); while (g.some(v => v > 1) && g.reduce((q, v) => q + hz(v), 34) > t) g = g.map(v => Math.max(1, v - 1));
    const hoch = g.reduce((q, v) => q + hz(v), 0), f = Math.max(1, Math.floor((t - hoch - 6) / 30)), mit = Math.min(f, Math.floor(w / 40)); let y = o + Math.max(2, Math.round((t - hoch - 30 * mit) / 2)); x.imageSmoothingEnabled = false; if (c) x.drawImage(c, Math.round(l + w / 2 - 15 * mit), y, 30 * mit, 30 * mit); y += 30 * mit + 6;
    zeilen.forEach(([v, q], n) => { if (i < 2) mittig(x, v, l + w / 2 + g[n], y + g[n], '#000000', g[n]); mittig(x, v, l + w / 2, y, q, g[n]); y += hz(g[n]); }); grund(); bild.drawImage(z, 0, 0, b * P, h * P); raster();
  }
  let z0 = 0, fahrt = 0; function takt(t) {
    requestAnimationFrame(takt); if (t - z0 < 15) return; const dt = Math.min(buehne ? 1 : .1, (t - z0) / 1000); z0 = t; if (kasten.hidden || !band || !maske || document.hidden) return;
    if (wahl.zu && !buehne) { while (dran()) schlange.shift(); schau = null; return; }  // zugeklappt: nichts zeichnen, Einblendungen verfallen
    if (info && Math.floor(uhr() / 1000) !== tick) { tick = Math.floor(uhr() / 1000); baue(); }
    if (!schau && dran()) starteTD(schlange.shift().d); if (buehne) { if (!wp) return; if (schau) return maleWandTD(dt); wandLauf(dt); return; } if (schau) { maleTD(dt); return; }
    if (ruhig.matches) { if ((blatt += dt) > 6) { blatt = 0; const n = bloecke.findIndex(b => b.l > weg % lang); weg = bloecke[Math.max(0, n)].l; neuMalen = true; if (n < 0) weiter(); } } else if ((fahrt += ((halt ? 0 : 1) - fahrt) * Math.min(1, dt * 5)) > .01 && (weg += dt * TEMPO * fahrt) >= lang) { weg %= lang; weiter(); }
    const s = Math.floor(weg); if (s !== letzt || neuMalen) { letzt = s; neuMalen = false; maleBand(); }
  }
  tafel.addEventListener('pointerenter', e => halt = !buehne && e.pointerType === 'mouse'); tafel.addEventListener('pointerleave', () => halt = false);
  // Klick auf ein Spiel oder einen Touchdown oeffnet das Match
  tafel.addEventListener('click', e => { if (buehne) return; const l = spiele(); if (schau) { const g = l.find(g => g.a === schau.d.t || g.b === schau.d.t); if (g) window.MF.geh(g); return; } const q = (Math.floor(weg) + e.offsetX * (devicePixelRatio || 1) / P / fein) % lang, b = bloecke.find(b => q >= b.l && q < b.l + b.b); if (b?.g) window.MF.geh(b.g); else if (b?.href) location.hash = b.href; });

  // Pfeil links oben: klappt die Anzeige zu und wieder auf, gemerkt in diesem Browser
  const klapp = kasten.querySelector('[data-led=klapp]'), klappText = () => { const n = wahl.zu ? 'LED-Anzeige aufklappen' : 'LED-Anzeige zuklappen'; klapp.title = n; klapp.setAttribute('aria-label', n); klapp.setAttribute('aria-expanded', String(!wahl.zu)); }; klappText();
  klapp.addEventListener('click', () => { wahl.zu = !wahl.zu; merke(); klappText(); feld.hidden = true; rad.setAttribute('aria-expanded', 'false'); weg = 0; masse(); document.dispatchEvent(new Event('scroll')); });

  // ---------- Zahnrad: kleines Fenster mit Groesse und Position
  const feld = document.createElement('div'); feld.id = 'ledwahl'; feld.hidden = true; feld.setAttribute('role', 'dialog'); feld.setAttribute('aria-label', 'LED-Anzeige einstellen'); kasten.after(feld);
  const rad = kasten.querySelector('[data-led=rad]'), gruppe = (k, n, l) => `<h2>${n}</h2><div role="group" aria-label="${n}">${Object.entries(l).map(([w, x]) => `<button type="button" data-lw="${k}|${w}" aria-pressed="${wahl[k] === w}">${Array.isArray(x) ? x[0] : x}</button>`).join('')}</div>`;
  // Ton: Stummschalter und Regler stehen im Fenster und im Vollbild, der Stummschalter auch am Band
  const LAUTSPR = '<path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z" fill="currentColor"/>', tonBild = () => IK(LAUTSPR + (wahl.ton && wahl.laut ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'), 21), tonText = () => wahl.ton ? 'Ton ausschalten' : 'Ton einschalten';
  const tonKnopf = () => `<button type="button" data-lt="stumm" aria-label="${tonText()}" title="${tonText()}">${tonBild()}</button>`, regler = () => `<input type="range" min="0" max="100" step="5" value="${wahl.ton ? wahl.laut : 0}" data-lt="laut" aria-label="Lautstärke">`;
  function tonZeig() { const b = kasten.querySelector('[data-led=ton]'); for (const k of [b, ...document.querySelectorAll('[data-lt=stumm]')]) { k.innerHTML = tonBild(); k.title = tonText(); k.setAttribute('aria-label', tonText()); } document.querySelectorAll('[data-lt=laut]').forEach(e => { if (e !== document.activeElement || !wahl.ton) e.value = wahl.ton ? wahl.laut : 0; }); }
  const umschalten = () => { ton.setz({ton: !wahl.ton, laut: wahl.laut || 70}); document.querySelectorAll('[data-lt=laut]').forEach(e => e.value = wahl.ton ? wahl.laut : 0); tonZeig(); };
  if (ton) { kasten.querySelector('[data-led=ton]').addEventListener('click', umschalten); tonZeig(); } else kasten.querySelector('[data-led=ton]').remove();
  document.addEventListener('click', e => { const k = e.target.closest?.('[data-lt]')?.dataset.lt; if (k === 'stumm') umschalten(); if (k === 'probe') { if (!wahl.ton || !wahl.laut) umschalten(); const l = spiele(), t = window.Cloud?.wer?.team, g = l.find(g => g.a === t || g.b === t) || l[0], n = g ? (g.a === t || g.b === t ? t : g.a) : t || Object.keys(DIV[jetzt])[0], id = (LIVE.st?.[n] || []).find(id => /^(RB|WR|TE)$/.test(sp(id)[1])); ton.jubel({t: n, wer: id ? [sp(id)[0]] : []}); } });
  document.addEventListener('input', e => { if (e.target.dataset?.lt !== 'laut') return; const v = +e.target.value; ton.setz(v ? {ton: true, laut: v} : {ton: false}); tonZeig(); });
  function maleFeld() { feld.innerHTML = gruppe('g', 'Größe', GROESSE) + gruppe('o', 'Position', ORT) + `<h2>Verzögerung gegen Spoiler</h2><div class="lwv" role="group" aria-label="Verzögerung gegen Spoiler"><button type="button" data-lv="-10" aria-label="10 Sekunden weniger" ${wahl.v ? '' : 'disabled'}>−</button><output aria-live="polite">${wahl.v ? `${wahl.v} Sek.` : 'Aus'}</output><button type="button" data-lv="10" aria-label="10 Sekunden mehr" ${wahl.v < MAXV ? '' : 'disabled'}>+</button></div><p>Bei laufenden Spielen kommen Punkte und Meldungen in der LED-Anzeige um diese Zeit später.</p>` + (!ton ? '' : `<h2>Jubel bei Touchdowns</h2><div class="lwt">${tonKnopf()}${regler()}<button type="button" data-lt="probe">Probe</button></div>${ton.englisch ? '' : '<p>Dieser Browser hat keine englische Stimme. Die Ansage klingt deshalb deutsch.</p>'}`); const r = kasten.getBoundingClientRect(); feld.style.cssText = `right:${Math.max(10, wurzel.clientWidth - r.right + 6)}px;` + (kasten.classList.contains('oben') ? `top:${r.bottom + 8}px` : `bottom:${innerHeight - r.top + 8}px`); }
  const feldZu = () => { if (feld.hidden) return; feld.hidden = true; rad.setAttribute('aria-expanded', 'false'); };
  rad.addEventListener('click', () => { if (!feld.hidden) return feldZu(); feld.hidden = false; rad.setAttribute('aria-expanded', 'true'); maleFeld(); feld.querySelector('[aria-pressed=true]').focus({preventScroll: true}); });
  feld.addEventListener('click', e => { const s = e.target.closest('[data-lv]'); if (s) { wahl.v = Math.min(MAXV, Math.max(0, wahl.v + +s.dataset.lv)); merke(); faellig = alterStand(); baue(); maleFeld(); (feld.querySelector(`[data-lv="${s.dataset.lv}"]:not(:disabled)`) || feld.querySelector('[data-lv]:not(:disabled)')).focus({preventScroll: true}); return; }
    const b = e.target.closest('[data-lw]'); if (!b) return; const [k, w] = b.dataset.lw.split('|'); wahl[k] = w; if (k === 'o') ortEigen = true; merke(); masse(); dispatchEvent(new Event('scroll')); document.dispatchEvent(new Event('scroll')); maleFeld(); feld.querySelector(`[data-lw="${k}|${w}"]`).focus({preventScroll: true}); });
  document.addEventListener('pointerdown', e => { if (!feld.contains(e.target) && !rad.contains(e.target)) feldZu(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !feld.hidden) { feldZu(); rad.focus({preventScroll: true}); } }); addEventListener('resize', feldZu);

  // ---------- Vollbild oeffnen und schliessen. Der Bildschirm bleibt dabei an, wenn der Browser das kann
  function gross() {
    if (buehne || document.querySelector('dialog[open]')) return; feldZu(); const d = buehne = document.createElement('dialog'); d.id = 'ledbuehne'; d.setAttribute('aria-label', 'LED-Anzeige im Vollbild'); d.innerHTML = `<button type="button" aria-label="Vollbild schließen">${IK('<path d="M5 5l14 14M19 5L5 19"/>', 24)}</button>${ton ? `<div class="lbt2">${tonKnopf()}${regler()}</div>` : ''}`;
    kasten.style.height = kasten.offsetHeight + 'px'; document.body.append(d); d.prepend(tafel); d.showModal(); d.focus(); let ruhe = 0, wach = null, war = false;
    const zeig = () => { d.classList.add('da'); clearTimeout(ruhe); ruhe = setTimeout(() => d.classList.remove('da'), 3500); }, licht = async () => { try { if (!document.hidden && d.open) wach = await navigator.wakeLock?.request('screen'); if (!d.open) wach?.release(); } catch {} };
    const voll = () => { if (document.fullscreenElement === d) war = true; else if (war && d.open) d.close(); setTimeout(masse, 60); };
    d.addEventListener('pointermove', zeig); d.addEventListener('pointerdown', zeig); d.addEventListener('keydown', zeig); d.querySelector('button').addEventListener('click', () => d.close()); document.addEventListener('visibilitychange', licht); document.addEventListener('fullscreenchange', voll);
    d.addEventListener('close', () => { buehne = wp = null; if (schau) schau = null; clearTimeout(ruhe); document.removeEventListener('visibilitychange', licht); document.removeEventListener('fullscreenchange', voll); wach?.release().catch(() => {}); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); platz.append(tafel); kasten.style.height = ''; d.remove(); halt = false; masse(); kasten.querySelector('[data-led=voll]').focus({preventScroll: true}); });
    halt = false; zugWeg = tickWeg = 0; if (schau) schau.stand = -1; zeig(); licht(); baue(); d.requestFullscreen?.({navigationUI: 'hide'}).catch(() => {});
  }
  kasten.querySelector('[data-led=voll]').addEventListener('click', gross);

  // ---------- Touchdowns und Field Goals: Text von ESPN lesen und mit den Punkteregeln der Liga bewerten
  const gleich = n => rein(n).replace(/[^A-Z ]/g, '').replace(/ (JR|SR|II|III|IV)$/, '').trim(), KZ = {WSH: 'WAS', JAC: 'JAX', LA: 'LAR'}, r2 = v => Math.round(v * 100) / 100;
  function lies(p) {
    const t = p.text || '', y = +(/ (\d+) Yds? /i.exec(t)?.[1] || 0); let m;
    if (m = /^(.+?) (\d+) Yds? Field Goal\b(?! (?:Return|Block|Miss|No Good))/i.exec(t)) return {was: `${m[2]} Yd Field Goal`, l: [[m[1], m[2] < 40 ? 3 : m[2] < 50 ? 4 : m[2] < 60 ? 5 : 6, 'K']], fg: true};  // 3 Punkte, ab 40 Yards 4, ab 50 dann 5, ab 60 dann 6
    if (m = /^(.+?) \d+ Yds? pass from (.+?)(?= \(| PAT|\s*$)/i.exec(t)) return {was: `${y} Yd Pass`, l: [[m[2], 6 + y * .04], [m[1], 7 + y * .1]]};
    if (m = /^(.+?) \d+ Yds? (?:rush|run)/i.exec(t)) return {was: `${y} Yd Rush`, l: [[m[1], 6 + y * .1]]};
    const n = (/^(.+?) (?:\d+ Yds?|Fumble|Interception|Blocked)/i.exec(t) || [])[1] || '', eigen = /own/i.test(p.type?.text || '');
    if (/interception/i.test(t)) return {was: `${y} Yd Interception`, l: [[n, 8, 'DL']], def: 8};
    if (/block/i.test(t.split('(')[0])) return {was: 'Blocked Kick', l: [[n, 8, 'DL']], def: 7};
    if (/fumble/i.test(t)) return {was: y ? `${y} Yd Fumble` : 'Fumble', l: [[n, 7]], def: eigen ? 0 : 7};
    if (/punt|kickoff/i.test(t)) return {was: `${y} Yd Return`, l: [[n, 6 + y * .04]], def: 6};
    return null;
  }
  // Kurzform aus dem Spielzug: J.Burrow passt zu Joe Burrow, Bi.Robinson zu Bijan Robinson
  const passt = (kurz, n) => { const m = /^([A-Z][A-Za-z']{0,3})\.\s?(.+)$/.exec(kurz), i = n.indexOf(' '); return m && !/^St$/.test(m[1]) ? n.toLowerCase().startsWith(m[1].toLowerCase()) && gleich(n.slice(i + 1)) === gleich(m[2]) : gleich(kurz) === gleich(n); };
  const NAME = `[A-Z][A-Za-z']{0,3}\\.\\s?(?:St\\.\\s?)?[A-Z][A-Za-z'’-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?`;
  function ausZug(z) {  // macht aus dem Text des letzten Spielzugs einen Text wie im Spielbericht, sonst null
    let t = z.text; if (/NULLIFIED|No Play/i.test(t)) return null; if (/REVERSED/.test(t)) t = t.split(/REVERSED\.?/).pop(); const k = new RegExp(`(${NAME}) (\\d+) yard field goal is GOOD`, 'i').exec(t); if (k) return `${k[1]} ${k[2]} Yd Field Goal`; const i = t.indexOf('TOUCHDOWN'); if (i < 0) return /touchdown/i.test(z.art) && lies({text: t}) ? t : null;
    t = t.slice(0, i).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/^.*eligible\.\s/, '').replace(/\s+/g, ' ').trim(); const y = +(t.match(/for (\d+) yards?/g)?.at(-1).match(/\d+/)[0] ?? z.y), f = (r, k = 1) => [...t.matchAll(new RegExp(r, 'g'))].at(-1)?.[k];
    if (/INTERCEPTED|FUMBLES|BLOCKED|punts|kicks/.test(t)) { const n = f(`(${NAME})(?: to [^.]*?)? for \\d+ yards?,?\\s*$`); return !n ? null : `${n} ${y} Yd ${/INTERCEPTED/.test(t) ? 'Interception Return' : /FUMBLES|MUFFS/.test(t) ? 'Fumble Return' : /BLOCKED/.test(t) ? 'Return of Blocked Kick' : /punts/.test(t) ? 'Punt Return' : 'Kickoff Return'}`; }
    const p = new RegExp(`(${NAME}) pass .*?\\bto (${NAME})`).exec(t); if (p) return `${p[2]} ${y} Yd pass from ${p[1]}`; if (/ pass /.test(t)) return null;
    const n = f(`(${NAME}) (?:left|right|up|scrambles|rushes|middle|kneels)`) || new RegExp(NAME).exec(t)?.[0]; return n ? `${n} ${y} Yd Rush` : null;
  }
  function werte(p, k, g) {  // Punkte je BNFL-Team, nur Starter zaehlen
    const x = lies(p); if (!x) return []; const nfl = KZ[p.team?.abbreviation] || p.team?.abbreviation, je = {};
    for (const [t, ids] of Object.entries(LIVE.st || {})) for (const id of ids) { const [n, pos, v] = sp(id); let q = 0; if (pos === 'DEF') q = (KZ[id] || id) === nfl ? x.def || 0 : 0; else if ((KZ[v] || v) === nfl) { const y = x.l.find(z => passt(z[0], n)); q = y && (y[2] === 'K' ? pos === 'K' : y[2] !== 'DL' || /^(DL|DE|DT|LB)$/.test(pos)) ? y[1] : 0; } if (q) { je[t] ??= {p: 0, wer: []}; je[t].p += q; je[t].wer.push(pos === 'DEF' ? `${nfl} ${nfl} Defense` : n); } }
    return Object.entries(je).map(([t, y]) => ({id: `${p.id}|${t}`, t, p: r2(y.p), wer: y.wer, was: x.was, fg: x.fg, z: +g.d + (p.period?.number || 1) * 1e6 - (p.clock?.value || 0) * 1e3}));
  }
  const buch = {}, gemeldet = new Set(); let erst = true, letzterZug = '', punkteZ = 0, folge = 0;  // je NFL-Spiel: {a, h} beim letzten Bericht, l = Touchdowns, n = Versuche, bis der neue Touchdown im Bericht steht
  const sammle = () => { const l = laufend(); tds = l.flatMap(g => buch[g.id]?.l || []).sort((x, y) => y.z - x.z); };  // nur aus laufenden NFL-Spielen
  async function bericht(g, neu) {
    const b = buch[g.id] ??= {l: [], n: 0}; if (b.laedt || neu && Date.now() - (b.z || 0) < 8000) return; b.laedt = true; b.z = Date.now();
    try { const r = await fetch(BERICHT + g.id); if (!r.ok) throw r.status; const j = await r.json(), alt = b.anzahl ?? 0, T = (j.scoringPlays || []).filter(p => /^(touchdown|field-goal)$/.test(p.scoringType?.name) || /touchdown/i.test(p.type?.text || '')), bekannt = new Set(b.l.map(d => d.id));
      const zeit = Object.fromEntries([...(j.drives?.previous || []), ...(j.drives?.current ? [j.drives.current] : [])].flatMap(d => d.plays || []).map(p => [p.id, Date.parse(p.wallclock) || 0])), vorher = Object.fromEntries(b.l.map(d => [d.id, d.wz]));  // echte Uhrzeit jedes Spielzugs
      const ids = new Set(T.map(p => String(p.id))), eilig = b.l.filter(d => d.eil && Date.now() - d.eil < 18e4 && !ids.has(d.id.split('|')[0])); b.l = [...T.flatMap(p => werte(p, g.id, g).map(d => ({...d, wz: zeit[p.id] || vorher[d.id] || (neu ? Date.now() : 0)}))), ...eilig]; b.n = neu && T.length <= alt ? b.n + 1 : 0; b.anzahl = T.length; if (!b.n || b.n > 20) { b.a = g.a.p; b.h = g.h.p; b.n = 0; }
      const frisch = b.l.filter(d => !bekannt.has(d.id) && !gemeldet.has(d.id)); b.l.forEach(d => gemeldet.add(d.id)); if (neu) melde(...frisch.slice(-3));
      sammle(); bald();
    } catch {} finally { b.laedt = false; }
  }
  // Touchdown oder Field Goal direkt aus dem letzten Spielzug. Der Spielbericht bestaetigt ihn spaeter unter derselben Nummer, dann wird nicht noch einmal gejubelt
  function eilmeldung(g) {
    const z = g.zug; if (!z || !/touchdown|field goal is good/i.test(z.art + z.text)) return; const text = ausZug(z); if (!text) return; const b = buch[g.id] ??= {l: [], n: 0, a: 0, h: 0, anzahl: 0};
    const l = werte({id: z.id, text, type: {text: z.art}, team: {abbreviation: z.team}, period: {number: g.q}, clock: {value: (g.uhr || '0:0').split(':').reduce((m, s) => m * 60 + +s, 0)}}, g.id, g).filter(d => !gemeldet.has(d.id)); if (!l.length) return;
    l.forEach(d => { d.eil = d.wz = Date.now(); gemeldet.add(d.id); }); b.l.push(...l); melde(...l); sammle(); bald();
  }
  // Neue Punkte holen, sobald sich in einem Spiel etwas getan hat, und kurz danach noch einmal, weil die Statistik etwas nachlaeuft
  function punkte(lauf) {
    if (!lauf.length) return; const s = lauf.map(g => `${g.zug?.id}|${g.a.p}|${g.h.p}`).join(); if (s !== letzterZug) { letzterZug = s; folge = 3; } if (folge > 0 || Date.now() - punkteZ > 3e4) { if (Date.now() - punkteZ < 7000) return; folge--; punkteZ = Date.now(); ladeStat(); }
  }
  async function hole() { setTimeout(holeMeld, 1500); holeProg();  // nur laufende NFL-Spiele, ein beendetes noch genau einmal, falls es mit einem Touchdown endete
    if (document.hidden || !O.some(g => g.s === jetzt)) return; const w = woche(), luecke = Date.now() - planZeit; let l; try { l = await NF.lade(w); } catch { return; }
    if (w === 16 || w < 17 && l.every(g => g.st === 'post')) plan2 = await NF.lade(w + 1).catch(() => plan2); plan = l; planZeit = Date.now(); const lauf = laufend(); for (const g of lauf) if (buch[g.id]) buch[g.id].aus = false; sammle(); bald(); punkte(lauf); if (!LIVE.st) return; vorher();
    if (erst) { erst = false; await Promise.all(lauf.map(g => bericht(g, false))); return; }
    for (const g of l) if (g.st === 'in' || g.st === 'post' && buch[g.id] && !buch[g.id].aus && luecke < 9e4) eilmeldung(g);
    for (const g of l) { const b = buch[g.id]; if (g.st === 'pre' || g.st === 'post' && (!b || b.aus)) continue; if (g.st === 'post') { b.aus = true; if (luecke > 9e4) continue; } const c = b || (buch[g.id] = {l: [], n: 0, a: 0, h: 0, anzahl: 0}); if (g.a.p - c.a >= 3 || g.h.p - c.h >= 3 || g.a.p < c.a || g.h.p < c.h) await bericht(g, true); }
  }
  const beob = new ResizeObserver(() => { if (!buehne) masse(); }); beob.observe(platz); beob.observe(hauptbalken); addEventListener('resize', masse); addEventListener('bnfl-live', () => { bald(); hole(); }); document.addEventListener('visibilitychange', hole);
  baue(); masse(); hole(); const runde = async () => { await hole(); setTimeout(runde, laufend().length ? 5000 : 15000); }; setTimeout(runde, 5000); addEventListener('bnfl-punkte', bald); addEventListener('bnfl-logos', bald); requestAnimationFrame(takt);
  return {offenTeil, td: d => schlange.unshift({d, z: 0}), werte, ausZug, lies, passt, ton, led: {H, text, breit, pixel, flaeche, leer, maske: lochmaske, GOLD, WEISS, ROT, GRUEN, GRAU}, get tds() { return tds; }, get schau() { return schau?.d; }};
};
