'use strict';
// Schriftpakete: 1 = Designer, alles in Grossbuchstaben. 2 = wie in Sleeper (Poppins und Inter) mit normaler Gross- und Kleinschreibung.
// 3 = Mischung: Teamnamen, Banner und Ueberschriften wie 1, alles andere wie 2.
// Die Wahl gilt je Geraet und steht als data-schrift am html-Element, die Regeln dazu stehen in schrift.css. Umschalten: #schrift
window.SCHRIFT = (() => {
  const FACH = 'bnfl-schriftwahl', PAKETE = [['3', 'Schrift 3', 'Mischung: Teamnamen, Banner und Überschriften in der alten Schrift, alles andere in der neuen'], ['2', 'Schrift 2', 'Wie in Sleeper: Poppins und Inter, normale Groß- und Kleinschreibung'], ['1', 'Schrift 1', 'Die bisherige Schrift, alles in Großbuchstaben']];
  let an = '3', N = new Set(); try { const x = localStorage.getItem(FACH); if (PAKETE.some(p => p[0] === x)) an = x; } catch {}
  // Teamnamen stehen an sehr vielen Stellen. Jedes Element, in dem ein Teamname allein steht (auch neben Logo oder Bilanz), bekommt die Klasse tnA
  const pruefe = e => { for (let n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.data.length > 2 && N.has(n.data.trim())) return e.classList.add('tnA'); }, suche = w => { if (w.nodeType !== 1) return; pruefe(w); for (const e of w.getElementsByTagName('*')) pruefe(e); };
  const wache = new MutationObserver(l => { for (const x of l) { if (x.target.nodeType === 1) pruefe(x.target); for (const n of x.addedNodes) suche(n); } });
  const setze = n => { an = n; document.documentElement.dataset.schrift = n; wache.disconnect(); if (n === '3' && N.size) { suche(document.body); wache.observe(document.body, {childList: true, subtree: true}); } }; setze(an);
  const seite = () => `<section class="band b"><h1>Schrift</h1><p>Wähle die Schrift für dieses Gerät. Alle anderen sehen weiter ihre eigene Wahl.</p></section>
    <section class="band"><div class="swl" role="radiogroup" aria-label="Schriftpaket">${PAKETE.map(([n, t, u]) => `<button type="button" role="radio" aria-checked="${n === an}" data-schriftwahl="${n}"><b>${t}</b><small>${u}</small><span data-probe="${n}"><strong><u>CHEESIES</u></strong><em>Christian Watson, 54 Yd Touchdown, 142,38</em></span></button>`).join('')}</div></section>`;
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-schriftwahl]'); if (!b) return; setze(b.dataset.schriftwahl); try { localStorage.setItem(FACH, an); } catch {} document.querySelectorAll('[data-schriftwahl]').forEach(x => x.setAttribute('aria-checked', x === b)); dispatchEvent(new Event('resize')); });
  return {seite, namen: l => { N = new Set(l.filter(Boolean)); setze(an); }, get an() { return an; }};
})();
