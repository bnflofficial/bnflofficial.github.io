'use strict';
// Schriftpakete: 1 = Designer, alles in Grossbuchstaben. 2 = wie in Sleeper (Poppins und Inter) mit normaler Gross- und Kleinschreibung.
// 3 = Mischung: Teamnamen, Banner und Ueberschriften wie 1, alles andere wie 2.
// 4 = Designer mit selbst gezeichneten Kleinbuchstaben (klein-normal.ttf, klein-fett.ttf) und normaler Gross- und Kleinschreibung.
// Die Wahl gilt je Geraet und steht als data-schrift am html-Element, die Regeln dazu stehen in schrift.css. Umschalten: #schrift
// Mit data-fest am script-Element gilt dieses Paket fuer alle, ohne Auswahl (so in Version 1)
window.SCHRIFT = (() => {
  const fest = document.currentScript?.dataset.fest, FACH = 'bnfl-schriftpaket', PAKETE = [['4', 'Schrift 4', 'Die alte Schrift mit neuen Kleinbuchstaben, Teamnamen groß, alles andere normal geschrieben'], ['3', 'Schrift 3', 'Mischung: Teamnamen, Banner und Überschriften in der alten Schrift, alles andere in der neuen'], ['2', 'Schrift 2', 'Wie in Sleeper: Poppins und Inter, normale Groß- und Kleinschreibung'], ['1', 'Schrift 1', 'Die bisherige Schrift, alles in Großbuchstaben']];
  let an = '4', N = new Set(), R = null; if (fest) an = fest; else try { const x = localStorage.getItem(FACH); if (PAKETE.some(p => p[0] === x)) an = x; } catch {}
  // Teamnamen stehen an sehr vielen Stellen. Jedes Element, in dem ein Teamname allein steht (auch neben Logo oder Bilanz), bekommt die Klasse tnA
  const pruefe = e => { for (let n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.data.length > 2 && N.has(n.data.trim())) return e.classList.add('tnA'); }, suche = w => { if (w.nodeType !== 1) return; pruefe(w); for (const e of w.getElementsByTagName('*')) pruefe(e); };
  const wache = new MutationObserver(l => { for (const x of l) { if (an === '4') { if (x.type === 'characterData') klein(x.target); else for (const n of x.addedNodes) alle(n); continue; } if (x.target.nodeType === 1) pruefe(x.target); for (const n of x.addedNodes) suche(n); } });
  // Schrift 4: BNFL-Teamnamen bleiben immer gross (Vorgabe). Nur Divisionen und NFL-Teams, die in den Daten gross stehen, werden normal geschrieben
  const NORMAL = 'NORTH SOUTH WEST EAST CARDINALS FALCONS RAVENS BILLS PANTHERS BEARS BENGALS BROWNS COWBOYS BRONCOS LIONS PACKERS TEXANS COLTS JAGUARS CHIEFS RAIDERS CHARGERS RAMS DOLPHINS VIKINGS PATRIOTS SAINTS GIANTS JETS EAGLES STEELERS SEAHAWKS BUCCANEERS TITANS COMMANDERS THROWBACK'.split(' ');
  const schoen = t => t.replace(R, x => x[0] + x.slice(1).toLowerCase());
  const klein = n => { const p = n.parentElement; if (!R || !p || p.closest('script,style,textarea,#laufband')) return; const t = schoen(n.data); if (t !== n.data) { if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.value); n._roh = n.data; n._neu = t; n.data = t; } };
  const texte = (w, f) => { if (w.nodeType === 3) return f(w); if (w.nodeType !== 1) return; const l = document.createTreeWalker(w, 4); let n; while (n = l.nextNode()) f(n); }, alle = w => texte(w, klein);
  const zurueck = () => texte(document.body, n => { if (n._roh && n.data === n._neu) n.data = n._roh; });
  const setze = n => { wache.disconnect(); if (an === '4' && n !== '4' && R) zurueck(); an = n; document.documentElement.dataset.schrift = n; if (!N.size) return; if (n === '3') suche(document.body); if (n === '4') alle(document.body); if (n > '2') wache.observe(document.body, {childList: true, subtree: true, characterData: n === '4'}); }; setze(an);
  const seite = () => `<section class="band b"><h1>Schrift</h1><p>Wähle die Schrift für dieses Gerät. Alle anderen sehen weiter ihre eigene Wahl.</p></section>
    <section class="band"><div class="swl" role="radiogroup" aria-label="Schriftpaket">${PAKETE.map(([n, t, u]) => `<button type="button" role="radio" aria-checked="${n === an}" data-schriftwahl="${n}"><b>${t}</b><small>${u}</small><span data-probe="${n}"><strong><u>CHEESIES</u></strong><em>Christian Watson, 54 Yd Touchdown, 142,38</em></span></button>`).join('')}</div></section>`;
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-schriftwahl]'); if (!b) return; setze(b.dataset.schriftwahl); try { localStorage.setItem(FACH, an); } catch {} document.querySelectorAll('[data-schriftwahl]').forEach(x => x.setAttribute('aria-checked', x === b)); dispatchEvent(new Event('resize')); });
  return {fest, seite, namen: l => { N = new Set(l.filter(Boolean)); R = new RegExp('\\b(?:' + NORMAL.filter((x, i) => i < 4 || !N.has(x)).sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g'); setze(an); }, get an() { return an; }};
})();
