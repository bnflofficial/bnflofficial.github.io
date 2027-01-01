'use strict';
// v2: Seite des Waiver-Markts. Gerechnet und gespeichert wird in markt.js, hier steht nur die Oberflaeche.
window.WAIVER = ({S, SL, esc, url, logo, farbe, posi, sp, spielerBild, profil, zahl, jetzt, zeige, team, tabS}) => {
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'], TEAMS = Object.keys(SL.kader).sort(), hier = () => /^#waiver(-|$)/.test(location.hash), ich = () => window.Cloud?.wer?.team || '';
  const V = {pos: '', stat: 'alle', q: '', sort: 'pkt', mehr: 40, team: ''}, art = id => { const p = sp(id)[1]; return /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p; };
  const fuer = () => FAN.commish() && TEAMS.includes(V.team) ? V.team : ich();  // Commissioner koennen fuer jedes Team handeln
  let N = null; const melde = (t, s) => { N = {t, s}; }, meldung = () => { const h = N ? `<p class="esm${N.s ? ' schlecht' : ''}" role="status">${esc(N.t)}</p>` : ''; N = null; return h; };
  const zeit = x => FAN.nur && /^(waiver|trade)$/.test(x.art) ? `Week ${x.w}` : wann(x.z);  // Sleeper nennt dafuer nur den Zeitpunkt des Antrags
  const TG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], wann = z => { const d = new Date(z); return `${TG[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}., ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const dauer = ms => { const m = Math.max(0, Math.floor(ms / 6e4)), t = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return t ? `${t} ${t === 1 ? 'Tag' : 'Tagen'} ${h} Std.` : h ? `${h} Std. ${m % 60} Min.` : `${m} Min.`; };

  // ---------- Alle Spieler der NFL: Saisonpunkte und Projection nach unseren Regeln, eine Viertelstunde gueltig
  const K = {z: 0, l: [], w: 0, p: {}}, api = 'https://api.sleeper.com', hole = u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }), Q = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'].map(p => `&position[]=${p}`).join('');
  // Ist die laufende Week fast durch, zaehlt die Projection der naechsten
  const projW = () => { const w = NF.stand.w, l = NF.liste(w); return w < 17 && l.length && l.filter(g => g.st === 'post').length > l.length / 2 ? w + 1 : w; };
  function lade() {
    if (K.l_ || !NF.stand || Date.now() - K.z < 9e5 && K.w === projW()) return K.pr; const w = projW(); K.l_ = true;
    return K.pr = Promise.all([hole(`${api}/stats/nfl/${jetzt}?season_type=regular${Q}`), hole(`${api}/projections/nfl/${jetzt}/${w}?season_type=regular${Q}`), NF.lade(w).catch(() => {})]).then(([st, pr]) => {
      const m = {}; for (const [l, k] of [[st, 's'], [pr, 'p']]) for (const y of l) { const p = y.player; if (!p) continue; const pos = [...(p.fantasy_positions || []), p.position].find(q => POS.includes(q)); if (!pos) continue; const x = m[y.player_id] ??= {id: y.player_id, pos, pkt: 0, gp: 0, pr: 0};
        if (k === 's') { x.pkt = FAN.rechne(y.stats || {}); x.gp = y.stats?.gp || 0; } else { x.pr = Math.round(FAN.rechne(y.stats || {}) * 10) / 10; x.v = p.injury_status || ''; }
        SL.spieler[x.id] ??= [`${p.first_name || ''} ${p.last_name || ''}`.trim(), pos === 'DEF' ? 'DEF' : p.position, p.team || (k === 's' ? '' : y.team) || '']; }
      K.l = Object.values(m).filter(x => (x.pkt || x.pr) && (sp(x.id)[2] || x.pos === 'DEF' || MARKT.teamVon(x.id))); K.p = Object.fromEntries(K.l.map(x => [x.id, x])); K.w = w; K.z = Date.now(); K.fehler = false;
    }).catch(async () => { K.fehler = true; K.w = w; const e = K.l.length ? null : await window.WS?.ersatz().catch(() => null); if (e) { K.l = Object.entries(e.sp).map(([id, [, pos, , pr, v, pkt, gp]]) => ({id, pos, pkt, gp, v, pr: Math.round(pr * 10) / 10})); K.p = Object.fromEntries(K.l.map(x => [x.id, x])); K.w = e.w; } K.z = Date.now() - 87e4; }).then(() => { K.l_ = false; if (hier()) zeige(true); });
  }
  const PR = id => K.p[id]?.pr ?? 0, schnitt = x => x?.gp ? x.pkt / x.gp : 0, VK = {Questionable: ['Q', 'q'], Doubtful: ['D', 'q'], Out: ['OUT', 'o'], IR: ['IR', 'o'], PUP: ['PUP', 'o'], Sus: ['SUS', 'o'], DNR: ['OUT', 'o'], NA: ['NA', 'o'], COV: ['OUT', 'o']}, verl = id => { const v = VK[K.p[id]?.v]; return v ? `<i class="st-v ${v[1]}">${v[0]}</i>` : ''; };
  const gegen = id => { const k = NF.team(id), g = k && NF.inWoche(K.w || NF.stand.w, k); return g ? `${g.h.k === k ? 'vs' : '@'} ${g.h.k === k ? g.a.k : g.h.k}` : k && NF.geladen(K.w) ? 'Spielfrei' : ''; };
  const bild = (id, t) => spielerBild(id, art(id), t), wer = (id, zusatz = '') => `<div class="wn"><b${profil(id)}>${esc(sp(id)[0])}${verl(id)}</b><small>${posi(art(id))}${art(id) === 'DEF' ? 'Defense' : NFLT(sp(id)[2]) || 'ohne Team'} ${esc(gegen(id))}${zusatz}</small></div>`;
  const zahlen = id => { const x = K.p[id]; return `<span class="wz1">${x ? zahl(x.pr, 1) : '–'}</span><span class="wz2">${x?.gp ? zahl(schnitt(x), 1) : '–'}</span><span class="wz3">${x?.gp ? zahl(x.pkt, 1) : '–'}</span>`; };

  // ---------- Bereiche
  const SEITEN = [['', 'Players'], ['antraege', 'My Waiver'], ['reihenfolge', 'Reihenfolge'], ['verlauf', 'Verlauf']].filter(s => !FAN.nur || s[0] !== 'antraege'), ALT = {vorgaenge: 'verlauf'};  // ALT: fruehere Adressen
  // Wonach sortiert wird. platz() gibt dazu die Platzierung unter allen Spielern der gewaehlten Position, unabhaengig von Suche und Verfuegbarkeit; gleicher Wert, gleicher Platz
  const MASS = {rk: x => -(window.TC?.M?.P[x.id]?.kr ?? 9999), pr: x => x.pr, sn: schnitt, pkt: x => x.pkt, auf: x => TC.diff(x.id) ?? -999, ab: x => -(TC.diff(x.id) ?? 999)}, zaehlt = v => V.sort === 'rk' ? v > -9999 : v > 0;
  function platz() {
    const s = MASS[V.sort], m = new Map(); K.l.filter(x => !V.pos || x.pos === V.pos).map(s).filter(zaehlt).sort((a, b) => b - a).forEach((v, i) => { if (!m.has(v)) m.set(v, i + 1); });
    return x => { const p = m.get(s(x)); return p ? `<em class="pnr${p > 99 ? " drei" : ""}" title="Platz ${p}${V.pos ? ` unter den ${V.pos}` : ''}"><span class="nur">Platz </span>${p}</em>` : ''; };
  }
  function treffer() {
    const q = V.q.trim().toLowerCase(), t = fuer(), n = V.stat === 'mein' && t && MARKT.nr(t);
    const l = (n ? [...MARKT.d.kader[n], ...MARKT.d.ir[n]].map(id => K.p[id] || {id, pos: art(id), pkt: 0, pr: 0, gp: 0}) : K.l).filter(x => (!V.pos || x.pos === V.pos) && (!q || sp(x.id)[0].toLowerCase().includes(q) || (sp(x.id)[2] || '').toLowerCase() === q)).map(x => ({...x, t: MARKT.teamVon(x.id), f: 0}));
    for (const x of l) if (!x.t) x.f = MARKT.faellig(x.id); const s = MASS[V.sort];
    return l.filter(x => V.stat === 'alle' || V.stat === 'mein' ? V.stat !== 'mein' || x.t && x.t === t : (V.stat === 'weg' ? x.t : V.stat === 'sofort' ? !x.t && !x.f : !x.t && x.f)).sort((a, b) => s(b) - s(a) || b.pkt - a.pkt);
  }
  // Symbol links: Plus holt sofort, die Uhr stellt einen Waiver-Antrag, die Pfeile bauen einen Trade mit dem Team, dem der Spieler gehoert
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, SYM = {sofort: svg('<path d="M12 5v14M5 12h14"/>'), waiver: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'), weg: svg('<path d="M4 8.5h15M15.5 5l3.5 3.5L15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19"/>'), mein: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>')};
  const kurz = x => x.pos === 'DEF' ? sp(x.id)[0] : sp(x.id)[0].replace(/^(\S)\S*\s+/, '$1. ');
  function zeichen(x, t, meine) {
    const n = esc(sp(x.id)[0]), z = (k, h, titel) => h.replace('>', ` class="pz ${k}" title="${titel}" aria-label="${titel}">${SYM[k] || SYM.waiver}`);
    if (FAN.nur && !(x.t && x.t !== t)) { const k = x.t ? 'mein' : x.f ? 'waiver' : 'sofort'; return z(k, '<span></span>', x.t ? `${n} ist in deinem Kader` : x.f ? `${n} liegt auf dem Waiver` : `${n} ist frei`); }
    if (!x.t && t && MARKT.raus?.(t)) return z(x.f ? 'waiver' : 'sofort', '<span></span>', `${esc(t)} hat kein Match mehr`);
    if (x.t && x.t === t) return z('mein', `<button type="button" data-wq2="${esc(x.id)}"></button>`, `${n} ist in deinem Kader, antippen zum Entlassen`);
    if (x.t) return z('weg', `<button type="button" data-wu="${esc(x.id)}|${esc(x.t)}"></button>`, `Trade um ${n} mit ${esc(x.t)} bauen`);
    if (meine.some(a => a.rein === x.id)) return z('wan', '<span></span>', `Antrag für ${n} läuft`); const k = x.f ? 'waiver' : 'sofort';
    return !MARKT.offen() ? z(k, '<span></span>', 'Der Markt ist geschlossen') : z(k, t ? `<button type="button" data-wh="${esc(x.id)}"></button>` : '<a href="#anmelden"></a>', x.f ? `Waiver-Antrag für ${n} stellen` : `${n} sofort holen`);
  }
  const rang = id => window.TC?.M?.P[id]?.W || 0;  // derselbe Wert wie im Trade Evaluator
  // Unter dem Ranking steht, wie es sich zur Vorwoche veraendert hat
  const werte = x => { const nach = /^(auf|ab)$/.test(V.sort) ? 'rk' : V.sort, d = window.TC?.diff?.(x.id) ?? null, w = {rk: [rang(x.id) ? zahl(rang(x.id), rang(x.id) < 9.95 ? 1 : 0) : '–', d === null ? 'Ranking' : TC.pfeil(x.id) || '<i class="tcpf" title="Unverändert zur Vorwoche">±0</i>'], pr: [zahl(x.pr, 1), 'Proj'], sn: [x.gp ? zahl(schnitt(x), 1) : '–', 'Schnitt'], pkt: [x.gp ? zahl(x.pkt, 1) : '–', 'Saison']}, zwei = nach === 'rk' ? 'pr' : 'rk'; return ['pkt', 'sn', 'pr', 'rk'].map(k => `<span class="plw${k === nach ? ' an' : k === zwei ? '' : ' breit'}${k === 'rk' ? ' rk' : ''}"><b>${w[k][0]}</b><small>${w[k][1]}</small></span>`).join(''); };
  const reihe = (k, l) => `<div class="wahl plf" role="group" aria-label="${k === 'pos' ? 'Position' : 'Verfügbarkeit'}">${l.map(([v, n, s]) => `<button type="button" data-wc="${k}|${v}" aria-pressed="${V[k] === v}">${s ? SYM[s] : ''}${n}</button>`).join('')}</div>`;
  function liste() {
    if (!K.z || K.l_ && !K.l.length) return '<p class="leise">Die Spieler werden geladen …</p>'; if (!K.l.length) return '<p class="leise">Die Spieler sind gerade nicht erreichbar. Versuche es in einer Minute noch einmal.</p>';
    const l = treffer(), pl = platz(), t = fuer(), meine = t ? MARKT.antraege(t) : []; if (!l.length) return '<p class="leise">Dazu gibt es keinen Spieler.</p>';
    return `<ul class="pl">${l.slice(0, V.mehr).map(x => `<li class="${x.t ? 'ver' : x.f ? 'wai' : 'fr'}" ${x.t ? `style="${farbe(x.t)}"` : ''}>${zeichen(x, t, meine)}${pl(x)}${bild(x.id, x.t)}<div class="wn"><b${profil(x.id)}>${esc(kurz(x))}${verl(x.id)}</b><small>${posi(x.pos)}${x.pos === 'DEF' ? '' : NFLT(sp(x.id)[2]) || 'ohne Team'} ${esc(gegen(x.id))}${!x.t && x.f ? `<i>bis ${wann(x.f).replace(/,.*/, '')}</i>` : ''}</small></div>${x.t && V.stat !== 'mein' ? `<a class="plt" href="${url('team', x.t)}" title="${esc(x.t)}" aria-label="Bei ${esc(x.t)}">${logo(x.t, 60)}</a>` : '<span></span>'}${werte(x)}</li>`).join('')}</ul>${l.length > V.mehr ? `<p class="wahl"><button type="button" class="knopf" data-wm="1">Mehr zeigen (${l.length - V.mehr})</button></p>` : ''}`;
  }
  const wahl = (k, l) => `<select data-wv="${k}" aria-label="${{pos: 'Position', stat: 'Verfügbarkeit', sort: 'Sortierung'}[k]}">${l.map(([v, n]) => `<option value="${v}" ${V[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const INHALT = {
    '': () => `<div class="wf"><input type="search" data-wq placeholder="Spieler, Team" aria-label="Spieler suchen" value="${esc(V.q)}">${wahl('sort', [['pkt', 'Saison'], ['rk', 'Ranking'], ['auf', 'Aufsteiger'], ['ab', 'Absteiger'], ['pr', `Proj Week ${K.w || NF.stand.w}`], ['sn', 'Schnitt']])}</div>${reihe('pos', [['', 'Alle'], ...POS.map(p => [p, p])])}${reihe('stat', [['alle', 'Alle'], ['sofort', 'Frei', 'sofort'], ['waiver', 'Waiver', 'waiver'], ['weg', 'Vergeben', 'weg'], ...(fuer() ? [['mein', 'Mein Team', 'mein']] : [])])}<div data-wli>${liste()}</div>`,
    antraege: () => { const t = fuer(); if (!t) return login(); const l = MARKT.antraege(t), faab = FAN.E().waiver.art === 'faab';
      return l.length ? `<div class="wlz"><p class="leise">Diese Anträge gelten der Reihe nach von oben. ${l.length > 1 ? 'Den wichtigsten Spieler nach oben schieben.' : ''} Andere Teams sehen sie nicht.</p><ol class="wl wa">${l.map((a, i) => `<li><i class="wnr">${i + 1}</i>${bild(a.rein)}${wer(a.rein, a.raus ? `<span class="wraus">dafür geht ${esc(sp(a.raus)[0])}${NK(a.raus)}</span>` : '')}<div class="wk"><b>${wann(MARKT.faellig(a.rein) || Date.now())}</b>${faab ? `<small>Gebot ${a.gebot}</small>` : ''}</div><div class="wkn">${l.length > 1 ? `<button type="button" class="knopf" data-ws="${a.id}|-1" aria-label="Nach oben" ${i ? '' : 'disabled'}>↑</button><button type="button" class="knopf" data-ws="${a.id}|1" aria-label="Nach unten" ${i < l.length - 1 ? '' : 'disabled'}>↓</button>` : ''}<button type="button" class="knopf" data-wx="${a.id}" aria-label="Antrag zurückziehen"><span>Zurückziehen</span></button></div></li>`).join('')}</ol></div>` : '<p>Gerade läuft kein Antrag.</p><p class="wahl"><a class="knopf" href="#waiver">Zu den Players</a></p>'; },
    ergebnis: () => { const t = fuer(), fertig = t ? MARKT.d.tx.filter(x => x.art === 'waiver' && x.n === MARKT.nr(t)).slice(0, 20) : [];
      return `${fertig.length ? `<h2>Deine letzten Anträge</h2><ul class="wl wa">${fertig.map(x => `<li>${bild(x.rein)}${wer(x.rein, x.raus && !x.grund ? `<span class="wraus">dafür ging ${esc(sp(x.raus)[0])}${NK(x.raus)}</span>` : '')}<div class="wk"><b class="${x.grund ? 'wnein' : 'wja'}">${x.grund ? esc(x.grund) : 'Bekommen'}</b><small>${zeit(x)}</small></div></li>`).join('')}</ul>` : ''}`; },
    verlauf: () => `${ablauf().html}${INHALT.ergebnis()}<h2>Zu- und Abgänge</h2>${INHALT.vorgaenge()}`,
    reihenfolge: () => { const a = FAN.E().waiver.art, com = FAN.commish() && a !== 'tabelle'; return `<p>${{rolling: 'Wer vorne steht, bekommt einen Spieler vor allen anderen. Wer über den Waiver jemanden holt, rutscht ans Ende.', tabelle: `Jede Week neu nach der umgekehrten Tabelle, das schlechteste Team zuerst. Wer über den Waiver jemanden holt, rutscht bis zur nächsten Hauptauswertung ans Ende.${FAN.nur ? ' Stand live aus Sleeper.' : ' In den Playoffs gilt die Tabelle nach Week 13, Teams ohne weiteres Match fallen raus.'}`, faab: 'Das höchste Gebot gewinnt. Bei gleichem Gebot entscheidet diese Reihenfolge.'}[a]}</p>${gesamt(a, com)}`; },
    vorgaenge: () => { const l = MARKT.d.tx.filter(x => !x.grund); return l.length ? `<ul class="wv">${l.slice(0, 120).map(x => { const t = MARKT.zeig(x.n); if (x.art === 'bed') { const b = MARKT.trades().find(y => y.id === x.tr)?.bed?.find(y => y.id === x.b); return `<li style="${farbe(t)}">${logo(t, 60)}<div><p><b>Bedingung eingetreten</b></p>${b ? `<p>${BED.satz(b).map(esc).join(': ')}${b.grund ? `. ${esc(b.grund)}` : ''}</p>` : ''}</div><small>Trade<br>${zeit(x)}</small></li>`; } if (x.art === 'trade') { const nm = i => MARKT.istPick(i) ? esc(MARKT.pname(i)) : esc(sp(i)[0]) + NK(i); return `<li style="${farbe(x.l ? MARKT.zeig(x.l[0][0]) : t)}">${logo(x.l ? MARKT.zeig(x.l[0][0]) : t, 60)}<div>${(x.l || [[x.n, x.gb], [x.m, x.ga]]).filter(y => y[1].length).map(([n, l]) => `<p><b>${esc(MARKT.zeig(n))}</b> bekommt ${l.map(nm).join(', ')}</p>`).join('')}${x.wa?.length + x.wb?.length ? `<p class="wweg">${[...x.wa, ...x.wb].map(nm).join(', ')}</p>` : ''}</div><small>Trade<br>${zeit(x)}</small></li>`; } return `<li style="${farbe(t)}">${logo(t, 60)}<div>${x.rein ? `<p class="wrein"><b${profil(x.rein)}>${esc(sp(x.rein)[0])}</b> ${posi(art(x.rein))}${NK(x.rein)}</p>` : ''}${x.raus ? `<p class="wweg"><b${profil(x.raus)}>${esc(sp(x.raus)[0])}</b> ${posi(art(x.raus))}${NK(x.raus)}</p>` : ''}</div><small>${{waiver: 'Waiver', frei: 'Direkt geholt', weg: 'Entlassen'}[x.art]}${x.gebot ? `, Gebot ${x.gebot}` : ''}<br>${zeit(x)}</small></li>`; }).join('')}</ul>` : `<p>Seit dem Start am ${wann(MARKT.d.start)} gab es noch keinen Vorgang.</p><p class="leise">Ältere Zu- und Abgänge stehen unter <a href="${url('saison', jetzt, 'transfers')}">Transfers</a>.</p>`; }
  };
  // Alle Teams in der Waiver-Reihenfolge mit Bilanz und Platz in der BNFL-Tabelle. Teams ohne weiteres Match stehen am Ende
  function gesamt(a, com) {
    const tab = tabS(jetzt), dran = MARKT.reihe(), l = [...dran, ...MARKT.volle().filter(n => !dran.includes(n)).sort((x, y) => tab.findIndex(r => r.t === MARKT.zeig(y)) - tab.findIndex(r => r.t === MARKT.zeig(x)))];
    return `<div class="scroll gzt wrt"><table><thead><tr><th class="l">#</th><th class="l">Team</th><th>W</th><th>L</th><th title="Platz in der BNFL-Tabelle">BNFL</th><th>Punkte</th>${a === 'faab' ? '<th>Budget</th>' : ''}${com ? '<th></th>' : ''}</tr></thead><tbody>${l.map((n, i) => { const t = MARKT.zeig(n), k = tab.findIndex(r => r.t === t), r = tab[k] || {w: 0, l: 0, pf: 0}, aus = !dran.includes(n);
      return `<tr style="${farbe(t)}" class="${aus ? 'waus' : ''}${t === ich() ? ' wich' : ''}"><td class="l"><span class="platz"${aus ? ' title="Kein Match mehr, Waiver beendet"' : ''}>${aus ? '–' : i + 1}</span></td><td class="l">${team(t)}</td><td><b><span class="gz">${r.w}</span></b></td><td><span class="gz">${r.l}</span></td><td>${k + 1}.</td><td>${zahl(r.pf, 2)}</td>${a === 'faab' ? `<td>${MARKT.budget(t)}</td>` : ''}${com ? `<td><span class="wkn"><button type="button" class="knopf" data-wr="${esc(t)}|-1" aria-label="${esc(t)} nach oben" ${i ? '' : 'disabled'}>↑</button><button type="button" class="knopf" data-wr="${esc(t)}|1" aria-label="${esc(t)} nach unten" ${i < l.length - 1 ? '' : 'disabled'}>↓</button></span></td>` : ''}</tr>`; }).join('')}</tbody></table></div>${l.length > dran.length ? '<p class="leise">Teams mit – haben kein Match mehr und können niemanden holen.</p>' : ''}`;
  }
  const login = () => '<p>Melde dich als Coach an, um Spieler zu holen.</p><p class="wahl"><a class="knopf voll" href="#anmelden">Anmelden</a></p>';
  // Wo die Week gerade steht
  function ablauf() {
    const jz = Date.now(), lh = MARKT.letzterHaupt(jz), h = MARKT.haupt(jz), l = [NF.stand.w - 1, NF.stand.w].flatMap(w => NF.liste(w)).filter(g => +g.d > lh), an = l.some(g => +g.d <= jz), rest = l.filter(g => g.st !== 'post').length, W = FAN.E().waiver, tag = {taeglich: 'Täglich', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag'}[W.wann], i = !an ? 1 : rest ? 2 : 3;
    return {h, i, html: `<ol class="wab">${[[`${tag}, 9 Uhr`, 'Auswertung aller Anträge'], ['Danach', 'Freie Spieler sofort zu haben'], ['Ab Anstoß', 'Gespielte Starter fest, freie Spieler auf dem Waiver'], ['Nach dem letzten Spiel', 'Anträge für die nächste Auswertung']].map(([a, b], k) => `<li ${k === i ? 'class="an" aria-current="step"' : ''}><b>${a}</b><span>${b}</span></li>`).join('')}</ol>`};
  }
  S.waiver = seite => {
    seite = ALT[seite] ?? seite; const an = SEITEN.some(s => s[0] === seite) ? seite : '', t = fuer(), kopf = x => `<div class="wko"><h1>${SEITEN.find(s => s[0] === an)[1]}</h1>${x}</div>`;
    if (!MARKT.d || !MARKT.planDa()) { MARKT.lauf().then(() => { if (hier()) zeige(true); }); return `<section class="band wm" data-s="${an}">${kopf(`<p aria-live="polite">${esc(MARKT.fehler) || 'Die Kader werden geladen …'}</p>`)}</section>`; }
    if (!TC.M) TC.lade().then(() => { if (TC.M && hier()) zeige(true); }, () => {});
    lade(); const a = ablauf(), offen = MARKT.offen(), n = t ? MARKT.antraege(t).length : 0, platz = t ? MARKT.reihe().indexOf(MARKT.nr(t)) + 1 : 0, faab = FAN.E().waiver.art === 'faab';
    return `<section class="band wm" data-s="${an}">${kopf(`<p>${offen ? `Auswertung <b>${wann(a.h)}</b>, in ${dauer(a.h - Date.now())}` : 'Markt bis zur nächsten Saison geschlossen'}${t ? `<span>${faab ? `Budget <b>${MARKT.budget(t)}</b>` : platz ? `<a href="#waiver-reihenfolge">Waiver-Platz <b>${platz}</b> von ${MARKT.reihe().length}</a>` : 'Kein Match mehr, Waiver beendet'}${n ? `, ${n} ${n === 1 ? 'Antrag läuft' : 'Anträge laufen'}` : ''}</span>` : '<span>'+ (FAN.nur ? 'Kader und Waiver live aus Sleeper' : '<a href="#anmelden">Anmelden</a>, um Spieler zu holen') + '</span>'}</p>${FAN.commish() ? `<label class="wteam">Handeln für <select data-wt>${TEAMS.map(x => `<option ${x === t ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}`)}${meldung()}${INHALT[an]()}</section>`;
  };

  // ---------- Fenster zum Holen: Wer geht dafuer, und was passiert dann
  function fenster(id) {
    const t = fuer(), n = MARKT.nr(t), d = document.createElement('dialog'), f = MARKT.faellig(id), W = FAN.E().waiver, faab = f && W.art === 'faab', platz = MARKT.d.kader[n].length < MARKT.max(), vor = document.activeElement; let raus = platz ? '' : null;
    const l = [...MARKT.d.kader[n], ...MARKT.d.ir[n]].map(x => ({x, fest: MARKT.fest(t, x), ir: MARKT.d.ir[n].includes(x)})).filter(y => platz || !y.ir).sort((a, b) => a.fest - b.fest || (art(b.x) === art(id)) - (art(a.x) === art(id)) || PR(a.x) - PR(b.x)); d.className = 'pkd wd'; d.setAttribute('aria-label', `${sp(id)[0]} holen`);
    d.innerHTML = `<div class="wdk">${bild(id)}${wer(id)}${zahlen(id)}</div><p>${f ? `Liegt auf dem Waiver. Dein Antrag wird <b>${wann(f)} Uhr</b> ausgewertet.` : 'Ist sofort in deinem Kader.'}</p>${faab ? `<label class="wgeb">Gebot, Budget ${MARKT.budget(t)}<input type="number" min="${W.gebot}" max="${MARKT.budget(t)}" step="1" value="${W.gebot}"></label>` : ''}
      <h3>${platz ? 'Soll jemand dafür gehen?' : 'Wer geht dafür?'}</h3><div class="wkz" aria-hidden="true"><span>Spieler</span><span class="wz1">Proj</span><span class="wz2">Schnitt</span><span class="wz3">Saison</span></div><ul class="wl wwahl">${platz ? '<li><button type="button" data-wo="" aria-pressed="true"><span class="wn"><b>Niemand</b><small>Es ist noch ein Platz frei</small></span></button></li>' : ''}${l.map(y => `<li><button type="button" data-wo="${esc(y.x)}" aria-pressed="false" ${y.fest ? 'disabled' : ''}>${bild(y.x)}<span class="wn"><b>${esc(sp(y.x)[0])}${verl(y.x)}</b><small>${posi(art(y.x))}${y.fest ? `${NK(y.x)} Starter, hat schon gespielt` : `${NK(y.x)} ${esc(gegen(y.x))}`}</small></span>${zahlen(y.x)}</button></li>`).join('')}</ul>
      <p class="wdf" role="alert"></p><div class="wahl"><button type="button" class="knopf voll" data-wja ${platz ? '' : 'disabled'}>${f ? 'Antrag stellen' : 'Holen'}</button><button type="button" class="knopf" data-wzu>Abbrechen</button></div>`;
    d.addEventListener('close', () => { d.remove(); vor?.focus?.({preventScroll: true}); }); d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-wzu]')) return d.close(); const o = e.target.closest('[data-wo]'); if (o) { raus = o.dataset.wo; d.querySelectorAll('[data-wo]').forEach(b => b.setAttribute('aria-pressed', b === o)); d.querySelector('[data-wja]').disabled = false; return; }
      if (e.target.closest('[data-wja]')) try { const z = MARKT.hole(t, id, raus || '', +d.querySelector('.wgeb input')?.value || 0); melde(z ? `Antrag für ${sp(id)[0]} gestellt. Ausgewertet wird ${wann(z)} Uhr.` : `${sp(id)[0]} ist jetzt im Kader${raus ? `, ${sp(raus)[0]} wurde entlassen` : ''}.`); d.close(); zurSeite(z ? '#waiver-antraege' : '#waiver'); document.querySelector('.wm')?.scrollIntoView({block: 'nearest'}); } catch (x) { d.querySelector('.wdf').textContent = x.message; }
    }); document.body.append(d); d.showModal(); addEventListener('hashchange', () => d.close(), {once: true});
  }
  function frage(text, ja, f) {  // Sicherheitsfrage vor dem Entlassen
    const d = document.createElement('dialog'), vor = document.activeElement; d.className = 'pkd wd'; d.innerHTML = `<h3>${esc(text)}</h3><div class="wahl"><button type="button" class="knopf voll" data-wja>${esc(ja)}</button><button type="button" class="knopf" data-wzu>Abbrechen</button></div>`; d.addEventListener('close', () => { d.remove(); vor?.focus?.({preventScroll: true}); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-wzu]')) d.close(); if (e.target.closest('[data-wja]')) { d.close(); f(); } }); document.body.append(d); d.showModal(); addEventListener('hashchange', () => d.close(), {once: true});
  }
  // Eigener Spieler: entlassen oder auf einen IR-Platz setzen
  function eigener(id) {
    const t = fuer(), n = MARKT.nr(t), D = MARKT.d, ir = D.ir[n].includes(id), fest = MARKT.fest(t, id), irMax = FAN.E().ir, d = document.createElement('dialog'), vor = document.activeElement; d.className = 'pkd wd'; d.setAttribute('aria-label', sp(id)[0]);
    const irKnopf = ir ? `<button type="button" class="knopf" data-wi="${esc(id)}|0">Von IR aktivieren</button>` : MARKT.irDa() && MARKT.irOk(id) && D.ir[n].length < irMax && !fest ? `<button type="button" class="knopf" data-wi="${esc(id)}|1">Auf IR</button>` : '';
    d.innerHTML = `<div class="wdk">${bild(id)}${wer(id)}${zahlen(id)}</div><p>${fest ? 'Hat als Starter schon gespielt und bleibt bis zum Ende der Week im Kader.' : `Kader ${D.kader[n].length} von ${MARKT.max()}, IR ${D.ir[n].length} von ${irMax}.`}</p><div class="wahl">${fest ? '' : `<button type="button" class="knopf voll" data-we="${esc(id)}">Entlassen</button>`}${irKnopf}<button type="button" class="knopf" data-wzu>Abbrechen</button></div>`;
    d.addEventListener('close', () => { d.remove(); vor?.focus?.({preventScroll: true}); }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-wzu],[data-we],[data-wi]')) d.close(); }); document.body.append(d); d.showModal(); addEventListener('hashchange', () => d.close(), {once: true});
  }
  // Nach einem Vorgang aus dem Spielerprofil zeigt die Seite des Markts das Ergebnis
  const zurSeite = h => { if (hier()) zeige(true); else location.hash = h; };
  const tu = (f, t) => { try { f(); if (t) melde(t); } catch (e) { melde(e.message, true); } zurSeite('#waiver'); };
  // ---------- Leiste im Spielerprofil: Trade starten, Waiver-Antrag stellen, Free Agent holen oder den eigenen Spieler verwalten
  window.WM = {
    bereit: () => Promise.all([MARKT.d && MARKT.planDa() ? 0 : MARKT.lauf(), TC.M ? 0 : TC.lade()]).then(() => { lade(); }),
    leiste(id) {
      const D = MARKT.d; if (!D) return '<small>Der Markt wird geladen …</small>'; const mich = ich(), t = fuer(), b = MARKT.teamVon(id), k = (a, s, n, voll = '') => `<button type="button" class="knopf${voll}" data-ska="${a}">${SYM[s]}<span>${n}</span></button>`, aus = (s, n) => `<button type="button" class="knopf" disabled>${SYM[s]}<span>${n}</span></button>`;
      if (b) { const eigen = b === mich, tr = MARKT.bindung?.(id) ? aus('weg', 'Für Bedingung reserviert') : TC.drin(id, b) ? aus('mein', 'Schon im Trade') : k('trade', 'weg', TC.imEntwurf(b) ? 'In den Trade' : eigen ? 'Zum Trade anbieten' : 'Trade starten', ' voll');
        return tr + (b === t && !FAN.nur ? k('mein', 'mein', 'Verwalten') : ''); }
      if (!MARKT.planDa()) return '<small>Der Markt wird geladen …</small>'; const f = MARKT.faellig(id), s = f ? 'waiver' : 'sofort', wann_ = f ? `Waiver bis ${wann(f)}` : 'Free Agent, sofort zu haben';
      if (!MARKT.offen()) return aus(s, 'Markt geschlossen'); if (t && MARKT.raus?.(t)) return aus(s, 'Kein Match mehr') + `<small>${wann_}</small>`;
      if (FAN.nur) return `<a class="knopf voll" href="https://sleeper.com/leagues/${encodeURIComponent(SL.liga[jetzt])}/players" target="_blank" rel="noopener">${SYM[s]}<span>${f ? 'Waiver in Sleeper' : 'In Sleeper holen'}</span></a><small>${wann_}</small>`;
      if (!t) return `<a class="knopf voll" href="#anmelden" data-ska="login">${SYM[s]}<span>${f ? 'Anmelden für Waiver' : 'Anmelden und holen'}</span></a><small>${wann_}</small>`;
      if (MARKT.antraege(t).some(a => a.rein === id)) return `<a class="knopf" href="#waiver-antraege" data-ska="antrag">${SYM.waiver}<span>Antrag läuft</span></a><small>${wann_}</small>`;
      return k('hole', s, f ? 'Waiver-Antrag stellen' : 'Als Free Agent holen', ' voll') + `<small>${wann_}</small>`;
    },
    async tu(a, id) {
      if (a === 'trade') { const b = MARKT.teamVon(id); if (b) return TC.um(id, b, ich()); return; } if (FAN.nur) return;
      if (a === 'hole' || a === 'mein') { document.body.classList.add('holt'); try { await Promise.race([lade(), new Promise(r => setTimeout(r, 4000))]); } finally { document.body.classList.remove('holt'); } const t = fuer(), b = MARKT.teamVon(id); if (a === 'mein' ? b === t : !b && t) (a === 'mein' ? eigener : fenster)(id); }
    }
  };
  document.addEventListener('click', e => {
    if (!hier() && !e.target.closest?.('dialog.wd')) return; const q = s => e.target.closest?.(`[data-${s}]`), t = fuer(); let b;
    if (b = q('wq2')) return eigener(b.dataset.wq2); if (b = q('wh')) return fenster(b.dataset.wh); if (b = q('wc')) { const [k, v] = b.dataset.wc.split('|'); V[k] = v; V.mehr = 40; return zeige(true); } if (b = q('wu')) { const [id, von] = b.dataset.wu.split('|'); return TC.um(id, von, t); } if (b = q('wm')) { V.mehr += 40; const li = document.querySelector('[data-wli]'); li.innerHTML = liste(); return; }
    if (b = q('we')) { const id = b.dataset.we, x = FAN.E().waiver.tage; return frage(`${sp(id)[0]} entlassen?${x ? ` Der Spieler liegt dann ${x} ${x === 1 ? 'Tag' : 'Tage'} auf dem Waiver.` : ''}`, 'Entlassen', () => tu(() => MARKT.entlasse(t, id), `${sp(id)[0]} wurde entlassen.`)); }
    if (b = q('wi')) { const [id, an] = b.dataset.wi.split('|'); return tu(() => MARKT.ir(t, id, an === '1'), an === '1' ? `${sp(id)[0]} steht jetzt auf IR.` : `${sp(id)[0]} ist wieder im Kader.`); }
    if (b = q('wx')) return tu(() => MARKT.zurueck(t, +b.dataset.wx), 'Antrag zurückgezogen.'); if (b = q('ws')) { const [id, r] = b.dataset.ws.split('|'); return tu(() => MARKT.schiebe(t, +id, +r)); } if (b = q('wr')) { const [x, r] = b.dataset.wr.split('|'); return tu(() => MARKT.rang(x, +r)); }
  });
  document.addEventListener('input', e => { if (e.target.matches?.('[data-wq]')) { V.q = e.target.value; V.mehr = 40; document.querySelector('[data-wli]').innerHTML = liste(); } });
  document.addEventListener('change', e => { const k = e.target.dataset?.wv; if (k) { V[k] = e.target.value; V.mehr = 40; document.querySelector('[data-wli]').innerHTML = liste(); } if (e.target.matches?.('[data-wt]')) { V.team = e.target.value; zeige(true); } });
  addEventListener('bnfl-markt', () => { if (hier() && !document.querySelector('dialog[open]') && !document.activeElement?.matches?.('[data-wq]')) zeige(true); });
};
