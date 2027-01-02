'use strict';
// v2: Bereich "Mein Team" ganz oben auf der Startseite. Zeigt dem Coach Match, Aufstellung, Waiver und Trades auf einen Blick
// und offene Angebote gleich mit Knoepfen, ohne Umweg ueber eine andere Seite.
window.MEIN = ({X, TC, G, O, jetzt, woche, esc, url, logo, farbe, nameIn, liveB, mkey, zeigeLive}) => {
  const da = () => document.getElementById('meins'); let stand = '', holt = false;
  const feld = (h, klein, gross, stufe = '', extra = '') => `<a href="${h}" class="${stufe}" ${extra}><small>${klein}</small><b>${gross}</b></a>`;
  function match(t) {
    const g = [...O, ...G].find(g => g.s === jetzt && g.w === woche && (g.a === t || g.b === t)), y = window.TESTW?.spiel(t, woche);
    const f = (g, h, n) => { if (!g) return ''; const o = g.a === t ? g.b : g.a; return feld(h, `${window.BL.logo(g)}${n} gegen`, `${esc(nameIn(o, jetzt))}<i class="mev">${liveB(g, t)}<span>:</span>${liveB(g, o)}</i>`, 'mm'); };
    return f(g, '#match', `Week ${woche}`) + f(y, '#testwoche', 'Testwoche');
  }
  function aufstellung(t) {
    const k = window.AUFCHECK?.kurz(t); if (!k) return feld('#aufstellung', 'Aufstellung', '…'); if (k.aus) return '';
    const spielt = [...O, ...G].some(g => g.s === jetzt && g.w === k.w && (g.a === t || g.b === t)) || window.TESTW?.spiel(t, k.w), x = !spielt ? ['Kein Match', ''] : k.rot ? [`${k.rot} ${k.rot === 1 ? 'Problem' : 'Probleme'}`, 'rot'] : k.gelb ? [`${k.gelb} fraglich`, 'gelb'] : k.offen ? ['Alles bereit', 'gut'] : ['Alles gespielt', ''];
    return feld(url('aufstellung', k.w), `Aufstellung Week ${k.w}`, x[0], x[1]);
  }
  function waiver(t) {
    if (!MARKT.d || !MARKT.planDa() || !MARKT.offen()) return ''; const n = MARKT.antraege(t).length;
    return feld('#waiver', 'Waiver', n ? `${n} ${n === 1 ? 'Antrag' : 'Anträge'}` : MARKT.raus?.(t) ? 'Beendet' : `Platz ${MARKT.reihe().indexOf(MARKT.nr(t)) + 1}`, n ? 'gut' : '');
  }
  function trades(t) {
    if (!MARKT.d || !MARKT.planDa()) return ''; const n = MARKT.anMich(t), raus = MARKT.trades().filter(x => x.st === 'offen' && x.a === MARKT.nr(t)).length, f = MARKT.fenster();
    return feld(url('trade', ...(!FAN.nur && (n || raus || !f.offen) ? ['angebote'] : [])), 'Trades', n ? `${n} ${n === 1 ? 'Angebot' : 'Angebote'}` : raus ? `${raus} gesendet` : f.offen ? 'Offen' : 'Geschlossen', n ? 'blau' : '');
  }
  function keeper(t) {
    const C = window.Cloud, ph = X.phase?.(), j = ph && ph.j + (ph.p.k === 'zu'), kd = C?.termine?.[j]?.keeperday; if (!kd || C.uhr() >= kd) return ''; const ab = C.abgaben?.[j]?.[t];
    return feld('#coach', `Keeper ${j}`, ab ? 'Abgegeben' : 'Noch offen', ab ? 'gut' : 'gelb');
  }
  function html() {
    const C = window.Cloud, w = C?.wer, t = w?.team;
    if (!w) return C?.bereit ? '<section class="meinb gast" id="meins"><a href="#anmelden"><b>Coach-Login</b><small>' + (FAN.nur ? 'Match, Aufstellung und Keeper' : 'Angebote, Match und Aufstellung') + ' direkt hier</small></a></section>' : '<section id="meins" hidden></section>';
    if (MARKT.d && MARKT.trades().some(x => x.st === 'offen' || x.st === 'zugesagt') && !TC.M && !holt) { holt = true; TC.lade().then(neu, () => {}); }  // Werte fuer die Fairness-Anzeige
    const an = MARKT.d && MARKT.planDa() ? TC.angebote.start(t) : ''; if (!t && !an) return '<section id="meins" hidden></section>';
    return `<section class="meinb" id="meins" aria-label="Mein Team" ${t ? `style="${farbe(t)}"` : ''}>${t ? `<div class="mek"><a class="men" href="${url('team', t)}"><b>${esc(t)}</b></a><nav class="met" aria-label="Mein Team auf einen Blick">${match(t)}${aufstellung(t)}${trades(t)}${waiver(t)}${keeper(t)}</nav></div>` : ''}${an}</section>`;
  }
  function neu() { const e = da(); if (!e) return; const h = html(); if (h === stand) return; stand = h; e.outerHTML = h; zeigeLive(); }
  addEventListener('bnfl-markt', neu); addEventListener('bnfl-aufstellung', neu); setInterval(() => { if (!document.hidden) neu(); }, 4000);
  return {html: () => stand = html(), neu};
};
