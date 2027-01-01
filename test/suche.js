'use strict';
// Suche ueber die ganze Website: Spieler, BNFL-Teams, Duelle, Saisons und Weeks, NFL-Teams, Seiten, Rekorde und Regeln.
// Oeffnet ueber die Lupe im Hauptbalken oder mit den Tasten / und Strg+K
window.NFLNAME = {ARI: 'Arizona Cardinals', ATL: 'Atlanta Falcons', BAL: 'Baltimore Ravens', BUF: 'Buffalo Bills', CAR: 'Carolina Panthers', CHI: 'Chicago Bears', CIN: 'Cincinnati Bengals', CLE: 'Cleveland Browns', DAL: 'Dallas Cowboys', DEN: 'Denver Broncos', DET: 'Detroit Lions', GB: 'Green Bay Packers', HOU: 'Houston Texans', IND: 'Indianapolis Colts', JAX: 'Jacksonville Jaguars', KC: 'Kansas City Chiefs', LAC: 'Los Angeles Chargers', LAR: 'Los Angeles Rams', LV: 'Las Vegas Raiders', MIA: 'Miami Dolphins', MIN: 'Minnesota Vikings', NE: 'New England Patriots', NO: 'New Orleans Saints', NYG: 'New York Giants', NYJ: 'New York Jets', PHI: 'Philadelphia Eagles', PIT: 'Pittsburgh Steelers', SEA: 'Seattle Seahawks', SF: 'San Francisco 49ers', TB: 'Tampa Bay Buccaneers', TEN: 'Tennessee Titans', WAS: 'Washington Commanders'};
window.SUCHE = ({SL, G, O, T, D, TITEL, RETRO, ANZEIGE, datei, jetzt, saisons, woche, url, esc, logo, farbe, sp, posi, bowl, X, TC, NF}) => {
  const glatt = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const ART = ['Direkt', 'Teams', 'Spieler', 'NFL-Teams', 'Seiten', 'Saisons', 'Rekorde und Regeln'], MAX = [4, 6, 12, 5, 6, 6, 5], art = n => ART.indexOf(n);
  const ich = () => window.Cloud?.wer?.team || '', wo = {};
  const ordneZu = () => { for (const id in wo) delete wo[id]; for (const t in SL?.kader || {}) SL.kader[t].flat().forEach(id => { if (id && id !== '0') wo[id] = t; }); }; ordneZu(); addEventListener('bnfl-markt', ordneZu);
  const zeichen = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, SEITE = zeichen('<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>'), KAL = zeichen('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'), POKAL = zeichen('<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8"/>');
  const seiten = () => { const t = ich(); return [
    ['Startseite', '#start', 'home anfang banner news neu'], [`Week ${woche}`, url('saison', jetzt, 'spiele', woche), 'aktuelle woche spieltag matchup matches live'], ['Aufstellung', '#aufstellung', 'lineup check bank starter verletzt'], ['Who should I start?', '#starten', 'start sit hilfe starten vergleich experten matchup form aufstellen bank wen'],
    ...(t ? [[`Mein Team: ${t}`, url('team', t), 'mein kader'], ['Meine News', url('news', t), 'news neuigkeiten meldungen spieler verletzungen']] : []), ['Generelle News', url('news', 'alle'), 'news nfl alle teams neuigkeiten meldungen presse verletzungen'],
    ['Tabellen', url('saison', jetzt, 'tabelle'), 'standings division conference stand'], ['Playoffs', url('saison', jetzt, 'playoffs'), 'turnierbaum bracket draftoff'], ...(X.hatChance(jetzt) ? [['Playoff-Chance', url('saison', jetzt, 'chance'), 'rechner prozent']] : []), ...(X.hatRKS(jetzt) ? [['RKS', url('saison', jetzt, 'rks'), 'rookie keeper spot']] : []),
    ['Transfers', url('saison', jetzt, 'transfers'), 'waiver trades abgaenge zugaenge'], ...(FAN.nur ? [] : [['Waiver-Markt', '#waiver', 'spieler holen free agent antrag entlassen']]), ['Duell', '#duell', 'h2h head to head vergleich'], ['Draft Room', '#draftraum', 'mock draft live pick queue'], ['Draftboard', '#draft', 'picks draft'], ['Trade Evaluator', url('trade'), 'tausch rechner fair'], ...(FAN.nur ? [] : [['Trade-Angebote', url('trade', 'angebote'), 'angebot senden annehmen tausch'], ['My Waiver', url('waiver', 'antraege'), 'antraege laufend']]), ['Players', '#waiver', 'ranking spielerwerte beste freie spieler waiver free agents'], ['Verlauf im Markt', url('waiver', 'verlauf'), 'waiver reihenfolge zugaenge abgaenge'],
    ['Chat', '#chat', 'nachrichten schreiben coaches privat direktnachricht'], ['Keeperday', '#keeperday', 'keeper behalten'], ['NFL-Spielplan', '#nfl', 'spiele anstoss kickoff ergebnisse'], ['NFL-Tabellen', url('nfl', 'tabellen'), 'standings afc nfc division'], ['NFL-Statistiken', url('nfl', 'stats'), 'leader yards touchdowns passing rushing receiving'], ['Rekorde', '#rekorde', 'ewige tabelle bestwerte'], ['Ruhmeshalle', '#ruhmeshalle', 'hall of fame mvp awards coach of the year'], ['Regeln', '#regeln', 'regelwerk'], ['Instagram', '#instagram', 'insta poster'], ['Coach-Login', '#anmelden', 'anmelden einloggen pin']]; };
  let index = null, mitM = false;
  function baue() {
    const l = [], dazu = (a, n, u, ziel, wort, bild, stil = '', bonus = 0) => l.push({a: art(a), n, u, ziel, bild, stil, bonus, g: glatt(n), w: ` ${glatt(`${n} ${wort}`)}`});
    for (const t in T) { const alt = [...(RETRO[datei(t)] || []).map(r => r[2] || ''), ...Object.keys(ANZEIGE).filter(k => ANZEIGE[k] === t)], von = saisons.filter(s => G.some(g => g.s === s && (g.a === t || g.b === t))); dazu('Teams', t, T[t].aktiv ? 'Teamseite' : `Ehemaliges Team, ${von.at(-1) || ''}${von.length > 1 ? ` bis ${von[0]}` : ''}`, url('team', t), `${T[t].k} ${alt.join(' ')} team`, logo(t, 60), farbe(t), T[t].aktiv ? 3 : 0); }
    const da = new Set(), spieler = (id, n, p, v) => { if (da.has(id) || !n || n === id) return; da.add(id); const t = wo[id] || ''; dazu('Spieler', n, `${p === 'DEF' ? 'DEF' : `${p} ${v || ''}`}${t ? `, ${t}` : ', frei'}`, {id}, `${p} ${v || ''} ${window.NFLNAME[v] || ''}`, t ? logo(t, 60) : `<span class="supo">${posi(p)}</span>`, t ? farbe(t) : '', t ? 2 : 0); };
    for (const id in SL?.spieler || {}) spieler(id, ...SL.spieler[id]);
    if (TC?.M) { mitM = true; TC.M.alle.forEach(x => spieler(x.id, x.n, x.p, x.v)); }
    for (const k in window.NFLNAME) dazu('NFL-Teams', window.NFLNAME[k], `NFL, ${k}`, url('nfl', 'tabellen', k), `${k} nfl`, window.NLG?.logo(k) || `<span class="supo"><b>${k}</b></span>`, '', 6);
    seiten().forEach(([n, h, w]) => dazu('Seiten', n, 'Seite', h, w, SEITE, '', 1));
    saisons.forEach(s => { if (!TITEL[s] && s < jetzt) return; dazu('Saisons', `Saison ${s}`, 'Tabellen und Spiele', url('saison', s, 'tabelle'), `${s} season jahr tabelle spiele`, KAL); dazu('Saisons', bowl(s), TITEL[s]?.bb ? `${s}, Sieger ${TITEL[s].bb}` : `Saison ${s}`, url('saison', s, 'playoffs'), `${s} finale endspiel champion meister ${TITEL[s]?.bb || ''}`, POKAL); });
    (D.rekorde || []).forEach(r => { if (typeof r[2] === 'string' && r[3]) dazu('Rekorde und Regeln', r[2], `Rekord: ${r[3]}${r[4] != null ? `, ${typeof r[4] === 'number' ? r[4].toLocaleString('de-DE') : r[4]}` : ''}${r[5] ? `, ${r[5]}` : ''}`, '#rekorde', `rekord ${r[3]}`, POKAL); });
    X.regeln().forEach(r => dazu('Rekorde und Regeln', r.t, 'Regelwerk', '#regeln', `regel ${r.p}`, SEITE));
    index = l;
  }
  // Jedes Wort muss vorkommen. Treffer am Anfang des Namens zaehlen mehr als Treffer am Wortanfang oder mittendrin
  function finde(frage) {
    const q = glatt(frage), ws = q.split(' ').filter(Boolean); if (!ws.length) return []; if (!index || !mitM && TC?.M) baue();
    const l = []; for (const x of index) { let p = x.bonus, ok = true; for (const w of ws) { const i = x.w.indexOf(' ' + w); if (i >= 0) p += ` ${x.g}`.includes(' ' + w) ? 12 : 5; else if (w.length > 2 && x.w.includes(w)) p += x.g.includes(w) ? 3 : 1; else { ok = false; break; } } if (ok) l.push({x, p: p + (x.g === q ? 30 : x.g.startsWith(q) ? 12 : 0)}); }
    l.sort((a, b) => b.p - a.p || a.x.n.localeCompare(b.x.n, 'de'));
    const direkt = [], jahr = +(q.match(/\b20\d\d\b/)?.[0] || 0), w = +(q.match(/\b(?:week|woche|spieltag|w)\s*(\d{1,2})\b/)?.[1] || 0), s = jahr || jetzt, d = (n, u, ziel, bild, stil = '') => direkt.push({a: 0, n, u, ziel, bild, stil});
    const teams = [...new Set(ws.flatMap(x => x.length < 3 ? [] : index.filter(y => y.a === 1 && y.w.includes(' ' + x)).slice(0, 1).map(y => y.n)))];
    if (w && G.concat(O).some(g => g.s === s && g.w === w)) d(`Week ${w}, Saison ${s}`, 'Alle Spiele', url('saison', s, 'spiele', w), KAL); if (w && s === jetzt && w < 19) d(`NFL Week ${w}`, 'NFL-Spielplan', url('nfl', w), KAL);
    if (teams.length > 1) d(`${teams[0]} gegen ${teams[1]}`, 'Direktes Duell', url('duell', teams[0], teams[1]), logo(teams[0], 60), farbe(teams[0]));
    else if (teams.length && ws.length === 1 && T[teams[0]].aktiv && SL?.kader?.[teams[0]]) d(`${teams[0]}: Kader`, 'Kaderseite', url('kader', teams[0]), logo(teams[0], 60), farbe(teams[0]));
    const je = ART.map(() => []); direkt.forEach(x => je[0].push(x)); l.forEach(({x}) => { if (je[x.a].length < MAX[x.a]) je[x.a].push(x); });
    const best = Object.fromEntries(ART.map((_, a) => [a, l.find(y => y.x.a === a)?.p || 0])); return je.map((t, a) => [a, t]).filter(y => y[1].length).sort((a, b) => (b[0] ? best[b[0]] : 99) - (a[0] ? best[a[0]] : 99) || a[0] - b[0]);
  }

  let dlg = null, treffer = [], an = 0, zuletzt = '';
  const zeile = (x, i) => `<li role="option" id="su${i}" data-su="${i}" aria-selected="${i === an}" ${x.stil ? `style="${x.stil}"` : ''}><span class="sub">${x.bild}</span><span><b>${esc(x.n)}</b><small>${esc(x.u)}</small></span></li>`;
  function male(frage) {
    zuletzt = frage; an = 0; const g = frage.trim() ? finde(frage) : [[art('Seiten'), seiten().slice(1, 11).map(([n, h]) => ({n, u: '', ziel: h, bild: /Team:/.test(n) ? logo(ich(), 60) : SEITE, stil: ''}))]]; treffer = g.flatMap(y => y[1]); let i = 0;
    dlg.querySelector('.sul').innerHTML = treffer.length ? g.map(([a, l]) => `<li class="sug" role="presentation">${frage.trim() ? ART[a] : 'Schnellzugriff'}</li>${l.map(x => zeile(x, i++)).join('')}`).join('') : `<li class="suk" role="presentation">Nichts gefunden zu „${esc(frage)}“. Versuche einen Nachnamen, ein Team oder zum Beispiel „Week 7 2024“.</li>`; dlg.querySelector('.sul').scrollTop = 0; markiere();
  }
  function markiere() { dlg.querySelectorAll('[data-su]').forEach(e => e.setAttribute('aria-selected', +e.dataset.su === an)); const f = dlg.querySelector('input'); treffer.length ? f.setAttribute('aria-activedescendant', 'su' + an) : f.removeAttribute('aria-activedescendant'); }
  function los(i) { const x = treffer[i]; if (!x) return; dlg.close(); if (typeof x.ziel === 'string') { if (location.hash === x.ziel) scrollTo(0, 0); else location.hash = x.ziel; } else TC.oeffne(x.ziel.id); }
  function auf() {
    if (document.querySelector('dialog[open]')) return;
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'sud'; dlg.setAttribute('aria-label', 'Suche');
      dlg.innerHTML = `<div class="suf"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg><input type="search" role="combobox" aria-expanded="true" aria-controls="sul" aria-label="Website durchsuchen" placeholder="Spieler, Team, Week, Rekord …" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="button" class="knopf">Schließen</button></div><ul class="sul" id="sul" role="listbox" aria-label="Treffer"></ul>`; document.body.append(dlg);
      const f = dlg.querySelector('input'); f.addEventListener('input', () => male(f.value));
      dlg.addEventListener('keydown', e => { if (/^Arrow(Up|Down)$/.test(e.key) && treffer.length) { e.preventDefault(); an = (an + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length; markiere(); dlg.querySelector(`#su${an}`).scrollIntoView({block: 'nearest'}); } else if (e.key === 'Enter' && e.target === f) { e.preventDefault(); los(an); } });
      dlg.addEventListener('click', e => { const l = e.target.closest('[data-su]'); if (l) return los(+l.dataset.su); if (e.target === dlg || e.target.closest('button')) dlg.close(); });
      dlg.addEventListener('pointermove', e => { const l = e.pointerType === 'mouse' && e.target.closest('[data-su]'); if (l && +l.dataset.su !== an) { an = +l.dataset.su; markiere(); } });
    }
    dlg.showModal(); const f = dlg.querySelector('input'); f.value = ''; male(''); f.focus();
    TC?.lade?.().then(() => { if (dlg.open && zuletzt.trim() && !mitM) male(zuletzt); }, () => {});  // danach sind auch freie Spieler dabei
  }
  document.getElementById('suche')?.addEventListener('click', auf);
  addEventListener('keydown', e => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); auf(); } });
  return {auf, finde};
};
