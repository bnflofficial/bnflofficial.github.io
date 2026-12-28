'use strict';
// v2: Trade-Angebote im Trade-Center. Gerechnet und gespeichert wird in markt.js, hier steht nur die Oberflaeche.
window.ANGEBOTE = ({esc, url, logo, farbe, posi, spielerBild, profil, sp, zeige, TEAMS, V, stufe, wz, wert, geladen}) => {
  const ich = () => window.Cloud?.wer?.team || '', hier = () => /^#trade-angebote/.test(location.hash), vorn = () => /^(#start)?$/.test(location.hash), neu = () => vorn() ? window.MEINS.neu() : zeige(true), HB = {team: ''}, fuer = () => FAN.commish() && TEAMS.includes(HB.team) ? HB.team : ich();
  let N = null, gegen = null; const melde = (t, s) => { N = {t, s}; }, meldung = () => { const h = N ? `<p class="esm${N.s ? ' schlecht' : ''}" role="status">${esc(N.t)}</p>` : ''; N = null; return h; };
  const TG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], z2 = n => String(n).padStart(2, '0'), wann = z => { const d = new Date(z); return `${TG[d.getDay()]} ${z2(d.getDate())}.${z2(d.getMonth() + 1)}., ${z2(d.getHours())}:${z2(d.getMinutes())}`; }, art = id => { const p = sp(id)[1]; return /^(LB|DE|DT|DB|CB|S)$/.test(p) ? 'DL' : p; };
  const T = n => MARKT.zeig(n), teil = i => { if (MARKT.istPick(i)) { const [, j, r, von] = i.split(':'); return `<li><span class="tcr">R${r}</span><span><b>${r}. Runde ${j}</b><small>Draft-Pick, ursprünglich ${esc(isNaN(von) ? von : T(von))}</small></span>${wertHTML(i)}</li>`; } return `<li><span class="sf">${spielerBild(i, art(i))}</span><span><b${profil(i)}>${esc(sp(i)[0])}</b><small>${posi(art(i))} ${esc(sp(i)[2] || '')}</small></span>${wertHTML(i)}</li>`; };
  const wertHTML = i => geladen() ? `<em title="Wert im Ranking">${wz(wert(MARKT.zuTeam(i)))}</em>` : '';
  const haelfte = (t, rein, raus) => `<div style="${farbe(t)}"><h3>${logo(t, 60)}<span><b>${esc(t)}</b><small>bekommt</small></span></h3><ul>${rein.map(teil).join('')}</ul>${raus.length ? `<p class="anr">Entlässt dafür ${raus.map(i => esc(sp(i)[0])).join(', ')}</p>` : ''}</div>`;
  // Aus Sicht des eigenen Teams, fuer die Startseite
  const meine = x => { const h = (t, l, n, k) => `<div style="${farbe(t)}"><h3>${logo(t, 60)}<span><b>${n}</b><small>${k}</small></span></h3><ul>${l.map(teil).join('')}</ul></div>`, a = T(x.a), b = T(x.b); return h(a, x.ga, 'Du bekommst', `von ${esc(a)}`) + '<span class="tauf" aria-hidden="true">⇄</span>' + h(b, x.gb, 'Du gibst ab', `an ${esc(a)}`); };
  const chip = (a, b, ga, gb) => { if (!geladen()) return ''; const s = stufe(a, b, ga.map(MARKT.zuTeam), gb.map(MARKT.zuTeam)); return `<span class="anf ${s[0]}">${esc(s[1])}</span>`; };
  const ST = {abgelehnt: 'Abgelehnt', zurueck: 'Zurückgezogen', abgelaufen: 'Abgelaufen', ungueltig: 'Nicht zustande gekommen', veto: 'Gestoppt', gegen: 'Mit Gegenangebot beantwortet', fertig: 'Vollzogen'};
  const karte = (x, knoepfe = '', zeile = '', ich) => { const a = T(x.a), b = T(x.b); return `<article class="ank ${x.st}"><div class="ankk"><span>${zeile}</span>${chip(a, b, x.ga, x.gb)}</div><div class="anp">${ich ? meine(x) : `${haelfte(a, x.gb, x.wa)}<span class="tauf" aria-hidden="true">⇄</span>${haelfte(b, x.ga, x.wb)}`}</div>${x.text ? `<blockquote>${esc(x.text)}<cite>${esc(a)}</cite></blockquote>` : ''}${knoepfe ? `<div class="wahl">${knoepfe}</div>` : ''}</article>`; };
  const kn = (k, x, n, voll) => `<button type="button" class="knopf${voll ? ' voll' : ''}" data-an="${k}|${x.id}">${n}</button>`;
  // Woran ein zugesagter Trade noch haengt
  const wartet = x => x.frei === 'com' && !x.ok ? 'Wartet auf die Freigabe durch einen Commissioner' : x.frei === 'frist' && !x.ok && x.ab > Date.now() ? `Einspruch möglich bis ${wann(x.ab)}` : x.warte ? `Wird nach Week ${x.warte} vollzogen, weil ein Spieler schon gespielt hat` : 'Wird gleich vollzogen';
  function seite() {
    if (!MARKT.d || !MARKT.planDa()) { MARKT.lauf().then(() => { if (hier()) zeige(true); }); return `<section class="band"><p aria-live="polite">${esc(MARKT.fehler) || 'Die Angebote werden geladen …'}</p></section>`; }
    const t = fuer(), n = MARKT.nr(t), com = FAN.commish(), f = MARKT.fenster(), l = [...MARKT.trades()].reverse(), rein = l.filter(x => x.st === 'offen' && x.b === n), raus = l.filter(x => x.st === 'offen' && x.a === n), prf = l.filter(x => x.st === 'zugesagt'), zu = l.filter(x => x.zu && (x.st === 'fertig' || x.st === 'veto' || x.a === n || x.b === n)).sort((a, b) => b.zu - a.zu).slice(0, 25), W = FAN.E().trade;
    const zeit = x => `${x.gegen ? 'Gegenangebot' : 'Angebot'} vom ${wann(x.z)}${x.bis ? `, gilt bis ${wann(x.bis)}` : ''}`, dann = {sofort: 'Angenommene Trades werden sofort vollzogen.', frist: `Nach der Zusage können andere Teams ${W.tage === 1 ? 'einen Tag' : `${W.tage} Tage`} lang Einspruch einlegen. Ab ${W.stimmen} Stimmen ist der Trade gestoppt.`, com: 'Nach der Zusage gibt ein Commissioner den Trade frei.'}[W.frei];
    return `<section class="band tranw ${f.offen ? 'auf' : 'zu'}" ${t ? `style="${farbe(t)}"` : ''}><div><h2><i aria-hidden="true"></i>${esc(f.text)}</h2><p>${f.offen ? dann : f.bis ? `Das nächste Tradefenster öffnet am ${wann(f.bis)} Uhr.` : 'Planen kannst du trotzdem schon unter Trade.'}</p></div>
      <div class="wahl"><a class="knopf voll" href="${url('trade')}">${f.offen ? 'Neues Angebot' : 'Zum Trade'}</a>${com ? f.com ? '<button type="button" class="knopf" data-an="fenster|auto">Wieder nach Kalender</button>' : f.offen ? '' : '<button type="button" class="knopf" data-an="fenster|offen">Trotzdem öffnen</button>' : ''}</div>
      ${com ? `<label class="wteam">Handeln für <select data-ant>${TEAMS.map(x => `<option ${x === t ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}</section>
      <section class="band an">${meldung()}${!t ? '<p>Melde dich als Coach an, um Angebote zu senden und zu beantworten.</p><p class="wahl"><a class="knopf voll" href="#anmelden">Anmelden</a></p>' : `<h2>Angebote an ${esc(t)}</h2>${rein.length ? rein.map(x => karte(x, kn('an', x, 'Annehmen', true) + kn('gegen', x, 'Gegenangebot') + kn('nein', x, 'Ablehnen'), zeit(x))).join('') : '<p class="leise">Gerade liegt kein Angebot vor.</p>'}
        <h2>Gesendet</h2>${raus.length ? raus.map(x => karte(x, kn('weg', x, 'Zurückziehen'), zeit(x))).join('') : '<p class="leise">Kein offenes Angebot. Stelle unter Trade einen Trade zusammen und sende ihn ab.</p>'}`}
        ${prf.length ? `<h2>Zugesagt</h2>${prf.map(x => { const v = x.frei === 'frist' && !x.ok && x.ab > Date.now(), dabei = x.a === n || x.b === n; return karte(x, (v && t && !dabei ? kn('veto', x, x.veto.includes(n) ? 'Einspruch zurücknehmen' : 'Einspruch einlegen') : '') + (com && !x.ok && x.frei !== 'sofort' ? kn('frei', x, 'Freigeben', true) : '') + (com ? kn('stop', x, 'Stoppen') : ''), `${wartet(x)}${v ? `, ${x.veto.length} von ${W.stimmen} Stimmen dagegen` : ''}`); }).join('')}` : ''}
        ${zu.length ? `<h2>Abgeschlossen</h2>${zu.map(x => karte(x, '', `<b class="${x.st === 'fertig' ? 'wja' : 'wnein'}">${ST[x.st]}</b> ${wann(x.zu)}${x.grund ? `. ${esc(x.grund)}` : ''}`)).join('')}` : ''}</section>`;
  }
  // Startseite: offene Angebote an das eigene Team und Trades, die auf die Freigabe warten, gleich mit Knoepfen
  let kurz = {h: '', z: 0};
  function start(t) {
    if (N) kurz = {h: meldung(), z: Date.now()}; const n = t ? MARKT.nr(t) : '', l = [...MARKT.trades()].reverse(), rein = t ? l.filter(x => x.st === 'offen' && x.b === n) : [], frei = FAN.commish() ? l.filter(x => x.st === 'zugesagt' && x.frei === 'com' && !x.ok) : [], m = Date.now() - kurz.z < 12e3 ? kurz.h : '';
    return m || rein.length || frei.length ? `<div class="mea">${m}${rein.map(x => karte(x, kn('an', x, 'Annehmen', true) + kn('gegen', x, 'Gegenangebot') + kn('nein', x, 'Ablehnen'), `<b>${x.gegen ? 'Gegenangebot' : 'Angebot'} von ${esc(T(x.a))}</b>${x.bis ? ` bis ${wann(x.bis)}` : ''}`, true)).join('')}${frei.map(x => karte(x, kn('frei', x, 'Freigeben', true) + kn('stop', x, 'Stoppen'), '<b>Trade wartet auf deine Freigabe</b>')).join('')}</div>` : '';
  }
  // Knopf unter dem Ergebnis unter Trade. Der eigene Coach sendet, ein Commissioner auch fuer Team 1
  const rolle = () => { const i = ich(); return i && V.a === i ? ['a', 'b'] : i && V.b === i ? ['b', 'a'] : FAN.commish() ? ['a', 'b'] : null; };
  function knopf() {
    const r = rolle(), f = MARKT.fenster(); if (!r) return ich() ? '<p class="leise">Senden kannst du nur Trades mit deinem eigenen Team.</p>' : '<p class="wahl"><a class="knopf" href="#anmelden">Anmelden und Angebot senden</a></p>';
    const von = V[r[0]], an = V[r[1]]; return f.offen ? `<p class="wahl"><button type="button" class="knopf voll" data-an="senden|0">${gegen && gegen.von === von && gegen.an === an ? 'Gegenangebot' : 'Angebot'}${von === ich() ? '' : ` für ${esc(von)}`} an ${esc(an)} senden</button></p>` : `<p class="wahl"><a class="knopf" href="${url('trade', 'angebote')}">${esc(f.text)}</a></p>`;
  }

  // ---------- Fenster zum Senden und Annehmen, mit Entlassungen, wenn der Kader sonst zu gross waere
  function dialog({t, weg, rein, titel, info = '', ja, extra = '', tun}) {
    const d = document.createElement('dialog'), vor = document.activeElement, z = MARKT.zuViel(t, weg, rein), wahl = new Set(); d.className = 'pkd wd and'; d.setAttribute('aria-label', titel);
    const kader = z ? MARKT.d.kader[MARKT.nr(t)].filter(i => !weg.includes(i)).map(i => ({i, fest: MARKT.fest(t, i)})).sort((x, y) => x.fest - y.fest || (geladen() ? wert(x.i) - wert(y.i) : 0)) : [];
    d.innerHTML = `<h2>${esc(titel)}</h2>${info ? `<p>${info}</p>` : ''}<div class="anz"><div><small>${esc(t)} bekommt</small><ul>${rein.map(teil).join('')}</ul></div><div><small>${esc(t)} gibt ab</small><ul>${weg.map(teil).join('')}</ul></div></div>
      ${z ? `<h3>${z === 1 ? 'Wer muss dafür gehen?' : `Welche ${z} Spieler müssen dafür gehen?`}</h3><ul class="wl wwahl">${kader.map(y => `<li><button type="button" data-ano="${esc(y.i)}" aria-pressed="false" ${y.fest ? 'disabled' : ''}><span class="sf">${spielerBild(y.i, art(y.i))}</span><span class="wn"><b>${esc(sp(y.i)[0])}</b><small>${posi(art(y.i))}${y.fest ? 'Starter, hat schon gespielt' : esc(sp(y.i)[2] || '')}</small></span>${geladen() ? `<span class="wz2">${wz(wert(y.i))}</span>` : ''}</button></li>`).join('')}</ul>` : ''}${extra}
      <p class="wdf" role="alert"></p><div class="wahl"><button type="button" class="knopf voll" data-anja ${z ? 'disabled' : ''}>${esc(ja)}</button><button type="button" class="knopf" data-anzu>Abbrechen</button></div>`;
    d.addEventListener('close', () => { d.remove(); vor?.focus?.({preventScroll: true}); }); d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-anzu]')) return d.close(); const o = e.target.closest('[data-ano]'); if (o) { const i = o.dataset.ano; if (wahl.has(i)) wahl.delete(i); else { if (wahl.size >= z) wahl.delete([...wahl][0]); wahl.add(i); } d.querySelectorAll('[data-ano]').forEach(b => b.setAttribute('aria-pressed', wahl.has(b.dataset.ano))); d.querySelector('[data-anja]').disabled = wahl.size !== z; return; }
      if (e.target.closest('[data-anja]')) try { tun([...wahl], d); d.close(); if (hier() || vorn()) neu(); else location.hash = url('trade', 'angebote'); } catch (x) { d.querySelector('.wdf').textContent = x.message; }
    }); document.body.append(d); d.showModal(); addEventListener('hashchange', () => d.close(), {once: true});
  }
  function senden() {
    const r = rolle(); if (!r) return; const [x, y] = r, t = V[x], u = V[y], [weg, rein] = MARKT.fuelle(t, u, V['g' + x], V['g' + y]), g = gegen && gegen.von === t && gegen.an === u ? gegen.id : 0;
    dialog({t, weg, rein, titel: `${g ? 'Gegenangebot' : 'Angebot'} an ${u}`, ja: 'Senden', info: MARKT.gespielt([...weg, ...rein]) ? 'Mindestens ein Spieler hat diese Week schon gespielt. Der Trade wird deshalb erst nach der Week vollzogen.' : '', extra: `<label class="ant">Nachricht (freiwillig)<textarea maxlength="200" rows="2"></textarea></label><label class="ant zl">Gilt<select><option value="0">Ohne Ablauf</option><option value="1">1 Tag</option><option value="2">2 Tage</option><option value="3">3 Tage</option><option value="7">7 Tage</option></select></label>`,
      tun: (raus, d) => { MARKT.biete(t, u, weg, rein, raus, d.querySelector('textarea').value, +d.querySelector('select').value, g); gegen = null; V.ga = []; V.gb = []; if (t !== ich()) HB.team = t; else HB.team = ''; melde(`Angebot an ${u} gesendet.`); }});
  }
  const KLICK = {
    an: x => dialog({t: T(x.b), weg: x.gb, rein: x.ga, titel: `Trade mit ${T(x.a)} annehmen`, ja: 'Annehmen', info: MARKT.gespielt([...x.ga, ...x.gb]) ? 'Mindestens ein Spieler hat diese Week schon gespielt. Der Trade wird deshalb erst nach der Week vollzogen.' : '', tun: raus => { const y = MARKT.nimmAn(x.id, raus); melde(y.st === 'fertig' ? 'Trade vollzogen. Die Kader sind schon umgestellt.' : y.st === 'ungueltig' ? y.grund : `Zugesagt. ${wartet(y)}.`, y.st === 'ungueltig'); }}),
    gegen: x => { gegen = {id: x.id, von: T(x.b), an: T(x.a)}; Object.assign(V, {a: T(x.b), b: T(x.a), ga: x.gb.map(MARKT.zuTeam), gb: x.ga.map(MARKT.zuTeam)}); location.hash = url('trade'); },
    nein: x => { MARKT.lehneAb(x.id); melde('Angebot abgelehnt.'); }, weg: x => { MARKT.ziehZurueck(x.id); melde('Angebot zurückgezogen.'); }, veto: x => { MARKT.veto(x.id, fuer()); melde(x.veto.includes(MARKT.nr(fuer())) ? 'Einspruch zurückgenommen.' : 'Einspruch eingelegt.'); },
    frei: x => { const y = MARKT.gibFrei(x.id, true); melde(y.st === 'fertig' ? 'Freigegeben und vollzogen.' : y.st === 'ungueltig' ? y.grund : `Freigegeben. ${wartet(y)}.`, y.st === 'ungueltig'); }, stop: x => { MARKT.gibFrei(x.id, false); melde('Trade gestoppt.'); }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-an]'); if (!b) return; const [k, id] = b.dataset.an.split('|'); if (k === 'senden') return senden();
    try { if (k === 'fenster') { FAN.aendere(y => { y.trade = {...y.trade, fenster: id}; }, id === 'offen' ? 'Tradefenster geöffnet' : 'Tradefenster wieder nach Kalender'); melde(id === 'offen' ? 'Trades sind jetzt geöffnet.' : 'Das Tradefenster folgt wieder dem Kalender.'); MARKT.takt(); } else { const x = MARKT.trades().find(y => y.id === +id); if (!x) throw Error('Dieses Angebot gibt es nicht mehr.'); KLICK[k](x); if (k === 'an' || k === 'gegen') return; } } catch (x) { melde(x.message, true); } neu();
  });
  document.addEventListener('change', e => { if (e.target.matches?.('[data-ant]')) { HB.team = e.target.value; zeige(true); } });
  // Zahl der offenen Angebote am Teamlogo oben rechts
  return {seite, start, knopf, vergiss: () => { gegen = null; }};
};
