'use strict';
// Diese Website zeigt nur an: Kader, Waiver-Plaetze, Zu- und Abgaenge kommen live aus Sleeper. Nichts davon laesst sich hier aendern und nichts wird gespeichert.
// Die Seiten sind dieselben wie in der Fantasy-App (Version 2). Wo sie dort nach FAN und MARKT fragen, antwortet hier dieses Modul. FAN.nur schaltet alles zum Bedienen ab.
window.QUELLE = {wer: 'Sleeper'};
window.FAN = (() => {
  const PLATZ = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'], nein = () => false;
  const E = () => ({ir: 2, bank: 8, waiver: {art: 'tabelle', tage: 2, wann: 'do'}});
  const rechne = st => { let s = 0; for (const k in st) s += (PUNKTESYSTEM[k] || 0) * st[k]; return Math.round(s * 100) / 100; };
  return {nur: true, PLATZ, PSTD: window.PUNKTESYSTEM, E, rechne, commish: nein, darf: nein, modus: nein, setzeModus() {}, nachher() {}, namen() {}, HAUPT: '', probe: {woche: 0, gibt: nein, an: nein, spiel: []}};
})();
window.MARKT = (() => {
  const SL = window.SLEEPER, jetzt = Math.max(...Object.keys(SL.liga).map(Number)), API = `https://api.sleeper.app/v1/league/${SL.liga[jetzt]}`, ENDE = 17, STUNDE = 9, TAG = 864e5, HT = {di: 2, mi: 3, do: 4};
  let TEAM = SL.roster[jetzt], APP = null, SPAET = {}, phase = null, D = null, fehler = '', stand = '', zuletzt = 0, holt = null; const NR = () => Object.keys(TEAM), nr = t => NR().find(n => TEAM[n] === t), zeig = n => TEAM[n];
  const roh = t => Object.values(SL.kader?.[t] || {}), hole = u => fetch(u, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
  // Zu- und Abgaenge im Aufbau von sleeper.js: [Zeit, Art, Week, [[Team, rein, raus, Picks], ...]]
  const vorgang = x => { const R = SL.roster[jetzt], ids = x.roster_ids || [], von = (o, n) => Object.entries(o || {}).filter(y => String(y[1]) === String(n)).map(y => y[0]); return [x.created, x.type, x.leg, ids.map(n => [R[n], von(x.adds, n), von(x.drops, n), (x.draft_picks || []).filter(p => String(p.owner_id) === String(n)).map(p => [+p.season, p.round, R[p.roster_id]])])]; };
  const pick = ([j, r, von]) => `pick:${j}:${r}:${von}`, istPick = i => i.startsWith('pick:'), pname = i => { const [, j, r] = i.split(':'); return `${r}. Runde ${j}`; };
  // Aus einem Sleeper-Vorgang wird die Zeile fuer den Verlauf
  function zeilen() {
    const T = Object.fromEntries(Object.entries(SL.roster[jetzt]).map(([n, t]) => [t, n])); return (SL.transfers?.[jetzt] || []).flatMap(([z, art, w, teile]) => art === 'trade' ? [{z, w, art, l: teile.map(([t, rein, , picks]) => [T[t], [...rein, ...(picks || []).map(pick)]])}]
      : teile.flatMap(([t, rein, raus]) => Array.from({length: Math.max(rein.length, raus.length)}, (_, i) => ({z, w, art: art === 'waiver' ? 'waiver' : rein[i] ? 'frei' : 'weg', n: T[t], rein: rein[i], raus: raus[i]})))).sort((a, b) => b.z - a.z);
  }
  function baue(ro) {  // ohne ro: der letzte Stand aus sleeper.js
    const d = {kader: {}, ir: {}, reihe: NR(), weg: {}, start: 0}, R = SL.roster[jetzt]; for (const n in R) { const [st = [], bank = [], ir = []] = roh(R[n]); d.kader[n] = [...st, ...bank].filter(id => id && id !== '0'); d.ir[n] = [...ir]; }
    if (ro) { for (const y of ro) { const n = String(y.roster_id), ir = y.reserve || []; d.ir[n] = [...ir]; d.kader[n] = (y.players || []).filter(id => !ir.includes(id)); } d.reihe = [...ro].sort((a, b) => a.settings.waiver_position - b.settings.waiver_position).map(y => String(y.roster_id)); }
    d.tx = zeilen(); const da = new Set([...Object.values(d.kader), ...Object.values(d.ir)].flat()), frisch = Date.now() - FAN.E().waiver.tage * TAG; for (const x of d.tx) { const z = SPAET[x.z] || x.z; if (x.raus && z > frisch && !da.has(x.raus)) d.weg[x.raus] ??= z + FAN.E().waiver.tage * TAG; } return d;
  }
  function verteile() {  // Alle Seiten lesen die Kader aus SL.kader: [Starter, Bank, IR]
    for (const n of NR()) for (const [o, t] of [[SL, SL.roster[jetzt][n]], [APP, TEAM[n]]]) { if (!o?.kader?.[t]) continue; const st = o.kader[t][0].filter(id => D.kader[n].includes(id)); o.kader[t] = [st, D.kader[n].filter(id => !st.includes(id)), [...D.ir[n]]]; }
  }
  function neueVorgaenge(l) {
    for (const x of l) SPAET[x.created] = x.status_updated;  // wann der Vorgang wirklich passiert ist
    const da = new Set((SL.transfers?.[jetzt] || []).map(x => x[0])), neu = l.filter(x => x.status === 'complete' && !da.has(x.created)).map(vorgang).sort((a, b) => b[0] - a[0]); if (!neu.length) return; const N = Object.fromEntries(Object.entries(SL.roster[jetzt]).map(([n, t]) => [t, TEAM[n]])), um = t => N[t] || t;
    const dazu = (o, x) => { if (o) o.transfers = {...o.transfers, [jetzt]: [...x, ...(o.transfers?.[jetzt] || [])]}; }; if (APP && APP !== SL && APP.transfers !== SL.transfers) dazu(APP, neu.map(([z, a, w, t]) => [z, a, w, t.map(([n, r, s, p]) => [um(n), r, s, p.map(([j, k, v]) => [j, k, um(v)])])])); dazu(SL, neu);
  }
  // Holt den Stand frisch aus Sleeper, hoechstens alle fuenf Minuten. Faellt Sleeper aus, bleibt der letzte Stand stehen
  function bereit() {
    D ??= baue(); if (holt || Date.now() - zuletzt < 3e5) return holt || Promise.resolve(); zuletzt = Date.now(); const w = Math.min(ENDE + 1, NF.stand?.w || ENDE);
    return holt = Promise.all([hole(`${API}/rosters`), ...[w - 1, w].filter(x => x > 0).map(x => hole(`${API}/transactions/${x}`).catch(() => []))]).then(([ro, ...tx]) => { neueVorgaenge(tx.flat()); const d = baue(ro), s = JSON.stringify(d); D = d; fehler = ''; if (s !== stand) { stand = s; verteile(); dispatchEvent(new Event('bnfl-markt')); } }).catch(() => { zuletzt = Date.now() - 24e4; }).then(() => { holt = null; });
  }
  // ---------- Zeiten: Hauptauswertung Donnerstag 9 Uhr. Mit dem Anstoss kommt ein freier Spieler auf den Waiver, Entlassene liegen zwei Tage dort
  const um9 = z => { const d = new Date(z); d.setHours(STUNDE, 0, 0, 0); return d; }, dazu = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; }, istHaupt = z => new Date(z).getDay() === HT[FAN.E().waiver.wann];
  const naechster = z => { const d = um9(z); return +(+d >= z ? d : dazu(d, 1)); }, haupt = z => { let r = naechster(z + 1); while (!istHaupt(r)) r = +dazu(new Date(r), 1); return r; }, letzterHaupt = z => { let d = um9(z); if (+d > z) d = dazu(d, -1); while (!istHaupt(d)) d = dazu(d, -1); return +d; };
  const planDa = () => !!window.NF?.stand && [NF.stand.w, NF.stand.w - 1].every(w => w < 1 || NF.geladen(w)), spiele = id => { const k = NF.team(id); return k ? [NF.stand.w - 1, NF.stand.w].map(w => NF.inWoche(w, k)).filter(g => g && !/POSTPONED|CANCEL/.test(g.art)) : []; };
  function faellig(id, z = Date.now()) { let r = 0; const weg = D.weg[id]; if (weg > z) r = naechster(weg); const lh = letzterHaupt(z); if (spiele(id).some(g => +g.d <= z && +g.d > lh)) r = Math.max(r, haupt(z)); return r; }
  const offen = () => !!window.NF?.stand && NF.stand.jahr === jetzt && NF.stand.w <= ENDE && !(NF.stand.w === ENDE && NF.geladen(ENDE) && NF.liste(ENDE).every(g => g.st === 'post'));
  const fenster = () => { const ph = phase?.(); return !ph ? {offen: false, text: 'Das Tradefenster wird geladen'} : {offen: ph.offen, text: ph.offen ? `${ph.name} ist offen` : 'Trades sind geschlossen', bis: ph.bis}; };
  const lauf = async () => { try { await NF.bereit(); await Promise.all([bereit(), NF.lade(NF.stand.w), NF.stand.w > 1 && NF.lade(NF.stand.w - 1)]); } catch {} };
  const teamVon = id => D && zeig(NR().find(n => D.kader[n].includes(id) || D.ir[n].includes(id)));
  return {bereit, lauf, planDa, faellig, offen, haupt, letzterHaupt, fenster, istPick, pname, nr, zeig, teamVon, reihe: () => D.reihe, volle: () => D.reihe, irVon: t => D?.ir[nr(t)] || [], trades: () => [], anMich: () => 0, antraege: () => [], get d() { return D; }, get fehler() { return fehler; },
    start: (app, r, p) => { TEAM = app.roster[jetzt]; APP = app; phase = p; D = baue(); lauf(); setInterval(() => { if (!document.hidden) lauf(); }, 6e4); }};
})();
