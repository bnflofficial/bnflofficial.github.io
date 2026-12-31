'use strict';
// NFL-Spiele im Detail: Boxscore, Scoring und Teamstatistik fuer jedes begonnene Spiel, dazu eine LED-Anzeige mit den Plays der BNFL-Spieler.
// Quelle: Spielbericht von ESPN. Er wird nur fuer Spiele geladen, die gerade zu sehen oder aufgeklappt sind, bei laufenden alle 20 Sekunden neu
window.PLAYS = ({NF, NFLF, esc, sp, zahl, zeige, LB}) => {
  const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=', KZ = {WSH: 'WAS', JAC: 'JAX', LA: 'LAR'}, kz = k => KZ[k] || k, L = LB.led, H = L.H, {text, breit, pixel, flaeche, leer} = L;
  const lager = {}, spiele = {}, reiter = {}, seite = {}, r2 = v => Math.round(v * 100) / 100, frei = matchMedia('(prefers-reduced-motion:reduce)');  // lager: Spiel -> {z, j, p, zuege}
  const live = g => (NF.spiel(g.id) || g).st === 'in', wurzel = document.documentElement;
  function lade(id, alter = 2e4) {
    const x = lager[id] ??= {z: 0}, g = NF.spiel(id) || spiele[id]; if (x.p) return x.p; const alt = Date.now() - x.z;
    if (x.j ? x.ende || alt < alter : alt < 2e4 && x.fehler) return Promise.resolve(x);
    return x.p = fetch(API + id).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(j => { x.j = j; x.fehler = false; x.ende = g?.st === 'post' && j.header?.competitions?.[0]?.status?.type?.state === 'post'; x.zuege = null; }).catch(() => { x.fehler = true; }).then(() => { x.z = Date.now(); x.p = null; male(id); return x; });
  }

  // ---------- Spielzuege lesen: aus dem Text von ESPN werden Aktionen einzelner Spieler samt Punkten nach den Regeln der Liga
  const N = `[A-Z][A-Za-z']{0,3}\\.\\s?(?:St\\.\\s?)?[A-Z][A-Za-z'’-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?`, RP = new RegExp(`(${N}) pass (?:short |deep )?(?:left |right |middle )?to (${N})`), RL = new RegExp(`(${N}) (?:left (?:end|tackle|guard)|right (?:end|tackle|guard)|up the middle|scrambles|rushes|kneels|to )`), RI = new RegExp(`(${N}) pass .*?INTERCEPTED by (${N})`), RS = new RegExp(`(${N}) sacked .*?for (-?\\d+) yards?(?: \\(([^)]*)\\))?`), RF = new RegExp(`(${N}) (\\d+) yard field goal is (GOOD|No Good|BLOCKED)`, 'i');
  function lies(t, art = '') {  // -> [{n: Kurzname, seite: 'o' Angriff oder 'd' Abwehr, was, p: Punkte, td}], n = '*' steht fuer die ganze Defense
    if (!t || /NULLIFIED|No Play/i.test(t)) return []; if (/REVERSED/.test(t)) t = t.split(/REVERSED\.?/).pop();
    t = t.replace(/^.*?reported in as eligible\.\s*/, '').replace(/^\s*(\([^)]*\)\s*)+/, '').trim(); let m; const l = [], o = (n, was, p, td) => l.push({n, seite: 'o', was, p: r2(p), td}), d = (n, was, td) => l.push({n, seite: 'd', was, td}), ort = (k, y) => k === 'A' ? y : 100 - y,
      weit = s => {  // bei einer Strafe zaehlen die Yards nur bis zu dem Punkt, an dem sie verhaengt wurde
        const y = /for no gain/.test(s) ? 0 : +(/for (-?\d+) yards?/.exec(s)?.[1] ?? 0), a = /(?:to|at) (?:([A-Z]{2,3}) )?(\d+) for /.exec(s), b = /PENALTY on .*?enforced at (?:([A-Z]{2,3}) )?(\d+)/.exec(t); if (!a || !b) return y;
        const w = a[1] || b[1], p = m => m[1] ? ort(m[1] === w ? 'A' : 'B', +m[2]) : 50; return y - Math.abs(p(a) - p(b));
      };
    if (m = RF.exec(t)) { const y = +m[2], gut = /^good$/i.test(m[3]); o(m[1], gut ? `${y} Yd Field Goal` : `${y} Yd daneben`, gut ? y >= 60 ? 6 : y >= 50 ? 5 : y >= 40 ? 4 : 3 : -2); return l; }
    if (/ punts | kicks |onside/.test(t) || /two-point|TWO-POINT/i.test(t.split('.')[0])) { if (/TOUCHDOWN/.test(t)) d('*', 'Return', true); return l; }
    if (m = RI.exec(t)) { const td = /TOUCHDOWN/.test(t); o(m[1], 'Interception', td ? -3 : -2); d(m[2], 'Interception', td); d('*', 'Interception', td); return l; }
    if (/ pass incomplete| spiked /.test(t)) return l;
    const i = t.indexOf('FUMBLES'), h = i < 0 ? t : t.slice(0, i), td = /TOUCHDOWN/.test(h) || i >= 0 && /, and recovers at [^.]*\. TOUCHDOWN/.test(t), weg = i >= 0 && /RECOVERED by/.test(t.slice(i)); let traeger = '';
    if (m = RS.exec(h)) { traeger = m[1]; const w = (m[3] || '').split(/;|,| and /).map(x => x.trim()).filter(x => new RegExp(`^${N}$`).test(x)); w.forEach(n => d(n, w.length > 1 ? 'Half Sack' : 'Sack')); d('*', 'Sack'); }
    else if (m = RP.exec(h)) { const y = weit(h.slice(m.index)); o(m[1], `${y} Yd Pass`, y * .04 + (td ? 6 : 0), td); o(m[2], `${y} Yd Catch`, 1 + y * .1 + (td ? 6 : 0), td); traeger = m[2]; }
    else if (!/ pass /.test(h) && (m = RL.exec(h))) { const y = weit(h.slice(m.index)); o(m[1], `${y} Yd Rush`, y * .1 + (td ? 6 : 0), td); traeger = m[1]; }
    const rest = i >= 0 && !weg && /recovered by [A-Z]+-\S+ at [^.]*\. (.*)/.exec(t.slice(i))?.[1]; if (rest && RP.test(rest)) l.push(...lies(rest));
    if (i >= 0 && traeger) { o(traeger, weg ? 'Fumble Lost' : 'Fumble', weg ? -2 : -1); if (weg) d('*', 'Fumble Recovery', /TOUCHDOWN/.test(t.slice(i))); }
    return l;
  }
  const kader = k => Object.entries(NF.kader).filter(([id]) => NF.team(id) === k).map(([id, x]) => ({id, t: x.t, bank: !!x.art, n: sp(id)[0], pos: sp(id)[1]}));
  // Aktionen eines Spielzugs, die zu einem Spieler der BNFL gehoeren
  function zuordnen(z, off, def, ka, kd) {
    return lies(z.text, z.art).flatMap(a => { const l = a.seite === 'o' ? ka : kd, x = a.n === '*' ? l.find(y => y.pos === 'DEF') : l.find(y => y.pos !== 'DEF' && LB.passt(a.n, y.n) && (a.seite === 'o' || /^(DL|DE|DT|LB|DB|CB|S)$/.test(y.pos))); return x ? [{...a, id: z.id, sp: x, nr: z.nr}] : []; });
  }
  function aktionen(id) {
    const x = lager[id], g = NF.spiel(id) || spiele[id], KA = {}, von = k => KA[k] ??= kader(k); if (!x?.j) return null;
    if (!x.zuege) { const wer = Object.fromEntries((x.j.header?.competitions?.[0]?.competitors || []).map(c => [c.team.id, kz(c.team.abbreviation)])), dr = x.j.drives || {}, alle = [...(dr.previous || []), ...(dr.current && !(dr.previous || []).some(p => p.id === dr.current.id) ? [dr.current] : [])], da = new Set(); let nr = 0;
      x.zuege = alle.flatMap(d => (d.plays || []).flatMap(p => { const pid = String(p.id), off = wer[p.start?.team?.id] || wer[d.team?.id]; if (da.has(pid) || !off) return []; da.add(pid); const def = off === g.a.k ? g.h.k : g.a.k; return zuordnen({id: pid, text: p.text, art: p.type?.text || '', nr: nr++}, off, def, von(off), von(def)); })); x.da = da; }
    const z = g.zug, neu = x.neu ??= []; if (g.st === 'in' && z?.team && !neu.some(y => y.id === z.id)) neu.push(z);  // neue Spielzuege stehen im Spielstand frueher als im Bericht
    x.neu = neu.filter(y => !x.da.has(String(y.id))).slice(-15);
    return [...x.zuege, ...x.neu.flatMap((y, i) => { const def = y.team === g.a.k ? g.h.k : g.a.k; return zuordnen({...y, nr: 1e6 + i}, y.team, def, von(y.team), von(def)); })];
  }
  // Laufend: die letzten zwoelf Plays, das neueste zuerst. Beendet: die zwoelf wichtigsten
  const wert = a => a.p ?? (a.td ? 8 : /Halber/.test(a.was) ? 1.5 : 2.5);
  function auswahl(id) { const l = (aktionen(id) || []).filter(a => a.p == null || Math.abs(a.p) >= .5); return live({id}) ? l.slice(-12).reverse() : [...l].sort((a, b) => Math.abs(wert(b)) - Math.abs(wert(a))).slice(0, 12); }

  // ---------- LED-Anzeige: gleiche Pixel wie das grosse Laufband
  const baender = {}, kurz = n => n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV)$/, '').split(' ').slice(1).join(' ') || n;
  function zugBlock(x, l, a) {
    const s = a.sp, gr = a.p == null ? a.td ? 'TOUCHDOWN' : '' : `${a.p > 0 ? '+' : a.p < 0 ? '-' : ''}${zahl(Math.abs(a.p))}`, n = s.pos === 'DEF' ? `${s.id} Defense` : kurz(s.n), b1 = 36 + Math.max(breit(s.t), gr ? breit(gr, 2) : 0) + 10, b2 = Math.max(breit(n), breit(a.was)) + (s.bank ? breit('Bank') + 10 : 0) + 8; let q = l;
    if (a.td) { x.fillStyle = L.ROT; x.fillRect(q, 0, 30, H); text(x, 'TD', q + 4, 7, L.WEISS, 2); q += 30; } flaeche(x, q, b1 + b2, s.t); const c = pixel(s.t); if (c) x.drawImage(c, q + 1, -1);
    text(x, s.t, q + 36, gr ? 2 : 11, L.WEISS); if (gr) text(x, gr, q + 36, 12, a.p < 0 ? L.ROT : L.GRUEN, 2); text(x, n, q + b1, 4, L.GOLD); text(x, a.was, q + b1, 16, L.WEISS); if (s.bank) text(x, 'Bank', q + b1 + b2 - breit('Bank') - 6, 4, L.GRAU); return (a.td ? 30 : 0) + b1 + b2;
  }
  function baue(b) {
    const x0 = b.c.getContext('2d'), g = {id: b.id}, da = lager[b.id], l = da?.j ? auswahl(b.id) : [], an = live(g), rot = an ? 'Live' : 'Highlights'; x0.clearRect(0, 0, b.c.width, H); let q = 0; b.offen = false; b.stopp = [];
    const w = breit(rot) + 12; x0.fillStyle = an ? L.ROT : '#4b3bd0'; x0.fillRect(0, 0, w, H); text(x0, rot, 6, 11, L.WEISS); q = w + 8; b.stopp.push(0);
    if (!l.length) q = text(x0, !da?.j ? da?.fehler ? 'Plays gerade nicht erreichbar' : 'Plays werden geladen' : an ? 'Noch kein Play eines BNFL-Spielers' : 'Kein Play eines BNFL-Spielers', q, 11, L.GRAU) + 60;
    for (const a of l) { if (q > b.c.width - 500) break; if (!pixel(a.sp.t)) b.offen = true; b.stopp.push(q); q += zugBlock(x0, q, a) + 6; }
    b.lang = q + 6; b.neu = true; const s = `${an ? 'Letzte Plays' : 'Highlights'} der BNFL-Spieler: ${l.map(a => `${a.sp.t}, ${a.sp.pos === 'DEF' ? a.sp.id + ' Defense' : a.sp.n}, ${a.td ? 'Touchdown, ' : ''}${a.was}`).join('. ') || 'noch keine'}`; if (b.el.getAttribute('aria-label') !== s) b.el.setAttribute('aria-label', s);
  }
  const seher = new IntersectionObserver(l => l.forEach(e => { const b = baender[e.target.dataset.nfband]; if (b) { b.sicht = e.isIntersecting; if (b.sicht) { lade(b.id); b.neu = true; } } }), {rootMargin: '80px'});
  function band(id) {
    if (baender[id]) return baender[id]; const el = document.createElement('div'), tafel = document.createElement('canvas'); el.className = 'nfled'; el.dataset.nfband = id; el.setAttribute('role', 'img'); el.append(tafel);
    const b = baender[id] = {id, el, tafel, bild: tafel.getContext('2d', {alpha: false}), c: leer(4200, H), weg: 0, letzt: -1, lang: 1, uhr: 0, stopp: [0]}; seher.observe(el); el.addEventListener('pointerenter', e => b.halt = e.pointerType === 'mouse'); el.addEventListener('pointerleave', () => b.halt = false); baue(b); return b;
  }
  function masse(b) { const d = devicePixelRatio || 1, w = b.el.clientWidth; if (!w || b.w === w && b.d === d) return; b.w = w; b.d = d; const P = b.P = Math.max(2, Math.round(2 * d)); b.sp = Math.ceil(w * d / P); b.tafel.width = b.sp * P; b.tafel.height = H * P; b.tafel.style.width = b.tafel.width / d + 'px'; b.tafel.style.height = b.tafel.height / d + 'px'; b.maske = L.maske(P, b.tafel.width, b.tafel.height); b.neu = true; }
  let z0 = 0; function takt(t) {
    requestAnimationFrame(takt); if (t - z0 < 24) return; const dt = Math.min(.1, (t - z0) / 1000); z0 = t; if (document.hidden) return;
    for (const b of Object.values(baender)) { if (!b.sicht || !b.el.isConnected) continue; masse(b); if (!b.maske) continue;
      if (frei.matches) { if ((b.uhr += dt) > 6) { b.uhr = 0; const n = b.stopp.find(s => s > b.weg); b.weg = n ?? 0; b.neu = true; } } else { b.fahrt = (b.fahrt || 0) + ((b.halt ? 0 : 1) - (b.fahrt || 0)) * Math.min(1, dt * 5); if (b.fahrt > .01) b.weg = (b.weg + dt * 30 * b.fahrt) % b.lang; }  // laeuft weich an und haelt weich
      const s = Math.floor(b.weg); if (s === b.letzt && !b.neu) continue; b.letzt = s; b.neu = false; const x = b.bild; x.fillStyle = '#0b0b12'; x.fillRect(0, 0, b.tafel.width, b.tafel.height); x.imageSmoothingEnabled = false;
      for (let q = -(s % b.lang); q < b.sp; q += b.lang) { const a = Math.max(0, -q), n = Math.min(b.lang - a, b.sp - Math.max(0, q)); if (n > 0) x.drawImage(b.c, a, 0, n, H, (q + a) * b.P, 0, n * b.P, H * b.P); } x.drawImage(b.maske, 0, 0); }
  }

  // ---------- Boxscore und Teamstatistik
  const GR = {passing: 'Passing', rushing: 'Rushing', receiving: 'Receiving', defensive: 'Defense', interceptions: 'Interceptions', fumbles: 'Fumbles', kicking: 'Kicking', punting: 'Punting', kickReturns: 'Kick Returns', puntReturns: 'Punt Returns'}, de = v => String(v ?? '–').replace(/(\d)\.(\d)/g, '$1,$2').replace(/^--$/, '–');
  const SPALTE = {'C/ATT': 'Comp/Att', YDS: 'Yds', AVG: 'Ø', LONG: 'Lang', TGTS: 'Targets', CAR: 'Rushes', REC: 'Rec', 'QB HTS': 'QB-Hits', SACKS: 'Sacks', TOT: 'Tackles', SOLO: 'Solo', NO: 'Anzahl', PTS: 'Pkt', FUM: 'Fumbles', LOST: 'Verloren', RTG: 'Rating', 'In 20': 'In 20'};
  const bruch = v => { const [a, b] = String(v).split('-').map(Number); return b ? a / b : 0; }, sek = v => { const [m, s] = String(v).split(':').map(Number); return m * 60 + (s || 0); };
  const ST = [['totalYards', 'Yards gesamt'], ['netPassingYards', 'Passing Yards'], ['rushingYards', 'Rushing Yards'], ['totalOffensivePlays', 'Plays'], ['yardsPerPlay', 'Yards pro Play'], ['firstDowns', '1st Downs'], ['thirdDownEff', '3rd Downs', bruch, v => v.replace('-', ' von ')], ['fourthDownEff', '4th Downs', bruch, v => v.replace('-', ' von ')], ['redZoneAttempts', 'Red Zone', bruch, v => v.replace('-', ' von ')], ['possessionTime', 'Ballbesitz', sek], ['turnovers', 'Turnovers'], ['sacksYardsLost', 'Sacks kassiert', v => +v.split('-')[0], v => v.split('-')[0]], ['totalPenaltiesYards', 'Penalties', v => +v.split('-')[0], v => v.replace(/^(\d+)-(\d+)$/, '$1 ($2 Yds)')]];
  const farbe = k => (NFLF[k] || ['#33406e'])[0], hell = k => { const [a, b] = NFLF[k] || ['#33406e', '#8fa0d0'], h = f => { const v = parseInt(f.slice(1), 16); return (v >> 16 & 255) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11; }; return /^#[0-9a-f]{6}$/i.test(b) && h(a) < 70 ? b : a; };
  function boxHTML(id) {
    const x = lager[id], g = NF.spiel(id) || spiele[id], j = x?.j; if (!j) return `<p class="leise" aria-live="polite">${x?.fehler ? 'Der Spielbericht ist gerade nicht erreichbar.' : 'Der Spielbericht wird geladen …'}</p>`;
    const zwei = [g.a, g.h], C = j.header?.competitions?.[0]?.competitors || [], T = k => (j.boxscore?.teams || []).find(t => kz(t.team.abbreviation) === k)?.statistics || [];
    if (reiter[id] === 'stats') {
      const w = (k, n) => T(k).find(s => s.name === n)?.displayValue, zeilen = ST.map(([n, name, f = v => +v || 0, zeig = v => v]) => { const [a, b] = zwei.map(t => w(t.k, n)); if (a == null || b == null) return ''; const [p, q] = [f(a), f(b)], s = p + q; return `<li><b>${de(zeig(a))}</b><span>${name}</span><b>${de(zeig(b))}</b><i style="--v:${s > 0 ? (p / s * 100).toFixed(1) : 50}%"></i></li>`; }).join('');
      return zeilen ? `<ul class="nfst" style="--n1:${hell(g.a.k)};--n2:${hell(g.h.k)}"><li class="k"><b>${esc(g.a.n)}</b><span></span><b>${esc(g.h.n)}</b></li>${zeilen}</ul>` : '<p class="leise">Noch keine Teamstatistik.</p>';
    }
    const ls = zwei.map(t => C.find(c => kz(c.team.abbreviation) === t.k)?.linescores || []), n = Math.max(4, ls[0].length, ls[1].length);
    const viertel = `<div class="scroll"><table class="nfv"><thead><tr><th class="l">Viertel</th>${Array.from({length: n}, (_, i) => `<th>${i < 4 ? i + 1 : 'OT'}</th>`).join('')}<th>Gesamt</th></tr></thead><tbody>${zwei.map((t, i) => `<tr><td class="l">${esc(t.n)}</td>${Array.from({length: n}, (_, q) => `<td>${esc(ls[i][q]?.displayValue ?? '–')}</td>`).join('')}<td><b>${t.p}</b></td></tr>`).join('')}</tbody></table></div>`;
    const wahl = seite[id] || g.a.k, P = (j.boxscore?.players || []).find(t => kz(t.team.abbreviation) === wahl)?.statistics || [];
    const tafeln = P.filter(s => s.athletes?.length).map(s => { const weg = s.labels.map((_, i) => s.athletes.every(a => /^-*$/.test(a.stats?.[i] ?? ''))), sp0 = l => l.filter((_, i) => !weg[i]); return `<div class="scroll"><table><thead><tr><th class="l">${GR[s.name] || esc(s.name)}</th>${sp0(s.labels).map(y => `<th>${esc(SPALTE[y] || y)}</th>`).join('')}</tr></thead><tbody>${s.athletes.map(a => `<tr><td class="l">${esc(a.athlete?.displayName || '')}</td>${sp0(s.labels.map((_, i) => a.stats?.[i])).map(v => `<td>${esc(de(v))}</td>`).join('')}</tr>`).join('')}${s.athletes.length > 1 && s.totals?.length ? `<tr class="su"><td class="l">Team</td>${sp0(s.labels.map((_, i) => s.totals[i])).map(v => `<td>${esc(de(v))}</td>`).join('')}</tr>` : ''}</tbody></table></div>`; }).join('');
    const sc = [...(j.scoringPlays || [])].reverse().map(p => { const k = kz(p.team?.abbreviation || ''); return `<li style="--nf:${farbe(k)}"><small>${p.period?.number > 4 ? 'OT' : `Q${p.period?.number}`} ${esc(p.clock?.displayValue || '')}</small><span><b>${esc(k)}</b> ${esc(p.text || '')}</span><strong>${p.awayScore}:${p.homeScore}</strong></li>`; }).join('');
    return `${viertel}${sc ? `<h4>Scoring</h4><ol class="nfsc">${sc}</ol>` : ''}<div class="nfbw" role="group" aria-label="Team wählen">${zwei.map(t => `<button type="button" data-bteam="${esc(id)}|${esc(t.k)}" aria-pressed="${t.k === wahl}" style="--nf:${farbe(t.k)}">${esc(t.n)}</button>`).join('')}</div>${tafeln || '<p class="leise">Noch keine Spielerstatistik.</p>'}`;
  }
  const kaesten = {}, quer = {};  // quer: seitlich geschobene Tabellen behalten ihre Stelle
  function fuelle(id) { const e = kaesten[id]; if (!e?.isConnected) return; const h = boxHTML(id); if (h !== e._h) { e.innerHTML = e._h = h; schieb(id, e); } }
  function schieb(id, e) { e.querySelectorAll('.scroll').forEach((s, i) => { const x = quer[id]?.[i]; if (x) s.scrollLeft = x; }); }
  function male(id) { fuelle(id); if (baender[id]?.el.isConnected) baue(baender[id]); }
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('scroll') && e.target.closest('.nfbox')) { const k = e.target.closest('.nfbox'); (quer[k.dataset.box] ??= {})[[...k.querySelectorAll('.scroll')].indexOf(e.target)] = e.target.scrollLeft; } }, true);
  function nachher() {  // nach jedem Neuzeichnen der Seite: Anzeigen und Kaesten wieder an ihren Platz haengen
    document.querySelectorAll('[data-led2]').forEach(e => { const b = band(e.dataset.led2); e.replaceWith(b.el); baue(b); });
    document.querySelectorAll('[data-box]').forEach(e => { const id = e.dataset.box; kaesten[id] = e; e._h = boxHTML(id); schieb(id, e); lade(id); });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-breiter]'), t = e.target.closest('[data-bteam]'), k = e.target.closest('.nfs');
    if (b) { const [id, r] = b.dataset.breiter.split('|'); reiter[id] = r; zeige(true); document.querySelector(`[data-breiter="${id}|${r}"]`)?.focus({preventScroll: true}); }
    else if (t) { const [id, r] = t.dataset.bteam.split('|'); seite[id] = r; fuelle(id); document.querySelector(`[data-bteam="${id}|${r}"]`)?.focus({preventScroll: true}); }
    else if (k) { const d = k.parentNode.querySelector('details'); if (d) d.open = !d.open; }
  });
  // Laufende Spiele frisch halten, der letzte Spielzug aus dem Spielstand kommt sofort dazu
  setInterval(() => { if (document.hidden) return; for (const b of Object.values(baender)) if (b.el.isConnected && b.sicht) { const g = NF.spiel(b.id); if (g?.st === 'in' || !lager[b.id]?.ende) lade(b.id, 6e4); const s = `${g?.st}|${g?.zug?.id}`; if (b.offen || s !== b.stand) { b.stand = s; baue(b); } } for (const [id, e] of Object.entries(kaesten)) if (e.isConnected) lade(id); }, 2000);
  requestAnimationFrame(takt);
  const REITER = [['box', 'Boxscore'], ['stats', 'Team-Stats'], ['bnfl', 'BNFL-Spieler']];
  return {nachher, boxHTML, lies, aktionen, lade, lager, auswahl, merke: g => { spiele[g.id] = g; }, reiter: id => reiter[id] || 'box', leiste: (id, bnfl) => `<div class="nfbr" role="group" aria-label="Ansicht">${REITER.filter(r => bnfl || r[0] !== 'bnfl').map(([k, n]) => `<button type="button" data-breiter="${esc(id)}|${k}" aria-pressed="${(reiter[id] || 'box') === k}">${n}</button>`).join('')}</div>`};
};
