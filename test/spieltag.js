'use strict';
// Gemeinsame Bausteine fuer Match-Seite, Aufstellung und Teamseite: Projection, Verletzung, NFL-Gegner, Position auf dem Feld und IR-Plaetze.
// Spielstand und Feld kommen von ESPN (nfl.js), Punkte aus LIVE (app.js), Projections und IR von Sleeper. Alles frischt sich alle fuenf Sekunden selbst auf
window.SPIELTAG = ({pktKlick, profil, SL, LIVE, jetzt, esc, farbe, sp, posi, spielerBild, zahl, zeige}) => {
  const PLATZ = FAN.PLATZ, REIHE = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], IRP = FAN.E().ir, liga = SL?.liga?.[jetzt];
  const hole = u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }), hier = () => /^#(match|testwoche|aufstellung|team|kader)(-|$)/.test(location.hash);
  let bald = 0; const neu = () => { clearTimeout(bald); bald = setTimeout(() => { if (hier() && !document.hidden) zeige(true); }, 120); };
  const art = id => { const p = sp(id)[1]; return /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p; }, reihe = id => (REIHE.indexOf(art(id)) + 9) % 9;

  // Projection mit den Punkteregeln der Liga und Verletzungen einer Woche, alle 15 Minuten neu, bei laufenden Spielen alle 3
  const PR = {}, V = {Questionable: ['Q', 'q'], Doubtful: ['D', 'q'], Out: ['OUT', 'o'], IR: ['IR', 'o'], PUP: ['PUP', 'o'], Sus: ['SUS', 'o'], DNR: ['OUT', 'o'], COV: ['OUT', 'o'], NA: ['NA', 'o']};
  function prog(w) {
    const x = PR[w] ??= {z: 0, p: {}, v: {}}; if (!liga || x.l || Date.now() - x.z < (x.ok ? NF.liste(w)?.some(g => g.st === 'in') ? 18e4 : 9e5 : 3e4)) return x; x.l = true; x.z = Date.now();
    Promise.all([PK.regel(jetzt), hole(`https://api.sleeper.com/projections/nfl/${jetzt}/${w}?season_type=regular${['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('')}`)]).then(([R, l]) => { for (const y of l) { x.p[y.player_id] = Math.round(PK.zerlege(y.stats, R).reduce((s, z) => s + z.p, 0) * 10) / 10; x.v[y.player_id] = y.player?.injury_status; } const erst = !x.ok; x.ok = true; if (erst || !NF.liste(w)?.some(g => g.st === 'in')) neu(); else frisch(); }).catch(() => {}).then(() => { x.l = false; });
    return x;
  }
  const ir = t => MARKT.irVon(t);  // Wer auf einem IR-Platz steht
  addEventListener('bnfl-markt', () => { for (const w in WO) { WO[w].z = 0; WO[w].neu = true; } neu(); });
  addEventListener('bnfl-aufstellung', e => { const {t, w, st} = e.detail, x = WO[w]; if (x) { x.z = 0; if (x.t?.[t]) x.t[t].st = st; } neu(); });
  const WO = {}; function woche(w) {  // Aufstellungen aller Teams, jede Minute neu
    const x = WO[w] ??= {z: 0}; if (liga && !x.l && Date.now() - x.z > 55e3) { x.l = true; x.z = Date.now(); hole(`https://api.sleeper.app/v1/league/${liga}/matchups/${w}`).then(m => { const erst = !x.t; x.t = Object.fromEntries(m.map(y => [SL.roster[jetzt][y.roster_id], {st: y.starters || [], alle: y.players || [], pp: y.players_points || {}}])); if (erst || x.neu) { x.neu = false; neu(); } }).catch(() => { x.fehler = true; }).then(() => { x.l = false; }); }
    return x;
  }

  // ---------- NFL-Spiel eines Spielers: Gegner, Spielstand und wo der Ball liegt
  const spiel = (id, w) => { const k = NF.team(id); return k ? NF.inWoche(w, k) : null; };
  // Das Feld liest sich immer von links nach rechts: links die eigene Endzone, rechts die des Gegners
  function feld(g, k) {
    const f = g.feld; if (!f?.ball || f.weit == null) return ''; const hat = f.ball === k, x = hat ? 100 - f.weit : f.weit;
    return `<span class="st-fd${hat ? ' hat' : ''}${f.rot ? ' rot' : ''}"><i style="left:${8 + x * .84}%"></i></span><small class="st-ft">${hat ? `<b>${f.rot ? 'Red Zone' : 'Am Ball'}</b>` : `${esc(f.ball)} am Ball`}${f.down > 0 && hat ? ` ${f.down}. & ${f.weit <= f.distanz ? 'Goal' : f.distanz}` : ''}${f.ort ? f.ort === '50' ? ', Mittellinie' : `, ${esc(f.ort)}` : ''}</small>`;
  }
  function lage(id, w) {
    const k = NF.team(id), g = spiel(id, w); if (!g) return k && NF.geladen(w) ? '<span class="st-sl">Spielfrei</span>' : '';
    const heim = g.h.k === k, ich = heim ? g.h : g.a, er = heim ? g.a : g.h, geg = `${heim ? 'vs' : '@'} ${er.k}`;
    if (g.st === 'pre') return `<span class="st-sl">${geg} <b>${esc(NF.wann(g))}</b></span>`;
    if (g.st === 'post') return `<span class="st-sl aus">${geg} <b>${ich.p}:${er.p}</b><span class="ende"> Ende</span></span>`;
    return `<span class="st-sl li">${geg} <b>${ich.p}:${er.p}</b> <em>${/HALFTIME/.test(g.art) ? 'Halbzeit' : g.q > 4 ? `OT ${g.uhr}` : `Q${g.q} ${g.uhr}`}</em></span>${/HALFTIME/.test(g.art) ? '' : feld(g, k)}`;
  }
  // Punkte: in der laufenden Week aus LIVE, sonst der mitgegebene Wert
  const punkte = (id, t, w, p) => w === LIVE.w ? LIVE.pp?.[id] ?? LIVE.m?.[t]?.pp?.[id] ?? p ?? 0 : p ?? 0;
  const wert = (id, t, w, p, s = jetzt, offen = true) => { const g = s === jetzt ? spiel(id, w) : null, lv = g?.st === 'in', da = !offen || (g ? g.st !== 'pre' : !!p), j = s === jetzt && offen ? prog(w).p[id] : null; return `<span class="st-w"><b class="${da ? '' : 'offen'}${lv ? ' lv' : ''}"${da ? `${offen ? ` data-stp="${esc([id, t, w].join('|'))}"` : ''}${pktKlick(id, s, w, t)}` : ''}>${da ? zahl(offen ? punkte(id, t, w, p) : p) : '–'}</b>${j != null ? `<small>Proj ${zahl(j, 1)}</small>` : ''}</span>`; };
  // Bisherige Punkte plus der Teil der Projection, der noch zu spielen ist. Eine Defense startet mit vollen Punkten und verliert sie
  function hoch(ids, t, w, pp = {}) {
    const x = prog(w); if (!x.ok) return null; let s = 0; for (const id of ids) { if (!id || id === '0') continue; const g = spiel(id, w), r = window.LB?.offenTeil ? LB.offenTeil(g) : g?.st === 'pre' ? 1 : 0, p = punkte(id, t, w, pp[id]); s += p + (x.p[id] || 0) * r - (art(id) === 'DEF' ? p * r : 0); } return Math.round(s * 10) / 10;
  }
  const verl = (id, w) => { const v = V[window.PR?.imSpiel?.[`${w}|${id}`]?.[0]] || V[PR[w]?.v[id]]; return v ? `<i class="st-v ${v[1]}">${v[0]}</i>` : ''; };
  const verlL = (id, w) => `<span data-stv="${esc(id)}|${w}">${verl(id, w)}</span>`;  // erneuert sich, waehrend die Seite offen ist
  const name = id => { const [n, p] = sp(id), i = n.indexOf(' '); return p === 'DEF' || i < 1 ? esc(n) : `<i class="vl">${esc(n.slice(0, i))}</i><i class="vk">${esc(n[0])}.</i> ${esc(n.slice(i + 1))}`; };
  const kreuz = '<span class="st-ir" title="Injured Reserve"><i></i>IR</span>';

  // ---------- Liste eines Teams wie in Sleeper: Starter, Bank, IR
  function zeile(id, t, w, klasse, abz, pp, platz) {
    if (platz !== undefined && FAN.darf(t)) abz = FAN.knopf(abz, platz, id, t, w);  // eigenes Team: Schild wird zum Tauschknopf
    if (!id || id === '0') return `<li class="st-z leer">${abz}<span class="st-n"><b>${klasse === 'ir' ? 'IR-Platz frei' : 'Nicht besetzt'}</b></span></li>`;
    const [, p, v] = sp(id); return `<li class="st-z ${klasse}" style="${farbe(t)}">${abz}${spielerBild(id, p, t)}<span class="st-n"><b${profil(id)}>${name(id)}${verlL(id, w)}</b><small>${klasse === 'start' ? '' : klasse === 'ir' ? posi(art(id)) : ''}${p === 'DEF' ? 'Defense' : esc(p) + (NFLT(v) || ' ohne Team')}</small></span><span class="st-l" data-stl="${esc(id)}|${w}">${lage(id, w)}</span>${wert(id, t, w, pp[id])}</li>`;
  }
  function liste(t, w, st, alle, pp = {}, tz = false) {
    prog(w); const res = ir(t).filter(id => alle.includes(id)), bank = alle.filter(id => !st.includes(id) && !res.includes(id)).sort((a, b) => reihe(a) - reihe(b) || punkte(b, t, w, pp[b]) - punkte(a, t, w, pp[a])), j = hoch(st, t, w, pp), ges = l => l.reduce((s, id) => s + (id === '0' ? 0 : punkte(id, t, w, pp[id])), 0);
    const kopf = (n, l, dazu = '') => `<h3><span>${n}</span>${dazu}${l ? `<b>${zahl(l)}</b>` : ''}</h3>`;
    return `<div class="st-t"><div>${kopf('Starter', ges(st), j != null ? `<small>Proj <span data-stj="${esc(t)}|${w}">${zahl(j, 1)}</span></small>` : '')}<ul>${st.map((id, i) => zeile(id, t, w, 'start', posi(PLATZ[i] || art(id)), pp, tz ? i : undefined)).join('')}</ul></div>
      <div>${kopf('Bank', ges(bank))}<ul>${bank.map(id => zeile(id, t, w, 'bank', posi(art(id)), pp, tz ? id : undefined)).join('')}</ul>${kopf(`${kreuz} Injured Reserve`, 0)}<ul>${Array.from({length: Math.max(IRP, res.length)}, (_, i) => zeile(res[i], t, w, 'ir', kreuz, pp)).join('')}</ul></div></div>`;
  }
  // Fertiger Abschnitt fuer ein beliebiges Team. Ohne laufende Saison null, dann zeigt die Teamseite den Kader wie bisher
  function team(t, wo = 0, tz = false) {
    const w = NF.stand?.jahr === jetzt ? wo || NF.stand.w : 0; if (!NF.stand) { NF.bereit().then(neu, () => {}); return liga ? '<p class="leise">Die Aufstellung wird geladen …</p>' : null; }
    if (!w || w > 17 || !liga) return null; if (!NF.geladen(w)) NF.lade(w).then(neu, () => {}); const x = woche(w), y = x.t?.[t]; if (!y) return x.t || x.fehler ? null : '<p class="leise">Die Aufstellung wird geladen …</p>';
    return liste(t, w, y.st, y.alle, y.pp, tz);
  }

  // Nur die Werte austauschen, die sich geaendert haben, die Seite selbst bleibt stehen
  function frisch() {
    if (!hier() || document.hidden) return; const setze = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
    document.querySelectorAll('[data-stl]').forEach(e => { const [id, w] = e.dataset.stl.split('|'); setze(e, lage(id, +w)); });
    document.querySelectorAll('[data-stv]').forEach(e => { const [id, w] = e.dataset.stv.split('|'); prog(+w); const h = verl(id, +w); if (e.innerHTML !== h) e.innerHTML = h; });
    document.querySelectorAll('[data-stp]').forEach(e => { const [id, t, w] = e.dataset.stp.split('|'); if (+w === LIVE.w) { setze(e, zahl(punkte(id, t, +w))); e.classList.toggle('lv', spiel(id, +w)?.st === 'in'); } });
    document.querySelectorAll('[data-stg]').forEach(e => { const [t, w] = e.dataset.stg.split('|'); if (+w === LIVE.w && LIVE.p?.[t] != null) setze(e, zahl(LIVE.p[t])); });
    document.querySelectorAll('[data-stj]').forEach(e => { const [t, w] = e.dataset.stj.split('|'); if (+w !== LIVE.w || !LIVE.st?.[t]) return; const j = hoch(LIVE.st[t], t, +w); if (j != null) setze(e, zahl(j, 1)); });
  }
  let stand = ''; setInterval(() => { if (!hier() || document.hidden || !NF.stand) return; const w = LIVE.w; if (!w) return; NF.lade(w).catch(() => {}); if (document.querySelector('.st-t')) woche(w); frisch(); const s = NF.liste(w).map(g => g.st).join(); if (stand && s !== stand) neu(); stand = s; }, 5000); addEventListener('bnfl-punkte', frisch);
  return {liste, team, lage, wert, hoch, verl, verlL, name, ir, kreuz, art, reihe, prog, PLATZ, neu};
};
