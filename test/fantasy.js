'use strict';
// v2: eigene Aufstellungen ohne Sleeper. Fuer alle 16 Teams gilt nur, was auf dieser Seite aufgestellt wird. Punkte rechnen wir mit punktesystem.js selbst aus.
// Alle Seiten holen die Aufstellungen ueber denselben Abruf, deshalb setzen wir unsere Aufstellung genau dort ein: Match, LED-Anzeige, Teamseite und NFL-Seite ziehen von allein mit.
// Die Kader kommen aus markt.js. Noch von Sleeper: Spielerstatistiken, Projections und Verletzungen. Gespeichert wird vorerst nur in diesem Browser.
window.FAN = (() => {
  const NZ = window.NETZ;
  const SL = window.SLEEPER, HAUPT = 'CHEESIES', jetzt = Math.max(...Object.keys(SL.liga).map(Number)), liga = SL.liga[jetzt], KEY = 'bnfl-v2-aufstellung', ENDE = 17;
  let TEAM = SL.roster[jetzt];  // Teamnummer -> Name, app.js reicht die Anzeigenamen nach (HAWKS heisst dort GOHAWKS)
  const roh = {}, statL = {};  // roh: Woche -> Team -> {alle, start}
  const lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, merke = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };
  // ---------- Liga-Einstellungen. Was nicht gespeichert ist, kommt aus GRUND (so stand die Liga am 28.12.2026)
  const LK = 'bnfl-v2-liga', ARTEN = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'SFLEX', 'K', 'DEF', 'DL'], PSTD = {...window.PUNKTESYSTEM};
  const GRUND = {cs: [], platz: {QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, SFLEX: 0, K: 1, DEF: 1, DL: 1}, bank: 8, ir: 2, punkte: {}, waiver: {art: 'tabelle', budget: 100, gebot: 0, tage: 2, wann: 'do'}, trade: {ende: 10, frei: 'sofort', tage: 1, stimmen: 8, picks: 'ja', fenster: 'auto'}, korr: {}, log: []};
  const E = () => { let x = {}; try { x = JSON.parse(localStorage.getItem(LK)) || {}; } catch {} return {...structuredClone(GRUND), ...x}; };
  // Rechte: CHEESIES ist Haupt-Commissioner und verteilt die Rechte. Sie gelten zusaetzlich zum Team-Login
  const wer = () => window.Cloud?.wer, haupt = () => wer()?.rolle === 'admin' || wer()?.team === HAUPT, istCom = t => t === HAUPT || E().cs.includes(t), commish = () => haupt() || !!wer()?.team && istCom(wer().team);
  // Jede Aenderung eines Commissioners kommt ins Protokoll, das alle sehen
  function aendere(f, text) {
    if (NZ?.wieder) return; if (!commish()) throw Error('Das dürfen nur Commissioner.'); NZ?.pruefe(); const x = E(), csAlt = x.cs.join(), eintrag = text && {z: Date.now(), wer: wer().team || 'Commissioner', text}, tue = y => { f(y); if (text) y.log = [eintrag, ...y.log].slice(0, 150); return y; }; tue(x);
    if (NZ) { const op = () => { if (x.cs.join() !== csAlt) NZ.setze('live/com', Object.fromEntries(x.cs.map(t => [t, true]))).catch(e => leiste(`<b>Rechte nicht gespeichert.</b> ${esc(e.message)}`, 9000)); NZ.op('liga', y => { const v = {...structuredClone(GRUND), ...y, cs: E().cs}; tue(v); delete v.cs; return v; }); }; NZ.halte ? NZ.halte.push(op) : op(); } try { localStorage.setItem(LK, JSON.stringify(x)); } catch { throw Error('Speichern hat nicht geklappt. Der Speicher dieses Browsers ist gesperrt oder voll.'); } dispatchEvent(new Event('bnfl-liga')); }
  const PLATZ = (p => ARTEN.flatMap(a => Array(p[a] || 0).fill(a)))(E().platz), STD = ARTEN.flatMap(a => Array(GRUND.platz[a]).fill(a)).join(); Object.assign(window.PUNKTESYSTEM, E().punkte);
  const eigen = t => !!t;
  // Commissioner-Modus: gilt fuer genau ein Team und endet beim Verlassen der Aufstellung
  let com = ''; const modus = t => !!t && com === t && commish(), setzeModus = t => { com = t && commish() ? t : ''; };
  // Probebetrieb am eigenen Rechner: beim ersten Besuch ist CHEESIES schon angemeldet. Auf der Testseite waehlt jeder sein Team selbst
  try { if (!window.TEST && !localStorage.getItem('bnfl-v2-da')) { localStorage.setItem('bnfl-v2-da', '1'); if (!localStorage.getItem('bnfl-probe-wer')) localStorage.setItem('bnfl-probe-wer', JSON.stringify({rolle: 'coach', team: HAUPT})); } } catch {}

  const name = id => SL.spieler[id]?.[0] || id, art = id => { const p = SL.spieler[id]?.[1] || ''; return /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p; };
  const frei = id => !id || id === '0', passt = (id, i) => PLATZ[i] === 'FLEX' ? /^(RB|WR|TE)$/.test(art(id)) : PLATZ[i] === 'SFLEX' ? /^(QB|RB|WR|TE)$/.test(art(id)) : art(id) === PLATZ[i];
  // Mit dem Anstoss seines NFL-Spiels ist ein Spieler gesperrt. Solange der Spielplan fehlt, ist vorsichtshalber alles gesperrt
  const zu = (id, w) => { if (frei(id)) return false; if (!window.NF?.geladen(w)) return true; const k = NF.team(id), g = k && NF.inWoche(w, k); return !!g && (g.st !== 'pre' || +g.d <= Date.now()); }, sperre = (id, w, t) => !modus(t) && zu(id, w);

  const rechne = st => { let s = 0; for (const k in st) s += (PUNKTESYSTEM[k] || 0) * st[k]; return Math.round(s * 100) / 100; };
  const holeEcht = window.fetch.bind(window), P = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('');
  function statistik(w) {  // Spieler -> Punkte nach unserem Punktesystem, 30 Sekunden gueltig
    const x = statL[w]; if (x && Date.now() - x.z < 3e4) return x.p;
    const p = holeEcht(`https://api.sleeper.com/stats/nfl/${jetzt}/${w}?season_type=regular${P}`).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(l => Object.fromEntries(l.map(y => [y.player_id, rechne(y.stats)]))); statL[w] = {z: Date.now(), p}; p.catch(() => { delete statL[w]; }); return p;
  }

  // Stammt eine Aufstellung aus einer Zeit mit anderen Plaetzen, werden die Spieler neu verteilt: erst die festen Plaetze, dann FLEX, dann SFLEX
  function verteile(st, plan) {
    if (plan === PLATZ.join()) return PLATZ.map((_, i) => st[i] || '0'); const rest = st.filter(id => !frei(id)), neu = PLATZ.map(() => '0');
    for (const s of [/^(?!S?FLEX)/, /^FLEX/, /^SFLEX/]) PLATZ.forEach((p, i) => { if (!s.test(p)) return; const j = rest.findIndex(id => passt(id, i)); if (j >= 0) neu[i] = rest.splice(j, 1)[0]; }); return neu;
  }
  // Unsere Aufstellung einer Woche: gespeichert, sonst die der letzten Woche davor, ganz am Anfang einmalig die aus Sleeper. Wer nicht mehr im Kader ist, hinterlaesst einen leeren Platz
  // Probekader fuer den Punktevergleich mit Sleeper: nur Spieler aus einem einzigen NFL-Spiel, die in der Liga unter Vertrag stehen, denn nur fuer die gibt Sleeper Liga-Punkte heraus.
  // Der echte Kader und die echte Aufstellung bleiben unberuehrt, die Probe hat ein eigenes Fach im Speicher
  const PROBE = {t: HAUPT, w: 16, spiel: ['JAX', 'DAL'], st: ['7523', '12490', '7588', '6786', '9487', '9480', '8137', '11533', 'JAX', '6118'], bank: ['3294', '5947', '11783', '6806', '13394', '11786', 'DAL', '5840']}, PK = 'bnfl-v2-probe-aus';
  const probeAn = (t, w) => { try { return !window.TEST && t === PROBE.t && +w === PROBE.w && !localStorage.getItem(PK); } catch { return false; } }, stamm = t => SL.roster[jetzt][Object.keys(TEAM).find(n => TEAM[n] === t)] || t, fach = (t, w) => probeAn(t, w) ? `${t} Probe` : stamm(t);  // gespeichert wird unter dem Namen aus sleeper.js, nicht unter dem Anzeigenamen
  const probe = {woche: PROBE.w, gibt: (t, w) => !window.TEST && t === PROBE.t && +w === PROBE.w, an: probeAn, spiel: PROBE.spiel,
    // Alle drei Rechnungen frisch und gleichzeitig: Punkte von Sleeper, unsere Regeln mit Sleeper-Statistik, unsere Regeln mit ESPN-Statistik
    hole: async w => {
      const frisch = u => holeEcht(u, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); }), ids = [...PROBE.st, ...PROBE.bank], g = NF.inWoche(w, PROBE.spiel[0]), nur = f => Object.fromEntries(ids.map(id => [id, f(id)]));
      const [sl, wir, es] = await Promise.allSettled([frisch(`https://api.sleeper.app/v1/league/${liga}/matchups/${w}`).then(l => { const p = Object.assign({}, ...l.map(y => y.players_points || {})); return nur(id => p[id] ?? null); }), frisch(`https://api.sleeper.com/stats/nfl/${jetzt}/${w}?season_type=regular${P}`).then(l => { const p = Object.fromEntries(l.map(y => [y.player_id, y.stats])); return nur(id => rechne(p[id] || {})); }),
        g && g.st !== 'pre' ? ESPNP.hole(g.id).then(r => nur(id => rechne(ESPNP.finde(r, NF.team(id), name(id), art(id) === 'DEF') || {}))) : Promise.resolve(nur(() => 0))]);
      return {sl: sl.value, wir: wir.value, es: es.value, z: Date.now()};
    },
    schalte: an => { try { an ? localStorage.removeItem(PK) : localStorage.setItem(PK, '1'); } catch {} location.reload(); }};
  function gilt(d, t, w, alle, start, f = fach(t, w)) {
    const m = d[f] || {}, mein = eigen(t), vor = Object.keys(m).map(Number).filter(x => mein ? x <= w : x === w).sort((a, b) => b - a)[0];  // Teams, die noch in Sleeper aufstellen: nur die vom Commissioner geaenderte Week
    return verteile(vor ? m[vor].st : start, vor && m[vor].pl || STD).map(id => frei(id) || !alle.includes(id) ? '0' : id);
  }
  // Wer aufgestellt werden darf: der Kader ohne die Spieler auf IR
  const aktiv = (t, w) => probeAn(t, w) ? [...PROBE.st, ...PROBE.bank] : window.MARKT?.aktiv(MARKT.nr(t), w) || roh[w]?.[t]?.alle;
  async function setzeEin(l, w) {
    await window.MARKT?.bereit().catch(() => {}); const d = lies(), ab = d.ab ??= (SL.fertig[jetzt] || 0) + 1; if (w < ab) return l;
    const pkt = await statistik(w).catch(() => null), korr = E().korr[w] || {};
    for (const y of l) {
      const t = TEAM[y.roster_id], k = fach(t, w); if (probeAn(t, w)) { y.players = [...PROBE.st, ...PROBE.bank]; y.starters = [...PROBE.st]; } else y.players = MARKT.alle(y.roster_id, w) || y.players; const alle = y.players || []; if (!alle.length) continue;
      const st = gilt(d, t, w, aktiv(t, w) || alle, y.starters || []);
      (roh[w] ??= {})[t] = {alle, start: y.starters || []}; const pp = pkt ? Object.fromEntries(alle.map(id => [id, pkt[id] || 0])) : y.players_points || {};
      y.starters = st; y.players_points = pp; y.starters_points = st.map(id => pp[id] || 0); y.points = Math.round(y.starters_points.reduce((a, b) => a + b, 0) * 100) / 100; y.custom_points = korr[t] ?? null;
    }
    return l;
  }
  const WEG = new RegExp(`/v1/league/${liga}/matchups/(\\d+)$`);
  // Die Liga kommt nur aus unserer App: Matchups ab der ersten eigenen Week, Kader, Picks und Regeln. Danach wird Sleeper nicht gefragt, es liefert nur Spielerdaten und Bilder
  // Endergebnis einer Week aus unseren Aufstellungen: Platznummer des Teams -> [Punkte, Bankpunkte, [[Spieler, Punkte], ...], Korrektur ja/nein], gleicher Aufbau wie in sleeper.js
  async function ergebnis(w) {
    const pkt = await statistik(w), d = lies(), r2 = n => Math.round(n * 100) / 100, x = {}; for (const n in TEAM) { const t = TEAM[n], alle = MARKT.alle(n, w); if (!alle?.length) return null;
      const st = gilt(d, t, w, MARKT.aktiv(n, w) || alle, MARKT.d.saat?.st?.[n] || [], stamm(t)).filter(id => !frei(id)), p = id => pkt[id] || 0, k = E().korr[w]?.[t], s = r2(st.reduce((a, id) => a + p(id), 0));
      x[n] = [k ?? s, r2(alle.filter(id => !st.includes(id)).reduce((a, id) => a + p(id), 0)), st.map(id => [id, p(id)]), ...(k != null ? [1] : [])]; } return x;
  }
  const LIGA = `https://api.sleeper.app/v1/league/${liga}`, ausApp = o => new Response(JSON.stringify(o), {headers: {'Content-Type': 'application/json'}});
  const eigeneWoche = w => { if (!MARKT.d || w < ab()) return null; const l = Object.keys(TEAM).map(n => ({roster_id: +n, players: MARKT.alle(n, w), starters: MARKT.d.saat?.st?.[n] || [], players_points: {}, points: 0, custom_points: null})); return l.every(y => y.players) ? l : null; };
  window.fetch = async (u, o) => {
    if (typeof u !== 'string' || !u.startsWith(LIGA)) return holeEcht(u, o); await MARKT.bereit().catch(() => {}); const D = MARKT.d, w = +WEG.exec(u)?.[1];
    if (u === LIGA && D) return ausApp({league_id: liga, season: String(jetzt), scoring_settings: {...PUNKTESYSTEM}});
    if (u === `${LIGA}/traded_picks` && D?.picks) return ausApp(D.picks.map(([j, r, v, b]) => ({season: String(j), round: r, roster_id: +v, owner_id: +b})));
    if (u === `${LIGA}/rosters` && D) return ausApp(Object.keys(TEAM).map(n => ({roster_id: +n, players: MARKT.alle(n, 99) || [], starters: stand(TEAM[n], ab()) || [], reserve: [...D.ir[n]]})));
    if (!w) return holeEcht(u, o); const l = eigeneWoche(w); if (l) return ausApp(await setzeEin(l, w)); const r = await holeEcht(u, o); return r.ok ? ausApp(await setzeEin(await r.json(), w)) : r;
  };

  const ab = () => lies().ab ?? (SL.fertig[jetzt] || 0) + 1;
  // ---------- Tauschen
  const darf = t => modus(t) || eigen(t) && wer()?.team === t, stand = (t, w) => { const r = roh[w]?.[t]; return r ? gilt(lies(), t, w, aktiv(t, w), r.start) : window.MARKT?.d ? gilt(lies(), t, w, aktiv(t, w) || [], []) : r; };
  // von und nach: Platznummer eines Starters oder Spieler auf der Bank. Gibt die neue Aufstellung zurueck oder null
  function versuch(t, w, von, nach) {
    const st = stand(t, w); if (!st || w > ENDE || !darf(t)) return null; const da = aktiv(t, w) || [], platz = x => typeof x === 'number', a = platz(von) ? st[von] : von, b = platz(nach) ? st[nach] : nach;
    if (!platz(von) && !platz(nach) || von === nach || sperre(a, w, t) || sperre(b, w, t) || frei(a) && frei(b)) return null;
    for (const x of [von, nach]) if (!platz(x) && (!da.includes(x) || st.includes(x))) return null;
    if (platz(von) && platz(nach) && PLATZ[von] === PLATZ[nach]) return null;
    if (platz(nach) && !frei(a) && !passt(a, nach) || platz(von) && !frei(b) && !passt(b, von)) return null;
    const neu = [...st]; if (platz(von)) neu[von] = frei(b) ? '0' : b; if (platz(nach)) neu[nach] = frei(a) ? '0' : a; return neu;
  }
  let gew = null, uhr = 0;  // gew: {t, w, x} der angetippte Platz oder Spieler
  const lies1 = s => /^\d+$/.test(s) ? +s : s.slice(1), schreib = x => typeof x === 'number' ? String(x) : `b${x}`;
  const nochDa = () => gew && document.querySelector('[data-tz]') && darf(gew.t);
  function sichere(t, w, st) {
    if (NZ) try { NZ.pruefe(); } catch (e) { leiste(`<b>Nicht gespeichert.</b> ${esc(e.message)}`, 6000); return; }
    const alt = stand(t, w) || [], n = l => l.filter(id => !frei(id)).map(name).join(', '), rein = st.filter(id => !alt.includes(id)), raus = alt.filter(id => !st.includes(id));
    if (modus(t)) aendere(() => {}, `Aufstellung ${t}, Week ${w}: ${n(rein) ? `${n(rein)} rein` : 'Plätze getauscht'}${n(raus) ? `, ${n(raus)} raus` : ''}`);
    const d = lies(); d.ab ??= w; const m = d[fach(t, w)] ??= {}; m[w] = {st, pl: PLATZ.join(), zeit: Date.now()};
    if (!merke(d)) return leiste('<b>Speichern hat nicht geklappt.</b> Der Speicher dieses Browsers ist gesperrt oder voll.', 6000);
    NZ?.auf(t, w, {st, pl: PLATZ.join(), zeit: Date.now() + NZ.versatz}); dispatchEvent(new CustomEvent('bnfl-aufstellung', {detail: {t, w, st}})); return true;
  }
  function tausche(nach) {
    const {t, w, x: von} = gew, alt = stand(t, w), neu = versuch(t, w, von, nach); gew = null; if (!neu) return male('<b>Das geht nicht mehr.</b> Einer der beiden hat inzwischen gespielt oder passt nicht auf den Platz.');
    if (!sichere(t, w, neu)) return; const rein = neu.filter(id => !frei(id) && !alt.includes(id)), raus = alt.filter(id => !frei(id) && !neu.includes(id));
    leiste(`<span>${rein.length ? `<b>${esc(name(rein[0]))}</b> rein${raus.length ? `, <b>${esc(name(raus[0]))}</b> raus` : ''}` : 'Plätze getauscht'}. Gespeichert.</span><button type="button" class="knopf" data-tzr>Rückgängig</button>`, 8000, () => { if (PLATZ.some((_, i) => alt[i] !== neu[i] && (sperre(alt[i], w, t) || sperre(neu[i], w, t)))) return leiste('<b>Zu spät.</b> Ein Spiel hat inzwischen begonnen.', 5000); sichere(t, w, alt); leiste('<b>Zurückgenommen.</b> Alles ist wieder wie vorher.', 3500); });
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let feld = null, zurueck = null;
  function leiste(h, ms = 0, r = null) {  // Hinweis unten: Auswahl laeuft, gespeichert, rueckgaengig
    clearTimeout(uhr); zurueck = r; if (!feld) { feld = document.createElement('div'); feld.className = 'tzl'; feld.setAttribute('role', 'status'); document.body.append(feld); }
    feld.innerHTML = h; feld.hidden = !h; if (ms) uhr = setTimeout(() => { feld.hidden = true; zurueck = null; }, ms);
  }
  const ziele = () => [...PLATZ.keys(), ...(aktiv(gew.t, gew.w) || [])].filter(x => versuch(gew.t, gew.w, gew.x, x));
  // Am Handy steht die Bank weit unten: dort stehen die moeglichen Spieler direkt in der Leiste, der mit der hoechsten Projection zuerst
  function wahl(z) {
    const {t, w} = gew, st = stand(t, w), pr = ST.prog(w).p, l = z.map(k => { const x = lies1(k), id = typeof x === 'number' ? st[x] : x; return {k, id, p: pr[id] ?? -1, wo: typeof x === 'number' ? PLATZ[x] : 'Bank'}; }).sort((a, b) => (a.wo !== 'Bank') - (b.wo !== 'Bank') || b.p - a.p);
    return l.length ? `<div class="tzw">${l.map(y => `<button type="button" data-tzn="${esc(y.k)}"><b>${esc(frei(y.id) ? 'Freier Platz' : name(y.id))}</b><small>${y.wo}${y.p >= 0 ? `, Proj ${y.p.toFixed(1).replace('.', ',')}` : ''}</small></button>`).join('')}</div>` : '';
  }
  function male(meldung) {  // Markierungen setzen, ohne die Seite neu zu bauen
    if (!nochDa()) gew = null; const z = gew ? ziele().map(schreib) : [], an = gew ? schreib(gew.x) : '';
    document.querySelectorAll('.st-z').forEach(e => { const k = e.querySelector('[data-tz]')?.dataset.tz; e.classList.toggle('tzan', !!gew && k === an); e.classList.toggle('tzziel', !!gew && z.includes(k)); e.classList.toggle('tzaus', !!gew && k !== an && !z.includes(k)); });
    if (meldung) return leiste(meldung, 5000); if (!gew) return zurueck ? 0 : leiste('');
    const id = typeof gew.x === 'number' ? stand(gew.t, gew.w)[gew.x] : gew.x, wer = frei(id) ? `Freier Platz ${PLATZ[gew.x]}` : name(id);
    leiste(`<span><b>${esc(wer)}</b> ${z.length ? 'Tippe auf einen markierten Spieler.' : 'Dafür ist gerade niemand frei.'}</span><button type="button" class="knopf" data-tzx>Abbrechen</button>${wahl(z)}`);
  }
  document.addEventListener('click', e => {
    const q = s => e.target.closest?.(s), halt = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (q('[data-tzr]')) { halt(); const r = zurueck; zurueck = null; return r?.(); } if (q('[data-tzx]')) { halt(); gew = null; return male(); }
    if (gew && q('[data-tzn]')) { halt(); return tausche(lies1(q('[data-tzn]').dataset.tzn)); }
    const li = q('.st-z'), k = q('[data-tz]');
    if (gew && li) { halt(); if (li.classList.contains('tzziel')) return tausche(lies1(li.querySelector('[data-tz]').dataset.tz)); gew = null; return male(); }
    if (k) { halt(); zurueck = null; const [t, w] = k.dataset.tzw.split('|'); gew = {t, w: +w, x: lies1(k.dataset.tz)}; male(); }
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && gew) { gew = null; male(); } }); addEventListener('hashchange', () => { if (!/^#aufstellung(-|$)/.test(location.hash)) com = ''; gew = null; zurueck = null; leiste(''); });

  // Macht aus dem Positionsschild einer Zeile einen Knopf. Gesperrte Spieler bekommen ein Schloss
  const SCHLOSS = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>', PFEILE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v15M3.500 7.500 7 4l3.500 3.500M17 20V5m-3.500 11.500L17 20l3.500-3.500"/></svg>';
  const knopf = (schild, x, id, t, w) => sperre(id, w, t) ? `<span class="tzk zu" title="Gesperrt, das Spiel hat begonnen">${schild}${SCHLOSS}</span>` : `<button type="button" class="tzk" data-tz="${esc(schreib(x))}" data-tzw="${esc(t)}|${w}" aria-label="${esc(frei(id) ? 'Freien Platz besetzen' : `${name(id)} tauschen`)}">${schild}${PFEILE}</button>`;
  // ---------- Gemeinsamer Speicher: Was die anderen aendern, landet hier im selben Fach wie eigene Aenderungen
  const START = JSON.stringify([E().platz, E().punkte]);  // damit wurde die Seite aufgebaut
  function bauLiga() {
    const x = NZ.stand('liga') || {}; x.cs = Object.keys(NZ.s.com || {}); const neu = JSON.stringify(x); if (neu === localStorage.getItem(LK)) return; try { localStorage.setItem(LK, neu); } catch {} dispatchEvent(new Event('bnfl-liga'));
    // Kaderplaetze und Punkteregeln stecken in jeder Seite, dafuer einmal neu laden
    const los = () => { if (JSON.stringify([E().platz, E().punkte]) === START) return; if (document.querySelector('dialog[open], main form') || !NZ.ruhig('liga')) return setTimeout(los, 5000); location.reload(); }; setTimeout(los, 2500);
  }
  function bauAuf() {
    const m = NZ.stand('markt'); if (!m) return; const d = {ab: m.saat.ab}, alt = lies();
    for (const [t, l] of Object.entries(NZ.s.auf || {})) for (const [w, x] of Object.entries(l || {})) { const y = JSON.parse(x.json); if (y.zeit >= m.start) (d[stamm(t)] ??= {})[w.slice(1)] = y; }
    for (const [n, st] of Object.entries(m.saat.st)) { const t = SL.roster[jetzt][n]; if (!Object.keys(d[t] || {}).some(k => +k <= m.saat.w)) d[t] = {...d[t], [m.saat.w]: {st, pl: STD, zeit: m.start}}; }
    merke(d); for (const n in TEAM) { const t = stamm(TEAM[n]); for (const w in d[t]) if (JSON.stringify(d[t][w].st) !== JSON.stringify(alt[t]?.[w]?.st)) dispatchEvent(new CustomEvent('bnfl-aufstellung', {detail: {t: TEAM[n], w: +w, st: stand(TEAM[n], +w) || d[t][w].st}})); }
  }
  if (NZ) { NZ.bei('liga', bauLiga); NZ.bei('com', bauLiga); NZ.bei('auf', bauAuf); }
  return {probe, echt: holeEcht, statistik: (w, neu) => { if (neu) delete statL[w]; return statistik(w); }, hinweis: leiste, bauAuf, namen: x => { TEAM = x; if (NZ?.da) bauAuf(); }, HAUPT, ARTEN, PLATZ, PSTD, GRUND, E, aendere, eigen, haupt, istCom, commish, modus, setzeModus, ab, ergebnis,
    // Echte Starter, auch waehrend der Probekader laeuft: zuletzt gespeicherte Aufstellung bis Week w
    starter: (t, w) => { const a = lies()[stamm(t)] || {}, k = Object.keys(a).map(Number).filter(x => x <= w).sort((x, y) => y - x)[0]; return a[k]?.st || stand(t, w) || []; },
    // Startaufstellungen aus Sleeper merken. aufNeu verwirft vorher alle eigenen
    saat: (w, l) => { const d = lies(); d.ab ??= (SL.fertig[jetzt] || 0) + 1; for (const [x, st] of Object.entries(l)) { const t = stamm(x); if (!Object.keys(d[t] || {}).some(k => +k <= w)) d[t] = {...d[t], [w]: {st, pl: STD, zeit: Date.now()}}; } merke(d); }, aufNeu: () => { const {ab: a} = lies(); merke({ab: a}); }, vergiss: t => { const d = lies(); delete d[stamm(t)]; merke(d); }, darf, knopf, nachher: () => { if (gew) setTimeout(male); }, stand, zu, versuch, sichere, rechne, lies};
})();
