'use strict';
// Schriftpakete: 1 = Designer, alles in Grossbuchstaben. 2 = wie in Sleeper (Poppins und Inter) mit normaler Gross- und Kleinschreibung.
// Die Wahl gilt je Geraet und steht als data-schrift am html-Element, die Regeln dazu stehen in schrift.css. Umschalten: #schrift
window.SCHRIFT = (() => {
  const FACH = 'bnfl-schrift', PAKETE = [['2', 'Schrift 2', 'Wie in Sleeper: Poppins und Inter, normale Groß- und Kleinschreibung'], ['1', 'Schrift 1', 'Die bisherige Schrift, alles in Großbuchstaben']];
  let an = '2'; try { const x = localStorage.getItem(FACH); if (PAKETE.some(p => p[0] === x)) an = x; } catch {}
  const setze = n => { an = n; document.documentElement.dataset.schrift = n; }; setze(an);
  const seite = () => `<section class="band b"><h1>Schrift</h1><p>Wähle die Schrift für dieses Gerät. Alle anderen sehen weiter ihre eigene Wahl.</p></section>
    <section class="band"><div class="swl" role="radiogroup" aria-label="Schriftpaket">${PAKETE.map(([n, t, u]) => `<button type="button" role="radio" aria-checked="${n === an}" data-schriftwahl="${n}"><b>${t}</b><small>${u}</small><span data-probe="${n}"><strong>Christian Watson</strong><em>54 Yd Touchdown, 142,38 Punkte</em></span></button>`).join('')}</div></section>`;
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-schriftwahl]'); if (!b) return; setze(b.dataset.schriftwahl); try { localStorage.setItem(FACH, an); } catch {} document.querySelectorAll('[data-schriftwahl]').forEach(x => x.setAttribute('aria-checked', x === b)); dispatchEvent(new Event('resize')); });
  return {seite, get an() { return an; }};
})();
