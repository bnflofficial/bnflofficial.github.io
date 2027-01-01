'use strict';
// Spielerfenster: kompakter Kopf wie auf einer Spielerkarte, darunter Tabs. Der Game Log kommt je Saison von Sleeper, gerechnet wird mit den Punkten der BNFL.
// trade.js gibt die Werte aus dem Ranking herein und oeffnet das Fenster ueber TC.oeffne
window.SPIELERKARTE = H => {
  const {A} = H, {SL, esc, url, logo, posi, zahl} = A, api = 'https://api.sleeper.com', hole = u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const P = {}, person = i => P[i] ??= hole(`${api}/players/nfl/${encodeURIComponent(i)}`).catch(() => { delete P[i]; return null; });
  // Je Week: Werte des Spiels, sonst Gegner und Projection aus dem Spielplan
  const LOG = {}, log = (i, j) => LOG[i + '|' + j] ??= Promise.all(['stats', 'projections'].map(k => hole(`${api}/${k}/nfl/player/${encodeURIComponent(i)}?season_type=regular&season=${j}&grouping=week`))).then(async ([st, pr]) => [st || {}, pr || {}, await plan(j)]).catch(e => { delete LOG[i + '|' + j]; throw e; });
  // Der Spielplan der NFL trennt spielfreie Wochen von verpassten Spielen
  const PLAN = {}, plan = j => PLAN[j] ??= hole(`${api}/schedule/nfl/regular/${j}`).then(l => { const o = {}; for (const y of l) { (o[y.home] ??= {})[y.week] = y.away; (o[y.away] ??= {})[y.week] = '@' + y.home; } return o; }).catch(() => { delete PLAN[j]; return null; });
  const gegner = (x, w, [st, pr, sp]) => {
    const o = st[w]?.stats?.gp ? st[w] : pr[w] || st[w]; if (o?.opponent) return (o.is_away_team ? '@' : '') + o.opponent; if (!sp) return '?';
    let t = ''; for (let n = 0; n < 18 && !t; n++) t = [w - n, w + n].map(k => (st[k]?.stats?.gp ? st[k] : pr[k])?.team).find(Boolean) || ''; t ||= x.p === 'DEF' ? x.id : x.v; return sp[t] ? sp[t][w] || 'BYE' : '?';
  };
  const punkte = s => { const R = H.M().R; let q = 0; for (const k in R) if (R[k] && s[k]) q += s[k] * R[k]; return q; };

  // Spalten im Game Log: Name, Wert, ab hier gelb, ab hier gruen, Nachkommastellen, 1 = weniger ist besser
  const f = k => s => s[k] || 0, je = (a, b) => s => s[b] ? (s[a] || 0) / s[b] : 0;
  const FANGEN = ['Receiving', [['TAR', f('rec_tgt'), 5, 8], ['REC', f('rec'), 4, 6], ['YDS', f('rec_yd'), 45, 75], ['TD', f('rec_td'), 1, 1], ['Y/T', je('rec_yd', 'rec_tgt'), 6, 9, 1], ['Y/C', je('rec_yd', 'rec'), 9, 13, 1]]];
  const LAUFEN = ['Rushing', [['ATT', f('rush_att'), 10, 16], ['YDS', f('rush_yd'), 45, 75], ['TD', f('rush_td'), 1, 1], ['Y/A', je('rush_yd', 'rush_att'), 3.8, 4.8, 1]]];
  const PASSEN = ['Passing', [['CMP', f('pass_cmp'), 18, 24], ['ATT', f('pass_att'), 28, 36], ['YDS', f('pass_yd'), 200, 270], ['TD', f('pass_td'), 1, 2], ['INT', f('pass_int'), 1, 0, 0, 1]]];
  const SPALTEN = {QB: [PASSEN, LAUFEN], RB: [LAUFEN, FANGEN], WR: [FANGEN, LAUFEN], TE: [FANGEN],
    K: [['Kicking', [['FG', f('fgm'), 1, 2], ['FGA', f('fga'), 1, 2], ['40+', s => (s.fgm_40_49 || 0) + (s.fgm_50p || (s.fgm_50_59 || 0) + (s.fgm_60p || 0)), 1, 2], ['LNG', f('fgm_lng'), 40, 50], ['XP', f('xpm'), 2, 3]]]],
    DEF: [['Defense', [['PA', f('pts_allow'), 23, 16, 0, 1], ['YA', f('yds_allow'), 350, 290, 0, 1], ['SACK', f('sack'), 2, 4], ['INT', f('int'), 1, 2], ['FR', f('fum_rec'), 1, 2], ['TD', s => (s.def_td || 0) + (s.def_st_td || 0), 1, 1]]]],
    DL: [['Defense', [['TKL', f('idp_tkl'), 3, 5], ['SACK', f('idp_sack'), .5, 1, 1], ['TFL', f('idp_tkl_loss'), 1, 2], ['QBH', f('idp_qb_hit'), 1, 2], ['FF', f('idp_ff'), 1, 1]]]]};
  const ton = (v, g, h, um) => um ? v <= h ? 'sg2' : v <= g ? 'sg1' : 'sg0' : v >= h ? 'sg2' : v >= g ? 'sg1' : 'sg0';
  function tabelle(x, j, t, l) { const [st, pr] = l;
    const saison = H.M().statS, runs = Object.values(st).filter(y => y?.stats?.gp), gr = (SPALTEN[x.p] || []).filter(([n]) => !(n === 'Rushing' && x.p === 'WR') || runs.some(y => y.stats.rush_att)), snap = x.p !== 'DEF' && x.p !== 'K', rang = x.p !== 'DL' && x.p !== 'DEF';
    const kopf = [['Fantasy', 1 + snap + rang], ...gr.map(([n, l]) => [n, l.length])], namen = ['PKT', ...(snap ? ['SNP%'] : []), ...(rang ? ['RANG'] : [])], n = namen.length + gr.reduce((q, g) => q + g[1].length, 0), c = (v, k = '', a = '') => `<td class="${k}"${a}>${v}</td>`;
    const zeilen = Array.from({length: 18}, (_, i) => i + 1).map(w => {
      const y = st[w]?.stats?.gp ? st[w] : null, s = y?.stats, geg = gegner(x, w, l), kl = w === 18 ? ' class="aus"' : '';
      const kopfz = `<th scope="row">${w}</th><th class="geg">${geg === '?' ? '–' : esc(geg)}</th>`; if (geg === 'BYE') return `<tr class="bye">${kopfz}${c('').repeat(n)}</tr>`;
      if (!s) { const p = pr[w]?.stats && (j === saison && w >= (window.NF?.stand?.w || 99)) ? punkte(pr[w].stats) : 0; return `<tr${kl}>${kopfz}${c(p ? zahl(p, 1) : '–', p ? 'pro' : 'leer', p ? ' title="Projection"' : '')}${c('–', 'leer').repeat(n - 1)}</tr>`; }
      const an = s[x.p === 'DL' ? 'def_snp' : 'off_snp'], alle = s[x.p === 'DL' ? 'tm_def_snp' : 'tm_off_snp'], sp = alle ? Math.round((an || 0) / alle * 100) : null, r = s.pos_rank_ppr, lim = {QB: [20, 10], TE: [20, 10], K: [20, 10], DEF: [20, 10]}[x.p] || [45, 24];
      return `<tr${kl}>${kopfz}${c(zahl(punkte(s), 1), 'pkt', A.pktKlick(x.id, j, w, t, A.jetzt))}${snap ? c(sp ?? '–', sp === null ? 'leer' : ton(sp, 50, 75)) : ''}${rang ? c(r > 0 && r < 999 ? r : '–', r > 0 && r < 999 ? ton(r, ...lim, 1) : 'leer') : ''}${gr.map(([, l]) => l.map(([, fn, g, h, d = 0, um], k) => { const v = fn(s); return c(zahl(v, v % 1 ? d || 1 : 0), ton(v, g, h, um) + (k ? '' : ' neu')); }).join('')).join('')}</tr>`;
    }).join('');
    return `<table><thead><tr><th></th><th></th>${kopf.map(([a, b], i) => `<th colspan="${b}" class="gru${i ? ' neu' : ''}">${a}</th>`).join('')}</tr><tr><th>WK</th><th class="geg">OPP</th>${namen.map(a => `<th>${a}</th>`).join('')}${gr.map(([, l]) => l.map(([a], k) => `<th${k ? '' : ' class="neu"'}>${a}</th>`).join('')).join('')}</tr></thead><tbody>${zeilen}</tbody></table>`;
  }
  // Weg des Spielers durch die BNFL: Drafts, Keeper, Waiver und Trades, das Neueste zuerst
  function verlauf(i) {
    const l = [], tag = z => new Date(z).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: '2-digit'}), jahre = new Set([...Object.keys(SL.draft || {}), ...Object.keys(SL.transfers || {})].map(Number));
    for (const j of [...jahre].sort((a, b) => b - a)) {
      const zug = []; for (const [z, art, w, teile] of SL.transfers?.[j] || []) for (const [t, rein, raus] of teile) {
        if (rein?.includes(i)) { const von = art === 'trade' && teile.find(y => y[0] !== t && y[2]?.includes(i))?.[0]; zug.push([z, 1, t, {trade: 'Trade', waiver: 'Waiver', free_agent: 'Free Agent'}[art] || 'Commissioner', `${von ? `von ${esc(von)}, ` : ''}Week ${w}`, tag(z)]); }
        else if (raus?.includes(i) && art !== 'trade') zug.push([z, 0, t, 'Entlassen', `Week ${w}`, tag(z)]); }
      for (const [nr, r, t, id, k] of A.draftVon(j)) if (id === i) zug.push([Date.UTC(j, 8, 1), 0, t, k ? 'Keeper' : 'Draft', `Runde ${r}, Pick ${nr}`, j]);  // Drafttag liegt Ende August
      zug.sort((a, b) => b[0] - a[0] || b[1] - a[1]); l.push(...zug.map(y => y.slice(2)));
    }
    return l.length ? `<ul class="skv">${l.map(([t, a, b, z]) => `<li>${logo(t, 34)}<span><b>${esc(a)}</b><small>${esc(t)}, ${b}</small></span><time>${z}</time></li>`).join('')}</ul>` : '<p class="leise">Der Spieler war noch in keinem Kader der BNFL.</p>';
  }

  const TABS = [['ueb', 'Übersicht'], ['log', 'Game Log'], ['stats', 'Stats'], ['news', 'News'], ['weg', 'Verlauf']];
  return i => {
    const M = H.M(), x = M.P[i], t = H.besitzer(i), d = document.createElement('dialog'), def = x.p === 'DEF', teile = x.n.split(' '), nach = def ? teile.pop() : teile.slice(1).join(' ') || teile[0], vorn = def ? teile.join(' ') : teile.length > 1 ? teile[0] : '', nfl = def ? '' : SL.spieler[x.v]?.[0]?.split(' ').pop() || '', s0 = M.statS;
    d.className = 'sk'; d.setAttribute('aria-label', x.n); let jahr = s0;
    const kach = [['Punkte', zahl(x.pts, 1)], ['Schnitt', x.gp ? zahl(x.pts / x.gp, 1) : '–'], ['Punkte-Rang', x.gp ? `${x.p} ${x.r}` : '–'], ['Ranking', H.wz(x.W), 'gold'], ['Platz', x.kr < 9999 ? x.kr : '–', 'gold'], ...(H.diff(i) !== null ? [['Zur Vorwoche', H.pfeil(i) || '±0', 'gold']] : []), ...(x.g1 ? [[`Schnitt ${M.stand.s - 1}`, zahl(x.p1 / x.g1, 1)]] : []), ...(x.g2 ? [[`Schnitt ${M.stand.s - 2}`, zahl(x.p2 / x.g2, 1)]] : []), ...(H.skill(x) && x.a ? [['Zukunft', `${zahl(H.zukunft(x.p, x.a) * 100, 0)} %`]] : [])];
    const stats = Object.entries(H.NAMEN).filter(([k]) => x.s[k]).map(([k, n]) => `<div><dt>${n}</dt><dd>${zahl(x.s[k], x.s[k] % 1 ? 1 : 0)}</dd></div>`).join(''), tabs = TABS.filter(([k]) => !(def && k === 'news'));
    d.innerHTML = `<div class="pfe skb" style="${H.rand(t)}"><div class="skk">${H.gzl(t)}${A.spielerBild(i, x.p, t, true)}
      <div class="skr"><p class="ski">${t ? `<a data-tczu="1" href="${url('team', t)}">${esc(t)}</a>` : '<span>Freier Spieler</span>'}${M.rks[i] ? '<i>RKS möglich</i>' : ''}${H.verl(x)}</p><h2><small>${esc(vorn)}</small>${esc(nach)}</h2><dl data-person>${x.a ? `<div><dt>Alter</dt><dd>${Math.floor(x.a)}</dd></div>` : ''}</dl></div>
      <p class="skf">${nfl ? `<b>${esc(nfl)}</b>` : ''}<span>${posi(x.p)}${NFLT(def ? x.id : x.v) || 'ohne Team'}<em data-nr></em></span></p></div>
      <nav class="skt" role="tablist" aria-label="Bereiche">${tabs.map(([k, n]) => `<button type="button" role="tab" data-skt="${k}" aria-selected="${k === 'ueb'}">${n}</button>`).join('')}</nav>
      <div class="skp" data-skp="ueb"><p class="skn" data-naechst hidden></p><dl class="skd">${kach.map(([a, b, k]) => `<div class="${k || ''}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><button type="button" class="knopf skw" data-wsd="${esc(i)}">Who should I start? Vergleichen</button><h3>Punkte je Week</h3><div class="skg" data-form aria-live="polite"><p class="leise">Wird geladen …</p></div></div>
      <div class="skp skl" data-skp="log" hidden><div class="skj" role="group" aria-label="Saison">${[s0, s0 - 1, s0 - 2].map(j => `<button type="button" data-skj="${j}" aria-pressed="${j === s0}">${j}</button>`).join('')}</div><div class="sko" data-log tabindex="0" aria-label="Game Log" aria-live="polite"></div></div>
      <div class="skp" data-skp="stats" hidden>${stats ? `<dl class="sks">${stats}</dl>` : '<p class="leise">Keine Einsätze in dieser Saison.</p>'}</div>
      ${def ? '' : '<div class="skp" data-skp="news" hidden><section class="pn0" data-news aria-live="polite"></section></div>'}
      <div class="skp" data-skp="weg" hidden>${verlauf(i)}</div>
      <div class="ska" data-aktion role="group" aria-label="Trade und Waiver"></div>
      <button type="button" class="skx" data-tczu="1" aria-label="Schließen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>`;
    const q = s => d.querySelector(s);
    // Leiste unten: Trade, Waiver oder Free Agent, je nachdem wem der Spieler gerade gehoert
    const aktion = () => { const e = q('[data-aktion]'); if (!e || !window.WM) return; const h = WM.leiste(i); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } }; aktion(); window.WM?.bereit().then(aktion, () => {}); addEventListener('bnfl-markt', aktion);
    const zeigLog = () => { const z = q('[data-log]'), j = jahr; z.innerHTML = '<p class="leise">Wird geladen …</p>'; log(i, j).then(l => { if (j === jahr) z.innerHTML = Object.values(l[0]).some(y => y?.stats?.gp) || j === s0 ? tabelle(x, j, t, l) : `<p class="leise">Keine Einsätze in der Saison ${j}.</p>`; }, () => { if (j === jahr) z.innerHTML = '<p class="leise">Die einzelnen Wochen sind gerade nicht erreichbar.</p>'; }); };
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-tczu]')) return d.close();
      const w = e.target.closest('[data-ska]'); if (w) { d.close(); return w.matches('a') ? undefined : WM.tu(w.dataset.ska, i); }
      const b = e.target.closest('[data-skt]'); if (b) { d.querySelectorAll('[data-skt]').forEach(y => y.setAttribute('aria-selected', y === b)); d.querySelectorAll('[data-skp]').forEach(y => { y.hidden = y.dataset.skp !== b.dataset.skt; }); if (b.dataset.skt === 'news' && !b.dataset.da) { b.dataset.da = 1; window.PR?.fenster(q('[data-news]'), i); } return; }
      const j = e.target.closest('[data-skj]'); if (j) { jahr = +j.dataset.skj; d.querySelectorAll('[data-skj]').forEach(y => y.setAttribute('aria-pressed', y === j)); zeigLog(); }
    });
    d.addEventListener('close', () => { removeEventListener('bnfl-markt', aktion); d.remove(); }); document.body.append(d); d.showModal(); zeigLog();
    log(i, s0).then(([st]) => {
      const l = Array.from({length: 17}, (_, k) => k + 1).map(w => ({w, p: st[w]?.stats?.gp ? punkte(st[w].stats) : null})), hi = Math.max(10, ...l.map(y => y.p || 0));
      q('[data-form]').innerHTML = `<ol>${l.map(y => `<li${y.p === null ? ' class="leer"' : A.pktKlick(i, s0, y.w, t, A.jetzt)}><b>${y.p === null ? '' : zahl(y.p, 0)}</b><i style="height:calc((100% - 34px)*${y.p === null ? 0 : H.klemme(y.p / hi, .03, 1).toFixed(3)})"></i><small>${y.w}</small></li>`).join('')}</ol>`;
    }, () => { q('[data-form]').innerHTML = '<p class="leise">Die einzelnen Wochen sind gerade nicht erreichbar.</p>'; });
    if (!def) person(i).then(y => { if (!y) return; const e = q('[data-person]'), z = [];
      if (+y.height) z.push(['Größe', `${zahl(y.height * .0254, 2)} m`]); if (+y.weight) z.push(['Gewicht', `${Math.round(y.weight * .4536)} kg`]); if (y.years_exp != null) z.push(['NFL-Jahr', y.years_exp + 1]);
      e.insertAdjacentHTML('beforeend', z.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')); if (y.team && y.number != null) q('[data-nr]').textContent = `#${y.number}`; });
    window.NF?.vorschau().then(() => { const y = H.naechst(x), p = q('[data-naechst]'); if (y && p) { p.innerHTML = `<div><span>Nächstes Spiel</span><b>${y.lang}</b></div><em style="--nf:${y.nf}">${NF.nflLogo(y.nk)}<small>${y.gegen.split(" ")[0]}</small>${y.nk}</em>`; p.hidden = false; } }, () => {});
  };
};
