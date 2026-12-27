'use strict';
// Aufstellungs-Check: zeigt dem eingeloggten Coach leere Plaetze, spielfreie und verletzte Spieler samt Zeit bis zum Anstoss.
// Nur lesen: Sleeper laesst Aenderungen von aussen nicht zu, der Tausch passiert in Sleeper. Spielzeiten kommen aus nfl.js
window.CHECK = ({pktKlick, profil, LIVE, zahl, S, SL, G, O, jetzt, esc, url, logo, farbe, nameIn, sp, posi, spielerBild, zeige}) => {
  const PLATZ = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'DL'], ENDE = 17, NF = window.NF, liga = SL?.liga?.[jetzt], lager = {}, V = {};  // V: Woche -> {z, p: {Spieler: Status}}
  // Status von Sleeper: [Text, Stufe]. Stufe 2 = spielt nicht, 1 = unsicher
  const VERL = {Out: ['Fällt aus', 2], IR: ['Verletztenliste', 2], PUP: ['Verletztenliste', 2], DNR: ['Fällt aus', 2], COV: ['Fällt aus', 2], NA: ['Nicht verfügbar', 2], Sus: ['Gesperrt', 2], Doubtful: ['Einsatz sehr fraglich', 2], Questionable: ['Einsatz fraglich', 1]};
  const hole = u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }), nr = t => Object.entries(SL?.roster?.[jetzt] || {}).find(x => x[1] === t)?.[0], ich = () => window.Cloud?.wer?.rolle === 'coach' ? Cloud.wer.team : '';
  const hier = () => /^#aufstellung(-|$)/.test(location.hash), neu = () => { if (hier()) zeige(true); }; let probe = false;
  // Aufstellung gilt eine Minute, Verletzungen zehn Minuten. Schlaegt ein Abruf fehl, bleibt der alte Stand stehen
  function lade(w) {
    const x = lager[w] ??= {z: 0}; if (x.p || Date.now() - x.z < 55e3) return;
    const auf = hole(`https://api.sleeper.app/v1/league/${liga}/matchups/${w}`).then(m => { x.m = Object.fromEntries(m.map(y => [y.roster_id, {st: y.starters || [], alle: y.players || [], pp: y.players_points || {}}])); x.fehler = false; x.um = new Date(); }, () => { x.fehler = true; });
    const verl = V[w] && Date.now() - V[w].z < 6e5 ? 0 : hole(`https://api.sleeper.com/projections/nfl/${jetzt}/${w}?season_type=regular${['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB'].map(p => `&position[]=${p}`).join('')}`).then(l => { V[w] = {z: Date.now(), p: Object.fromEntries(l.filter(y => y.player?.injury_status).map(y => [y.player_id, y.player.injury_status]))}; }).catch(() => {});
    x.p = Promise.all([auf, verl, NF.lade(w).then(() => { x.plan = true; }, () => {})]).then(() => { x.z = Date.now(); x.p = null; neu(); });
  }
  const art = id => { const p = sp(id)[1]; return /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p; }, passt = (id, platz) => platz === 'FLEX' ? /^(RB|WR|TE)$/.test(art(id)) : art(id) === platz;
  // Alles, was wir ueber einen Spieler in dieser Woche wissen. Stufe 2 = rot, 1 = gelb, zu = Spiel hat begonnen
  function info(id, w) {
    if (!id || id === '0') return {id: '0', stufe: 2, text: 'Nicht besetzt'};
    const k = NF.team(id), g = k && NF.inWoche(w, k), st = V[w]?.p[id], v = VERL[st], zu = !!g && g.st !== 'pre', plan = lager[w]?.plan;
    const x = {id, w, g, zu, wann: g && !zu ? NF.wann(g) : '', gegen: g ? g.h.k === k ? `vs ${g.a.k}` : `@ ${g.h.k}` : '', stufe: 0, text: ''};
    if (zu) return x;
    if (!k) return {...x, stufe: 2, text: 'Ohne NFL-Team'}; if (plan && !g) return {...x, stufe: 2, text: 'Spielfrei'};
    return v ? {...x, stufe: v[1], text: v[0]} : x;
  }
  const dauer = ms => { const m = Math.max(0, Math.floor(ms / 6e4)), t = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return t ? `${t} ${t === 1 ? 'Tag' : 'Tage'} ${h} Std.` : h ? `${h} Std. ${m % 60} Min.` : `${m} Min.`; };
  const knopf = () => `<a class="knopf voll" href="https://sleeper.com/leagues/${liga}/team" target="_blank" rel="noopener">In Sleeper ändern</a>`;
  // Punkte: Starter der laufenden Week kommen aus LIVE, die Bank aus dem Abruf der Aufstellung
  const punkte = (id, w) => zahl((w === LIVE.w ? LIVE.pp?.[id] : null) ?? lager[w]?.m?.[nr(ich())]?.pp[id] ?? 0);
  addEventListener('bnfl-punkte', () => document.querySelectorAll('[data-ap]').forEach(e => { const [id, w] = e.dataset.ap.split('|'); e.textContent = punkte(id, +w); }));
  const zeit = x => x.zu ? `<strong class="ap${x.g.st === 'in' ? ' lv' : ''}" data-ap="${esc(x.id)}|${x.w}"${pktKlick(x.id, jetzt, x.w, ich())}>${punkte(x.id, x.w)}</strong>` : x.wann ? `<strong class="ap zt">${esc(x.wann).replace(/^(\S+) /, '<i>$1</i> ')}</strong>` : '';
  const zeile = (x, platz, t, bank) => { if (x.id === '0') return `<li class="leer s2">${posi(platz)}<span><b>Nicht besetzt</b></span><em>Platz ist leer</em></li>`; const [n, p, v] = sp(x.id);
    return `<li style="${farbe(t)}" class="s${x.stufe}${bank ? ' bank' : ''}${x.zu ? ' zu' : ''}">${spielerBild(x.id, p, t)}<span${profil(x.id)}><b>${esc(n)}</b><small>${posi(platz || art(x.id))} ${esc(p === 'DEF' ? '' : v)} ${esc(x.gegen)}</small></span>${x.text ? `<em>${x.text}${x.wann ? `<i>${esc(x.wann)}</i>` : ''}</em>${x.zu ? zeit(x) : ''}` : zeit(x)}</li>`; };

  S.aufstellung = wahl => {
    const t = ich(), titel = 'Aufstellungs-Check';
    if (!t) return `<section class="band b"><h1>${titel}</h1><p>Prüft deine Aufstellung auf leere Plätze, spielfreie und verletzte Spieler.</p>${window.Cloud?.bereit ? '<p class="wahl"><a class="knopf voll" href="#anmelden">Als Coach anmelden</a></p>' : ''}</section>`;
    const kopf = x => `<section class="band held auk" style="${farbe(t)}"><div>${logo(t, 220)}<div><h1>${titel}</h1>${x}</div></div></section>`, s = NF.stand;
    if (!s) { NF.bereit().then(neu, () => { const e = document.getElementById('auw'); if (e) e.textContent = 'Der NFL-Spielplan ist gerade nicht erreichbar. Versuche es in einer Minute noch einmal.'; }); return kopf('<p id="auw" aria-live="polite">Deine Aufstellung wird geladen …</p>'); }
    if (s.jahr !== jetzt || s.w > ENDE || !liga || !nr(t)) return kopf(`<p>Die Saison ist vorbei. Der Check ist zum Kickoff der nächsten Saison wieder da.</p>`);
    const moeglich = [s.w, s.w + 1].filter(w => w <= ENDE), roh = w => lager[w]?.m?.[nr(t)], fertig = w => roh(w) && lager[w].plan && roh(w).alle.every(id => { const k = NF.team(id), g = k && NF.inWoche(w, k); return !g || g.st !== 'pre'; });
    // Haben alle Spieler des Teams ihr Spiel schon begonnen, zaehlt die naechste Woche
    let w = moeglich.includes(+wahl) ? +wahl : s.w; if (!+wahl && fertig(s.w) && moeglich[1]) w = moeglich[1];
    lade(w); const L = lager[w], r = roh(w); if (!r) return kopf(`<p aria-live="polite">${L.fehler ? 'Sleeper ist gerade nicht erreichbar. Versuche es in einer Minute noch einmal.' : 'Deine Aufstellung wird geladen …'}</p>`);
    const reserve = SL.kader?.[t]?.[2] || [], st = r.st.map((id, i) => ({...info(id, w), platz: PLATZ[i] || ''})), bank = r.alle.filter(id => !r.st.includes(id)).map(id => ({...info(id, w), res: reserve.includes(id)}));
    if (probe) { const frei = st.filter(x => !x.zu && x.id !== '0'); [['Spielfrei', 2], ['Fällt aus', 2], ['Einsatz fraglich', 1]].forEach(([text, stufe], i) => { if (frei[i]) Object.assign(frei[i], {text, stufe, ...(i ? {} : {g: null, gegen: '', wann: ''})}); }); if (frei[3]) Object.assign(frei[3], {id: '0', stufe: 2, text: 'Nicht besetzt'}); }
    const rot = st.filter(x => x.stufe === 2), gelb = st.filter(x => x.stufe === 1), offen = st.filter(x => x.g && !x.zu), naechst = Math.min(...offen.map(x => +x.g.d));
    const spiel = [...O, ...G].find(g => g.s === jetzt && g.w === w && (g.a === t || g.b === t)), gegner = spiel && (spiel.a === t ? spiel.b : spiel.a);
    const ersatz = x => { const l = bank.filter(y => !y.zu && !y.res && y.stufe < 2 && y.g && passt(y.id, x.platz)).sort((a, b) => a.stufe - b.stufe); return l.length ? `Auf deiner Bank: ${l.slice(0, 4).map(y => `<b>${esc(sp(y.id)[0])}</b>${y.stufe ? ' (fraglich)' : ''}`).join(', ')}` : 'Auf deiner Bank ist dafür gerade niemand einsatzbereit.'; };
    const karte = x => `<li class="s${x.stufe}">${posi(x.platz)}<div><b>${x.id === '0' ? 'Platz nicht besetzt' : esc(sp(x.id)[0])}</b><em>${x.id === '0' ? '' : x.text}${x.g && !x.zu && x.id !== '0' ? `, Anstoß ${esc(x.wann)}` : ''}</em><p>${ersatz(x)}</p></div></li>`;
    const verletzt = !!V[w], alles = !rot.length && !gelb.length, lage = rot.length ? `${rot.length} ${rot.length === 1 ? 'Problem' : 'Probleme'}` : gelb.length ? `${gelb.length} fraglich` : offen.length ? 'Alles bereit' : 'Alles gespielt';
    return `${kopf(`<p class="aul ${rot.length ? 's2' : gelb.length ? 's1' : 's0'}">${lage}</p><p>Week ${w}${gegner ? ` gegen <a href="${url('team', gegner)}">${esc(nameIn(gegner, jetzt))}</a>` : ', noch kein Match angesetzt'}${offen.length ? `. Nächster Anstoß in <b data-aub="${naechst}">${dauer(naechst - Date.now())}</b>` : ''}</p><div class="wahl">${knopf()}${moeglich.length > 1 ? moeglich.map(x => `<a class="knopf" href="${url('aufstellung', x)}" ${x === w ? 'aria-current="true"' : ''}>Week ${x}</a>`).join('') : ''}</div>`)}
      ${alles ? '' : `<section class="band"><h2>Das solltest du prüfen</h2><ul class="aup">${[...rot, ...gelb].map(karte).join('')}</ul></section>`}
      ${verletzt && L.plan && !L.fehler ? '' : `<section class="band"><p class="auf0">${[L.fehler && 'die Aufstellung ist eventuell nicht aktuell', !L.plan && 'spielfreie Spieler', !verletzt && 'Verletzungen'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())}: Dazu fehlen gerade die Daten. Schau zur Sicherheit in Sleeper nach.</p></section>`}
      <section class="band"><div class="g2"><div><h2>Aufstellung</h2><ul class="nfl aus">${st.map(x => zeile(x, x.platz, t)).join('')}</ul></div><div><h2>Bank</h2><ul class="nfl aus">${bank.sort((a, b) => a.res - b.res || PLATZ.indexOf(art(a.id)) - PLATZ.indexOf(art(b.id))).map(x => zeile(x.res && !x.text ? {...x, text: 'Verletztenliste', stufe: 1} : x, '', t, true)).join('')}</ul></div></div>
      <p class="leise">Diese Seite zeigt nur an, getauscht wird in Sleeper. Am iPhone öffnet der Knopf die Sleeper-Website, schneller geht es dort direkt in der App. Stand ${L.um?.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}) || '–'} Uhr. Aufstellung und Verletzungen: Sleeper, Spielzeiten: ESPN.</p></section>`;
  };
  let wer = '';
  setInterval(() => { if (!hier() || document.hidden) return; if (wer !== ich()) { wer = ich(); return neu(); } document.querySelectorAll('[data-aub]').forEach(e => { const d = e.dataset.aub - Date.now(); if (d < 0) return neu(); const x = dauer(d); if (e.textContent !== x) e.textContent = x; });
    const w = +location.hash.split('-')[1] || +document.querySelector('.auk [aria-current]')?.textContent.replace(/\D/g, '') || NF.stand?.w; if (w && lager[w] && ich() && Date.now() - lager[w].z > 6e4) lade(w); }, 1000);
  return {probe: an => { probe = an; neu(); }};
};
