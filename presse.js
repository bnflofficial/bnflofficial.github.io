'use strict';
// Spieler-News und die News-Seite je Team. Die Meldungen zu den Spielern sind dieselben wie in der Sleeper-App (Rotowire, RotoBaller, FantasyPros),
// bei laengeren Berichten steht hier nur der Anfang mit Link zur Quelle. Antwortet Sleeper nicht, springen die Kurzmeldungen von ESPN ein. Punkte, Matches und Verletzungen kommen aus den Daten der Website
window.PRESSE = ({S, SL, G, O, T, jetzt, woche, esc, url, logo, farbe, nameIn, sp, posi, spielerBild, zahl, pkt, vorher, LIVE, TC, NF, zeige}) => {
  const TEAMID = {1: 'ATL', 2: 'BUF', 3: 'CHI', 4: 'CIN', 5: 'CLE', 6: 'DAL', 7: 'DEN', 8: 'DET', 9: 'GB', 10: 'TEN', 11: 'IND', 12: 'KC', 13: 'LV', 14: 'LAR', 15: 'MIA', 16: 'MIN', 17: 'NE', 18: 'NO', 19: 'NYG', 20: 'NYJ', 21: 'PHI', 22: 'ARI', 23: 'PIT', 24: 'LAC', 25: 'SF', 26: 'SEA', 27: 'TB', 28: 'WAS', 29: 'CAR', 30: 'JAX', 33: 'BAL', 34: 'HOU'}, POSID = {1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K'};
  const KEY = 'bnfl-espn', GEL = 'bnfl-gelesen', ALT = 15 * 6e4, NEU = 48 * 36e5, TEAMS = Object.keys(SL?.kader || {}).sort();
  const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, merke = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch {} };
  const glatt = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ (jr|sr|ii|iii|iv|v)\.?$/, '').replace(/[^a-z]/g, '');
  const hole = (u, o) => fetch(u, o).then(r => { if (!r.ok) throw r.status; return r.json(); });
  let E = null, z = 0, laedt = null; const gelesen = lies(GEL) || {};
  const setze = l => { E = new Map(); for (const [id, n, p, v, d] of l) { const k = glatt(n); E.has(k) ? E.get(k).push({id, p, v, d}) : E.set(k, [{id, p, v, d}]); } };
  // Liste aller NFL-Spieler bei ESPN mit der Zeit der letzten Meldung
  function lade(alt = ALT) {
    if (E && Date.now() - z < alt) return Promise.resolve(); const c = !E && lies(KEY); if (c?.l) { setze(c.l); z = c.z; nachher(); if (Date.now() - z < alt) return Promise.resolve(); }
    return laedt ??= hole(`https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${jetzt}/players?scoringPeriodId=0&view=players_wl`, {headers: {'X-Fantasy-Filter': '{"filterActive":{"value":true}}'}})
      .then(j => { const l = j.filter(x => x.id > 0).map(x => [x.id, x.fullName, POSID[x.defaultPositionId] || '', TEAMID[x.proTeamId] || '', x.lastNewsDate || 0]); setze(l); z = Date.now(); merke(KEY, {z, l}); nachher(); }).finally(() => { laedt = null; });
  }
  function finde(id) { if (!E) return null; const x = TC?.M?.P[id], [n, p, v] = x ? [x.n, x.p, x.v] : sp(id); if (p === 'DEF') return null; const l = E.get(glatt(n)); return !l ? null : l.length === 1 ? l[0] : l.find(y => y.v === v && (!y.p || y.p === p)) || l.find(y => y.p === p) || l.find(y => y.v === v) || null; }
  const neu = id => { const e = finde(id); return !!e && e.d > Date.now() - NEU && e.d > (gelesen[id] || 0); };
  const nachher = () => document.querySelectorAll('.bf[data-pid]').forEach(e => e.classList.toggle('pn', neu(e.dataset.pid)));
  const gesehen = id => { gelesen[id] = Date.now(); for (const k in gelesen) if (gelesen[k] < Date.now() - NEU) delete gelesen[k]; merke(GEL, gelesen); nachher(); };

  // ---------- Meldungen
  const ART = x => { const h = x.headline || ''; return x.type === 'Media' ? 'Video' : /\b(completed|brought in|hauled in|\d+-for-\d+|did not appear|caught|rushed|carried|passes for|hauled|recorded|tallied|converted|made (both|all|\w+ of)|field goals?|tackles)\b/i.test(h) ? 'Leistung' : /suspen|fined|arrest/i.test(h) ? 'Sperre' : /\b(trade[ds]?|waived|signed|re-signed|contract|released|claimed|extension)\b/i.test(h) ? 'Transfer' : /injur|questionable|doubtful|ruled out|inactive|designation|limited|practice|practic|concussion|ankle|knee|hamstring|quad|surgery|reserve|\(.+?\)/i.test(h) ? 'Fitness' : 'Meldung'; };
  const wann = d => { const t = new Date(d), tag = x => new Date(x).toLocaleDateString('de-DE', {timeZone: 'Europe/Berlin'}), u = t.toLocaleTimeString('de-DE', {timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit'}); return tag(d) === tag(Date.now()) ? `Heute, ${u}` : tag(d) === tag(Date.now() - 864e5) ? `Gestern, ${u}` : t.toLocaleDateString('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'long'}); };
  const kurz = (s, n = 190) => { s = String(s || '').trim(); return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + ' …'; };
  const quelle = x => x.type === 'Rotowire' ? 'Rotowire über ESPN' : 'ESPN', link = x => /^https:\/\/([a-z.]+\.)?espn\.com\//.test(x.links?.web?.href || '') ? x.links.web.href : `https://www.espn.com/nfl/player/news/_/id/${+x.playerId}`;
  const N = {};  // Schluessel -> {z, l}
  async function meldungen(k, ids, n) {
    const x = N[k]; if (x?.l && Date.now() - x.z < 6e5) return x.l; if (x?.p) return x.p; await lade(); const von = {}; ids.forEach(id => { const e = finde(id); if (e) von[e.id] = id; }); if (!Object.keys(von).length) return (N[k] = {z: Date.now(), l: []}).l;
    const p = hole(`https://site.api.espn.com/apis/fantasy/v2/games/ffl/news/players?${Object.keys(von).map(e => 'playerId=' + e).join('&')}&limit=${n}`).then(j => { const da = new Set(), l = (j.feed || []).filter(y => y.headline && von[y.playerId]).map(y => ({id: von[y.playerId], art: ART(y), lang: y.type === 'Story' || y.type === 'HeadlineNews', h: String(y.headline).trim(), d: Date.parse(y.published), q: quelle(y), u: link(y)})).filter(y => { const s = (y.lang ? '' : y.id) + y.h; return !da.has(s) && da.add(s); }); return (N[k] = {z: Date.now(), l}).l; });
    N[k] = {...x, p}; p.catch(() => { delete N[k]; }); return p;
  }
  const fuss = y => `<small>${esc(y.q)}${y.u ? `<a href="${esc(y.u)}" target="_blank" rel="noopener">Weiterlesen</a>` : ''}</small>`;
  // ---------- Spieler-News aus Sleeper, alle Spieler in einer Anfrage
  const SQ = {rotowire: 'Rotowire', rotoballer: 'RotoBaller', fantasy_pros: 'FantasyPros'}, klar = s => { const e = document.createElement('textarea'); e.innerHTML = String(s || ''); return e.value.replace(/\s+/g, ' ').trim(); };
  const anfang = (s, n) => { if (s.length <= n) return s; const t = s.slice(0, n), i = Math.max(...['. ', '! ', '? '].map(x => t.lastIndexOf(x))); return i > 60 ? t.slice(0, i + 1) : kurz(s, n); };
  async function ausSleeper(k, ids, n) {
    k = 'sl' + k; const x = N[k]; if (x?.l && Date.now() - x.z < 3e5) return x.l; if (x?.p) return x.p; ids = ids.filter(id => /^\d+$/.test(id)); const teile = []; for (let i = 0; i < ids.length; i += 140) teile.push(ids.slice(i, i + 140));
    const p = Promise.all(teile.map(t => hole('https://sleeper.com/graphql', {method: 'POST', headers: {'Content-Type': 'application/json'}, signal: AbortSignal.timeout?.(12000), body: JSON.stringify({query: `{${t.map(id => ` p${id}: get_player_news(sport:"nfl",player_id:"${id}",limit:${n}){source published source_key metadata}`).join('')} }`})}))).then(a => {
      if (a.some(j => !j.data)) throw Error('Sleeper'); const l = a.flatMap(j => Object.entries(j.data).flatMap(([p, m]) => (m || []).map(y => { const o = y.metadata || {}, t = klar(o.title), d = klar(o.description), u = String(o.url || '');
        return {id: p.slice(1), art: ART({headline: y.source === 'rotowire' ? d : t}), h: anfang(d || t, 300), a: anfang(klar(o.analysis), 420), d: +y.published, q: `${SQ[y.source] || 'News'} über Sleeper`, u: /^https:\/\/(www\.)?(rotoballer|fantasypros|rotowire)\.com\//.test(u) ? u : ''}; }))).filter(y => y.h && y.d).sort((x, y) => y.d - x.d);
      return (N[k] = {z: Date.now(), l}).l; });
    N[k] = {...x, p}; p.catch(() => { delete N[k]; }); return p;
  }
  const spielerNews = (k, ids, n, m) => ausSleeper(k, ids, n).then(l => { if (!l.length) throw Error('leer'); return l; }).catch(() => meldungen(k, ids, m));
  const meinung = y => y.a ? `<details class="pne"><summary>Einschätzung</summary><p>${DEUTSCH.zeig(y.a, 430)}</p></details>` : '';
  // Mehrere Quellen melden oft dasselbe: in den Listen zaehlt je Spieler und Thema nur eine Meldung in 12 Stunden
  const ohneDoppelte = l => { const r = []; for (const y of l) if (!r.some(x => x.id === y.id && (x.art === y.art || x.h === y.h) && Math.abs(x.d - y.d) < 12 * 36e5)) r.push(y); return r; };
  const mehr = (l, n, f) => `<div class="nwv">${l.map((y, i) => i < n ? f(y) : f(y).replace('class="nwk', 'class="mehr nwk')).join('')}</div>${l.length > n ? `<button type="button" class="knopf" data-pnm>Weitere ${l.length - n} Meldungen</button>` : ''}`;

  // Bereich im Spielerfenster
  async function fenster(el, id) {
    if (!el) return; if (sp(id)[1] === 'DEF') { el.remove(); return; } const war = lade().then(() => neu(id), () => false); el.innerHTML = '<h3>News</h3><p class="leise">Wird geladen …</p>';
    try { const l = (await spielerNews('s' + id, [id], 25, 14)).filter(y => !y.lang), frisch = await war; if (!el.isConnected) return;
      el.innerHTML = `<h3>News${frisch ? '<i class="pnn">Neu</i>' : ''}${l.length ? DEUTSCH.knopf() : ''}</h3>${l.length ? `<ul class="pnl">${l.map((y, i) => `<li${i > 4 ? ' class="mehr"' : ''}><p><b class="pna ${y.art}">${y.art}</b><time>${wann(y.d)}</time></p><h4>${DEUTSCH.zeig(y.h, 310)}</h4>${meinung(y)}${fuss(y)}</li>`).join('')}</ul>${l.length > 5 ? `<button type="button" class="knopf" data-pnm>Weitere ${l.length - 5} Meldungen</button>` : ''}` : '<p class="leise">Zurzeit gibt es keine Meldungen.</p>'}`; gesehen(id);
    } catch { if (el.isConnected) el.innerHTML = '<h3>News</h3><p class="leise">Die Meldungen sind gerade nicht erreichbar.</p>'; }
  }
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-pnm]'); if (m) { m.previousElementSibling.classList.add('alle'); return m.remove(); }
    const k = e.target.closest('[data-psp]'); if (k) return TC.oeffne(k.dataset.psp);
    const b = e.target.closest('.bf[data-pid]'); if (b && !b.closest('a,button,summary,.pfe,[data-tc]')) TC.oeffne(b.dataset.pid);  // Foto antippen oeffnet das Spielerprofil
  });

  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span[data-psp]')) { e.preventDefault(); TC.oeffne(e.target.dataset.psp); } });

  // ---------- News-Seite je Team
  const VERL = {Out: 'Fällt aus', IR: 'Injured Reserve', PUP: 'Injured Reserve', Doubtful: 'Einsatz sehr fraglich', Questionable: 'Einsatz fraglich', Sus: 'Gesperrt', DNR: 'Fällt aus', NA: 'Nicht verfügbar'}, KOERPER = {Ankle: 'Knöchel', Knee: 'Knie', Hamstring: 'Oberschenkel', Quadriceps: 'Oberschenkel', Thigh: 'Oberschenkel', Shoulder: 'Schulter', Concussion: 'Gehirnerschütterung', Groin: 'Leiste', Calf: 'Wade', Foot: 'Fuß', Back: 'Rücken', Hip: 'Hüfte', Toe: 'Zeh', Hand: 'Hand', Wrist: 'Handgelenk', Elbow: 'Ellenbogen', Ribs: 'Rippen', Rib: 'Rippen', Neck: 'Nacken', Illness: 'Krankheit', Achilles: 'Achillessehne', Finger: 'Finger', Thumb: 'Daumen', Chest: 'Brust', Oblique: 'Bauchmuskel', Abdomen: 'Bauch', Pectoral: 'Brustmuskel', Forearm: 'Unterarm', Arm: 'Arm', Heel: 'Ferse', Shin: 'Schienbein', Leg: 'Bein'};
  const hier = () => /^#news(-|$)/.test(location.hash), ich = () => window.Cloud?.wer?.team, spieler = t => (SL.kader[t] || []).flat().filter(id => id && id !== '0');
  const nachricht = t => spieler(t).filter(neu).length;
  function match(t) {
    const offen = O.find(g => g.s === jetzt && g.w === woche && (g.a === t || g.b === t)), g = offen || G.filter(g => g.s === jetzt && (g.a === t || g.b === t)).sort((a, b) => b.w - a.w)[0]; if (!g) return null;
    const o = g.a === t ? g.b : g.a, p = offen ? +LIVE.p?.[t] || 0 : t === g.a ? g.pa : g.pb, q = offen ? +LIVE.p?.[o] || 0 : t === g.a ? g.pb : g.pa, d = Math.abs(p - q), live = offen && (p || q);
    const titel = offen ? !live ? `${t} vor dem Duell mit ${o}` : p > q ? `${t} liegt gegen ${o} vorn` : p < q ? `${t} liegt gegen ${o} zurück` : `Gleichstand zwischen ${t} und ${o}` : p > q ? d >= 50 ? `${t} fegt ${o} vom Platz` : d < 5 ? `Zitterpartie: ${t} schlägt ${o}` : `${t} gewinnt gegen ${o}` : d >= 50 ? `Debakel für ${t} gegen ${o}` : d < 5 ? `${t} verliert hauchdünn gegen ${o}` : `${t} verliert gegen ${o}`;
    const text = offen ? !live ? `In Week ${g.w} geht es gegen ${o}. Die Bilanzen: ${t} ${vorher(t, g)}, ${o} ${vorher(o, g)}.` : `Zwischenstand in Week ${g.w}: ${zahl(p)} zu ${zahl(q)}, der Abstand beträgt ${zahl(d)} Punkte.` : `Week ${g.w} endete ${zahl(p)} zu ${zahl(q)}. Der Abstand betrug ${zahl(d)} Punkte.`;
    return {g, o, p, q, live, titel, text, offen};
  }
  // Auswahl oben auf der Seite: eigene oder generelle News. Das Geraet merkt sich, was zuletzt gewaehlt war
  const WAHL = 'bnfl-newswahl', wahlHTML = t => `<nav class="wahl nwahl" aria-label="Welche News"><a href="${TEAMS.includes(ich()) ? url('news', 'mein') : '#anmelden'}" ${t && t === ich() ? 'aria-current="true"' : ''}>Meine News</a><a href="${url('news', 'alle')}" ${t && t === ich() ? '' : 'aria-current="true"'}>Generelle News</a></nav>`;
  const kopfband = (h, p, t = '') => `<section class="band b"><h1>${h}</h1><p>${p}</p>${TEAMS.length ? wahlHTML(t) : ''}</section>`;
  // ---------- Generelle News: Schlagzeilen und Trades aus der ganzen NFL und die neuesten Meldungen zu den Spielern aller BNFL-Teams
  const G3 = 3 * 864e5; let nflN = null;
  async function nflNews() {
    if (nflN?.l && Date.now() - nflN.z < 6e5) return nflN.l; if (nflN?.p) return nflN.p; const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/';
    const p = Promise.all([hole(`${API}news?limit=100`), hole(`${API}transactions?limit=100`).then(x => trades((x.transactions || []).filter(y => Date.parse(y.date) > Date.now() - G3)), () => []), lade().catch(() => {})]).then(([j, tr]) => {
      const wem = besitz(), da = new Set(), wer = n => { const id = vonName(n) || ''; return {id, n, t: wem[id] || '', v: E?.get(glatt(n))?.[0]?.v || ''}; };
      const a = (j.articles || []).filter(y => /^(HeadlineNews|Story)$/.test(y.type) && !y.premium && y.headline && !/\b(fantasy|odds|bets?|betting|xFP|rankings?|sleepers|start or sit)\b/i.test(y.headline) && Date.parse(y.published) > Date.now() - G3).map(y => {
        const h = String(y.headline).trim(), c = y.categories || [], n = c.filter(z => z.type === 'athlete' && z.description).map(z => z.description).find(z => h.includes(z) || h.includes(z.replace(/ (Jr|Sr|I{2,3})\.?$/, '').split(' ').pop())), v = teamAus(h) || TEAMID[c.find(z => z.type === 'team')?.teamId] || '', u = y.links?.web?.href || '', x = n ? wer(n) : {id: '', n: '', t: '', v: ''};
        return {...x, v: x.v || v, art: /\b(mock draft|NFL draft|draft (?:pick|class|order|board|prospect)s?|combine)\b/i.test(h) ? 'Draft' : /\bIR\b/.test(h) ? 'Fitness' : ART({...y, type: 'Rotowire'}), h, d: Date.parse(y.published), q: 'ESPN', u: /^https:\/\/([a-z.]+\.)?espn\.com\//.test(u) ? u : 'https://www.espn.com/nfl/'}; });
      const b = tr.map(y => ({...wer(y.wer), v: y.q, art: 'Transfer', fest: y.text, d: y.z, q: 'NFL-Transaktionen über ESPN', u: 'https://www.espn.com/nfl/transactions'}));
      const l = [...b, ...a].filter(y => { const s = y.h || y.fest; return !da.has(s) && da.add(s); }).sort((x, y) => y.d - x.d).slice(0, 16); nflN = {z: Date.now(), l}; return l; });
    nflN = {p}; p.catch(() => { nflN = null; }); return p;
  }
  async function bnflNews() { try { const l = ohneDoppelte((await ausSleeper('generell', Object.keys(besitz()), 3)).filter(y => y.d > Date.now() - G3)).slice(0, 60); if (l.length) return l; } catch {} await lade(); const ids = Object.keys(besitz()).map(id => [id, finde(id)?.d || 0]).filter(x => x[1] > Date.now() - G3).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]), je = new Set(); return (await meldungen('generell', ids, 80)).filter(y => !y.lang && y.art !== 'Video').sort((a, b) => b.d - a.d).filter(y => !je.has(y.id) && je.add(y.id)).slice(0, 16); }
  let gen = null;
  function generell() {
    if (!gen || Date.now() - gen.z > (gen.fehlt ? 6e4 : 6e5)) { const alt = gen; gen = {...(alt || {}), z: Date.now(), fehlt: false}; const x = gen; Promise.allSettled([nflNews(), bnflNews()]).then(([a, b]) => { x.nfl = a.value || alt?.nfl || []; x.bnfl = b.value || alt?.bnfl || []; x.fehlt = !a.value || !b.value; if (gleichHier()) zeige(true); }); }
    const wem = besitz(), karte = y => { const t = y.t || wem[y.id] || '', id = y.id, k = id ? sp(id)[1] : ''; return `<article class="nwk${t ? '' : ' nfrei'}" ${t ? `style="${farbe(t)}"` : ''}>${id ? `<button type="button" class="nwb" data-psp="${esc(id)}" aria-label="Profil von ${esc(sp(id)[0])}">${spielerBild(id, k, t)}</button>` : `<span class="nwb nfl">${y.v ? NF.nflLogo(y.v) : '<img src="img/liga/BNFL.webp" alt="">'}</span>`}<div><p><b class="pna ${y.art}">${y.art}</b><time>${wann(y.d)}</time>${t ? `<a class="nwo" href="${url('news', t)}">${esc(t)}</a>` : ''}</p>${id ? `<h3><button type="button" data-psp="${esc(id)}">${esc(sp(id)[0])}</button>${posi(k)}${NK(id)}</h3>` : y.n || y.v ? `<h3>${esc(y.n || window.NFLNAME?.[y.v] || y.v)}${y.n && y.v ? NFLT(y.v) : ''}</h3>` : ''}<p class="nwx">${y.fest ? esc(y.fest) : DEUTSCH.zeig(y.h, 310)}</p>${y.fest ? '' : meinung(y)}${fuss(y)}</div></article>`; };
    const teil = (l, leer) => l ? l.length && mehr(l, 16, karte) || `<p>${gen.fehlt ? 'Die Meldungen sind gerade nicht erreichbar. Versuche es in einer Minute noch einmal.' : leer}</p>` : '<p aria-live="polite">Die neuesten Meldungen werden geladen …</p>';
    return `<div class="nw nwg"><section class="band"><h2 class="rkopf">NFL${DEUTSCH.knopf()}</h2>${teil(gen.nfl, 'Zurzeit gibt es keine Meldungen aus der NFL.')}</section><section class="band"><h2 class="rkopf">Spieler der BNFL</h2>${teil(gen.bnfl, 'Zurzeit gibt es keine Meldungen zu den Spielern.')}<p class="leise"><span class="rhin">${DEUTSCH.hinweis()}</span> Meldungen: Rotowire, RotoBaller und FantasyPros über Sleeper, NFL über ESPN.</p></section></div>`;
  }
  // News eines Teams: alles aus Sleeper, dazu die Berichte von ESPN zum Weiterlesen
  async function teamNews(k, ids) { const p = Promise.allSettled([ausSleeper(k, ids, 8), meldungen('e' + k, ids, 90)]).then(([a, b]) => { const e = b.value || [], s = a.value || []; if (!a.value && !b.value) throw Error('News'); return (N[k] = {z: Date.now(), l: s.length ? [...s.filter(y => y.d > Date.now() - 21 * 864e5), ...e.filter(y => y.lang)] : e}).l; }); N[k] = {...N[k], p}; return p; }
  const gleichHier = () => hier() && !!document.querySelector('.nwg');
  S.news = wahl => {
    if (wahl === 'alle' || wahl === 'mein') merke(WAHL, wahl); else if (!wahl && lies(WAHL) === 'alle') wahl = 'alle';
    const t = TEAMS.includes(wahl) ? wahl : wahl === 'alle' ? '' : TEAMS.includes(ich()) ? ich() : '';
    if (!TEAMS.length) return kopfband('News', 'Die Kader fehlen gerade.');
    const reihe = t && t === ich() ? '' : `<nav class="tkteams" aria-label="Team wählen"><a class="txt" href="${url('news', 'alle')}" ${t ? '' : 'aria-current="page"'}>Alle</a>${TEAMS.map(y => `<a style="${farbe(y)}" href="${url('news', y)}" ${y === t ? 'aria-current="page"' : ''} aria-label="${esc(y)}" title="${esc(y)}">${logo(y, 90)}</a>`).join('')}</nav>`;
    if (!t) return kopfband('News', 'Das Neueste aus der NFL und zu den Spielern aller BNFL-Teams.') + reihe + generell();
    const ids = spieler(t), k = 'z' + t, x = N[k], alt = !x?.l || Date.now() - x.z > 6e5; if (alt && !x?.p && !x?.fehler) teamNews(k, ids).then(() => { if (hier()) zeige(true); }, () => { N[k] = {fehler: true}; setTimeout(() => { if (N[k]?.fehler) delete N[k]; }, 6e4); if (hier()) zeige(true); });
    if (TC && !TC.M) TC.lade().then(() => { if (hier() && TC.M) zeige(true); }, () => {}); NF?.vorschau().then(() => { if (!S.news.plan) { S.news.plan = true; if (hier()) zeige(true); } }, () => {});
    const start = new Set(SL.kader[t]?.[0] || []), w = id => TC?.M?.P[id]?.W || 0, l = x?.l || [], knapp = l.filter(y => !y.lang), P = TC?.M?.P || {}, wichtig = y => y.art === 'Transfer' || y.art === 'Sperre';
    const auf = knapp.filter(y => y.d > Date.now() - 3 * 864e5).sort((a, b) => (start.has(b.id) - start.has(a.id)) * 40 + (wichtig(b) - wichtig(a)) * 25 + w(b.id) - w(a.id))[0] || knapp[0];
    const rest = ohneDoppelte([...(auf ? [auf] : []), ...knapp.filter(y => y !== auf)]).slice(auf ? 1 : 0, 80), lang = l.filter(y => y.lang).slice(0, 4), m = match(t);
    const krank = ids.map(id => P[id]).filter(y => VERL[y?.inj]).sort((a, b) => b.W - a.W), fw = SL.fertig?.[jetzt], stark = (SL.w?.[jetzt]?.[fw]?.[t]?.[2] || []).slice().sort((a, b) => b[1] - a[1]).slice(0, 5);
    const spiele = ids.map(id => ({id, y: NF?.naechstes(sp(id)[1] === 'DEF' ? id : sp(id)[2])})).filter(y => y.y).sort((a, b) => a.y.d - b.y.d || w(b.id) - w(a.id)).slice(0, 8), bild = id => spielerBild(id, sp(id)[1], t);
    const karte = (y, gr) => `<article class="nwk${gr ? ' auf' : ''}"><button type="button" class="nwb" data-psp="${esc(y.id)}" aria-label="Profil von ${esc(sp(y.id)[0])}">${bild(y.id)}</button><div><p><b class="pna ${y.art}">${y.art}</b><time>${wann(y.d)}</time></p><h3><button type="button" data-psp="${esc(y.id)}">${esc(sp(y.id)[0])}</button>${posi(sp(y.id)[1])}${NK(y.id)}</h3><p class="nwx">${DEUTSCH.zeig(y.h, 310)}</p>${meinung(y)}${fuss(y)}</div></article>`;
    const zeile = (id, rechts, klein = '') => `<li><button type="button" data-psp="${esc(id)}">${bild(id)}<span><b>${esc(sp(id)[0])}${NK(id)}</b>${klein ? `<small>${klein}</small>` : ''}</span>${rechts}</button></li>`, liste = (h, li) => li ? `<section class="band nwl"><h2>${h}</h2><ul>${li}</ul></section>` : '';
    const n = nachricht(t), seite = m ? `<section class="band nwl"><h2>${m.offen ? 'Aktuelles Match' : 'Letztes Match'}</h2><a class="nwm" href="${url('duell', m.g.a, m.g.b)}" data-m="${esc([m.g.s, m.g.w, m.g.a, m.g.b].join('|'))}">${[[t, m.p], [m.o, m.q]].map(([y, z]) => `<span style="${farbe(y)}">${logo(y, 120)}<i>${esc(y)}</i><b>${m.offen && !m.live ? '–' : zahl(z)}</b></span>`).join('')}${window.BL.logo(m.g)}</a><p>${esc(m.text)}</p></section>` : '';
    return `${kopfband(`News: ${esc(t)}`, E ? n ? `${n} Spieler mit neuen Meldungen in den letzten 48 Stunden.` : 'Du hast alle neuen Meldungen gelesen.' : 'Alles rund um deine Spieler.'.replace('deine Spieler', `die Spieler von ${esc(t)}`), t)}${reihe}
      <div class="nw" style="${farbe(t)}"><section class="band"><h2 class="rkopf">Meldungen${DEUTSCH.knopf()}</h2>${auf ? karte(auf, true) : `<p>${x?.fehler ? 'Die Meldungen sind gerade nicht erreichbar. Versuche es in einer Minute noch einmal.' : x?.l ? 'Zurzeit gibt es keine Meldungen zu diesen Spielern.' : 'Die neuesten Meldungen werden geladen …'}</p>`}${mehr(rest, 15, y => karte(y))}${lang.length ? `<h2>Zum Weiterlesen</h2><ul class="nwa">${lang.map(y => `<li><a href="${esc(y.u)}" target="_blank" rel="noopener"><b>${DEUTSCH.zeig(y.h)}</b><small>ESPN, ${wann(y.d)}</small></a></li>`).join('')}</ul>` : ''}<p class="leise"><span class="rhin">${DEUTSCH.hinweis()}</span> Meldungen: Rotowire, RotoBaller und FantasyPros über Sleeper. Verletzungen: Sleeper. Spielzeiten: ESPN.</p></section>
      <aside>${seite}${liste('Verletzungen', krank.map(y => zeile(y.id, '', `<em>${VERL[y.inj]}${KOERPER[y.wo] ? `, ${KOERPER[y.wo]}` : ''}</em>`)).join('') || (TC?.M ? '<li class="fit">Alle Spieler sind fit.</li>' : ''))}${liste(`Die Besten aus Week ${fw}`, stark.map(([id, p]) => zeile(id, `<strong>${zahl(p, 1)}</strong>`)).join(''))}${liste('Nächste Spiele', spiele.map(({id, y}) => zeile(id, `<i>${esc(y.zeit)}<small>${esc(y.gegen)}</small></i>`)).join(''))}</aside></div>`;
  };
  addEventListener('bnfl-punkte', () => { if (hier() && !document.querySelector('dialog[open]')) { const t = document.querySelector('.nwm i')?.textContent, m = t && match(t), b = document.querySelectorAll('.nwm b'); if (m?.live && b.length === 2) { b[0].textContent = zahl(m.p); b[1].textContent = zahl(m.q); } } });
  setTimeout(() => lade().catch(() => {}), 2500); setInterval(() => { if (!document.hidden && E) lade().catch(() => {}); }, 3e5);
  const vonName = (() => { let m; return n => (m ??= new Map(TEAMS.flatMap(spieler).map(id => [glatt(sp(id)[0]), id]))).get(glatt(n)); })();

  // ---------- Meldungen fuer die LED-Anzeige: Spielerstatus von Sleeper (OUT, fraglich) und die neuesten News
  const RAUS = /^(Out|IR|PUP|DNR|Sus|NA)$/, teil = s => KOERPER[s] ? `, ${KOERPER[s]}` : '', ersterSatz = s => kurz(s.replace(/\s+/g, ' ').replace(/ (?:in|during) (?:the )?[A-Z][\w.' ]*? \d+-\d+ .*$/, '.').replace(/^(.{30,}?[a-z)]\.) [A-Z].*$/, '$1'), 95).replace(' …', '...');
  let stand = null; const gemeldet = new Set(), besitz = () => Object.fromEntries(TEAMS.flatMap(t => spieler(t).map(id => [id, t])));
  // Wer in den letzten beiden Weeks gespielt hat. Ausfaelle, die laenger zurueckliegen, sind bekannt und laufen nicht mehr
  const FRISCH = 96 * 36e5; let dabei = null;
  async function gespielt(w) {
    if (dabei?.w === w) return dabei.s; const s = new Set(), ws = [w - 1, w - 2].filter(x => x > 0); if (ws.length < 2) return null;
    try { for (const l of await Promise.all(ws.map(x => hole(`https://api.sleeper.com/stats/nfl/${jetzt}/${x}?season_type=regular${['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('')}`)))) for (const y of l) if (y.stats?.gp > 0) s.add(y.player_id); } catch { return null; }
    if (!s.size) return null; dabei = {w, s}; return s;
  }
  // nur: Set der BNFL-Teams, die noch spielen (null: alle)
  const besitzVon = nur => nur ? Object.fromEntries(Object.entries(besitz()).filter(([, t]) => nur.has(t))) : besitz();
  const imSpiel = {};  // im laufenden Spiel verletzt: Week|Spieler -> [Status, Zeit], auch fuer Matchup und Aufstellung
  async function led(w, live, nur) {  // -> {status, news, eilig}
    const wem = besitzVon(nur), start = new Set(Object.values(LIVE.st || {}).flat()), eilig = [], spiel = id => { const k = NF.team(id); return k && NF.inWoche(w, k); }, bau = (id, x) => ({meld: true, id, t: wem[id], name: sp(id)[0], href: url('news', wem[id]), ...x});
    const l = await hole(`https://api.sleeper.com/projections/nfl/${jetzt}/${w}?season_type=regular${['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('')}`).catch(() => null);
    const jetztStand = l ? Object.fromEntries(l.filter(y => wem[y.player_id]).map(y => [y.player_id, {s: y.player?.injury_status || '', wo: y.player?.injury_body_part || '', u: y.player?.news_updated || 0}])) : stand || {};
    const zeile = (id, y) => bau(id, {z: y.u, kopf: RAUS.test(y.s) ? 'OUT' : y.s === 'Doubtful' ? 'D' : 'Q', art: RAUS.test(y.s) ? 'aus' : 'frag', text: VERL[y.s] + teil(y.wo)});
    if (stand && l) for (const [id, y] of Object.entries(jetztStand)) if (stand[id] && start.has(id) && (RAUS.test(y.s) || y.s === 'Doubtful') && stand[id]?.s !== y.s && !(RAUS.test(stand[id]?.s) && RAUS.test(y.s)) && spiel(id)?.st !== 'post' && !gemeldet.has(id + y.s)) { gemeldet.add(id + y.s); eilig.push(zeile(id, y)); }
    stand = jetztStand; const zuletzt = await gespielt(w), langeRaus = id => !!zuletzt && !zuletzt.has(id); const rang = ([id, y]) => (start.has(id) ? 0 : 4) + (RAUS.test(y.s) ? 0 : y.s === 'Doubtful' ? 1 : 2);
    const status = Object.entries(stand).filter(([id, y]) => { const g = spiel(id); return VERL[y.s] && g && g.st !== 'post' && (g.st === 'in' ? y.u > +g.d - 3 * 36e5 : Date.now() - y.u < NEU) && !(RAUS.test(y.s) && langeRaus(id)) && (start.has(id) ? g.st === 'pre' || RAUS.test(y.s) : g.st === 'pre' && y.s === 'Out' && Date.now() - y.u < 864e5); }).sort((a, b) => rang(a) - rang(b)).slice(0, 6).map(([id, y]) => zeile(id, y));
    let news = [];
    try {
      await lade(live ? 3 * 6e4 : ALT); const ids = Object.keys(wem).map(id => [id, finde(id)?.d || 0]).filter(x => x[1] > Date.now() - NEU).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]); if (live) delete N.led;
      const alle = (await meldungen('led', ids, 60)).filter(y => !y.lang && y.art !== 'Video' && y.d > Date.now() - NEU && !(y.art === 'Fitness' && langeRaus(y.id) && !/activat|designated|cleared|practic/i.test(y.h))), je = new Set(status.map(y => y.id)), team = {}, w1 = y => y.art === 'Leistung' ? 1 : 0;
      // Im Spiel verletzt: Rotowire meldet das schneller als der Status
      for (const y of alle) { const g = spiel(y.id), aus = /\b(ruled out|won't return|will not return)\b/i.test(y.h), frag = /\b(questionable|doubtful) to return\b/i.test(y.h); if (!(aus || frag) || g?.st !== 'in' || y.d < +g.d) continue; const wo = /\(([a-z]+)\)/i.exec(y.h)?.[1] || '', x = bau(y.id, {z: y.d, kopf: aus ? 'OUT' : /doubtful to return/i.test(y.h) ? 'D' : 'Q', art: aus ? 'aus' : 'frag', text: (aus ? 'Kehrt nicht zurück' : 'Rückkehr fraglich') + teil(wo.charAt(0).toUpperCase() + wo.slice(1).toLowerCase())}); if (!(imSpiel[`${w}|${y.id}`]?.[1] >= y.d)) imSpiel[`${w}|${y.id}`] = [aus ? 'Out' : x.kopf === 'D' ? 'Doubtful' : 'Questionable', y.d]; if (!je.has(y.id)) { je.add(y.id); status.unshift(x); } if (start.has(y.id) && Date.now() - y.d < 9e5 && !gemeldet.has(y.id + 'Out') && !gemeldet.has(y.id + x.art)) { gemeldet.add(y.id + x.art); if (aus) gemeldet.add(y.id + 'Out'); eilig.push(x); } }
      // Nur Frisches zu Spielern, deren Team in dieser Week noch spielt oder gerade spielt, und nie Spielberichte. Ist die Week vorbei, zaehlen die letzten zwei Tage
      const alleAus = Object.keys(wem).every(id => (spiel(id)?.st || 'post') === 'post');
      news = alle.filter(y => !w1(y) && (alleAus ? y.d > Date.now() - NEU : ['pre', 'in'].includes(spiel(y.id)?.st) && y.d > Date.now() - (live ? 3 : 48) * 36e5)).sort((a, b) => w1(a) - w1(b) || b.d - a.d).filter(y => !je.has(y.id) && !(team[wem[y.id]] >= 1) && je.add(y.id) && (team[wem[y.id]] = 1)).slice(0, live ? 4 : 6).map(y => bau(y.id, {kopf: 'News', art: 'news', en: y.h, text: ersterSatz(y.h), z: y.d, leistung: !!w1(y), q: y.q.split(' ')[0]}));
      if (DEUTSCH.sprache === 'de') await Promise.all(news.map(async y => { const x = await Promise.race([DEUTSCH.text(y.en), new Promise(ok => setTimeout(() => ok(y.en), 5000))]); if (x !== y.en) y.text = ersterSatz(x.replace(/ Quelle: .*$/, '')); }));
    } catch {}
    return {status: status.slice(0, 6), news, eilig: eilig.slice(0, 3)};
  }
  // LED-Anzeige ohne Live-Spiele: News zu den eigenen Spielern und die grossen Schlagzeilen zu NFL-Spielern von ESPN, beides hoechstens zwei Tage alt. Keine Spielberichte
  const deutsch = (l, n = 95) => DEUTSCH.sprache !== 'de' ? l : Promise.all(l.map(async y => { const x = await Promise.race([DEUTSCH.text(y.en), new Promise(ok => setTimeout(() => ok(y.en), 6000))]); if (x !== y.en) y.text = n > 95 ? kurz(x, n).replace(' …', '...') : ersterSatz(x.replace(/ Quelle: .*$/, '')); return y; }));
  // Trades und Draft aus der ganzen NFL, unabhaengig davon, welche BNFL-Teams noch spielen: Schlagzeilen von ESPN und die amtliche Liste der Transaktionen
  const NAME32 = Object.fromEntries('ARI Arizona Cardinals|ATL Atlanta Falcons|BAL Baltimore Ravens|BUF Buffalo Bills|CAR Carolina Panthers|CHI Chicago Bears|CIN Cincinnati Bengals|CLE Cleveland Browns|DAL Dallas Cowboys|DEN Denver Broncos|DET Detroit Lions|GB Green_Bay Packers|HOU Houston Texans|IND Indianapolis Colts|JAX Jacksonville Jaguars|KC Kansas_City Chiefs|LAC Los_Angeles Chargers|LAR Los_Angeles Rams|LV Las_Vegas Raiders|MIA Miami Dolphins|MIN Minnesota Vikings|NE New_England Patriots|NO New_Orleans Saints|NYG New_York Giants|NYJ New_York Jets|PHI Philadelphia Eagles|PIT Pittsburgh Steelers|SEA Seattle Seahawks|SF San_Francisco 49ers|TB Tampa_Bay Buccaneers|TEN Tennessee Titans|WAS Washington Commanders'.split('|').map(x => { const [k, o, n] = x.split(' '); return [k, [o.replace('_', ' '), n]]; }));
  const RUNDE = {first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th'}, RD = Object.keys(RUNDE).join('|'), teamAus = s => { const e = Object.entries(NAME32); return e.find(([, [, n]]) => s.includes(n))?.[0] || (l => l.length === 1 ? l[0][0] : '')(e.filter(([, [o]]) => s.includes(o))); };
  const gegenwert = s => s.replace(new RegExp(`(?:an? )?(conditional )?(20\\d\\d )?(${RD})- and (${RD})-round (?:draft )?picks`, 'g'), (_, c, j, a, b) => `${RUNDE[a]}- und ${RUNDE[b]}-Round-Pick${j ? ' ' + j.trim() : ''}`).replace(new RegExp(`(?:an? )?(conditional )?(20\\d\\d )?(conditional )?(${RD})-round (?:draft )?(?:pick|selection)`, 'g'), (_, c, j, c2, a) => `${c || c2 ? 'Conditional ' : ''}${RUNDE[a]}-Round-Pick${j ? ' ' + j.trim() : ''}`).replace(/\bdraft considerations\b/g, 'Draft Considerations').replace(/,? and /g, ' und ').replace(/\.$/, '');
  const LEUTE = /\b(?:QB|RB|FB|WR|TE|OL|OT|OG|C|G|T|LN|DL|DE|DT|NT|EDGE|LB|ILB|OLB|CB|DB|S|FS|SS|K|P|LS) ([A-Z][\w.'’-]+(?: [A-Z][\w.'’-]+)+)/g, leute = s => [...(s || '').matchAll(LEUTE)].map(m => m[1]);
  function trades(l) {  // [{date, description, team}] -> je Trade ein Eintrag, auch wenn ihn beide Teams melden
    const da = new Set(), aus = [], AB = 'Signed|Signing|Waived|Waiving|Released|Placed|Activated|Claimed|Re-signed|Promoted|Designated|Elevated|Reverted|Reinstated|Acquired|Terminated|Announced|Named|Traded|Agreed|Cut|Fired|Hired';
    // Erst die Trades, bei denen beide Teams eindeutig sind (nur "Los Angeles" oder "New York" reicht nicht), dann der Rest
    for (const klar of [true, false]) for (const y of l) for (const m of String(y.description || '').matchAll(new RegExp(`Traded (.+?) to (?:the )?(.+?)(?: (?:in exchange )?for (.+?))?\\.?(?= (?:${AB}) |$)`, 'g'))) {
      const wer = leute(m[1]), zurueck = leute(m[3]), alle = [...wer, ...zurueck]; if (!alle.length || alle.some(n => da.has(glatt(n)))) continue; let von = TEAMID[y.team?.id] || '', an = teamAus(m[2]), n = wer[0], rest = m[1], dafuer = m[3] || '';
      if (!n) { n = zurueck[0]; [von, an] = [an, von]; rest = m[3]; dafuer = m[1]; } const mit = gegenwert(rest.replace(new RegExp(`(?:^|, | and )?[A-Z]{1,4} ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:,? and |, )?`), '')), T2 = (k, o) => k ? `den ${NAME32[k][1]}` : o; if (klar ? !von || !an : !von && !an) continue; alle.forEach(n => da.add(glatt(n)));
      aus.push({meld: true, id: `trade-${glatt(n)}`, wer: n, t: '', nfl: true, name: n, q: an, href: '#nfl', kopf: 'Trade', art: 'trade', text: kurz(`${mit ? `Mit ${mit} von` : 'Von'} ${T2(von, m[2])} zu ${T2(an, m[2])}${dafuer ? ` für ${gegenwert(dafuer)}` : ''}`, 150).replace(' …', '...'), z: Date.parse(y.date)});
    } return aus;
  }
  async function ligaNews(j, roh) {
    const titel = (j?.articles || []).filter(a => a.type === 'HeadlineNews' && !a.premium && Date.parse(a.published) > Date.now() - NEU).map(a => {
      const h = String(a.headline).trim(), c = a.categories || [], draft = /\b(NFL draft|mock draft|draft (?:pick|class|order|board|prospect)s?|draft|top[- ]\d+ pick|1st[- ]round|first[- ]round|combine)\b/i.test(h) && !/fantasy|dynasty|undrafted|best ball/i.test(h), trade = /\b(trade[sd]?|trading|acquir\w+)\b/i.test(h) && !/fantasy|dynasty/i.test(h); if (!draft && !trade) return null;
      const n = c.filter(y => y.type === 'athlete' && y.description).map(y => y.description).find(y => h.includes(y) || h.includes(y.replace(/ (Jr|Sr|I{2,3})\.?$/, '').split(' ').pop())) || '', q = TEAMID[c.find(y => y.type === 'team' && c.some(z => z.type === 'league' && z.description === 'NFL') && Object.values(NAME32).some(([o, m]) => y.description === `${o} ${m}`))?.teamId] || '';
      return {meld: true, id: `liga-${h}`, wer: n, t: '', nfl: true, name: n || (q ? NAME32[q].join(' ') : trade ? 'NFL Trade' : 'NFL Draft'), q, href: '#nfl', kopf: trade ? 'Trade' : 'Draft', art: trade ? 'trade' : 'draft', en: h.replace(/^Sources?: /, ''), text: h, z: Date.parse(a.published)}; }).filter(Boolean);
    const amtlich = await hole('https://site.api.espn.com/apis/site/v2/sports/football/nfl/transactions?limit=100').then(x => trades((x.transactions || []).filter(y => Date.parse(y.date) > Date.now() - NEU))).catch(() => []), je = new Set();
    // Meldet beides denselben Trade, gewinnt die amtliche Liste, denn dort steht auch der Gegenwert
    const l = [...amtlich, ...titel].filter(y => { const k = y.wer ? y.art + glatt(y.wer) : y.id; return !je.has(k) && je.add(k); }).sort((a, b) => b.z - a.z).slice(0, 9); if (!roh) await deutsch(l.filter(y => y.en), 150); return l;
  }
  async function extra(t, nur, roh) {  // roh: ohne Uebersetzung
    // Meldungen zum Einsatz in einem Spiel, das schon vorbei ist, interessieren nicht mehr
    const vorbei = y => { const k = NF.team(y.id), g = k && NF.stand && NF.inWoche(NF.stand.w, k); return y.art === 'Fitness' && g?.st === 'post' && y.d < +g.d + 36e5; };
    const wem = besitzVon(nur), eigen = async () => { if (!TEAMS.includes(t) || nur && !nur.has(t)) return []; const je = new Set(), l = (await meldungen(`led-${t}`, spieler(t), 60)).filter(y => !y.lang && y.art !== 'Video' && y.art !== 'Leistung' && y.d > Date.now() - NEU && !vorbei(y)).sort((a, b) => b.d - a.d).filter(y => !je.has(y.id) && je.add(y.id)).slice(0, 6); return deutsch(l.map(y => ({meld: true, id: y.id, t, name: sp(y.id)[0], href: url('news', t), kopf: 'Dein Team', art: 'mein', en: y.h, text: ersterSatz(y.h), z: y.d}))); };
    const holen = hole('https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=100'), gross = async () => {
      const j = await holen, je = new Set(), ernst = /\b(suspen\w+|torn|tear|surgery|trade[ds]?|sign(?:s|ed)?|retir\w+|released?|waived?|season-ending|injured reserve|out for|to miss|expected to|activated|return(?:s|ed)?|benched|starter|MVP|record)\b/i;
      const l = (j.articles || []).filter(a => a.type === 'HeadlineNews' && !a.premium && Date.parse(a.published) > Date.now() - NEU).map(a => {
        const c = a.categories || [], n = c.filter(y => y.type === 'athlete' && y.description).map(y => y.description).find(y => a.headline.includes(y) || a.headline.includes(y.replace(/ (Jr|Sr|I{2,3})\.?$/, '').split(' ').pop())); if (!n) return null;
        const id = vonName(n) || ''; if (nur && !wem[id]) return null; const e = E?.get(glatt(n))?.[0]; return {meld: true, id: id || n, t: wem[id] || '', nfl: !wem[id], name: n, q: wem[id] ? '' : e?.v || TEAMID[c.find(y => y.type === 'team')?.teamId] || '', href: wem[id] ? url('news', wem[id]) : '#nfl', kopf: 'NFL', art: 'nfl', en: a.headline.replace(/season-ending ([\w' ]*?)surgery/i, '$1surgery and is out for the season').replace(/^Sources?: /, ''), text: a.headline, z: Date.parse(a.published), r: (wem[id] ? 3 : e?.p ? 1 : 0) + (ernst.test(a.headline) ? 2 : 0)}; }).filter(y => y && !je.has(y.id) && je.add(y.id)).sort((a, b) => b.r - a.r || b.z - a.z).slice(0, 6);
      return roh ? l : deutsch(l, 150);
    };
    holen.catch(() => {}); await lade().catch(() => {}); const [a, b, c] = await Promise.all([eigen().catch(() => []), gross().catch(() => []), holen.catch(() => null).then(j => ligaNews(j, roh)).catch(() => [])]), schon = new Set(c.map(y => y.en).filter(Boolean)), weg = new Set(c.filter(y => y.wer && y.art === 'trade').map(y => glatt(y.wer)));
    return {eigen: a, gross: b.filter(y => !schon.has(y.en) && !(/\btrade/i.test(y.en) && weg.has(glatt(y.name)))), liga: c};
  }
  // Fuer die Mitteilungen aufs Geraet: frische News zu allen Spielern der BNFL-Teams und die grossen der NFL, noch auf Englisch. Uebersetzt wird erst, was wirklich verschickt wird
  async function frisch(alter = 12 * 36e5) {
    await lade(5 * 6e4); const ab = Date.now() - alter, wem = besitz(), je = new Set(), ids = Object.keys(wem).map(id => [id, finde(id)?.d || 0]).filter(x => x[1] > ab).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]); delete N.push;
    const l = ids.length ? (await meldungen('push', ids, 80)).filter(y => !y.lang && y.art !== 'Video' && y.art !== 'Leistung' && y.d > ab).sort((a, b) => b.d - a.d).filter(y => !je.has(y.id) && je.add(y.id)) : [], e = await extra('', null, true);
    return {news: l.map(y => ({id: y.id, t: wem[y.id], n: sp(y.id)[0], art: y.art, en: y.h, z: y.d})), nfl: [...e.liga.filter(y => y.art === 'trade'), ...e.gross.filter(y => y.r > 1)].filter(y => y.z > ab).map(y => ({id: y.nfl ? '' : y.id, t: y.t || '', n: y.name, ...(y.en ? {en: y.en} : {text: y.text}), k: y.id, z: y.z}))};
  }
  const aufDeutsch = l => deutsch(l.map(en => ({en, text: en})), 170).then(r => r.map(y => y.text));
  // Spieler eines Teams mit Meldungen seit einem Zeitpunkt, fuer die Mitteilungspunkte
  const seit = (t, z) => spieler(t).filter(id => neu(id) && finde(id).d > z).length;
  return {frisch, aufDeutsch, neu, seit, fenster, lade, led, imSpiel, extra, trades, nachricht, vonName, match, get da() { return !!E; }};
};
