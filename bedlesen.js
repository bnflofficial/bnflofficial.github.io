'use strict';
// Bedingungen an Trades. Trades, Kader und Picks kommen live aus Sleeper, hier gespeichert werden nur die Bedingungen (inhalt/bedingungen, lesen duerfen alle, schreiben nur der Commissioner).
// Ergaenzt MARKT um das, was trade.js, angebote.js und bedingung.js in der Fantasy-App von markt.js bekommen.
// Eintrag: {id: Zeit des Trades, a, b oder par, zg: [[was, von, an]], bed: [{id, wenn, dann, nicht, st: offen | weg, ok, wert, z}]}, Teams als Nummern
(() => {
  const SL = window.SLEEPER, jahr = Math.max(...Object.keys(SL.liga).map(Number)), RUNDEN = 15, NR = () => Object.keys(SL.roster[jahr]), zeig = n => MARKT.zeig(n) || n, nr = t => MARKT.nr(t) || t, istPick = MARKT.istPick, pn0 = MARKT.pname, um = (i, f) => { if (!i || !istPick(i)) return i; const [p, j, r, v] = i.split(':'); return `${p}:${j}:${r}:${f(v)}`; };
  const zuNr = i => um(i, v => isNaN(v) ? nr(v) : v), zuTeam = i => um(i, v => isNaN(v) ? v : zeig(v)), pname = i => istPick(i) ? pn0(i) : SL.spieler[i]?.[0] || i, admin = () => window.Cloud?.wer?.rolle === 'admin', M = () => window.TC?.M;
  const bedNr = b => ({...b, wenn: {...b.wenn, ...(b.wenn.t ? {t: nr(b.wenn.t)} : {})}, dann: {...b.dann, ...Object.fromEntries(['i', 'neu'].filter(k => b.dann[k]).map(k => [k, zuNr(b.dann[k])])), ...Object.fromEntries(['von', 'an'].filter(k => b.dann[k]).map(k => [k, nr(b.dann[k])]))}});
  let L = [], roh = '', MESS = {};
  const kader = t => { const n = nr(t), d = MARKT.d; return d ? [...d.kader[n], ...d.ir[n]] : []; }, picks = t => M() ? TC.picksVon(zeig(nr(t))) : [], hat = (n, i) => istPick(i) ? picks(n).includes(zuTeam(i)) : kader(n).includes(i);
  const lesbar = l => l.map(x => ({...x, st: 'fertig', bed: x.bed.map(b => ({...b}))}));
  // Zustand einer Bedingung: gestrichen, von Hand entschieden, gemessen oder offen. Eingetreten gilt sie erst als erledigt, wenn der Tausch auch in Sleeper steht
  function richte() {
    for (const x of L) for (const b of x.bed) { if (b.st === 'weg') continue; const r = b.ok != null ? b : MESS[`${x.id}|${b.id}`], d = b.dann; b.st = 'offen'; delete b.warte; if (!r) continue; if (r.wert) b.wert = r.wert;
      if (!r.ok) b.st = 'nein'; else if (d.art === 'text' || M() && (hat(d.an, d.neu) || d.art === 'pick' && hat(d.von, d.i))) b.st = 'ja'; else b.warte = 'Der Tausch folgt in Sleeper.'; }
  }
  const setze = l => { const neu = JSON.stringify(l || []); if (neu === roh) return false; roh = neu; L = lesbar(l || []); richte(); return true; }, melde = () => { richte(); dispatchEvent(new Event('bnfl-markt')); };
  async function lade() { if (!window.Cloud?.holeInhalt) return; try { if (setze(await Cloud.holeInhalt('bedingungen'))) melde(); } catch {} messe(); }
  // Immer auf dem neuesten Stand aendern, damit zwei offene Fenster sich nichts ueberschreiben
  async function aendere(f) { if (!admin()) throw Error('Das darf nur der Commissioner.'); const l = await Cloud.holeInhalt('bedingungen') || [], r = f(l); await Cloud.setzeInhalt('bedingungen', l); setze(l); melde(); return r; }
  const alle = () => L.flatMap(x => x.bed.map(b => ({x, b}))), offeneBed = () => alle().filter(({b}) => b.st === 'offen'), bindung = i => offeneBed().find(({b}) => b.dann.neu === zuNr(i)) || null, anhang = i => offeneBed().filter(({b}) => b.dann.i === zuNr(i));
  let misst = false; const zuletzt = {};
  async function messe() {
    if (misst || !window.BED || !window.NF) return; misst = true; let neu = false; try {
      for (const {x, b} of offeneBed()) { const k = `${x.id}|${b.id}`; if (b.ok != null || MESS[k] || Date.now() - (zuletzt[k] || 0) < 24e4) continue; zuletzt[k] = Date.now(); const r = await BED.miss(b); if (!r) continue; MESS[k] = {ok: r.ok !== !!b.nicht, wert: r.wert}; neu = true;
        if (admin()) await aendere(l => { const y = l.find(z => z.id === x.id)?.bed.find(z => z.id === b.id); if (y && y.st === 'offen' && y.ok == null) Object.assign(y, MESS[k], {z: Date.now()}); }).catch(() => {}); }
    } catch (e) { console.warn('Bedingungen:', e); } finally { misst = false; } if (neu) melde();
  }
  // Fehlende Picks ergaenzen: Wer mehr Picks bekommt, als er abgibt, gibt seine letzte Runde an den, der zu viele abgibt
  function fuelle(par, zg, bed = []) {
    const l = [...zg], fest = new Set(bed.map(b => b.dann.neu)), P = i => i.split(':'), bil = t => l.filter(z => istPick(z[0])).reduce((s, z) => s + (z[1] === t) - (z[2] === t), 0), frei = t => picks(t).filter(i => !l.some(z => z[0] === i) && !fest.has(i) && !bindung(i)).sort((x, y) => P(y)[2] - P(x)[2] || (P(y)[3] === t) - (P(x)[3] === t));
    for (let k = 0; k < RUNDEN * 4; k++) { const von = par.find(t => bil(t) < 0 && frei(t).length), an = par.find(t => bil(t) > 0); if (!von || !an) break; l.push([frei(von)[0], von, an]); } return l;
  }
  function pruefeNeu(par, zg, bed) {
    const b = bed.at(-1), {art, i, neu, von, an} = b.dann; if (art === 'text') return ''; if (/^(pick|plus)$/.test(art) && b.wenn.j > jahr) return `Bedingung: Der Draft ${jahr + 1} ist vor der Season ${b.wenn.j}. Nimm dafür „Eigene Vereinbarung“.`; if (!par.includes(von) || !par.includes(an) || von === an) return 'Eine Bedingung nennt ein Team, das nicht am Trade beteiligt ist.';
    if (!hat(von, neu) || zg.some(z => z[0] === neu)) return `Bedingung: ${pname(neu)} muss ${von} gehören und darf nicht schon Teil des Trades sein.`; if (bindung(neu) || anhang(neu).length || bed.some(y => y !== b && y.dann.neu === neu)) return `Bedingung: ${pname(neu)} ist schon für eine andere Bedingung vergeben.`;
    return art === 'spieler' && (SL.transfers?.[jahr] || []).some(x => x[1] === 'trade' && x[3].find(y => nr2(y[0]) === nr(von))?.[1].includes(neu) && x[3].find(y => nr2(y[0]) === nr(an))?.[2].includes(neu)) ? `NRP-Regel: ${pname(neu)} kam in dieser Saison per Trade von ${an} und darf nicht dorthin zurück.` : '';
  }
  const nr2 = t => NR().find(n => SL.roster[jahr][n] === t);  // Teamname, wie er in sleeper.js steht
  // Vollzogene Trades dieser Saison aus Sleeper. Bei mehr als zwei Teams sagt Sleeper nicht, wer einen Pick abgab: dann zaehlt, wem er urspruenglich gehoerte
  function alteTrades() {
    return (SL.transfers?.[jahr] || []).filter(x => x[1] === 'trade').map(([z, , , teile]) => { const par = teile.map(y => zeig(nr2(y[0]))), zg = teile.flatMap(([t, rein, , pk], k) => { const andere = par.filter((_, n) => n !== k); return [...rein.map(i => [i, teile.length === 2 ? andere[0] : par[teile.findIndex(y => y[2].includes(i))], par[k]]), ...(pk || []).map(([j, r, o]) => { const u = zeig(nr2(o)); return [`pick:${j}:${r}:${u}`, teile.length === 2 ? andere[0] : andere.includes(u) ? u : '', par[k]]; })]; }); return {id: z, z, par, zg}; }).filter(x => x.zg.length && x.zg.every(z => z[1])).sort((a, b) => b.z - a.z);
  }
  const zuege = x => x.zg, teams = x => x.par.map(zeig);
  Object.assign(MARKT, {jahr, kader, picks, alleTeams: () => NR().map(zeig).sort(), zuNr, zuTeam, pname, teams, zuege, dabei: (x, t) => x.par.includes(nr(t)), bindung, anhang, offeneBed, bedingungen: () => [...L], fuelle, pruefeNeu, alteTrades, ladeBed: lade,
    trageNach: (q, bed) => aendere(l => { let x = l.find(y => y.id === q.id); if (!x) l.push(x = {id: q.id, z: q.z, par: q.par.map(nr), zg: q.zg.map(([i, v, z]) => [zuNr(i), nr(v), nr(z)]), bed: []}); x.bed.push({...bedNr(bed), id: Math.max(0, ...x.bed.map(b => b.id)) + 1, st: 'offen'}); }),
    entscheide: async (id, k, ok) => { await aendere(l => { const b = l.find(x => x.id === id)?.bed.find(y => y.id === k); if (!b) throw Error('Diese Bedingung gibt es nicht mehr.'); b.z = Date.now(); if (ok === null) { b.st = 'weg'; delete b.ok; } else b.ok = ok; }); return L.find(x => x.id === id).bed.find(b => b.id === k); }});
  addEventListener('load', () => { setTimeout(lade, 800); setInterval(() => { if (!document.hidden) lade(); }, 3e5); });
})();
