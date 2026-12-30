'use strict';
// v2: eigene Kader aller 16 Teams und der Waiver-Markt dahinter. Einmal aus Sleeper uebernommen, ab dann zaehlt nur noch, was hier passiert.
// So laeuft eine Week (abgelesen aus den echten Vorgaengen der BNFL 2026):
//  - Hauptauswertung am Tag aus den Einstellungen um 9 Uhr. Danach ist jeder freie Spieler sofort zu haben, bis sein NFL-Spiel beginnt
//  - Mit dem Anstoss kommt ein freier Spieler bis zur naechsten Hauptauswertung auf den Waiver
//  - Entlassene Spieler liegen die eingestellten Tage auf dem Waiver und werden bei der naechsten Auswertung danach vergeben (taeglich 9 Uhr)
//  - Reihenfolge: jede Week neu nach der umgekehrten BNFL-Tabelle. Das vorderste Team mit Antrag ist dran, seine Antraege gelten der Reihe nach. Wer jemanden bekommt, rutscht ans Ende
//  - In den Playoffs gilt die Tabelle nach Week 13. Teams ohne weiteres Match fallen aus der Reihenfolge und koennen niemanden mehr holen
// Ausgewertet wird, sobald jemand die Seite offen hat oder oeffnet, faellige Termine werden in der richtigen Reihenfolge nachgeholt.
window.MARKT = (() => {
  const NZ = window.NETZ, NU = () => Date.now() + (NZ?.versatz || 0);
  const SL = window.SLEEPER, jetzt = Math.max(...Object.keys(SL.liga).map(Number)), liga = SL.liga[jetzt], KEY = 'bnfl-v2-markt', ENDE = 17, STUNDE = 9, TAG = 864e5, holeEcht = window.fetch.bind(window);
  let TEAM = SL.roster[jetzt], APP = null, rang = null, phase = null, lage = null, D = null, fehler = '', lief = false; const NR = () => Object.keys(TEAM), nr = t => NR().find(n => TEAM[n] === t);
  const lies = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v !== 1) return null; x.trades ??= []; if (!x.picks && D?.picks) x.picks = D.picks; return x; } catch { return null; } };
  const sichere = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); localStorage.removeItem('bnfl-markt'); } catch { D = lies(); throw Error('Speichern hat nicht geklappt. Der Speicher dieses Browsers ist gesperrt oder voll.'); } };
  const name = id => SL.spieler[id]?.[0] || D?.name?.[id]?.[0] || id, E = () => FAN.E(), teamVon = id => NR().find(n => D.kader[n].includes(id) || D.ir[n].includes(id)), zeig = n => TEAM[n];
  // Andere Seiten lesen die Kader aus SL.kader: [Starter, Bank, IR]
  function verteile() {
    if (!D) return; Object.assign(SL.spieler, Object.fromEntries(Object.entries(D.name).filter(([id]) => !SL.spieler[id])));
    buche(SL, 'sl', SL.roster[jetzt]); buche(APP, 'app', TEAM); for (const n of NR()) for (const [o, t] of [[SL, SL.roster[jetzt][n]], [APP, TEAM[n]]]) { if (!o?.kader?.[t]) continue; const alt = o.kader[t][0], st = alt.filter(id => D.kader[n].includes(id)); o.kader[t] = [st, D.kader[n].filter(id => !st.includes(id)), [...D.ir[n]]]; }
  }
  // Trades, Zu- und Abgaenge aus dieser App stehen neben denen aus Sleeper, damit Transfers, NRP und RKS sie kennen
  const UR = {}; function buche(o, k, N) {
    if (!o) return; const u = UR[k] ??= {t: o.transfers?.[jetzt] || [], p: o.picks || []}, pk = i => { const p = P(i); return [p.j, p.r, N[p.von]]; }, te = (n, rein, raus) => [N[n], nurS(rein), nurS(raus), nurP(rein).map(pk)];
    const l = D.tx.filter(x => !x.grund).map(x => [x.z, {frei: 'free_agent', weg: 'free_agent', waiver: 'waiver', trade: 'trade'}[x.art], x.w, x.art === 'trade' ? [te(x.n, x.gb, x.ga), te(x.m, x.ga, x.gb)] : [te(x.n, x.rein ? [x.rein] : [], x.raus ? [x.raus] : [])]]), alt = u.t.filter(x => x[0] <= D.start);
    o.transfers = {...o.transfers, [jetzt]: alt.length > 1 && alt[0][0] < alt.at(-1)[0] ? [...alt, ...l.reverse()] : [...l, ...alt]}; if (D.picks) o.picks = [...u.p.filter(x => x[0] !== PJ), ...D.picks.filter(x => x[0] === PJ).map(([j, r, v, b]) => [j, r, N[v], N[b]])];
  }
  const melde = () => { verteile(); dispatchEvent(new Event('bnfl-markt')); };

  // ---------- Erster Start: Stand aus Sleeper uebernehmen
  const holePicks = () => holeEcht(`https://api.sleeper.app/v1/league/${liga}/traded_picks`, {cache: 'no-store'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(l => l.map(x => [+x.season, x.round, String(x.roster_id), String(x.owner_id)]));
  let starten = null; async function start(frisch) {
    const j = u => holeEcht(`https://api.sleeper.app/v1/${u}`, {cache: 'no-store'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }), w = Math.min(ENDE, (await j('state/nfl')).week || ENDE);
    const [ro, tx, mu] = await Promise.all([j(`league/${liga}/rosters`), j(`league/${liga}/transactions/${w}`).catch(() => []), j(`league/${liga}/matchups/${w}`)]), pk = await holePicks(), jz = NU(), tage = E().waiver.tage;
    const x = {v: 1, start: jz, w, lauf: jz, kader: {}, ir: {}, reihe: ro.sort((a, b) => a.settings.waiver_position - b.settings.waiver_position).map(y => String(y.roster_id)), geld: {}, weg: {}, antraege: [], tx: [], wk: {}, name: {}, n: 1, trades: [], picks: pk, erg: (lies() || D)?.erg || {}, saat: {w, ab: (SL.fertig[jetzt] || 0) + 1, st: Object.fromEntries(mu.map(y => [String(y.roster_id), y.starters || []]))}};
    for (const y of ro) { const n = String(y.roster_id); x.ir[n] = y.reserve || []; x.kader[n] = (y.players || []).filter(id => !x.ir[n].includes(id)); }
    const da = new Set([...Object.values(x.kader), ...Object.values(x.ir)].flat()); for (const t of tx) if (t.status === 'complete') for (const id in t.drops || {}) if (!da.has(id) && t.status_updated + tage * TAG > jz) x.weg[id] = t.status_updated + tage * TAG;
    const fehlt = [...da].filter(id => !SL.spieler[id]); await Promise.all(fehlt.map(id => holeEcht(`https://api.sleeper.com/players/nfl/${encodeURIComponent(id)}`).then(r => r.json()).then(p => { if (p?.position) x.name[id] = [`${p.first_name} ${p.last_name}`, p.position, p.team || '']; }).catch(() => {})));
    if (NZ && frisch) { NZ.op('markt', () => x); if (!await NZ.fertig()) throw Error('Das hat nicht geklappt. Es ist alles beim Alten geblieben.'); return; }
    if (frisch) FAN.aufNeu(); D = x; sichere(); FAN.saat(w, Object.fromEntries(mu.map(y => [TEAM[y.roster_id], y.starters || []])));
  }
  // Gemeinsamer Speicher: der Stand der Datenbank gilt, das Fach im Browser ist nur eine Kopie fuer den schnellen Start
  function uebernimm() { const x = NZ.stand('markt'); if (!x) return; const neu = JSON.stringify(x), gleich = neu === localStorage.getItem(KEY); try { localStorage.setItem(KEY, neu); } catch {} D = lies() || x; FAN.bauAuf(); if (!gleich) melde(); }
  const gibWeiter = () => { if (!NZ.s.markt && NZ.kann() && D && NZ.ruhig('markt')) { const x = D; NZ.op('markt', b => b ? undefined : x, {still: true}); } };
  const wieder = f => x => { if (!x) throw Error('Die Kader sind noch nicht geladen.'); const alt = D; D = x; try { return f() === false ? undefined : D; } finally { D = alt; } };
  if (NZ) NZ.bei('markt', uebernimm);
  const bereit = async () => { if (NZ) { await NZ.erst.catch(e => { fehler = 'Keine Verbindung zur Datenbank. Versuche es in einer Minute noch einmal.'; throw e; }); fehler = ''; if (NZ.s.markt) { if (!D) uebernimm(); verteile(); return; } } return bereitHier(); };
  const bereitHier = () => { D = lies(); if (D && !D.picks) return starten ??= holePicks().then(p => { D = lies(); D.picks = p; sichere(); melde(); }, e => { starten = null; fehler = 'Die Draft-Picks konnten nicht geladen werden. Versuche es in einer Minute noch einmal.'; throw e; }); if (D) { verteile(); return Promise.resolve(); } return starten ??= start().then(() => { fehler = ''; melde(); }, e => { starten = null; fehler = 'Die Kader konnten nicht geladen werden. Versuche es in einer Minute noch einmal.'; throw e; }); };

  // ---------- Zeiten
  const HT = {di: 2, mi: 3, do: 4}, um9 = z => { const d = new Date(z); d.setHours(STUNDE, 0, 0, 0); return d; }, dazu = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const naechster = z => { const d = um9(z); return +(+d >= z ? d : dazu(d, 1)); };  // taegliche Auswertung ab z
  const istHaupt = z => { const a = E().waiver.wann; return a === 'taeglich' || new Date(z).getDay() === HT[a]; };
  const haupt = z => { let r = naechster(z + 1); while (!istHaupt(r)) r = +dazu(new Date(r), 1); return r; }, letzterHaupt = z => { let d = um9(z); if (+d > z) d = dazu(d, -1); while (!istHaupt(d)) d = dazu(d, -1); return +d; };
  const planDa = () => !!window.NF?.stand && [NF.stand.w, NF.stand.w - 1].every(w => w < 1 || NF.geladen(w)), spiele = id => { const k = NF.team(id); return k ? [NF.stand.w - 1, NF.stand.w].map(w => NF.inWoche(w, k)).filter(g => g && !/POSTPONED|CANCEL/.test(g.art)) : []; };
  // Ab wann ein freier Spieler zu haben ist: 0 = sofort, sonst der Zeitpunkt seiner Auswertung
  function faellig(id, z = NU()) {
    let r = 0; const weg = D.weg[id]; if (weg > z) r = naechster(weg); const lh = letzterHaupt(z); if (spiele(id).some(g => +g.d <= z && +g.d > lh)) r = Math.max(r, haupt(z)); return r;
  }
  const offen = () => !!window.NF?.stand && NF.stand.jahr === jetzt && NF.stand.w <= ENDE && !(NF.stand.w === ENDE && NF.geladen(ENDE) && NF.liste(ENDE).every(g => g.st === 'post'));
  // Starter, deren Spiel begonnen hat, bleiben bis zum Ende der Week im Kader
  const fest = (n, id, z = NU()) => { const w = NF.stand?.w, g = w && NF.inWoche(w, NF.team(id)); return !!g && +g.d <= z && FAN.starter(TEAM[n], w).includes(id); };
  // Week, fuer die ein Zeitpunkt zaehlt: Nach dem letzten Anstoss ist es schon die naechste
  const wocheVon = z => { const w = NF.stand.w; return [w - 1, w].find(v => v > 0 && NF.liste(v).some(g => !/POSTPONED|CANCEL/.test(g.art) && +g.d > z)) ?? w + 1; };
  const raus_ = (n, z = NU()) => { if (E().waiver.art !== 'tabelle' || !lage || !planDa()) return false; const {da} = lage(wocheVon(z)); return !!da && ![...da].some(t => nr(t) === n); };
  // Auswertung erst, wenn die Ergebnisse der Week davor eingetragen sind, sonst zaehlte die alte Tabelle. Nach einem Tag geht es trotzdem weiter
  const warte = (z, jz) => { if (E().waiver.art !== 'tabelle' || !lage || jz - z > TAG) return false; const w = wocheVon(z); return w <= ENDE && (w > 14 || istHaupt(z)) && !lage(w).ok; };
  const max = () => FAN.PLATZ.length + E().bank, irDa = () => !!window.ST?.prog(NF.stand.w)?.ok, irOk = id => { const v = window.ST?.prog(NF.stand.w); return !v?.ok || /^(IR|PUP)$/.test(v.v[id] || ''); }, irFalsch = n => D.ir[n].filter(id => !irOk(id));

  // ---------- Aendern. Jede Aktion liest zuerst den gespeicherten Stand, damit zwei offene Fenster sich nicht ueberschreiben
  const notiz = x => { D.tx.unshift({z: NU(), w: NF.stand.w, ...x}); D.tx.length = Math.min(D.tx.length, 400); };
  const lege = (n, rein, raus, z = NU()) => { if (raus) { D.kader[n] = D.kader[n].filter(id => id !== raus); D.ir[n] = D.ir[n].filter(id => id !== raus); const t = E().waiver.tage; if (t) D.weg[raus] = z + t * TAG; } if (rein) { D.kader[n].push(rein); delete D.weg[rein]; D.name[rein] = SL.spieler[rein] || D.name[rein]; } };
  const darf = t => window.Cloud?.wer?.team === t || FAN.commish(), fuer = t => window.Cloud?.wer?.team !== t;
  function tu(f) { D = lies() || D; if (!D) throw Error('Die Kader sind noch nicht geladen.'); if (!D.picks) throw Error('Die Draft-Picks werden noch geladen. Versuche es in ein paar Sekunden noch einmal.'); if (!planDa()) throw Error('Der NFL-Spielplan fehlt gerade. Versuche es in einer Minute noch einmal.'); if (!NZ) { const r = f(); sichere(); melde(); return r; }
    NZ.pruefe(); if (!NZ.s.markt) gibWeiter(); if (!NZ.s.markt && NZ.ruhig('markt')) throw Error('Die Kader werden gerade angelegt. Versuche es in ein paar Sekunden noch einmal.'); let r, h; NZ.halte = []; try { r = f(); } finally { h = NZ.halte; NZ.halte = null; } sichere(); NZ.op('markt', wieder(() => { f(); }), {gut: () => h.forEach(g => g())}); melde(); return r; }
  function pruefeZug(t, rein, raus) {
    const n = nr(t); if (!n || !darf(t)) throw Error('Das darf nur der Coach des Teams oder ein Commissioner.'); if (!offen()) throw Error('Der Markt ist bis zur nächsten Saison geschlossen.');
    if (rein && raus_(n)) throw Error(`${t} hat in dieser Saison kein Match mehr und kann keine Spieler holen.`);
    if (rein && D.lauf && naechster(D.lauf + 1) <= NU()) throw Error('Die Waiver-Anträge werden gerade ausgewertet. Versuche es in ein paar Minuten noch einmal.');
    if (rein) { const b = teamVon(rein); if (b) throw Error(`${name(rein)} steht schon bei ${zeig(b)} unter Vertrag.`); const f = irFalsch(n).filter(id => id !== raus); if (f.length) throw Error(`${f.map(name).join(', ')} steht auf einem IR-Platz, ist aber nicht mehr auf der Injured Reserve. Aktiviere den Spieler zuerst.`); }
    if (raus && laufend(raus)) throw Error(`${name(raus)} steckt in einem zugesagten Trade und kann nicht entlassen werden.`);
    if (raus) { if (!D.kader[n].includes(raus) && !D.ir[n].includes(raus)) throw Error(`${name(raus)} ist nicht mehr im Kader.`); if (fest(n, raus)) throw Error(`${name(raus)} ist Starter und hat schon gespielt. Bis zum Ende der Week bleibt er im Kader.`); }
    if (rein && D.kader[n].length + 1 - (D.kader[n].includes(raus) ? 1 : 0) > max()) throw Error(`Der Kader ist voll. Wähle einen Spieler, der dafür geht.`); return n;
  }
  const comNotiz = (t, text) => { if (fuer(t)) FAN.aendere(() => {}, text); };
  const api = {
    // Sofort holen oder einen Antrag stellen, je nachdem ob der Spieler auf dem Waiver liegt
    hole: (t, rein, raus = '', gebot = 0) => tu(() => {
      const n = pruefeZug(t, rein, raus), f = faellig(rein), W = E().waiver; if (!f) { lege(n, rein, raus); notiz({art: 'frei', n, rein, raus, ...(fuer(t) ? {com: Cloud.wer.team || 'Commissioner'} : {})}); comNotiz(t, `${t}: ${name(rein)} geholt${raus ? `, ${name(raus)} entlassen` : ''}`); return 0; }
      if (W.art === 'faab') { gebot = Math.round(+gebot); if (!(gebot >= W.gebot)) throw Error(`Das kleinste Gebot ist ${W.gebot}.`); if (gebot > api.budget(t)) throw Error(`Dein Budget reicht nur für ${api.budget(t)}.`); }
      if (D.antraege.some(a => a.n === n && a.rein === rein && a.raus === raus)) throw Error('Diesen Antrag gibt es schon.'); D.antraege.push({id: D.n++, n, rein, raus, gebot: W.art === 'faab' ? gebot : 0, z: NU()}); D.name[rein] = SL.spieler[rein]; comNotiz(t, `${t}: Waiver-Antrag gestellt`); return f; }),
    entlasse: (t, id) => tu(() => { const n = pruefeZug(t, '', id); lege(n, '', id); notiz({art: 'weg', n, raus: id}); comNotiz(t, `${t}: ${name(id)} entlassen`); }),
    ir: (t, id, an) => tu(() => { const n = pruefeZug(t); if (an) { if (!D.kader[n].includes(id)) throw Error(`${name(id)} ist nicht im Kader.`); if (!irDa()) throw Error('Die Injured Reserve wird noch geladen. Versuche es in ein paar Sekunden noch einmal.'); if (!irOk(id)) throw Error(`${name(id)} steht nicht auf der Injured Reserve der NFL. Nur dann ist ein IR-Platz erlaubt.`); if (D.ir[n].length >= E().ir) throw Error('Alle IR-Plätze sind belegt.'); if (fest(n, id)) throw Error(`${name(id)} ist Starter und hat schon gespielt.`); D.kader[n] = D.kader[n].filter(x => x !== id); D.ir[n].push(id); }
      else { if (D.kader[n].length >= max()) throw Error('Der Kader ist voll. Entlasse zuerst einen anderen Spieler.'); D.ir[n] = D.ir[n].filter(x => x !== id); D.kader[n].push(id); } comNotiz(t, `${t}: ${name(id)} ${an ? 'auf IR gesetzt' : 'von IR zurückgeholt'}`); }),
    zurueck: (t, id) => tu(() => { if (!darf(t)) throw Error('Das darf nur der Coach des Teams.'); D.antraege = D.antraege.filter(a => a.id !== id || a.n !== nr(t)); }),
    schiebe: (t, id, r) => tu(() => { if (!darf(t)) throw Error('Das darf nur der Coach des Teams.'); const l = D.antraege.filter(a => a.n === nr(t)), i = l.findIndex(a => a.id === id), b = l[i + r]; if (i < 0 || !b) return; const p = D.antraege.indexOf(l[i]), q = D.antraege.indexOf(b); [D.antraege[p], D.antraege[q]] = [D.antraege[q], D.antraege[p]]; }),
    // Commissioner
    werteAus: () => tu(() => { if (!FAN.commish()) throw Error('Das dürfen nur Commissioner.'); const v = D.antraege.length; auswertung(NU(), true); FAN.aendere(() => {}, `Waiver sofort ausgewertet, ${v} ${v === 1 ? 'Antrag' : 'Anträge'}`); return v; }),
    rang: (t, r) => tu(() => { if (!FAN.commish()) throw Error('Das dürfen nur Commissioner.'); const i = D.reihe.indexOf(nr(t)), k = i + r; if (k < 0 || k >= D.reihe.length) return; [D.reihe[i], D.reihe[k]] = [D.reihe[k], D.reihe[i]]; FAN.aendere(() => {}, `Waiver-Reihenfolge: ${t} jetzt auf Platz ${k + 1}`); }),
    // Beginnt die Probe neu mit dem heutigen Stand aus Sleeper
    neustart: async () => { if (!FAN.commish()) throw Error('Das dürfen nur Commissioner.'); await start(true); FAN.aendere(() => {}, 'Alle Kader und Aufstellungen neu aus Sleeper übernommen'); melde(); },
    budget: t => Math.max(0, E().waiver.budget - (D?.geld[nr(t)] || 0))
  };

  // ---------- Trades. Ein Angebot hat zwei Seiten (a bietet an, b entscheidet) und wird nach der Zusage geprueft und vollzogen
  //  - Picks gehen immer 1 zu 1, fehlt einer, geht die letzte Runde mit. NRP: Ein per Trade geholter Spieler darf in derselben Saison nicht zurueck
  //  - Hat ein beteiligter Spieler in der laufenden Week schon gespielt, wird der Trade erst nach der Week vollzogen
  // Picks stehen als pick:Saison:Runde:Nummer des Teams, dem er urspruenglich gehoerte
  const RUNDEN = 15, PJ = jetzt + 1, istPick = i => i.startsWith('pick:'), P = i => { const [, j, r, von] = i.split(':'); return {j: +j, r: +r, von}; }, zuNr = i => istPick(i) && isNaN(P(i).von) ? `pick:${P(i).j}:${P(i).r}:${nr(P(i).von)}` : i, zuTeam = i => istPick(i) ? `pick:${P(i).j}:${P(i).r}:${zeig(P(i).von)}` : i;
  const pickBei = i => { const p = P(i); return D.picks.find(x => x[0] === p.j && x[1] === p.r && x[2] === p.von)?.[3] || p.von; }, picksVon = n => Array.from({length: RUNDEN}, (_, k) => k + 1).flatMap(r => NR().map(v => `pick:${PJ}:${r}:${v}`).filter(i => pickBei(i) === n)), nurS = l => l.filter(i => !istPick(i)), nurP = l => l.filter(istPick), hat = (n, i) => istPick(i) ? pickBei(i) === n : D.kader[n].includes(i) || D.ir[n].includes(i);
  const pname = i => istPick(i) ? `${P(i).r}. Runde ${P(i).j}` : name(i);
  function fuelle(a, b, ga, gb) { const dif = nurP(ga).length - nurP(gb).length, l = (n, weg, k) => picksVon(n).filter(i => !weg.includes(i)).sort((x, y) => P(y).r - P(x).r || (P(y).von === n) - (P(x).von === n)).slice(0, Math.max(0, k)); return [[...ga, ...l(a, ga, -dif)], [...gb, ...l(b, gb, dif)]]; }
  // Tradefenster: nach Kalender der Liga, die letzte Week kommt aus den Einstellungen. Ein Commissioner kann es offen halten oder schliessen
  function fenster() {
    const x = E().trade, ph = phase?.(); if (x.fenster === 'offen') return {offen: true, text: 'Trades sind geöffnet', com: true}; if (x.fenster === 'zu') return {offen: false, text: 'Trades sind von einem Commissioner geschlossen', com: true}; if (!ph) return {offen: false, text: 'Das Tradefenster wird geladen'};
    if (/^(rs|zu)$/.test(ph.k) && x.ende !== 10 && NF.stand?.jahr === jetzt) { const o = NF.stand.w <= x.ende; return {offen: o, text: o ? `Trades sind bis Week ${x.ende} offen` : `Trades waren bis Week ${x.ende} möglich`}; } return {offen: ph.offen, text: ph.offen ? `${ph.name} ist offen` : 'Trades sind geschlossen', bis: ph.bis};
  }
  const nrp = (i, von, zu) => !istPick(i) && (SL.transfers?.[jetzt] || []).some(x => x[1] === 'trade' && x[3].find(y => y[0] === SL.roster[jetzt][von])?.[1].includes(i) && x[3].find(y => y[0] === SL.roster[jetzt][zu])?.[2].includes(i));
  const zuViel = (n, weg, rein) => Math.max(0, D.kader[n].filter(i => !weg.includes(i)).length + nurS(rein).length - max()), gespielt = l => nurS(l).some(i => { const g = NF.inWoche(NF.stand.w, NF.team(i)); return !!g && +g.d <= NU(); });
  const laufend = i => D.trades.find(x => x.st === 'zugesagt' && [...x.ga, ...x.gb, ...x.wa, ...x.wb].includes(i));
  function paket(x) {  // Grund, warum die Pakete so nicht getauscht werden koennen
    const {a, b, ga, gb} = x; if (!ga.length || !gb.length) return 'Auf beiden Seiten muss mindestens ein Spieler oder Pick stehen.'; for (const [n, l] of [[a, ga], [b, gb]]) for (const i of l) if (!hat(n, i)) return `${pname(i)} gehört nicht zum Kader von ${zeig(n)}.`;
    if (nurP([...ga, ...gb]).length && E().trade.picks === 'nein') return 'Draft-Picks dürfen in dieser Liga nicht getauscht werden.'; if (nurP(ga).length !== nurP(gb).length) return 'Picks müssen 1 zu 1 getauscht werden. Auf einer Seite sind nicht genug übrig.';
    for (const [von, zu, l] of [[a, b, ga], [b, a, gb]]) for (const i of l) if (nrp(i, von, zu)) return `NRP-Regel: ${name(i)} kam in dieser Saison per Trade von ${zeig(zu)} und darf nicht dorthin zurück.`; return '';
  }
  function seite(n, weg, rein, raus) {  // Kader eines Teams nach dem Trade
    const z = zuViel(n, weg, rein); for (const i of raus) { if (weg.includes(i) || !D.kader[n].includes(i)) return `${name(i)} kann nicht entlassen werden.`; if (fest(n, i)) return `${name(i)} ist Starter und hat schon gespielt. Wähle einen anderen Spieler.`; } if (raus.length < z) return `Für diesen Trade ${z === 1 ? 'muss ein Spieler' : `müssen ${z} Spieler`} gehen, damit der Kader passt.`; if (raus.length > z) return `Es ${z ? `${z === 1 ? 'muss' : 'müssen'} nur ${z}` : 'muss kein'} Spieler gehen.`;
    const f = nurS(rein).length ? irFalsch(n).filter(i => !weg.includes(i)) : []; return f.length ? `${f.map(name).join(', ')} steht auf einem IR-Platz, ist aber nicht mehr auf der Injured Reserve. Aktiviere den Spieler zuerst.` : '';
  }
  const trade = id => { const x = D.trades.find(y => y.id === id); if (!x) throw Error('Dieses Angebot gibt es nicht mehr.'); return x; }, ende = (x, st, grund = '') => { x.st = st; x.zu = NU(); if (grund) x.grund = grund; }, wirft = g => { if (g) throw Error(g); };
  const nurOffen = (x, st = 'offen') => { if (x.st !== st) throw Error('Dieses Angebot ist nicht mehr offen.'); }, tnotiz = (x, t, text) => { if (fuer(t)) FAN.aendere(() => {}, `Trade ${zeig(x.a)} und ${zeig(x.b)}: ${text}`); };
  function vollziehe(x) {
    const g = paket(x) || (zuViel(x.a, x.ga, x.gb) > x.wa.filter(i => D.kader[x.a].includes(i)).length ? `Kader von ${zeig(x.a)} ist voll.` : '') || (zuViel(x.b, x.gb, x.ga) > x.wb.filter(i => D.kader[x.b].includes(i)).length ? `Kader von ${zeig(x.b)} ist voll.` : ''); if (g) return ende(x, 'ungueltig', g);
    for (const [n, w] of [[x.a, x.wa], [x.b, x.wb]]) for (const i of w) if (hat(n, i)) lege(n, '', i);
    for (const [von, zu, l] of [[x.a, x.b, x.ga], [x.b, x.a, x.gb]]) for (const i of l) { if (istPick(i)) { const p = P(i); D.picks = D.picks.filter(y => !(y[0] === p.j && y[1] === p.r && y[2] === p.von)); if (p.von !== zu) D.picks.push([p.j, p.r, p.von, zu]); } else { D.kader[von] = D.kader[von].filter(y => y !== i); D.ir[von] = D.ir[von].filter(y => y !== i); D.kader[zu].push(i); } }
    ende(x, 'fertig'); notiz({art: 'trade', n: x.a, m: x.b, ga: x.ga, gb: x.gb, wa: x.wa, wb: x.wb});
  }
  // Faellige Trades vollziehen, abgelaufene und unmoeglich gewordene Angebote schliessen
  function wickle() {
    let neu = false; const jz = NU(), off = fenster().offen;
    for (const x of D.trades.filter(y => y.st === 'zugesagt').sort((p, q) => p.zs - q.zs)) { if (x.frei === 'com' && !x.ok || x.ab > jz && !x.ok) continue; if (x.warte ? NF.stand.w <= x.warte : gespielt([...x.ga, ...x.gb])) { if (!x.warte) { x.warte = NF.stand.w; neu = true; } continue; } vollziehe(x); neu = true; }
    for (const x of D.trades) if (x.st === 'offen') { const g = [...x.ga.map(i => [x.a, i]), ...x.gb.map(i => [x.b, i])].find(([n, i]) => !hat(n, i) || laufend(i)); if (x.bis && x.bis <= jz) ende(x, 'abgelaufen'); else if (!off && phase) ende(x, 'abgelaufen', 'Das Tradefenster ist zu.'); else if (g) ende(x, 'ungueltig', `${pname(g[1])} ist nicht mehr zu haben.`); else continue; neu = true; }
    const alt = D.trades.filter(x => x.zu).sort((p, q) => q.zu - p.zu).slice(150); if (alt.length) { D.trades = D.trades.filter(x => !alt.includes(x)); neu = true; } return neu;
  }
  Object.assign(api, {
    biete: (t, u, ga, gb, raus = [], text = '', tage = 0, gegen = 0) => tu(() => {
      const a = nr(t), b = nr(u); if (!a || !b || a === b || !darf(t)) throw Error('Das darf nur der Coach des Teams oder ein Commissioner.'); if (!fenster().offen) throw Error('Gerade sind keine Trades möglich.'); [ga, gb] = fuelle(a, b, ga.map(zuNr), gb.map(zuNr)); const x = {id: D.n++, a, b, ga, gb, wa: [...raus], wb: [], text: String(text).trim().slice(0, 200), z: NU(), bis: tage ? NU() + tage * TAG : 0, st: 'offen'};
      const l = [...ga, ...gb].find(laufend); wirft(l && `${pname(l)} steckt schon in einem zugesagten Trade.`); wirft(paket(x) || seite(a, ga, gb, x.wa)); const s = y => [...y.ga].sort() + '|' + [...y.gb].sort(); if (D.trades.some(y => y.st === 'offen' && y.a === a && y.b === b && s(y) === s(x))) throw Error('Genau dieses Angebot liegt schon vor.');
      if (gegen) { const y = trade(gegen); nurOffen(y); if (y.b !== a) throw Error('Das ist nicht dein Angebot.'); ende(y, 'gegen'); x.gegen = 1; } D.trades.push(x); tnotiz(x, t, 'Angebot gesendet'); return x.id; }),
    nimmAn: (id, raus = []) => tu(() => { const x = trade(id), t = zeig(x.b); nurOffen(x); if (!darf(t)) throw Error('Das darf nur der Coach des Teams.'); if (!fenster().offen) throw Error('Gerade sind keine Trades möglich.'); if (x.bis && x.bis <= NU()) throw Error('Dieses Angebot ist abgelaufen.'); const l = [...x.ga, ...x.gb].find(laufend); wirft(l && `${pname(l)} steckt schon in einem zugesagten Trade.`); wirft(paket(x) || seite(x.b, x.gb, x.ga, raus));
      const zv = zuViel(x.a, x.ga, x.gb) - x.wa.filter(i => D.kader[x.a].includes(i)).length; wirft(zv > 0 && `Der Kader von ${zeig(x.a)} ist inzwischen zu voll für diesen Trade.`); const W = E().trade; Object.assign(x, {wb: [...raus], st: 'zugesagt', zs: NU(), frei: W.frei, ab: W.frei === 'frist' ? NU() + W.tage * TAG : 0, veto: []}); tnotiz(x, t, 'angenommen'); wickle(); return x; }),
    lehneAb: id => tu(() => { const x = trade(id); nurOffen(x); if (!darf(zeig(x.b))) throw Error('Das darf nur der Coach des Teams.'); ende(x, 'abgelehnt'); tnotiz(x, zeig(x.b), 'abgelehnt'); }),
    ziehZurueck: id => tu(() => { const x = trade(id); nurOffen(x); if (!darf(zeig(x.a))) throw Error('Das darf nur der Coach des Teams.'); ende(x, 'zurueck'); tnotiz(x, zeig(x.a), 'zurückgezogen'); }),
    // Einspruch waehrend der Frist, je Team eine Stimme, die beiden beteiligten Teams stimmen nicht mit
    veto: (id, t) => tu(() => { const x = trade(id), n = nr(t); nurOffen(x, 'zugesagt'); if (!n || !darf(t)) throw Error('Dafür musst du als Coach angemeldet sein.'); if (n === x.a || n === x.b) throw Error('Beteiligte Teams können keinen Einspruch einlegen.'); if (x.frei !== 'frist' || x.ok || x.ab <= NU()) throw Error('Die Einspruchsfrist ist vorbei.'); x.veto = x.veto.includes(n) ? x.veto.filter(y => y !== n) : [...x.veto, n]; if (x.veto.length >= E().trade.stimmen) ende(x, 'veto', `${x.veto.length} Teams haben Einspruch eingelegt.`); }),
    gibFrei: (id, ja) => tu(() => { if (!FAN.commish()) throw Error('Das dürfen nur Commissioner.'); const x = trade(id); nurOffen(x, 'zugesagt'); if (ja) { x.ok = true; wickle(); } else ende(x, 'veto', 'Ein Commissioner hat den Trade gestoppt.'); FAN.aendere(() => {}, `Trade ${zeig(x.a)} und ${zeig(x.b)}: ${ja ? 'freigegeben' : 'gestoppt'}`); return x; })
  });
  const tradeHilfe = {fenster, fuelle: (t, u, ga, gb) => fuelle(nr(t), nr(u), ga.map(zuNr), gb.map(zuNr)), zuViel: (t, weg, rein) => zuViel(nr(t), weg.map(zuNr), rein.map(zuNr)), gespielt, istPick, zuTeam, pname, trades: () => D?.trades || [], anMich: t => t && D ? D.trades.filter(x => x.st === 'offen' && x.b === nr(t)).length : 0};

  // ---------- Auswertung
  function versuche(a, z) {  // Grund, warum ein Antrag scheitert, sonst ''
    const b = teamVon(a.rein), {n, raus} = a; if (raus_(n, z)) return 'Kein Match mehr in dieser Saison'; if (b) return b === n ? 'Schon in deinem Kader' : `Ging an ${zeig(b)}`; if (raus && !D.kader[n].includes(raus) && !D.ir[n].includes(raus)) return `${name(raus)} ist nicht mehr im Kader`;
    if (raus && laufend(raus)) return `${name(raus)} steckt in einem zugesagten Trade`; if (raus && fest(n, raus, z)) return `${name(raus)} hat schon gespielt`; if (D.kader[n].length + 1 - (D.kader[n].includes(raus) ? 1 : 0) > max()) return 'Kader voll'; if (a.gebot > api.budget(zeig(n))) return 'Budget reicht nicht'; return '';
  }
  // Umgekehrte Tabelle mit den Tie-Breakern der BNFL, das schlechteste Team zuerst
  const kommend = () => { const l = rang ? rang().map(nr).filter(Boolean).reverse() : []; return l.length === D.reihe.length ? l : D.reihe; };
  // Reihenfolge, die fuer neue Antraege zaehlt: Hat seit der Hauptauswertung schon ein NFL-Spiel begonnen, ist es die der naechsten
  const reihe = () => volleReihe().filter(n => !raus_(n)), volleReihe = () => { const jz = NU(), lh = letzterHaupt(jz); return E().waiver.art === 'tabelle' && planDa() && [NF.stand.w - 1, NF.stand.w].flatMap(w => NF.liste(w)).some(g => +g.d > lh && +g.d <= jz) ? kommend() : D.reihe; };
  function auswertung(z, alle = false) {
    const W = E().waiver; if (W.art === 'tabelle' && (alle || istHaupt(z))) D.reihe = kommend();
    let l = D.antraege.filter(a => alle || !faellig(a.rein, z)); if (!l.length) return; const weg = new Set(l.map(a => a.id)); D.antraege = D.antraege.filter(a => !weg.has(a.id));
    const nimm = a => { const g = versuche(a, z); if (!g) { lege(a.n, a.rein, a.raus, z); if (a.gebot) D.geld[a.n] = (D.geld[a.n] || 0) + a.gebot; D.reihe = [...D.reihe.filter(n => n !== a.n), a.n]; } notiz({z, art: 'waiver', n: a.n, rein: a.rein, raus: a.raus, ...(a.gebot ? {gebot: a.gebot} : {}), ...(g ? {grund: g} : {})}); return !g; };
    if (W.art === 'faab') while (l.length) { const a = l.reduce((x, y) => y.gebot > x.gebot || y.gebot === x.gebot && D.reihe.indexOf(y.n) < D.reihe.indexOf(x.n) ? y : x); l = l.filter(x => x !== a); nimm(a); }
    else while (l.length) { const n = D.reihe.find(n => l.some(a => a.n === n)), a = l.find(a => a.n === n); l = l.filter(x => x !== a); nimm(a); }
  }
  // Wochenwechsel festhalten und faellige Auswertungen nachholen
  function schritt() {
      const w = NF.stand.w, jz = NU(); let neu = false; if (w > D.w) { for (let i = D.w; i < w && i <= ENDE; i++) D.wk[i] ??= Object.fromEntries(NR().map(n => [n, [...D.kader[n], ...D.ir[n]]])); D.w = w; neu = true; }
      let r = naechster(D.lauf + 1), vor = D.tx.length + D.antraege.length; for (let i = 0; r <= jz && i < 400 && !warte(r, jz); i++, r = +dazu(new Date(r), 1)) { auswertung(r); D.lauf = r; neu = true; }
      if (wickle()) neu = true;
      for (const id in D.weg) if (D.weg[id] < jz - TAG) { delete D.weg[id]; neu = true; }
      return neu;
  }
  function takt() {
    if (lief || !planDa() || !(D = lies() || D) || NF.stand.jahr !== jetzt) return; if (NZ) { gibWeiter(); if (!NZ.s.markt || !NZ.ruhig('markt')) return; if (NZ.kann() && !NZ.uhrDa()) return void NZ.uhr().then(() => NZ.uhrDa() && takt()); } lief = true; try {
      const neu = schritt(); if (!neu) return; if (NZ) { D = lies() || D; if (NZ.kann()) NZ.op('markt', wieder(schritt), {still: true}); return; } sichere(); melde();
    } catch (e) { console.warn('Waiver:', e); } finally { lief = false; }
  }
  // ---------- Week abrechnen: Sind alle NFL-Spiele vorbei, wird das Ergebnis aus unseren Aufstellungen gespeichert. Es zaehlt ab dann ueberall, die Liga in Sleeper spielt keine Rolle.
  // Bis zwei Tage nach dem letzten Spiel kommen noch Korrekturen der NFL-Statistik dazu, danach steht es fest. Nur ein Commissioner kann es dann noch aendern (Punkte korrigieren)
  const ERG = w => `${jetzt}|${w}`; let rechnet = false; const zuletzt = {};
  async function abschluss() {
    if (rechnet || !D || NZ && (!NZ.kann() || !NZ.s.markt) || !NF.stand || NF.stand.jahr !== jetzt) return; rechnet = true; try {
      for (let w = D.saat?.ab ?? FAN.ab(); w <= Math.min(ENDE, NF.stand.w); w++) {
        const alt = D.erg?.[ERG(w)], korr = JSON.stringify(E().korr[w] || {}); if (alt && (alt.fest || Date.now() - (zuletzt[w]?.z || 0) < 18e5) && alt.k === korr) continue;
        await NF.lade(w); const l = NF.liste(w).filter(g => !/POSTPONED|CANCEL/.test(g.art)), ende = Math.max(...l.map(g => +g.d)), jz = NU(); if (!l.length || l.some(g => g.st !== 'post') || jz < ende + 5 * 36e5) continue;
        let t; if (alt?.fest) { t = structuredClone(alt.t); for (const n in t) { const k = E().korr[w]?.[TEAM[n]]; t[n] = [k ?? Math.round(t[n][2].reduce((s, y) => s + y[1], 0) * 100) / 100, t[n][1], t[n][2], ...(k != null ? [1] : [])]; } } else t = await FAN.ergebnis(w);
        zuletzt[w] = {z: Date.now()}; if (!t || !alt?.fest && QUELLE.veraltet) continue; const q = alt?.fest ? alt.q : QUELLE.wer, fest = !!alt?.fest || jz > ende + (q === 'Sleeper' ? 54 : 144) * 36e5; if (alt && alt.q === 'Sleeper' && q !== 'Sleeper') continue;
        const neu = {t, q, k: korr, fest, z: jz}, gleich = (a, b) => a && JSON.stringify([a.t, a.k, a.fest]) === JSON.stringify([b.t, b.k, b.fest]); if (gleich(alt, neu)) continue;
        const setz = () => { const da = D.erg?.[ERG(w)]; if (gleich(da, neu) || da?.fest && !alt?.fest) return false; D.erg = {...D.erg, [ERG(w)]: neu}; };
        if (NZ) NZ.op('markt', wieder(setz), {still: true}); else { D = lies() || D; if (setz() !== false) { sichere(); melde(); } }
      }
    } catch (e) { console.warn('Abrechnung:', e); } finally { rechnet = false; }
  }
  addEventListener('bnfl-liga', () => setTimeout(abschluss, 500));
  const lauf = async () => { try { await bereit(); await NF.bereit(); await Promise.all([NF.lade(NF.stand.w), NF.stand.w > 1 && NF.lade(NF.stand.w - 1)]); irDa(); takt(); abschluss(); } catch {} };
  addEventListener('storage', e => { if (e.key === KEY) { D = lies(); if (D) melde(); } });
  D = lies(); verteile();
  return {...api, ...tradeHilfe, reihe, volle: volleReihe, lauf, takt, bereit, faellig, offen, haupt, letzterHaupt, planDa, name, raus: t => !!t && raus_(nr(t)), fest: (t, id) => fest(nr(t), id), max, irOk, irDa, darf, teamVon: id => D && zeig(teamVon(id)), get d() { return D; }, get fehler() { return fehler; }, nr, zeig,
    // Kader einer Week: laufende und kommende aus dem Markt, beendete so, wie sie zum Wochenwechsel standen
    alle: (n, w) => !D ? null : w < D.w ? D.wk[w]?.[n] || null : [...D.kader[n], ...D.ir[n]], aktiv: (n, w) => !D ? null : w < D.w ? D.wk[w]?.[n] || null : D.kader[n], irVon: t => D?.ir[nr(t)] || [],
    antraege: t => D ? D.antraege.filter(a => a.n === nr(t)) : [], start: (app, r, p, l) => { TEAM = app.roster[jetzt]; APP = app; rang = r; phase = p; lage = l; verteile(); lauf(); setInterval(lauf, 60000); }, _test: {auswertung, wocheVon, warte, lage: l => { const a = lage; if (l) lage = l; return a; }, setze: x => { D = x; }}};
})();
