'use strict';
// Draft Room: der echte Draft der Liga und Mock Drafts (#draftraum, ein Raum: #draftraum-ID).
// Ein Raum besteht aus einem Eintrag in der Liste (drafts/ID) und dem Draft selbst (draft/ID). IDs: E2027 = echter Draft, M… = gemeinsamer Mock Draft, L… = Solo-Mock, nur in diesem Browser.
// drafts/ID = {v: Leitung, art, n: Name, x: kurzer Text, j: Saison, z: angelegt, st, s: {TEAM: Zeit}}   s sind die Coaches, die dabei sind. Im Mock waehlt fuer alle anderen Teams der Computer
// draft/ID  = {v, art, j, e: Einstellungen als Text, r: Zeit je Pick in ms (0 = ohne), st: warte|laeuft|pause|ende, o: {p1: {t: Team, f: naechster Pick, r: Runde, c: Spalte}}, b: {n: aktueller Pick, z: Beginn, r: Zeit, v},
//   p: {p1: {s: Spieler, t, v: eingetragen von, z, a: automatisch}}, w: {Spieler: Pick oder k}, k: {Spieler: {t, r: RKS}}, kw: gewuenschte Keeper, q: Queue, au: Autodraft, da: zuletzt gesehen, c: Chat}
// Jeder Pick wird mit Spieler-Sperre und Uhr in einem Zug geschrieben. Die Datenbank nimmt je Pick nur den ersten an und jeden Spieler nur einmal, deshalb kann nichts doppelt vergeben werden.
// Ein eigener Server ist nicht noetig: Laeuft die Zeit ab oder ist der Computer dran, traegt einer der anwesenden Browser den Pick ein.
window.DRAFTRAUM = ({S, T, SL, X, TC, esc, logo, farbe, posi, nt, sp, spielerBild, nameIn, url, jetzt, zeige}) => {
  const C = window.Cloud, NZ = window.NETZ, rt = NZ && window.CLOUD?.db?.replace(/\/$/, ''), POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], FLEX = ['RB', 'WR', 'TE'], PLATZ = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'];
  const HOECHST = {QB: 2, RB: 7, WR: 7, TE: 2, K: 1, DEF: 1, DL: 2}, KEEPMAX = {QB: 1, RB: 3, WR: 3, TE: 1}, ZEITEN = [[30, '30 Sekunden'], [60, '1 Minute'], [90, '90 Sekunden'], [120, '2 Minuten'], [300, '5 Minuten'], [0, 'Ohne Zeitlimit']], JETZT = {'.sv': 'timestamp'}, TAG = 864e5, KEY = 'bnfl-draft', MERK = 'bnfl-draft-da';
  const $ = s => document.querySelector(s), ich = () => C.wer?.team || '', J = X.vorschau || jetzt + 1, name = t => esc(nameIn(t, jetzt)), teams = () => Object.keys(T).filter(t => T[t].aktiv), uhr = () => Date.now() + (NZ?.versatz || 0), breit = matchMedia('(min-width:1080px)');
  const hier = () => /^#draftraum(-|$)/.test(location.hash), lokal = id => id[0] === 'L' || !rt, commish = () => C.wer?.rolle === 'admin' || !FAN.nur && !!ich() && FAN.commish();
  const packe = o => btoa(JSON.stringify(o)).split('').reverse().join(''), oeffne = t => { try { return JSON.parse(atob(t.split('').reverse().join(''))); } catch { return []; } };

  // ---------- Speicher: derselbe Aufbau im Browser und in der Datenbank
  const lege = (o, p, d) => { const t = p.split('/').filter(Boolean); if (!t.length) return d || {}; let x = o; for (const k of t.slice(0, -1)) x = x[k] && typeof x[k] === 'object' ? x[k] : x[k] = {}; if (d == null) delete x[t.at(-1)]; else x[t.at(-1)] = d; return o; };
  const lies = () => { try { return {drafts: {}, draft: {}, ...JSON.parse(localStorage.getItem(KEY))}; } catch { return {drafts: {}, draft: {}}; } };
  const sv = x => x && typeof x === 'object' ? x['.sv'] ? Date.now() : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sv(v)])) : x;
  let L = {}, zu = '', listeDa = !rt, D = null, raum = '', rohr = null, listenRohr = null, folge = [], folgeVon = null;  // zu: warum die gemeinsame Liste nicht erreichbar ist
  const LOK = o => { const d = lies(); for (const p in o) { const m = /^draft\/([^/]+)\/p\/(\w+)$/.exec(p); if (m && o[p] && (d.draft[m[1]]?.p?.[m[2]] || d.draft[m[1]]?.b?.n !== m[2])) throw Object.assign(Error('Dieser Pick ist schon vergeben.'), {art: 401}); } for (const p in o) lege(d, p, sv(o[p])); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw Error('Der Speicher dieses Browsers ist voll oder gesperrt.'); } ausBrowser(); };
  async function schreib(id, o) {
    if (lokal(id)) return LOK(o); if (!ich()) throw Error('Melde dich zuerst als Coach an.'); const a = new AbortController(), t = setTimeout(() => a.abort(), 12000); let r;
    try { r = await fetch(`${rt}/.json?auth=${encodeURIComponent(await C.marke())}`, {method: 'PATCH', body: JSON.stringify(o), signal: a.signal}); } catch { throw Error('Keine Verbindung. Ist die App noch in einem anderen Fenster offen, schließe es und versuche es noch einmal.'); } finally { clearTimeout(t); }
    if (!r.ok) throw Object.assign(Error(r.status === 401 || r.status === 403 ? 'Das hat die Datenbank nicht angenommen.' : 'Das hat nicht geklappt. Versuche es noch einmal.'), {art: r.status});
  }
  const ausBrowser = () => { const d = lies(); if (!rt) L = d.drafts; if (raum && lokal(raum)) { D = d.draft[raum] || null; neu(); } else if (hier() && !raum) male(); };
  addEventListener('storage', e => { if (e.key?.endsWith(KEY)) ausBrowser(); });
  // Stehende Verbindung zu einem Zweig der Datenbank. Die Datenbank meldet sich alle 30 Sekunden, bleibt das aus, wird neu verbunden
  function horch(pfad, gib, bleib = () => false) {  // bleib: auch im Hintergrund verbunden bleiben. Sonst gibt ein Tab im Hintergrund die Verbindung frei, der Server laesst je Browser nur sechs zu
    let q, o = {}, letzt = 0, ende = false, war = false, ruht = 0; const auf = () => {
      q?.close(); letzt = Date.now(); q = new EventSource(`${rt}/${pfad}.json`); const nimm = teil => e => { letzt = Date.now(); war = true; const {path: p, data: d} = JSON.parse(e.data); if (teil) for (const k in d) o = lege(o, `${p}/${k}`, d[k]); else o = lege(o, p, d); gib(o); };
      q.addEventListener('put', nimm(false)); q.addEventListener('patch', nimm(true)); q.addEventListener('keep-alive', () => { letzt = Date.now(); }); q.addEventListener('cancel', () => gib(null)); q.onerror = () => { if (q.readyState === 2 && !war) { letzt = Date.now() + 20000; gib(null); } };
    };
    const t = setInterval(() => { if (document.hidden && war && !bleib() && ++ruht > 1) q.close(); else if (!document.hidden && (q.readyState === 2 && Date.now() - letzt > 8000 || Date.now() - letzt > 75000)) auf(); }, 4000), wach = () => { if (document.hidden) { ruht = 0; return; } if (q.readyState === 2 || Date.now() - letzt > 35000) auf(); }; document.addEventListener('visibilitychange', wach); addEventListener('online', auf); auf();
    return {get an() { return q.readyState === 1; }, zu: () => { ende = true; clearInterval(t); document.removeEventListener('visibilitychange', wach); removeEventListener('online', auf); q.close(); }};
  }
  // Im Raum reicht es, alle paar Sekunden nachzusehen, wer beigetreten ist. Das spart je Tab eine stehende Verbindung
  let plHolt = false, plZeit = 0; async function plaetze() {
    if (!rt || !raum || lokal(raum) || listenRohr || plHolt) return; const r = raum; plHolt = true; plZeit = Date.now(); const a = new AbortController(), t = setTimeout(() => a.abort(), 9000);
    try { const a1 = await fetch(`${rt}/drafts/${r}.json`, {cache: 'no-store', signal: a.signal}); if (!a1.ok) throw a1.status; const o = await a1.json(); if (r === raum && !listenRohr) { const alt = JSON.stringify(L[r]?.s || {}); L = {...L, [r]: o || {}}; const erst = !listeDa; listeDa = true; if (erst || alt !== JSON.stringify(o?.s || {})) neu(); } } catch {} finally { clearTimeout(t); plHolt = false; }
  }
  setInterval(() => { if (D && Date.now() - plZeit > (D.st === 'warte' ? 4000 : D.st === 'ende' ? 60000 : 12000) && !(document.hidden && D.st !== 'laeuft')) plaetze(); }, 1000);
  function listeAuf(im) { if (!rt) { L = lies().drafts; return; } if (im) { listenRohr?.zu(); listenRohr = null; } else listenRohr ??= horch('drafts', o => { listeDa = true; zu = o ? '' : 'zu'; L = o || {}; male(); }); NZ.kann() && NZ.uhr(); }
  function raumAuf(id) {
    if (raum === id) return; rohr?.zu(); rohr = null; raum = id; D = null; folgeVon = null; gemeldet = ''; qLokal = null; if (!id) return;
    if (lokal(id)) { D = lies().draft[id] || null; if (D?.st === 'laeuft' && D.b && id[0] === 'L') LOK({[`draft/${id}/b/z`]: JETZT}); } else rohr = horch(`draft/${id}`, o => { if (raum !== id) return; D = o && o.v ? o : o ? false : null; if (!o) zu = 'zu'; neu(); }, () => D?.st === 'laeuft');
  }

  // ---------- Spieler: ADP der naechsten Saison von Sleeper (Liga mit 1 QB und IDP), dazu der Wert aus dem BNFL-Ranking
  let POOL = null, JE = new Map(), laedtPool = null, poolFehler = '';
  async function adp() {
    const K = 'bnfl-draft-adp'; let alt = null; try { alt = JSON.parse(localStorage.getItem(K)); } catch {} if (alt?.j === J && Date.now() - alt.z < TAG / 2) return alt.l;
    try { const l = (await fetch(`https://api.sleeper.com/projections/nfl/${J}?season_type=regular&${POS.map(p => 'position[]=' + p).join('&')}`).then(r => { if (!r.ok) throw r.status; return r.json(); })).map(x => { const p = x.player || {}, a = x.stats?.adp_idp_1qb ?? 999; return [x.player_id, `${p.first_name || ''} ${p.last_name || ''}`.trim(), [...(p.fantasy_positions || []), p.position].find(q => POS.includes(q)), p.team || '', a]; }).filter(x => x[4] < 900 && x[2]);
      if (l.length > 100) { try { localStorage.setItem(K, JSON.stringify({j: J, z: Date.now(), l})); } catch {} return l; } } catch {} return alt?.l || [];
  }
  const ladePool = () => laedtPool ??= Promise.all([adp(), Promise.resolve(TC.lade()).catch(() => {})]).then(([a]) => {
    const M = TC.M, m = new Map(); for (const [id, n, p, v, x] of a) m.set(id, {id, n, p, v, adp: x, W: 0, kr: 9999}); let d = 0;
    for (const e of M?.rang || []) { const x = e.x || {}, y = m.get(e.id) || {id: e.id, n: x.n, p: e.p, v: e.v || x.v || '', adp: 0}; Object.assign(y, {W: x.W || 0, kr: e.nr, inj: x.inj || ''}); if (!y.adp) { y.adp = y.p === 'DEF' ? 185 + 7 * d++ : 330 + y.kr / 2; y.ohne = true; } m.set(e.id, y); }
    if (m.size < 150) throw 0; for (const y of m.values()) SL.spieler[y.id] ??= [y.n, y.p, y.v]; POOL = [...m.values()].sort((x, y) => x.adp - y.adp); JE = m; poolFehler = ''; neu(); male();
  }).catch(() => { poolFehler = 'Die Spielerliste ist gerade nicht erreichbar. Es wird gleich noch einmal versucht.'; male(); setTimeout(() => { laedtPool = null; if (hier()) ladePool(); }, 15000); });
  const sp1 = id => JE.get(id) || (x => ({id, n: x[0], p: x[1], v: x[2], adp: 999, W: 0, kr: 9999}))(sp(id)), kurzN = x => { if (x.p === 'DEF') return x.n; const w = x.n.replace(/ (Jr\.|Sr\.|I{2,3}|IV)$/, '').split(' '); return w.length < 2 ? x.n : `${w[0][0]}. ${w.slice(1).join(' ')}`; };

  // ---------- Keeper und Reihenfolge
  const kaderAlt = t => (SL.kader?.[t] || []).flat(), nachWert = l => l.map(sp1).sort((a, b) => a.kr - b.kr || a.adp - b.adp);
  function schaetze(t, rks = true) {  // ohne gemeldete Keeper: die drei wertvollsten Spieler, wie in der Empfehlung im Trade-Center hoechstens 1 QB und 1 TE
    const n = {...KEEPMAX}, k = []; for (const x of nachWert(kaderAlt(t))) if (k.length < 3 && n[x.p] > 0) { n[x.p]--; k.push(x.id); }
    return {k, r: rks && nachWert((X.rksListe?.() || []).filter(x => x.ok && x.t === t && x.pick.r && !k.includes(x.id)).map(x => x.id)).find(x => x.kr <= 100)?.id || null};
  }
  // Echter Draft: Die Reihenfolge kommt aus der Saison, sobald sie feststeht. Erst wenn die Leitung sie von Hand aendert, gilt deren Fassung
  const plan = d => { const e = JSON.parse(d.e); if (e.auto && d.st === 'warte') { const P = X.draftPlan(d.j); if (P.fest) e.l = P.l; } return e; };
  function aufbau(d) {  // Reihenfolge aller Picks und die Keeper, erst beim Start festgelegt
    const e = plan(d), l = e.l, o = [], k = {}; if (e.form === 'frei') { for (let r = 1; r <= e.runden; r++) for (let i = 0; i < l.length; i++) { const c = e.schlange && r % 2 === 0 ? l.length - 1 - i : i; o.push({t: l[c], r, c, i: i + 1}); } }
    else {
      const P = X.draftPlan(d.j), ke = {}, rk = {}, weg = {}; if (d.art === 'echt' && !P.k) throw Error('Die Keeper stehen noch nicht fest. Der Draft kann erst nach dem Keeperday starten.');
      for (const t of l) { if (P.k) { ke[t] = P.ke[t] || []; rk[t] = P.rk[t]; continue; } const w = d.kw?.[t] && oeffne(d.kw[t]), s = schaetze(t, !w); ke[t] = (w?.k || s.k).slice(0, 3); rk[t] = w ? w.r : s.r; }
      if (P.k) Object.assign(weg, P.weg); else for (const t of l) { const p = rk[t] && X.rksListe().find(x => x.id === rk[t] && x.t === t)?.pick; if (p?.r) weg[p.r + [...p.l].sort((a, b) => l.indexOf(b) - l.indexOf(a))[0]] = rk[t]; }
      for (const t of l) { ke[t].forEach(id => { k[id] = {t}; }); if (rk[t]) k[rk[t]] = {t, r: 1}; }
      // Pre-Draft: Wer weniger als 3 Keeper hat, fuellt die freien Plaetze vor Runde 1 in der Reihenfolge des Drafts
      for (let i = 1; i <= 3; i++) l.forEach((t, c) => { if ((ke[t] || []).length < i) o.push({t, r: -i, c, i: c + 1}); });
      for (let r = 1; r <= e.runden; r++) l.forEach((t, c) => { if (!weg[r + t]) o.push({t: P.besitz[r + t] || t, r, c, i: c + 1}); });
    }
    return {o: Object.fromEntries(o.map((x, i) => ['p' + (i + 1), {...x, f: i + 1 < o.length ? 'p' + (i + 2) : 'ende'}])), k, w: Object.fromEntries(Object.keys(k).map(id => [id, 'k']))};
  }
  const bauFolge = () => { if (!D?.o) return folge = []; if (folgeVon === D.o) return folge; folgeVon = D.o; return folge = Object.entries(D.o).map(([k, x]) => ({...x, k, nr: +k.slice(1)})).sort((a, b) => a.nr - b.nr); };
  const pickName = x => x.r < 0 ? `Pre-Draft ${x.i}` : `${x.r}.${String(x.i).padStart(2, '0')}`, sitz = t => !!L[raum]?.s?.[t] || lokal(raum) && raum[0] === 'L' && t === D?.v, mein = () => raum[0] === 'L' ? D?.v || '' : ich(), chef = () => !!D && !!mein() && (mein() === D.v || D.art === 'echt' && commish()), dabei = () => !!D && !!mein() && (D.art === 'echt' || sitz(mein()));
  const akt = () => D?.o && D.b && D.b.n !== 'ende' ? {...D.o[D.b.n], k: D.b.n, nr: +D.b.n.slice(1)} : null, dran = () => { const a = akt(); return !!a && D.st === 'laeuft' && a.t === mein() && dabei(); };
  function kader(t) { const l = []; for (const [id, x] of Object.entries(D?.k || {})) if (x.t === t) l.push({id, k: x.r ? 'RKS' : 'K'}); for (const x of folge) { const p = D.p?.[x.k]; if (p?.t === t) l.push({id: p.s, pick: pickName(x), a: p.a}); } return l; }

  // ---------- Automatische Wahl: erst die Queue, sonst der beste Spieler nach ADP, der in den Kader passt. Die Aufstellung muss am Ende voll sein
  function waehleAuto(t, zufall) {
    const frei = id => !D.w?.[id]; if (!zufall) { const q = (t === mein() ? queue() : D.q?.[t] ? oeffne(D.q[t]) : []).find(frei); if (q) return q; } if (!POOL) return null;
    const l = kader(t).map(x => sp1(x.id).p), n = p => l.filter(x => x === p).length, rest = folge.filter(x => x.t === t && !D.p?.[x.k]).length, soll = {QB: 1, RB: 2, WR: 2, TE: 1, K: 1, DEF: 1, DL: 1}, fehlt = POS.flatMap(p => Array(Math.max(0, soll[p] - n(p))).fill(p)), flex = FLEX.reduce((s, p) => s + Math.max(0, n(p) - soll[p]), 0) ? 0 : 1, eng = rest <= fehlt.length, knapp = rest <= fehlt.length + flex;
    let best = null, w = 1e9, z = 0; for (const x of POOL) {
      if (!frei(x.id) || n(x.p) >= HOECHST[x.p] || eng && !fehlt.includes(x.p) || knapp && !eng && !fehlt.includes(x.p) && !FLEX.includes(x.p)) continue; if (/^(K|DEF)$/.test(x.p) && rest > fehlt.length + 2 && rest > 3) continue; if (++z > 60) break;
      const v = x.adp * (/^(QB|TE)$/.test(x.p) && n(x.p) ? 1.7 : n(x.p) < soll[x.p] ? .88 : 1) * (zufall ? .86 + Math.random() * .3 : 1); if (v < w) { w = v; best = x.id; } }
    return best || POOL.find(x => frei(x.id))?.id || null;
  }
  let versucht = {}, sperre = false;
  async function pick(id, auto) {
    const a = akt(), r = raum; if (!a || D.w?.[id]) return; const b = `draft/${r}/`, o = {[`${b}p/${a.k}`]: {s: id, t: a.t, v: mein(), z: JETZT, ...(auto ? {a: 1} : {})}, [`${b}w/${id}`]: a.k, [`${b}b`]: {n: a.f, z: JETZT, r: D.r, v: mein()}}; if (a.f === 'ende') { o[b + 'st'] = 'ende'; o[`drafts/${r}/st`] = 'ende'; }
    await schreib(r, o);
  }
  // Laeuft in jedem offenen Raum: Der erste Anwesende traegt faellige Picks ein, die anderen springen nach ein paar Sekunden ein
  function treibe() {
    const a = akt(); if (!a || D.st !== 'laeuft' || sperre || !POOL || !mein() || !D.b.z) return; const solo = raum[0] === 'L', bot = D.art !== 'echt' && !sitz(a.t), auto = !!D.au?.[a.t]; if (!solo && !listeDa) return; if (!solo && NZ && !NZ.uhrDa()) { NZ.uhr(); return; }
    const um = bot || auto ? D.b.z + (solo ? 380 : 1200) : D.b.r ? D.b.z + D.b.r + 400 : Infinity; let platz = 0;
    if (!solo && !(a.t === mein() && !bot)) { const l = Object.entries(D.da || {}).filter(x => uhr() - x[1] < 50000).map(x => x[0]).sort((p, q) => (q === D.v) - (p === D.v) || p.localeCompare(q)); platz = l.indexOf(mein()); if (platz < 0) platz = l.length + 1; }
    if (uhr() < um + platz * 2500 || Date.now() - (versucht[a.k] || 0) < 3000) return; versucht[a.k] = Date.now(); const id = waehleAuto(a.t, bot); if (!id) return; sperre = true; pick(id, true).catch(() => {}).finally(() => { sperre = false; });
  }
  let herz = 0; function lebe() { if (!D || !raum || lokal(raum) || !dabei() || D.st === 'ende' || document.hidden && D.st === 'warte' || Date.now() - herz < 20000) return; herz = Date.now(); schreib(raum, {[`draft/${raum}/da/${mein()}`]: JETZT}).catch(() => {}); }

  // ---------- Queue und Chat
  let qLokal = null; const queue = () => qLokal ??= D?.q?.[mein()] ? oeffne(D.q[mein()]) : [];
  const setzeQ = l => { qLokal = l; schreib(raum, {[`draft/${raum}/q/${mein()}`]: packe(l)}).catch(fehler); male(); };

  // ---------- Anlegen, starten, leiten
  const V = {tab: 'spieler', pos: '', such: '', sort: 'adp', team: '', mehr: 60, frage: '', neu: false, auf: false, fm: {wer: 'solo', form: 'bnfl', sek: 60, reihe: 'echt', runden: 15, schlange: 'nein', team: ''}};
  const melde = t => window.FAN?.hinweis ? FAN.hinweis(t, 5000) : hinweis(t), hinweis = t => { let e = $('#drh'); if (!e) { e = document.createElement('div'); e.id = 'drh'; e.setAttribute('role', 'status'); document.body.append(e); } e.innerHTML = t; e.classList.add('an'); clearTimeout(hinweis.t); hinweis.t = setTimeout(() => e.classList.remove('an'), 5000); }, fehler = e => melde(`<b>${esc(e?.message || 'Das hat nicht geklappt.')}</b>`);
  const mischen = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }, reihe = () => X.draftPlan(J).l;
  const kurzText = (e, r) => [e.form === 'frei' ? `Ohne Keeper, ${e.runden} Runden${e.schlange ? ', Snake' : ''}` : 'Mit Keepern, 15 Runden', r ? ZEITEN.find(x => x[0] * 1000 === r)?.[1] || `${r / 1000} Sekunden` : 'Ohne Zeitlimit'].join(', ');
  async function anlegen(art) {
    const f = V.fm, solo = art === 'mock' && f.wer === 'solo', v = solo ? f.team || ich() : ich(); if (!v) throw Error(solo ? 'Wähle zuerst dein Team.' : 'Melde dich zuerst als Coach an.'); if (art === 'echt' && !commish()) throw Error('Den echten Draft legt ein Commissioner an.');
    const e = art === 'echt' ? {form: 'bnfl', runden: 15, auto: true, l: reihe()} : {form: f.form, runden: f.form === 'bnfl' ? 15 : +f.runden, schlange: f.form === 'frei' && f.schlange === 'ja', l: f.reihe === 'echt' ? reihe() : mischen(teams())}, r = art === 'echt' ? 0 : +f.sek * 1000, id = art === 'echt' ? 'E' + J : (solo ? 'L' : 'M') + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
    const alt = {}; for (const [k, x] of Object.entries(solo ? lies().drafts : L)) if (x?.v === v && x.art === 'mock' && !offenBis(x)) { alt[`draft/${k}`] = null; alt[`drafts/${k}`] = null; }  // eigene Mock Drafts nach zwei Wochen aufraeumen
    await schreib(id, {...alt, [`draft/${id}`]: {v, art, j: J, e: JSON.stringify(e), r, st: 'warte'}, [`drafts/${id}`]: {v, art, n: art === 'echt' ? `Draft ${J}` : `Mock Draft von ${nameIn(v, jetzt)}`, x: kurzText(e, r), j: J, z: JETZT, st: 'warte', s: {[v]: JETZT}}}); V.neu = false; V.tab = 'spieler'; location.hash = `#draftraum-${id}`;
  }
  async function start() { if (!POOL) throw Error('Die Spielerliste lädt noch. Versuche es in ein paar Sekunden noch einmal.'); const a = aufbau(D), b = `draft/${raum}/`, n = D.r; if (new Set(Object.values(a.o).map(x => x.t)).size < 2) throw Error('Die Reihenfolge steht noch nicht fest.'); const e = plan(D), echt = D.art === 'echt'; if (echt && !confirm(`Den Draft ${D.j} jetzt für alle starten? ${X.draftPlan(D.j).fest || !e.auto ? 'Danach lässt sich die Reihenfolge nicht mehr ändern.' : 'Achtung: Die Reihenfolge steht noch nicht fest, die Teams sind nur nach Alphabet sortiert.'}`)) return;
    await schreib(raum, {...(echt ? {[b + 'e']: JSON.stringify({...e, auto: false})} : {}), [b + 'o']: a.o, ...(Object.keys(a.k).length ? {[b + 'k']: a.k, [b + 'w']: a.w} : {}), [b + 'b']: {n: 'p1', z: JETZT, r: n, v: mein()}, [b + 'st']: 'laeuft', [`drafts/${raum}/st`]: 'laeuft'}); V.tab = 'spieler'; }
  const LEITE = {
    start, pause: () => schreib(raum, {[`draft/${raum}/st`]: 'pause', [`draft/${raum}/b`]: {n: D.b.n, z: 0, r: D.b.r ? Math.max(5000, D.b.z + D.b.r - uhr()) : 0, v: mein()}, [`drafts/${raum}/st`]: 'pause'}),
    weiter: () => schreib(raum, {[`draft/${raum}/st`]: 'laeuft', [`draft/${raum}/b`]: {n: D.b.n, z: JETZT, r: D.b.r, v: mein()}, [`drafts/${raum}/st`]: 'laeuft'}),
    // Echter Draft: genau der letzte Pick, danach Pause. Mock: zurueck bis zum letzten Pick eines Coaches, sonst waehlte der Computer sofort wieder
    zurueck: () => { const da = folge.filter(x => D.p?.[x.k]), echt = D.art === 'echt'; let i = da.length - 1; if (!echt) while (i >= 0 && (!sitz(da[i].t) || D.au?.[da[i].t])) i--; if (i < 0) throw Error('Es gibt noch keinen Pick, der sich zurücknehmen lässt.'); const o = {}; for (const x of da.slice(i)) { o[`draft/${raum}/p/${x.k}`] = null; o[`draft/${raum}/w/${D.p[x.k].s}`] = null; } versucht = {}; const st = echt ? 'pause' : 'laeuft';
      return schreib(raum, {...o, [`draft/${raum}/b`]: {n: da[i].k, z: echt ? 0 : JETZT, r: D.r, v: mein()}, [`draft/${raum}/st`]: st, [`drafts/${raum}/st`]: st}); },
    weg: async () => { if (!confirm(`${D.art === 'echt' ? 'Den echten Draft mit allen Picks' : 'Diesen Mock Draft'} endgültig löschen? Das lässt sich nicht rückgängig machen.`)) return; const r = raum; await schreib(r, {[`draft/${r}`]: null, [`drafts/${r}`]: null}); location.hash = '#draftraum'; },
    auto: () => { const a = akt(); return schreib(raum, {[`draft/${raum}/au/${a.t}`]: D.au?.[a.t] ? null : true}); },
    kader: () => { const z = {}; for (const t of JSON.parse(D.e).l) z[t] = kader(t).map(x => x.id); if (!confirm(`Die Kader aller Teams durch das Ergebnis des Drafts ${D.j} ersetzen?`)) return; MARKT.draftKader(z); melde('<b>Die Kader sind übernommen.</b>'); }};
  // Commissioner eines echten Drafts tragen sich als Leitung ein, bevor sie etwas aendern
  const leite = async was => { if (!chef()) return; if (D.v !== mein()) await schreib(raum, {[`draft/${raum}/v`]: mein(), [`drafts/${raum}/v`]: mein()}); await LEITE[was](); };

  // ---------- Anzeige: Liste der Drafts
  const ST = {warte: 'Wartet auf den Start', laeuft: 'Läuft', pause: 'Pause', ende: 'Beendet'}, wann = z => new Date(z).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}) + ' Uhr';
  const karte = ([id, x]) => { const s = Object.keys(x.s || {}), da = s.includes(ich()); return `<li style="${farbe(x.v)}"><a href="#draftraum-${esc(id)}"><span class="drl">${logo(x.v, 120)}</span><span class="drt"><b>${esc(x.n)}</b><small>${esc(x.x)}</small>${id[0] === 'L' ? '' : `<span class="drd">${s.slice(0, 8).map(t => T[t] ? logo(t, 40) : '').join('')}<small>${s.length} ${s.length === 1 ? 'Coach' : 'Coaches'}</small></span>`}</span><em class="st-${esc(x.st)}">${ST[x.st] || ''}</em><span class="knopf${x.st === 'ende' ? '' : ' voll'}">${x.st === 'ende' ? 'Ansehen' : da || id[0] === 'L' ? 'Weiter' : x.st === 'warte' ? 'Beitreten' : 'Zuschauen'}</span></a></li>`; };
  const wahlF = (k, n, l) => `<label>${n}<select data-drf="${k}">${l.map(([w, t]) => `<option value="${esc(w)}" ${String(V.fm[k]) === String(w) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  function form() {
    const f = V.fm, solo = f.wer === 'solo', gem = !rt ? C.probe : !zu; return `<form class="drfo" data-drform><h3>Neuer Mock Draft</h3>${FAN.nur ? '' : `<div class="wahl"><button type="button" data-drw="solo" aria-pressed="${solo}">Solo gegen den Computer</button><button type="button" data-drw="alle" aria-pressed="${!solo}" ${gem ? '' : 'disabled'}>Mit anderen Coaches</button></div>`}
    <div class="drfg">${solo && !ich() ? wahlF('team', 'Dein Team', [['', 'Bitte wählen'], ...teams().sort().map(t => [t, nameIn(t, jetzt)])]) : ''}${wahlF('form', 'Ablauf', [['bnfl', 'Wie der echte Draft, mit Keepern'], ['frei', 'Alle Spieler frei, ohne Keeper']])}${wahlF('sek', 'Zeit je Pick', ZEITEN)}${wahlF('reihe', 'Reihenfolge', [['echt', `Wie im Draft ${J}`], ['zufall', 'Zufällig']])}${f.form === 'frei' ? wahlF('runden', 'Runden', [10, 12, 15, 18].map(x => [x, x])) + wahlF('schlange', 'Richtung', [['nein', 'Jede Runde gleich'], ['ja', 'Snake']]) : ''}</div>
    <p class="leise">${solo ? 'Der Mock Draft startet sofort und bleibt nur auf diesem Gerät. Alle anderen Teams übernimmt der Computer.' : 'Du leitest den Mock Draft. Andere Coaches können beitreten, auch noch während er läuft. Für Teams ohne Coach wählt der Computer.'}</p><button class="knopf voll">${solo ? 'Solo-Mock starten' : 'Raum öffnen'}</button></form>`;
  }
  const offenBis = x => Date.now() - x.z < 14 * TAG, sortL = l => l.sort((a, b) => (a[1].st === 'ende') - (b[1].st === 'ende') || b[1].z - a[1].z);
  function lobby() {
    const e = L['E' + J], P = X.draftPlan(J), gem = sortL(Object.entries(L).filter(([id, x]) => id[0] === 'M' && x?.v && offenBis(x))), solo = sortL(Object.entries(lies().drafts).filter(([id]) => id[0] === 'L')), ein = !C.wer && rt;
    return `<section class="band b"><h1>Draft Room</h1><p>${FAN.nur ? 'Übe den Draft in Mock Drafts gegen den Computer.' : 'Hier läuft unser Draft, und hier kannst du ihn in Mock Drafts üben.'}</p></section>
    <section class="band drh0"><div class="kopf"><h2>Draft ${J}</h2>${e ? `<em class="drst st-${esc(e.st)}">${ST[e.st]}</em>` : ''}</div><p>${P.draft ? `Termin: ${wann(P.draft)}. ` : 'Der Termin steht noch nicht fest. '}${P.fest ? 'Die Reihenfolge steht fest.' : 'Die Reihenfolge steht nach dem Brezel Bowl fest.'} ${P.k ? 'Die Keeper sind eingetragen.' : 'Die Keeper kommen nach dem Keeperday dazu.'}</p>
      <p class="wahl">${e ? `<a class="knopf voll" href="#draftraum-E${J}">Zum Draft Room ${J}</a>` : commish() && !FAN.nur ? `<button type="button" class="knopf voll" data-dra="echt" ${zu ? 'disabled' : ''}>Draft ${J} anlegen</button>` : FAN.nur ? '' : '<span class="leise">Der Commissioner öffnet den Raum rechtzeitig vor dem Draft.</span>'}<a class="knopf" href="${url('draft', J)}">Draftboard</a></p></section>
    <section class="band"><div class="kopf"><h2>Mock Drafts</h2><button type="button" class="knopf voll" data-dra="neu" aria-expanded="${V.neu}">${V.neu ? 'Abbrechen' : 'Mock Draft starten'}</button></div>${V.neu ? form() : ''}
      ${FAN.nur ? '' : zu ? '<p class="leise">Gemeinsame Mock Drafts sind noch nicht freigeschaltet. Der Commissioner muss dafür einmal die Regeln der Datenbank aktualisieren. Solo-Mocks gehen schon.</p>' : ein ? '<p class="leise">Zum Mitmachen brauchst du den <a href="#anmelden">Coach-Login</a>. Solo-Mocks gehen auch ohne.</p>' : ''}
      ${gem.length ? `<h3>Gemeinsame Mock Drafts</h3><ul class="drli">${gem.map(karte).join('')}</ul>` : !zu && !FAN.nur ? '<p class="leise">Gerade ist kein gemeinsamer Mock Draft offen.</p>' : ''}${solo.length ? `<h3>Deine Solo-Mocks</h3><ul class="drli">${solo.map(karte).join('')}</ul>` : ''}</section>`;
  }

  // ---------- Anzeige: Raum
  const geaendert = () => JSON.parse(D.e).l, da = t => uhr() - (D.da?.[t] || 0) < 50000;
  const zeitWahl = () => `<label>Zeit je Pick <select id="drzeit">${ZEITEN.map(([s, t]) => `<option value="${s}" ${s * 1000 === D.r ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  function wartezimmer() {
    const e = plan(D), m = mein(), c = chef(), echt = D.art === 'echt', P = X.draftPlan(D.j), w = D.kw?.[m] && oeffne(D.kw[m]), bnfl = e.form === 'bnfl', eig = bnfl && !P.k && !echt && m && sitz(m) && POOL ? w || schaetze(m) : null, r = eig && Object.fromEntries((X.rksListe?.() || []).filter(x => x.ok && x.t === m).map(x => [x.id, x]));
    return `<div class="drw"><p>${echt ? `Der Raum ist offen. ${P.draft ? `Geplanter Beginn: ${wann(P.draft)}. ` : ''}Der Commissioner startet den Draft.` : c ? 'Lade andere Coaches ein und starte, wenn alle da sind.' : `${name(D.v)} startet den Mock Draft.`} ${esc(kurzText(e, D.r))}.</p>
    <p class="wahl">${c ? `<button type="button" class="knopf voll" data-drl="start" ${POOL ? '' : 'disabled'}>${POOL ? 'Draft starten' : 'Spieler werden geladen …'}</button>` : ''}${!echt && m ? c ? '' : `<button type="button" class="knopf${sitz(m) ? '' : ' voll'}" data-dra="${sitz(m) ? 'raus' : 'rein'}">${sitz(m) ? 'Wieder aussteigen' : 'Beitreten'}</button>` : ''}${raum[0] === 'L' ? '' : '<button type="button" class="knopf" data-dra="link">Link teilen</button>'}${m ? '' : '<a class="knopf voll" href="#anmelden">Coach-Login</a>'}</p>
    ${c ? `<p class="wahl">${zeitWahl()}</p>` : ''}<h3>Reihenfolge</h3>${echt && e.auto && !P.fest ? '<p class="leise">Noch alphabetisch. Nach dem Brezel Bowl steht hier automatisch die echte Reihenfolge.</p>' : ''}<ol class="drr">${e.l.map((t, i) => `<li class="${echt || sitz(t) ? 'da' : ''}${t === m ? ' ich' : ''}" style="${farbe(t)}"><em>${i + 1}</em>${logo(t, 80)}<b>${name(t)}</b><small>${echt ? da(t) ? 'Im Raum' : 'Noch nicht da' : sitz(t) ? da(t) || lokal(raum) ? 'Dabei' : 'Dabei, gerade nicht da' : 'Computer'}</small>${c ? `<span><button type="button" data-drm="${i},-1" aria-label="${name(t)} früher" ${i ? '' : 'disabled'}>↑</button><button type="button" data-drm="${i},1" aria-label="${name(t)} später" ${i < e.l.length - 1 ? '' : 'disabled'}>↓</button></span>` : ''}</li>`).join('')}</ol>
    ${eig ? `<h3>Deine Keeper in diesem Mock Draft</h3><p class="leise">Vorausgewählt sind deine drei wertvollsten Spieler. Das hat nichts mit deiner geheimen Abgabe zum Keeperday zu tun.</p><ul class="drkw">${nachWert(kaderAlt(m)).filter(x => KEEPMAX[x.p]).map(x => { const k = eig.k.includes(x.id), q = eig.r === x.id; return `<li class="${k || q ? 'an' : ''}">${spielerBild(x.id, x.p, m)}<b>${esc(kurzN(x))}</b>${posi(x.p)}<button type="button" data-drk="${esc(x.id)}" aria-pressed="${k}" ${!k && eig.k.length >= 3 ? 'disabled' : ''}>Keeper</button>${r[x.id] ? `<button type="button" data-drrk="${esc(x.id)}" aria-pressed="${q}">RKS</button>` : ''}</li>`; }).join('')}</ul>` : ''}</div>`;
  }
  const kachel = x => { const p = D.p?.[x.k], a = D.b?.n === x.k, s = p && sp1(p.s); return `<li class="${a ? 'jetzt' : p ? 'weg' : ''}${x.t === mein() ? ' ich' : ''}" style="${farbe(x.t)}" title="${pickName(x)}, ${name(x.t)}">${logo(x.t, 60)}<small>${pickName(x).replace('Pre-Draft ', 'P')}</small>${s ? `<b>${esc(kurzN(s).replace(/^.\. /, ''))}</b>` : ''}</li>`; };
  function kopf() {
    const a = akt(), m = mein(), e = D.st === 'ende' || D.b?.n === 'ende'; if (e) return `<div class="drk0 fertig"><span class="drl"><img src="img/liga3d/BNFL.webp" alt=""></span><div><small>${esc(D.art === 'echt' ? `Draft ${D.j}` : 'Mock Draft')}</small><b>Der Draft ist beendet</b><em>${folge.length} Picks</em></div></div>`;
    const bis = m && dabei() ? folge.filter(x => x.t === m && x.nr >= a.nr)[0] : null, n = bis ? bis.nr - a.nr : -1, zwischen = bis ? folge.filter(x => x.nr >= a.nr && x.nr < bis.nr).length : 0, letzt = D.p?.['p' + (a.nr - 1)], ls = letzt && sp1(letzt.s);
    return `<div class="drk0${dran() ? ' du' : ''}" style="${farbe(a.t)}"><span class="drl">${logo(a.t, 200)}</span><div><small>${a.r < 0 ? 'Pre-Draft' : `Runde ${a.r}`}, Pick ${a.i}</small><b>${dran() ? 'Du bist dran' : name(a.t)}</b><em>${D.st === 'pause' ? 'Der Draft ist angehalten' : n === 0 ? 'Triff deine Wahl' : bis ? `Du bist in ${zwischen} ${zwischen === 1 ? 'Pick' : 'Picks'} dran` : D.art !== 'echt' && !sitz(a.t) ? 'Der Computer wählt' : 'ist dran'}</em></div><strong id="dru" aria-live="off"></strong></div>
    ${ls ? `<p class="drz" style="${farbe(letzt.t)}">${logo(letzt.t, 60)}<span><b>${esc(ls.n)}</b> ${posi(ls.p)}${nt(ls.v)}</span><small>${letzt.a && (D.art === 'echt' || sitz(letzt.t)) ? 'Automatisch gewählt' : name(letzt.t)}</small></p>` : ''}`;
  }
  const streifen = () => { const a = akt(); if (!a) return ''; return folge.slice(Math.max(0, a.nr - 4), a.nr + 15).map(kachel).join(''); };
  function spieler() {
    if (!POOL) return `<li class="drleer">${poolFehler || 'Die Spieler werden geladen …'}</li>`; const s = V.such.trim().toLowerCase(), w = V.sort === 'wert', alle = w ? [...POOL].sort((a, b) => a.kr - b.kr) : POOL, rang = new Map(alle.filter(x => !V.pos || x.p === V.pos).map((x, i) => [x.id, i + 1])), l = alle.filter(x => !D.w?.[x.id] && (!V.pos || x.p === V.pos) && (!s || `${x.n} ${x.v}`.toLowerCase().includes(s))), q = queue(), a = akt(), ja = dran(), fuer = !ja && a && chef() && D.art === 'echt' && /laeuft|pause/.test(D.st) ? a.t : '';
    return l.slice(0, V.mehr).map(x => `<li><em class="drn">${rang.get(x.id)}</em>${spielerBild(x.id, x.p, '')}<div class="wn"><b data-psp="${esc(x.id)}" role="button" tabindex="0">${esc(kurzN(x))}${x.inj ? `<i class="st-v ${/^Q/.test(x.inj) ? 'q' : 'o'}">${/^Q/.test(x.inj) ? 'Q' : esc(x.inj.toUpperCase().slice(0, 3))}</i>` : ''}</b><small>${posi(x.p)}${x.p === 'DEF' ? '' : nt(x.v)}</small></div><span class="drz1"><b>${x.ohne ? '–' : Math.round(x.adp)}</b><small>ADP</small></span><span class="drz1"><b>${x.W ? Math.round(x.W) : '–'}</b><small>Wert</small></span>${dabei() && D.st !== 'ende' ? `<button type="button" class="drs" data-drq="${esc(x.id)}" aria-pressed="${q.includes(x.id)}" aria-label="${esc(x.n)} ${q.includes(x.id) ? 'aus der Queue nehmen' : 'in die Queue'}">${q.includes(x.id) ? '★' : '☆'}</button>` : ''}${ja || fuer ? `<button type="button" class="knopf voll drp" data-drpick="${esc(x.id)}">${V.frage === x.id ? fuer ? `Für ${name(fuer)}?` : 'Sicher?' : 'Draft'}</button>` : ''}</li>`).join('') + (l.length > V.mehr ? '<li class="drleer"><button type="button" class="knopf" data-dra="mehr">Mehr Spieler</button></li>' : '') || '<li class="drleer">Keine Spieler gefunden.</li>';
  }
  function qListe() {
    const q = queue().filter(id => !D.w?.[id]); if (!dabei()) return '<p class="leise">Eine Queue haben nur Coaches, die dabei sind.</p>'; const au = !!D.au?.[mein()];
    return `<div class="draut"><div><b>Autodraft</b><small>${au ? 'Ist an: Sobald du dran bist, wird sofort der erste Spieler aus deiner Queue gewählt.' : D.r ? 'Ist aus: Erst wenn deine Zeit abläuft, wird automatisch gewählt.' : 'Ist aus: Es wird gewartet, bis du wählst.'}</small></div><button type="button" class="knopf${au ? ' voll' : ''}" data-dra="auto" aria-pressed="${au}">${au ? 'An' : 'Aus'}</button></div>
    ${q.length ? `<ol class="drq">${q.map((id, i) => { const x = sp1(id); return `<li><em>${i + 1}</em>${spielerBild(id, x.p, '')}<div class="wn"><b>${esc(kurzN(x))}</b><small>${posi(x.p)}${x.p === 'DEF' ? '' : nt(x.v)}</small></div><button type="button" data-drqm="${i},-1" aria-label="Höher" ${i ? '' : 'disabled'}>↑</button><button type="button" data-drqm="${i},1" aria-label="Tiefer" ${i < q.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-drq="${esc(id)}" aria-label="Entfernen">×</button>${dran() ? `<button type="button" class="knopf voll drp" data-drpick="${esc(id)}">${V.frage === id ? 'Sicher?' : 'Draft'}</button>` : ''}</li>`; }).join('')}</ol>` : '<p class="leise">Deine Queue ist leer. Tippe bei einem Spieler auf den Stern, dann steht er hier. Ist die Queue leer, wird der beste passende Spieler nach ADP gewählt.</p>'}`;
  }
  function board() {
    const e = JSON.parse(D.e), l = e.l, m = mein(), kz = (id, c, t, r) => { const x = sp1(id); return `<div class="dz d${esc(x.p)}" style="grid-column:${c + 1};${farbe(t)}"><b>${esc(kurzN(x))}</b><span>${esc(x.p)}${x.p === 'DEF' ? '' : nt(x.v)}<i>${r ? 'RKS' : 'K'}</i></span></div>`; }, leer = c => `<div class="dz frei" style="grid-column:${c + 1}"></div>`;
    const zelle = (x, c) => { if (!x) return `<div class="dz frei weg" style="grid-column:${c + 1}"><span>RKS</span></div>`; const p = D.p?.[x.k], s = p && sp1(p.s), an = x.t !== l[x.c], unten = an ? `<small>${logo(x.t, 22)}${name(x.t)}</small>` : ''; return s ? `<div class="dz d${esc(s.p)}${x.t === m ? ' an' : ''}" style="grid-column:${x.c + 1};${farbe(x.t)}"><b>${esc(kurzN(s))}</b><span>${esc(s.p)}${s.p === 'DEF' ? '' : nt(s.v)}</span><em>${pickName(x).replace('Pre-Draft ', 'P')}</em>${unten}</div>` : `<div class="dz frei${an ? ' neu' : ''}${D.b?.n === x.k ? ' jetzt' : ''}" style="grid-column:${x.c + 1};${farbe(x.t)}"><em>${pickName(x).replace('Pre-Draft ', 'P')}</em>${unten}</div>`; };
    const ke = Object.fromEntries(l.map(t => [t, Object.entries(D.k || {}).filter(x => x[1].t === t && !x[1].r).map(x => x[0])])), rk = Object.fromEntries(Object.entries(D.k || {}).filter(x => x[1].r).map(([id, x]) => [x.t, id])), vor = [1, 2, 3].map(i => l.map((t, c) => ke[t][i - 1] ? kz(ke[t][i - 1], c, t) : zelle(folge.find(x => x.r === -i && x.c === c), c)).join('')).join('');
    const je = new Map(folge.map(x => [x.r + '|' + x.c, x])), rd = Array.from({length: e.runden}, (_, i) => l.map((t, c) => zelle(je.get(i + 1 + '|' + c), c)).join('')).join('');
    return `<div class="scroll dscroll" tabindex="0" role="region" aria-label="Draftboard"><div class="dboard" style="--n:${l.length}">${l.map(t => `<div class="dk" style="${farbe(t)}">${logo(t, 60)}<b>${name(t)}</b></div>`).join('')}${e.form === 'bnfl' ? `<div class="dab"><span>Keeper und Pre-Draft</span></div>${vor}${Object.keys(rk).length ? `<div class="dab"><span>Rookie Keeper Spot</span></div>${l.map((t, c) => rk[t] ? kz(rk[t], c, t, true) : leer(c)).join('')}` : ''}<div class="dab"><span>Draft</span></div>` : ''}${rd}</div></div>`;
  }
  const werteT = () => geaendert().map(t => [t, kader(t).reduce((s, x) => s + (sp1(x.id).W || 0), 0)]).sort((a, b) => b[1] - a[1]);
  function kaderAnsicht() {
    const l = geaendert(), t = l.includes(V.team) ? V.team : l.includes(mein()) ? mein() : l[0], k = kader(t), frei = k.map(x => ({...x, x: sp1(x.id)})).sort((a, b) => a.x.kr - b.x.kr || a.x.adp - b.x.adp), nimm = f => { const i = frei.findIndex(f); return i < 0 ? null : frei.splice(i, 1)[0]; }, st = PLATZ.map(p => p === 'FLEX' ? [p, null] : [p, nimm(y => y.x.p === p)]); st[6][1] = nimm(y => FLEX.includes(y.x.p));
    const z = (p, y) => `<li>${posi(p)}${y ? `${spielerBild(y.id, y.x.p, '')}<div class="wn"><b>${esc(kurzN(y.x))}</b><small>${p === 'BN' || p === 'FLEX' ? posi(y.x.p) : ''}${y.x.p === 'DEF' ? '' : nt(y.x.v)}</small></div><em>${y.k || y.pick}</em>` : '<div class="wn"><b class="leise">Noch frei</b></div>'}</li>`, W = werteT(), pl = W.findIndex(x => x[0] === t) + 1;
    return `<div class="drtw"><label>Team <select id="drteam">${[...l].sort().map(x => `<option value="${esc(x)}" ${x === t ? 'selected' : ''}>${name(x)}</option>`).join('')}</select></label><p>${k.length} Spieler, Kaderwert <b>${Math.round(W[pl - 1][1])}</b>, Platz ${pl}</p></div>
    <ul class="drka" style="${farbe(t)}">${st.map(([p, y]) => z(p, y)).join('')}${frei.map(y => z('BN', y)).join('')}</ul>${D.st === 'ende' ? `<h3>Kaderwert nach dem Draft</h3><p class="leise">Summe der Werte aller Spieler aus dem BNFL-Ranking.</p><ol class="drwe">${W.map(([x, w], i) => `<li style="${farbe(x)}"><em>${i + 1}</em>${logo(x, 60)}<b>${name(x)}</b><strong>${Math.round(w)}</strong></li>`).join('')}</ol>` : ''}`;
  }
  const chatZ = () => Object.entries(D.c || {}).sort((a, b) => a[1].z - b[1].z).slice(-80), chatL = () => chatZ().map(([, x]) => `<li class="${x.t === mein() ? 'ich' : ''}" style="${farbe(x.t)}">${logo(x.t, 50)}<p><b>${name(x.t)}</b>${esc(x.x)}</p></li>`).join('') || '<li class="drleer">Noch keine Nachrichten.</li>';
  function leitung() {
    if (!chef()) return dabei() && D.art !== 'echt' && raum[0] !== 'L' && D.st !== 'ende' ? '<p class="wahl"><button type="button" class="knopf" data-dra="raus">Aussteigen, Computer übernimmt</button></p>' : D.art !== 'echt' && mein() && !dabei() && D.st !== 'ende' ? '<p class="wahl"><button type="button" class="knopf voll" data-dra="rein">Einsteigen und dein Team übernehmen</button></p>' : ''; const k = (w, t, v) => `<button type="button" class="knopf${v ? ' voll' : ''}" data-drl="${w}">${t}</button>`;
    return `<details class="drle" ${V.auf ? 'open' : ''}><summary>Leitung</summary><div class="wahl">${D.st === 'laeuft' ? k('pause', 'Pause') : D.st === 'pause' ? k('weiter', 'Weiter', true) : ''}${Object.keys(D.p || {}).length ? k('zurueck', D.art === 'echt' ? 'Letzten Pick zurücknehmen' : 'Zurück zum letzten eigenen Pick') : ''}${D.st !== 'ende' ? zeitWahl() : ''}${D.art === 'echt' && akt() ? k('auto', `Autodraft für ${name(akt().t)} ${D.au?.[akt().t] ? 'aus' : 'an'}`) : ''}${D.art === 'echt' && D.st === 'ende' && !FAN.nur && D.j === jetzt ? k('kader', 'Kader übernehmen', true) : ''}${raum[0] === 'L' ? '' : '<button type="button" class="knopf" data-dra="link">Link teilen</button>'}${k('weg', 'Draft löschen')}</div>${D.art === 'echt' ? '<p class="leise">Als Commissioner kannst du für das Team, das dran ist, wählen: unter Spieler auf Draft tippen.</p>' : ''}</details>`;
  }

  // ---------- Zeichnen: nur die Teile, die sich geaendert haben, damit Suche, Scrollstand und Tastatur bleiben
  const setz = (s, h) => { const e = $(s); if (!e || e._h === h) return e; e._h = h; BILD?.setze && e.id !== 'drst' ? BILD.setze(e, h) : e.innerHTML = h; return e; };
  const TABS = [['spieler', 'Spieler'], ['queue', 'Queue'], ['board', 'Board'], ['teams', 'Kader'], ['chat', 'Chat']], gelesen = {};
  function male() {
    if (!hier()) return; const e = $('#dr'); if (!e) return; const id = e.dataset.id; if (!id) { setz('#drlo', lobby()); return; }
    if (!D) { e.className = ''; setz('#drwa', zu && !lokal(id) ? '<section class="band"><p>Der gemeinsame Draft Room ist noch nicht freigeschaltet.</p><a class="knopf" href="#draftraum">Zur Übersicht</a></section>' : D === false || lokal(id) ? '<section class="band"><p>Diesen Draft gibt es nicht mehr.</p><a class="knopf" href="#draftraum">Zur Übersicht</a></section>' : '<section class="band"><p>Der Draft wird geladen …</p></section>'); return; }
    bauFolge(); const wartet = D.st === 'warte', w = breit.matches && !wartet, tab = w && V.tab === 'spieler' ? 'board' : V.tab; e.className = `dran${wartet ? ' wartet' : ''} t-${tab}${w ? ' breit' : ''}`;
    setz('#drwa', wartet ? `<section class="band"><div class="kopf"><h1>${esc(L[id]?.n || lies().drafts[id]?.n || 'Draft Room')}</h1><a class="knopf" href="#draftraum">Zur Übersicht</a></div>${wartezimmer()}</section>` : ''); if (wartet) { if (V.tab !== 'chat') setz('#drc', ''); setz('#drst', ''); setz('#drk', ''); setz('#drn', ''); setz('#drle', c0()); return; }
    setz('#drk', kopf()); tick(); const s = setz('#drst', streifen()), j = s?.querySelector('.jetzt'); if (j && s._n !== D.b.n) { s._n = D.b.n; s.scrollTo({left: j.offsetLeft - s.offsetLeft - 70, behavior: 'smooth'}); }
    const nc = chatZ().filter(([, x]) => x.t !== mein() && x.z > (gelesen[id] || 0)).length; if (tab === 'chat') gelesen[id] = uhr(); setz('#drn', TABS.filter(x => !(D.st === 'ende' && x[0] === 'queue') && !(w && x[0] === 'spieler') && !(raum[0] === 'L' && x[0] === 'chat')).map(([k, n]) => `<button type="button" data-drt="${k}" aria-pressed="${k === tab}">${n}${k === 'queue' && queue().filter(i => !D.w?.[i]).length ? `<b class="mp blau">${queue().filter(i => !D.w?.[i]).length}</b>` : k === 'chat' && nc && tab !== 'chat' ? `<b class="mp blau">${nc}</b>` : ''}</button>`).join(''));
    if (w || tab === 'spieler') { setz('#drpo', ['', ...POS].map(p => `<button type="button" data-drp="${p}" aria-pressed="${p === V.pos}">${p || 'Alle'}</button>`).join('')); setz('#drl', spieler()); }
    if (tab !== 'spieler' && tab !== 'chat') { const b = $('#dra .dscroll'), x = b?.scrollLeft, y = b?.scrollTop; setz('#dra', tab === 'queue' ? qListe() : tab === 'board' ? board() : kaderAnsicht()); if (b) $('#dra .dscroll')?.scrollTo(x, y); } if (tab === 'chat') { const c = $('#drc'), unten = c && c.scrollHeight - c.scrollTop - c.clientHeight < 80; setz('#drc', chatL()); if (unten) c.scrollTop = c.scrollHeight; }
    setz('#drle', leitung() + `<p class="wahl"><a class="knopf" href="#draftraum">Alle Drafts</a></p>`);
  }
  const c0 = () => chef() ? '<p class="wahl drweg"><button type="button" class="knopf" data-drl="weg">Draft löschen</button></p>' : '';
  function tick() {
    const e = $('#dru'); if (!e || !D?.b) return; const r = D.b.r, rest = !r ? null : D.b.z ? Math.min(r, Math.max(0, D.b.z + r - uhr())) : r, s = rest == null ? '' : Math.ceil(rest / 1000), t = rest == null ? '' : D.st === 'pause' ? 'Pause' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (e.textContent !== t) e.textContent = t; e.classList.toggle('eng', rest != null && rest < 10000 && D.st === 'laeuft'); e.parentNode.style.setProperty('--z', r ? Math.min(1, rest / (D.r || r)) : 0);
  }
  // Neuer Stand: Hinweis, wenn man selbst dran ist, auch auf anderen Seiten der Website
  let gemeldet = '', titel = '', warSt = ''; function neu() {
    bauFolge(); const jSt = D ? raum + D.st : ''; if (jSt !== warSt) { if (D?.st === 'ende') V.tab = 'teams'; else if (D?.st === 'laeuft' && warSt === raum + 'ende') V.tab = 'spieler'; warSt = jSt; } if (D && mein() && !lokal(raum)) { try { D.st !== 'ende' && dabei() ? localStorage.setItem(MERK, raum) : localStorage.getItem(MERK) === raum && localStorage.removeItem(MERK); } catch {} }
    const d = dran(), k = d ? raum + D.b.n : ''; if (k && k !== gemeldet && !D.au?.[mein()]) { navigator.vibrate?.([120, 70, 120]); if (hier() && !breit.matches && V.tab !== 'queue') V.tab = 'spieler'; } gemeldet = k; leiste(); male();
  }
  function leiste() {
    const an = dran() && !(hier() && $('#dr')?.dataset.id === raum); let e = $('#drdran'); if (!e && an) { e = document.createElement('a'); e.id = 'drdran'; document.body.append(e); } if (e) { e.hidden = !an; if (an) { e.href = '#draftraum-' + raum; e.innerHTML = '<b>Du bist im Draft dran</b><span>Zum Draft Room</span>'; } }
    if (dran() && document.hidden) { titel ||= document.title; document.title = 'DU BIST DRAN | BNFL DRAFT'; } else if (titel) { document.title = titel; titel = ''; }
  }
  setInterval(() => { if (!D) return; tick(); treibe(); lebe(); }, 250); setInterval(() => { if (D && hier() && !document.hidden) { leiste(); if (D.st === 'warte') male(); } }, 5000); breit.addEventListener('change', () => male()); document.addEventListener('visibilitychange', () => { leiste(); if (!document.hidden) male(); });

  S.draftraum = id => {
    id = id && /^[ELM]\w{3,12}$/.test(id) ? id : ''; listeAuf(id && !lokal(id)); ladePool(); if (id) { raumAuf(id); if (!L[id]) plaetze(); } else if (raum && (lokal(raum) || !D || D.st === 'ende' || !dabei())) raumAuf('');
    return id ? `<h1 class="nur">Draft Room</h1><div id="dr" data-id="${esc(id)}"><div id="drwa"></div><div id="drk"></div><ol id="drst" aria-label="Reihenfolge"></ol><nav id="drn" class="wahl" aria-label="Bereiche"></nav>
      <div class="drfl"><section id="drp" aria-label="Spieler"><div class="drf"><input type="search" id="drsu" placeholder="Spieler, Team" aria-label="Spieler suchen" value="${esc(V.such)}"><select id="drso" aria-label="Sortierung"><option value="adp">Nach ADP</option><option value="wert" ${V.sort === 'wert' ? 'selected' : ''}>Nach Ranking</option></select></div><div id="drpo" class="wahl"></div><ul id="drl"></ul></section>
      <section id="dra"></section><section id="drch"><ol id="drc" aria-live="polite"></ol><form id="drcf"><input id="drct" maxlength="300" autocomplete="off" placeholder="Nachricht an alle im Draft" aria-label="Nachricht"><button class="knopf voll">Senden</button></form></section></div><div id="drle"></div></div>` : '<div id="dr" data-id=""><div id="drlo"></div></div>';
  };
  new MutationObserver(() => { if ($('#dr') && !$('#dr')._an) { $('#dr')._an = true; const k = $('body>header')?.getBoundingClientRect(); $('#dr').style.setProperty('--ko', Math.round(k?.height || 60) + 'px'); $('#dr').querySelectorAll('[id]').forEach(e => { delete e._h; }); leiste(); male(); } }).observe(document.getElementById('inhalt'), {childList: true});

  // ---------- Bedienung
  const tu = async (b, f) => { if (b) b.disabled = true; try { await f(); } catch (e) { fehler(e); } finally { if (b?.isConnected) b.disabled = false; male(); } };
  const keeperWahl = (id, feld) => { const m = mein(), w = D.kw?.[m] ? oeffne(D.kw[m]) : schaetze(m); if (feld === 'r') { w.r = w.r === id ? null : id; w.k = w.k.filter(x => x !== id); } else { w.k = w.k.includes(id) ? w.k.filter(x => x !== id) : [...w.k, id].slice(0, 3); if (w.r === id) w.r = null; } return schreib(raum, {[`draft/${raum}/kw/${m}`]: packe(w)}); };
  document.addEventListener('click', e => {
    if (!hier()) return; const b = e.target.closest('button'); if (!b || !b.closest('#dr')) return; const d = b.dataset, tausch = (l, [i, r]) => { [l[i], l[i + r]] = [l[i + r], l[i]]; return l; }, zwei = s => s.split(',').map(Number);
    if (d.drt) { V.tab = d.drt; male(); if (d.drt === 'chat') { const c = $('#drc'); c.scrollTop = c.scrollHeight; } return; }
    if (d.drp !== undefined) { V.pos = d.drp; V.mehr = 60; return male(); } if (d.drw) { V.fm.wer = d.drw; return male(); }
    if (d.drq) { const q = queue().filter(id => !D.w?.[id]); return setzeQ(q.includes(d.drq) ? q.filter(x => x !== d.drq) : [...q, d.drq].slice(0, 60)); } if (d.drqm) return setzeQ(tausch(queue().filter(id => !D.w?.[id]), zwei(d.drqm)));
    if (d.drpick) { if (V.frage !== d.drpick && D.art === 'echt') { V.frage = d.drpick; male(); clearTimeout(V.ft); V.ft = setTimeout(() => { V.frage = ''; male(); }, 4000); return; } V.frage = ''; return tu(b, () => pick(d.drpick).catch(x => { throw x.art === 401 ? Error('Dieser Pick ist schon vergeben oder deine Zeit ist um.') : x; })); }
    if (d.drl) return tu(b, () => d.drl === 'start' || D.art === 'echt' ? leite(d.drl) : LEITE[d.drl]()); if (d.drk) return tu(b, () => keeperWahl(d.drk, 'k')); if (d.drrk) return tu(b, () => keeperWahl(d.drrk, 'r'));
    if (d.drm) return tu(b, async () => { const x = plan(D); x.auto = false; tausch(x.l, zwei(d.drm)); await schreib(raum, {[`draft/${raum}/e`]: JSON.stringify(x), ...(D.v === mein() ? {} : {[`draft/${raum}/v`]: mein()})}); });
    const a = d.dra; if (a === 'neu') { V.neu = !V.neu; return male(); } if (a === 'mehr') { V.mehr += 80; return male(); } if (a === 'echt') return tu(b, () => anlegen('echt'));
    if (a === 'rein' || a === 'raus') return tu(b, async () => { const m = mein(); await schreib(raum, {[`drafts/${raum}/s/${m}`]: a === 'rein' ? JETZT : null}); if (lokal(raum)) ausBrowser(); else { plHolt = false; await plaetze(); } herz = 0; neu(); });
    if (a === 'auto') return tu(b, () => schreib(raum, {[`draft/${raum}/au/${mein()}`]: D.au?.[mein()] ? null : true}));
    if (a === 'link') return tu(b, async () => { const u = `${location.origin}${location.pathname}#draftraum-${raum}`; if (navigator.share) { try { await navigator.share({title: 'BNFL Draft Room', url: u}); } catch {} } else { await navigator.clipboard.writeText(u); melde('<b>Der Link ist kopiert.</b>'); } });
  });
  document.addEventListener('input', e => { if (e.target.id === 'drsu') { V.such = e.target.value; V.mehr = 60; male(); } });
  document.addEventListener('change', e => { const t = e.target; if (t.id === 'drso') { V.sort = t.value; male(); } else if (t.id === 'drteam') { V.team = t.value; male(); } else if (t.dataset.drf) { V.fm[t.dataset.drf] = t.value; male(); } else if (t.id === 'drzeit') tu(null, () => schreib(raum, {[`draft/${raum}/r`]: t.value * 1000, [`drafts/${raum}/x`]: kurzText(JSON.parse(D.e), t.value * 1000), ...(D.v === mein() ? {} : {[`draft/${raum}/v`]: mein()}), ...(D.b && D.st !== 'ende' ? {[`draft/${raum}/b`]: {n: D.b.n, z: D.st === 'pause' ? 0 : JETZT, r: t.value * 1000, v: mein()}} : {})})); });
  document.addEventListener('toggle', e => { if (e.target.matches?.('.drle')) V.auf = e.target.open; }, true);
  document.addEventListener('submit', e => {
    if (e.target.matches('[data-drform]')) { e.preventDefault(); const solo = V.fm.wer === 'solo'; tu(e.target.querySelector('.knopf.voll:not([data-drw])'), async () => { await anlegen('mock'); if (solo) { raumAuf(location.hash.slice(11)); if (!POOL) { melde('Die Spieler werden noch geladen …'); await laedtPool; } bauFolge(); await start(); } }); }
    if (e.target.id === 'drcf') { e.preventDefault(); const i = $('#drct'), x = i.value.trim().slice(0, 300); if (!x) return; if (!mein()) return melde('Melde dich zuerst als Coach an.'); i.value = ''; tu(null, () => schreib(raum, {[`draft/${raum}/c/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`]: {t: mein(), x, z: JETZT}}).then(() => { const c = $('#drc'); c.scrollTop = c.scrollHeight; }, f => { i.value = x; throw f; })); }
  });
  addEventListener('hashchange', () => { if (!hier()) { leiste(); if (raum && (lokal(raum) || !dabei())) raumAuf(''); } });
  // Wer in einem laufenden Draft dabei ist, bekommt den Hinweis auch auf den anderen Seiten
  setTimeout(() => { if (raum || !rt) return; let id = ''; try { id = localStorage.getItem(MERK) || ''; } catch {} if (id) { listeAuf(!lokal(id)); ladePool(); raumAuf(id); plaetze(); } }, 6000);
  return {laeuft: () => L['E' + J], get D() { return D; }, get L() { return L; }, get folge() { return folge; }, kader};
};
