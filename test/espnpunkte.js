'use strict';
// Statistiken nur aus ESPN, ganz ohne Sleeper. Der Spielbericht liefert Yards, Catches, Touchdowns und Tackles fertig, alles andere (Field-Goal-Laengen, 2-Punkte-Versuche, Fumbles, Stopps) lesen wir aus den Spielzuegen.
// Die Schluessel heissen wie in punktesystem.js, damit dieselbe Rechnung laeuft. Spieler werden ueber NFL-Team und Namen gefunden
window.ESPNP = (() => {
  const KZ = {WSH: 'WAS', ARZ: 'ARI', CLV: 'CLE', BLT: 'BAL', HST: 'HOU', LA: 'LAR'}, kz = k => KZ[k] || k, norm = n => n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ (jr|sr|ii|iii|iv|v)$/, '').trim();
  const N = "[A-Z][A-Za-z]*\\.\\s?(?:St\\. ?)?[A-Z][\\w'’\\-]*(?: (?:Jr\\.|Sr\\.|I{2,3}|IV|V)(?![\\w]))?", R = (s, f = '') => new RegExp(s.replace(/§/g, `(${N})`), f);
  const FG = R('§ (\\d+) yard field goal is (GOOD|No Good|BLOCKED)', 'i'), XP = R('§ extra point is (GOOD|No Good|BLOCKED|Aborted)', 'i'), PASS = R('§ pass'), ZWEI = R('ATTEMPT\\. (?:\\([^)]*\\) ?)?§ (pass|rush|scramble|.*?)(?: to N)? .*?ATTEMPT SUCCEEDS'), FF = R('FUMBLES \\(§\\)'), REC = R('RECOVERED by ([A-Z]{2,3})-§', 'g'), BLK = R('BLOCKED (?:by |\\()§', 'i'), SACK = /sacked .*?for (-?\d+) yards? \(([^)]*)\)/, ALLE = R('§', 'g');
  function stats(s) {
    const sp = {}, def = {}, namen = {}, id2k = {}, score = {}; for (const c of s.header.competitions[0].competitors) { const k = kz(c.team.abbreviation); id2k[c.team.id] = k; def[k] = {}; score[k] = +c.score || 0; namen[k] = []; }
    const T = Object.keys(def), geg = k => T.find(x => x !== k), plus = (o, k, v = 1) => { if (v) o[k] = Math.round(((o[k] || 0) + v) * 100) / 100; }, S = (t, n) => sp[`${t}|${n}`] ??= {};
    const zahl = x => parseFloat(x) || 0;
    for (const t of s.boxscore?.players || []) { const k = kz(t.team.abbreviation);
      for (const c of t.statistics) for (const a of c.athletes) {
        const n = norm(a.athlete.displayName), o = S(k, n), v = x => zahl(a.stats[c.keys.indexOf(x)]); if (!namen[k].includes(n)) namen[k].push(n);
        const setz = m => { for (const [z, q] of Object.entries(m)) if (v(q)) o[z] = v(q); };
        if (c.name === 'passing') { setz({pass_yd: 'passingYards', pass_td: 'passingTouchdowns', pass_int: 'interceptions'}); const x = a.stats[c.keys.indexOf('sacks-sackYardsLost')]; plus(def[geg(k)], 'sack', zahl(x)); plus(def[geg(k)], 'int', v('interceptions')); }
        if (c.name === 'rushing') setz({rush_yd: 'rushingYards', rush_td: 'rushingTouchdowns'});
        if (c.name === 'receiving') setz({rec: 'receptions', rec_yd: 'receivingYards', rec_td: 'receivingTouchdowns'});
        if (c.name === 'fumbles') setz({fum: 'fumbles', fum_lost: 'fumblesLost'});
        if (c.name === 'defensive') { setz({idp_tkl: 'totalTackles', idp_sack: 'sacks', idp_tkl_loss: 'tacklesForLoss'}); plus(def[k], 'tkl_loss', v('tacklesForLoss')); }
        if (c.name === 'interceptions') setz({idp_int: 'interceptions'});
        if (c.name === 'kickReturns') { setz({kr_yd: 'kickReturnYards'}); plus(o, 'st_td', v('kickReturnTouchdowns')); plus(def[k], 'def_st_td', v('kickReturnTouchdowns')); }
        if (c.name === 'puntReturns') { setz({pr_yd: 'puntReturnYards'}); plus(o, 'st_td', v('puntReturnTouchdowns')); plus(def[k], 'def_st_td', v('puntReturnTouchdowns')); }
      } }
    // "J.Hines-Allen" aus dem Spielzug -> voller Name im selben Team
    const voll = (t, x) => { const m = /^([A-Za-z]+)\.\s?(.+)$/.exec(x || ''); if (!m) return; const a = m[1].toLowerCase(), l = norm(m[2]); return namen[t]?.find(n => n.startsWith(a) && n.slice(n.indexOf(' ') + 1) === l); }, gib = (t, x, k, v = 1) => { const n = voll(t, x); if (n) plus(S(t, n), k, v); };
    const dr = [...(s.drives?.previous || [])]; if (s.drives?.current && !dr.some(d => d.id === s.drives.current.id)) dr.push(s.drives.current); const da = new Set(), zuege = [];
    for (const d of dr) for (const p of d.plays || []) if (!da.has(p.id)) { da.add(p.id); zuege.push(p); }
    for (const p of zuege) {
      let x = p.text || ''; if (/REVERSED\./.test(x)) x = x.slice(x.lastIndexOf('REVERSED.') + 9); const typ = p.type?.text || ''; if (/No Play/i.test(x)) continue;
      const o = id2k[p.start?.team?.id], g = geg(o); if (!o) continue; let m, verteidigt = false;
      if (m = FG.exec(x)) { const y = +m[2], st = y < 20 ? '0_19' : y < 30 ? '20_29' : y < 40 ? '30_39' : y < 50 ? '40_49' : y < 60 ? '50_59' : '60p'; /^good/i.test(m[3]) ? gib(o, m[1], 'fgm_' + st) : gib(o, m[1], 'fgmiss'); }
      if (m = XP.exec(x)) { const t = voll(o, m[1]) ? o : g; gib(t, m[1], /^good/i.test(m[2]) ? 'xpm' : 'xpmiss'); }
      if (m = ZWEI.exec(x)) { if (m[2] === 'pass') { gib(o, m[1], 'pass_2pt'); gib(o, m[3], 'rec_2pt'); } else gib(o, m[1], 'rush_2pt'); }
      if (/BLOCKED/i.test(x) && (m = BLK.exec(x))) { const t = voll(o, m[1]) ? o : g; plus(def[t], 'blk_kick'); gib(t, m[1], 'idp_blk_kick'); }
      const kick = /Kickoff|Punt|Field Goal/.test(typ) || / punts | kicks |field goal/.test(x), int = /INTERCEPTED/.test(x);
      if (int && /Touchdown/.test(typ) && /TOUCHDOWN/.test(x)) { gib(o, PASS.exec(x)?.[1], 'pass_int_td'); }
      if (!kick && /TOUCHDOWN/.test(x) && (int || /Fumble/.test(typ)) && /Return Touchdown|Opp Fumble Recovery/.test(typ)) { verteidigt = true; plus(def[g], 'def_td'); const wer = [...x.split('TOUCHDOWN')[0].matchAll(ALLE)].map(y => y[1]).reverse().find(y => voll(g, y)); gib(g, wer, 'idp_def_td'); }
      // Zweipunkt-Rueckgabe der Defense und Touchdowns nach geblockten Kicks
      if (/DEFENSIVE TWO-POINT ATTEMPT.*SUCCEEDS/.test(x)) plus(def[verteidigt ? o : g], 'def_2pt');
      if (/^Blocked .*Touchdown/.test(typ)) { plus(def[g], 'def_st_td'); if (!BLK.test(x)) plus(def[g], 'blk_kick'); }
      if (m = SACK.exec(x)) { const l = [...m[2].matchAll(ALLE)].map(y => y[1]); if (/split/.test(m[2]) || l.length === 1) l.forEach(y => gib(g, y, 'idp_sack_yd', -m[1] / l.length)); }
      if (/SAFETY/.test(x)) { plus(def[g], 'safe'); const l = [...x.matchAll(/\(([^)]*)\)/g)].map(y => y[1].match(ALLE)?.[0]).filter(y => voll(g, y)); gib(g, l.at(-1), 'idp_safe'); }
      // Tackles bei Kicks zaehlen nicht als Tackles der Defense
      for (const y of x.matchAll(/\(([^)]*)\)/g)) if (!/FUMBLES $|split|BLOCKED $/.test(x.slice(0, y.index))) for (const [n] of y[1].matchAll(ALLE)) { const t = voll(g, n) ? g : voll(o, n) ? o : ''; if (t && kick) { const s = S(t, voll(t, n)); if (s.idp_tkl) plus(s, 'idp_tkl', -1); } }
      if (/FUMBLES/.test(x)) { const f = FF.exec(x)?.[1], ft = voll(g, f) ? g : voll(o, f) ? o : '', rec = [...x.matchAll(REC)].at(-1), rt = rec && kz(rec[1]);
        const verlierer = ft ? geg(ft) : kick || int ? g : o;  // wer den Ball fallen liess
        if (ft) { gib(ft, f, 'idp_ff'); plus(def[ft], kick ? 'def_st_ff' : 'ff'); }
        if (def[rt] && rt !== verlierer) { if (!kick) gib(rt, rec[2], 'idp_fum_rec'); plus(def[rt], kick ? 'def_st_fum_rec' : 'fum_rec'); } }
    }
    for (const d of dr) { const o = kz(d.team?.abbreviation), g = geg(o); if (!g || !d.result) continue; const vierter = [...(d.plays || [])].reverse().find(p => p.start?.down); if (d.result === 'DOWNS' || /^(INT|FUMBLE)/.test(d.result) && vierter?.start.down === 4 && !/Punt|Field Goal/.test(vierter.type?.text) && !/ punts | field goal/.test(vierter.text)) plus(def[g], 'def_4_and_stop'); if (d.result === 'PUNT' && d.offensivePlays <= 3) plus(def[g], 'def_3_and_out'); }
    // Touchdowns und Safeties der gegnerischen Defense zaehlen nicht als zugelassene Punkte
    for (const k of T) { const a = def[geg(k)], p = Math.max(0, score[geg(k)] - 6 * (a.def_td || 0) - 2 * (a.safe || 0) - 2 * (a.def_2pt || 0)); def[k][`pts_allow_${p === 0 ? '0' : p < 7 ? '1_6' : p < 14 ? '7_13' : p < 21 ? '14_20' : p < 28 ? '21_27' : p < 35 ? '28_34' : '35p'}`] = 1; }
    return {sp, def, ende: s.header.competitions[0].status?.type?.state === "post", hat: [...da].map(String), letzter: zuege.reduce((a, p) => p.wallclock > a ? p.wallclock : a, '')};
  }
  // Spieler suchen: erst der genaue Name, sonst passender Vorname (Mitch und Mitchell) und gleicher Nachname, wenn das im Team eindeutig ist
  function finde(r, t, name, istDef) {
    if (istDef) return r.def[t]; const n = norm(name), x = r.sp[`${t}|${n}`]; if (x) return x; const [vor, nach] = [n.split(' ')[0], n.split(' ').at(-1)], l = Object.keys(r.sp).filter(k => { const a = k.slice(t.length + 1).split(' ')[0]; return k.startsWith(`${t}|`) && k.endsWith(nach) && (a.startsWith(vor) || vor.startsWith(a)); }); return l.length === 1 ? r.sp[l[0]] : undefined;
  }
  const hole = id => fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${id}`, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(stats);
  return {stats, norm, kz, finde, hole};

})();
