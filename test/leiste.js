'use strict';
// Hauptmenue auf allen Geraeten: feste Leiste am unteren Rand, mit dem Daumen erreichbar. Ein Tipp fuehrt direkt auf die Seite, die Unterseiten stehen dort oben als Reiter.
// Sie spiegelt nur das Menue im Kopf (Text, aktive Seite, Live-Punkt, Mitteilungszahlen).
(() => {
  const kopf = document.querySelector('body>header'), i = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const BILD = {
    '#match': i('<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M12 5v14M6.5 10v4M17.5 10v4"/>'),
    '#aufstellung': i('<rect x="4.5" y="4" width="15" height="17" rx="3"/><path d="M9 4V2.8h6V4M8.5 10h7M8.5 14h7M8.5 17.5h4"/>'),
    '#waiver': i('<path d="M4 8.5h15M15.5 5l3.5 3.5L15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19"/>'),
    '#nfl': i('<path d="M3.5 20.5C2.5 11 11 2.5 20.5 3.5 21.5 13 13 21.5 3.5 20.5Z"/><path d="m9 15 6-6M10 11.5l2.5 2.5M12.5 9l2.5 2.5"/>'),
    '#teams': i('<path d="M7.5 3.5h9V9a4.5 4.5 0 0 1-9 0ZM7.5 5H4c0 3 1 5 3.8 5.3M16.5 5H20c0 3-1 5-3.8 5.3M12 13.5V17M8.5 20.5h7M9.5 20.5c0-2 1-3.5 2.5-3.5s2.5 1.5 2.5 3.5"/>')};
  const FOLGE = ['#nfl', '#match', '#aufstellung', '#waiver', '#teams'], rang = a => (FOLGE.indexOf(a.hash) + 9) % 9;  // Reihenfolge der Symbole
  const bar = document.createElement('nav'); bar.id = 'leiste'; bar.setAttribute('aria-label', 'Hauptmenü'); document.body.append(bar); let stand = '', bald = 0;
  function male() {
    bald = 0; const direkt = kopf.querySelector('.schnell a[aria-current]'), l = [...kopf.querySelectorAll('.schnell a'), ...kopf.querySelectorAll('nav a')].sort((a, b) => rang(a) - rang(b)).map(a => {
      const zahlen = a.querySelector('.mps')?.outerHTML || '', k = a.cloneNode(true); k.querySelectorAll('.mps').forEach(e => e.remove());
      return `<a href="${a.getAttribute('href')}" class="${a.classList.contains('live') ? 'live' : ''}" ${a.hasAttribute('aria-current') && (!direkt || a === direkt) ? 'aria-current="page"' : ''} ${a.hash === '#match' ? 'aria-haspopup="dialog" title="Lang drücken: Saison wechseln"' : ''}>${BILD[a.hash] || ''}<span>${k.textContent.trim()}</span>${zahlen}</a>`; }).join('');
    if (l !== stand) { stand = l; bar.innerHTML = l; }
  }
  new MutationObserver(() => { bald ||= requestAnimationFrame(male); }).observe(kopf, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-current', 'class', 'href']}); male();
  // Noch einmal auf den aktiven Punkt getippt: nach oben, wie in jeder App
  bar.addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) scrollTo({top: 0, behavior: 'smooth'}); });
  // Home-Button oben: auf der Startseite markiert, dort fuehrt ein Tipp nach oben
  const home = kopf.querySelector('#home'), da = () => /^#?(start)?$/.test(location.hash), marke = () => da() ? home.setAttribute('aria-current', 'page') : home.removeAttribute('aria-current');
  if (home) { marke(); addEventListener('hashchange', marke); home.addEventListener('click', () => { if (da()) scrollTo({top: 0, behavior: 'smooth'}); }); }
  // Reiter in einer Zeile: der aktive rutscht in die Mitte
  const haupt = document.getElementById('inhalt'), mitte = () => haupt.querySelectorAll('.unter,.tcn,.wahl,.sgn,.tkteams').forEach(n => { const a = n.querySelector('[aria-current],[aria-pressed=true]'); if (a && n.scrollWidth > n.clientWidth + 2 && n._m !== (a.getAttribute('href') || a.textContent)) { n._m = a.getAttribute('href') || a.textContent; n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; } });
  let m = 0; new MutationObserver(() => { m ||= requestAnimationFrame(() => { m = 0; mitte(); }); }).observe(haupt, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed']});
})();
// Fenster von unten (Spielerseite, Punkte, Auswahl) mit einem Wisch nach unten schliessen. Ist der Inhalt darin gescrollt, scrollt der Finger erst nach oben
(() => {
  let d = null, y0 = 0, x0 = 0, dy = 0, zieht = false, l = [];
  const setz = (y, z) => { d.style.transition = z ? `translate ${z}ms cubic-bezier(.2,.8,.3,1)` : 'none'; d.style.translate = y ? `0 ${y}px` : ''; d.style.setProperty('--weg', Math.max(0, 1 - y / 700)); };
  document.addEventListener('touchstart', e => {
    d = null; zieht = false; dy = 0; const w = e.target.closest?.('dialog.sk,dialog.pkd'); if (!w || !w.open || e.touches.length > 1 || e.target.closest('input,textarea,select')) return;
    for (let n = e.target; n && n !== w.parentNode; n = n.parentElement) if (n.scrollTop > 0) return; d = w; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; l = [[e.timeStamp, y0]];
  }, {passive: true});
  document.addEventListener('touchmove', e => {
    if (!d) return; const t = e.touches[0], y = t.clientY - y0, x = Math.abs(t.clientX - x0); if (e.touches.length > 1) { if (zieht) setz(0, 200); d = null; return; }
    if (!zieht) { if (Math.abs(y) < 8 && x < 8) return; if (y < 0 || x > y) { d = null; return; } zieht = true; y0 += 8; }
    if (e.cancelable) e.preventDefault(); dy = Math.max(0, t.clientY - y0); l.push([e.timeStamp, t.clientY]); while (l.length > 2 && l[0][0] < e.timeStamp - 100) l.shift(); setz(dy);
  }, {passive: false});
  const los = e => {
    if (!d || !zieht) { d = null; return; } const [a, b] = [l[0], l[l.length - 1]], v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]), w = d; if (e.type === 'touchend' && (dy > 120 || dy > 30 && v > .5)) { setz(innerHeight, 220); setTimeout(() => { if (w.open) w.close(); w.style.translate = w.style.transition = ''; }, 210); } else setz(0, 220); d = null; zieht = false;
  };
  document.addEventListener('touchend', los); document.addEventListener('touchcancel', los);
})();
// Auswahlrahmen: erst nach der Tab-Taste zeigen, beim naechsten Tippen oder Klicken wieder weg
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('tasten'); }, true);
for (const a of ['pointerdown', 'touchstart']) addEventListener(a, () => document.documentElement.classList.remove('tasten'), {capture: true, passive: true});
// iPad und iPhone: Nach dem Schliessen der Tastatur meldet das System den sichtbaren Bereich oft weiter verschoben, dann haengen Menue, LED-Anzeige und Kopf zu hoch.
// Solange getippt wird, treten Menue und LED-Anzeige zurueck. Danach wird der Versatz mit einem kleinen Ruck zurueckgesetzt; bleibt er, ruecken die festen Leisten um genau diesen Wert nach.
(() => {
  const v = window.visualViewport, w = document.documentElement; if (!v) return; let z = [], war = false, offen = false, voll = 0, breit = 0;
  const feld = e => !!e?.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea,[contenteditable=true]');
  const hoch = () => v.height * v.scale, versatz = () => Math.abs(v.scale - 1) < .02 ? Math.round(Math.max(v.offsetTop, v.pageTop - scrollY)) : 0;
  // Volle Hoehe merken. Ohne markiertes Feld ist nie eine Tastatur offen, auch wenn das System noch eine zu kleine Hoehe meldet
  const setz = () => {
    const f = feld(document.activeElement); if (breit !== innerWidth || !f) { breit = innerWidth; voll = Math.max(innerHeight, hoch()); } else voll = Math.max(voll, innerHeight, hoch());
    const auf = f && hoch() < voll - 120; w.classList.toggle('tastatur', auf); if (auf) war = true;
    // Tastatur ueber ihre eigene Taste geschlossen: Das Feld bleibt sonst markiert und das System haelt den Versatz fest
    if (offen && !auf) { offen = false; if (f) document.activeElement.blur(); heile(); } offen = auf;
    const o = auf ? 0 : versatz(); w.classList.toggle('versetzt', o > 1); if (o > 1) w.style.setProperty('--vv', o + 'px'); else w.style.removeProperty('--vv');
  };
  const ruck = () => {
    setz(); if (offen || versatz() <= 1 && hoch() >= innerHeight - 1) return; const x = scrollX, y = scrollY, b = document.body.style, m = b.minHeight; b.minHeight = innerHeight + 4 + 'px';
    scrollTo({left: x, top: y > 0 ? y - 1 : 1, behavior: 'instant'}); setTimeout(() => { if (Math.abs(scrollY - y) <= 2) scrollTo({left: x, top: y, behavior: 'instant'}); b.minHeight = m; setz(); }, 30);
  };
  const heile = () => { z.forEach(clearTimeout); z = [60, 350, 900, 1800].map(t => setTimeout(ruck, t)); };
  document.addEventListener('focusin', e => { if (feld(e.target)) { war = true; setz(); } });
  document.addEventListener('focusout', e => { if (feld(e.target)) heile(); });
  document.addEventListener('close', () => { if (war || versatz() > 1) { war = false; heile(); } }, true);
  addEventListener('hashchange', () => { if (feld(document.activeElement)) document.activeElement.blur(); if (war || versatz() > 1) { war = false; heile(); } });
  addEventListener('orientationchange', heile); addEventListener('pageshow', heile); document.addEventListener('visibilitychange', () => { if (!document.hidden) heile(); });
  v.addEventListener('resize', setz); v.addEventListener('scroll', setz); addEventListener('resize', setz); addEventListener('scroll', setz, {passive: true});
  // Nicht jede Verschiebung wird gemeldet, deshalb auf Touch-Geraeten zusaetzlich regelmaessig nachsehen
  if (matchMedia('(any-pointer:coarse)').matches) setInterval(() => { if (!document.hidden) setz(); }, 500); setz();
})();
