'use strict';
// Punkte-Fenster: ein Klick auf die Punktzahl eines Spielers zeigt, womit er sie in diesem Spiel geholt hat.
// Statistiken und Punkteregeln der jeweiligen Saison kommen von Sleeper.
window.PUNKTE = ({SL, LIVE, jetzt, esc, farbe, sp, posi, spielerBild, zahl, gz}) => {
  const NAME = {pass_yd: 'Passing Yards', pass_td: 'Passing Touchdowns', pass_int: 'Interceptions', pass_int_td: 'Pick Six', pass_2pt: '2-Point-Pässe', rush_yd: 'Rushing Yards', rush_td: 'Rushing Touchdowns', rush_2pt: '2-Point-Rushes', rec: 'Catches', rec_yd: 'Receiving Yards', rec_td: 'Receiving Touchdowns', rec_2pt: '2-Point-Catches', fum: 'Fumbles', fum_lost: 'Fumbles Lost', fum_rec_td: 'Fumble-Touchdowns', st_td: 'Special-Teams-Touchdowns', kr_yd: 'Kick-Return-Yards', pr_yd: 'Punt-Return-Yards',
    fgm_0_19: 'Field Goals bis 19 Yards', fgm_20_29: 'Field Goals 20 bis 29 Yards', fgm_30_39: 'Field Goals 30 bis 39 Yards', fgm_40_49: 'Field Goals 40 bis 49 Yards', fgm_50_59: 'Field Goals 50 bis 59 Yards', fgm_60p: 'Field Goals ab 60 Yards', fgmiss: 'Field Goals verfehlt', xpm: 'Extra Points', xpmiss: 'Extra Points verfehlt',
    sack: 'Sacks', int: 'Interceptions', ff: 'Forced Fumbles', fum_rec: 'Fumble Recoveries', def_td: 'Defense-Touchdowns', def_st_td: 'Special-Teams-Touchdowns', def_st_ff: 'Forced Fumbles (Special Teams)', def_st_fum_rec: 'Fumble Recoveries (Special Teams)', def_2pt: '2-Point-Returns', safe: 'Safeties', blk_kick: 'Blocked Kicks', tkl_loss: 'Tackles for Loss', def_4_and_stop: '4th-Down-Stopps', def_3_and_out: '3 and Out',
    idp_tkl: 'Tackles', idp_tkl_loss: 'Tackles for Loss', idp_sack: 'Sacks', idp_sack_yd: 'Sack-Yards', idp_ff: 'Forced Fumbles', idp_fum_rec: 'Fumble Recoveries', idp_int: 'Interceptions', idp_def_td: 'Touchdowns', idp_safe: 'Safeties', idp_blk_kick: 'Blocked Kicks'};
  const EINS = [[/Blocked Kicks/, 'Blocked Kick'], [/Safeties/, 'Safety'], [/-Pässe/, '-Pass'], [/Rushes/, 'Rush'], [/Recoveries/, 'Recovery'], [/Catches/, 'Catch'], [/Extra Points/, 'Extra Point'], [/(Touchdown|Interception|Fumble|Goal|Sack|Tackle|Return|Stopp)s/, '$1']], einzahl = n => EINS.reduce((a, [x, y]) => a.replace(x, y), n);
  const regeln = {}, lager = {}, rund = n => Math.round(n * 100) / 100, kommt = (n, st = 2) => zahl(n, n % 1 ? st : 0), plus = n => `${n < 0 ? '−' : '+'}${zahl(Math.abs(n))}`;
  const hole = u => fetch(u, {cache: 'no-store'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const regel = (s, w) => s === jetzt && !FAN.nur ? Promise.resolve(w && w < FAN.ab() ? FAN.PSTD : window.PUNKTESYSTEM) : regeln[s] ??= hole(`https://api.sleeper.app/v1/league/${SL.liga[s]}`).then(l => l.scoring_settings).catch(e => { delete regeln[s]; throw e; });
  // Laufende Woche: dieselbe Quelle wie die Live-Punkte. Sonst alle Wochen des Spielers auf einmal, sie bleiben im Speicher
  async function statistik(id, s, w) {
    if (s === jetzt && w === LIVE.w) { const q = sp(id)[1], l = await hole(`https://api.sleeper.com/stats/nfl/${s}/${w}?season_type=regular&position[]=${encodeURIComponent(/^(DE|DT)$/.test(q) ? 'DL' : q)}`); return l.find(y => y.player_id === id) || (await alle(id, s))[w]; }
    return (await (lager[`${id}|${s}`] ??= alle(id, s).catch(e => { delete lager[`${id}|${s}`]; throw e; })))[w];
  }
  const alle = (id, s) => hole(`https://api.sleeper.com/stats/nfl/player/${encodeURIComponent(id)}?season_type=regular&season=${s}&grouping=week`);

  function zerlege(st, R) {
    const l = []; for (const k in R) { const v = st?.[k], f = R[k]; if (!v || !f) continue;
      if (/^pts_allow_\d/.test(k)) l.push({k, n: 'Punkte zugelassen', v: st.pts_allow ?? 0, wie: 'Stufe der Defense', p: rund(v * f)});
      else if (/^yds_allow_\d/.test(k)) l.push({k, n: 'Yards zugelassen', v: st.yds_allow ?? 0, wie: 'Stufe der Defense', p: rund(v * f)});
      else l.push({k, n: (n => v === 1 ? einzahl(n) : n)(NAME[k] || PUNKTENAMEN[k] || 'Sonstiges'), v, p: rund(v * f), wie: JEYARD(k) ? `1 Punkt je ${kommt(1 / f)} Yards` : `je ${kommt(f).replace('-', '−')}`}); }
    return l.sort((a, b) => b.p - a.p);
  }
  // Was keine Punkte bringt, aber das Bild vervollstaendigt
  const dazu = (k, s) => k === 'pass_yd' && s.pass_att ? `${s.pass_cmp || 0} ${s.pass_cmp === 1 ? "Completion" : "Completions"} bei ${s.pass_att} Pässen` : k === 'rush_yd' && s.rush_att ? `${s.rush_att} ${s.rush_att === 1 ? 'Rush' : 'Rushes'}` : k === 'rec' && s.rec_tgt ? `${s.rec_tgt} ${s.rec_tgt === 1 ? 'Target' : 'Targets'}` : k === 'idp_tkl' && s.idp_tkl_solo ? `${s.idp_tkl_solo} davon solo` : '';

  // soll: die angezeigte Punktzahl eines beendeten Spiels. Weicht die Statistik davon ab, steht der Rest als Korrektur da
  function zeig(id, s, w, t, rs, soll) {
    const [n, q, v] = sp(id), d = document.createElement('dialog'), vor = document.activeElement; d.className = 'pkd'; d.setAttribute('aria-label', `So kamen die Punkte von ${n} zustande`); let uhr = 0;
    d.innerHTML = `<div class="pkf" style="${t ? farbe(t, gz({s, w})) : '--tb:#2c3f8a'}"><header>${spielerBild(id, q, t)}<div><h2>${esc(n)}</h2><p>${posi(/^(LB|DE|DT)$/.test(q) ? 'DL' : q)}<span data-geg>${NK(id, s, w)} Week ${w}, ${s}</span></p></div><strong data-sum>–</strong></header><div data-pl aria-live="polite"><p class="pkh">Wird geladen …</p></div><button type="button" class="knopf voll" data-pkzu>Schließen</button></div>`;
    const male = async () => {
      try {
        const [y, R] = await Promise.all([statistik(id, s, w), regel(rs || s, w)]); if (!d.isConnected) return; const st = y?.stats || {}, l = zerlege(st, R), nfl = window.NF?.inWoche && s === jetzt ? NF.inWoche(w, q === 'DEF' ? id : NF.team(id) || v) : null, laeuft = nfl?.st === 'in';
        let sum = rund(l.reduce((a, x) => a + x.p, 0)); const rest = soll == null || laeuft || s === jetzt && w === LIVE.w ? 0 : rund(soll - sum); if (rest) { l.push({n: 'Korrektur', wie: 'Abweichung zum gewerteten Stand', p: rest}); sum = rund(soll); }
        const hi = Math.max(1, ...l.map(x => Math.abs(x.p))), e = d.querySelector('[data-sum]'); e.textContent = zahl(sum); e.classList.toggle('lv', laeuft);
        d.querySelector('[data-geg]').innerHTML = `${y?.opponent ? `${NFLT(y.team || v)} gegen ${esc(y.opponent)}, ` : ''}Week ${w}, ${s}`;
        d.querySelector('[data-pl]').innerHTML = l.length ? `<ul class="pkl">${l.map(x => { const z = x.k && dazu(x.k, st); return `<li${x.p < 0 ? ' class="minus"' : ''}><i style="width:${Math.abs(x.p) / hi * 100}%"></i><b>${x.v == null ? '' : kommt(x.v)}</b><span>${esc(x.n)}<small>${esc(x.wie)}${z ? `, ${z}` : ''}</small></span><strong>${plus(x.p)}</strong></li>`; }).join('')}</ul>` : `<p class="pkh">${st.gp || st.off_snp || st.def_snp ? 'Im Einsatz, aber ohne Aktion, die Punkte bringt.' : laeuft ? 'Bisher keine Aktion, die Punkte bringt.' : 'In dieser Woche nicht gespielt.'}</p>`;
        clearTimeout(uhr); if (laeuft && d.open) uhr = setTimeout(male, 15000);
      } catch { if (d.isConnected && !d.querySelector('.pkl')) d.querySelector('[data-pl]').innerHTML = '<p class="pkh">Die Statistik ist gerade nicht erreichbar.</p>'; clearTimeout(uhr); if (d.open) uhr = setTimeout(male, 15000); }
    };
    const zu = () => d.close(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-pkzu]')) zu(); }); addEventListener('hashchange', zu, {once: true});
    d.addEventListener('close', () => { clearTimeout(uhr); removeEventListener('hashchange', zu); d.remove(); if (vor?.isConnected) vor.focus?.({preventScroll: true}); });
    document.body.append(d); d.showModal(); d.querySelector('[data-pkzu]').focus({preventScroll: true}); male();
  }
  const auf = e => { const x = e.target.closest?.('[data-pkt]'); if (!x || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); if (document.querySelector('.pkd')) return; const [id, s, w, t, rs] = x.dataset.pkt.split('|'), p = parseFloat(x.textContent.replace(/\./g, '').replace(',', '.').replace('−', '-')); zeig(id, +s, +w, t, +rs || 0, rs || isNaN(p) ? null : p); };
  document.addEventListener('click', auf, true); document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-pkt]')) auf(e); }, true);
  return {NAME, zeig, zerlege, regel, statistik};
};
