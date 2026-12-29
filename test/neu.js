'use strict';
// Merkt beim Oeffnen und beim Zurueckkehren, dass es eine neuere Version der Website gibt, und laedt sie dann einmal neu.
// Die Version steht hinter ?v= in index.html (Datum plus Buchstabe). Ohne Version passiert nichts
(() => {
  const v = new URL(document.currentScript.src).searchParams.get('v'); if (!v) return;
  const seite = location.pathname + location.search; let zuletzt = 0;
  // Nie neu laden, solange jemand etwas ausfuellt, ein Fenster offen ist oder ein Trade zusammengestellt wird
  const belegt = () => document.querySelector('dialog[open], main form') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || window.TC?.V?.ga?.length || window.TC?.V?.gb?.length;
  async function pruefe(start) {
    if (Date.now() - zuletzt < 6e4) return; zuletzt = Date.now();
    try {
      // cache: reload erneuert zugleich die gespeicherte Seite, damit das Neuladen sicher die neue zeigt
      const r = await fetch(seite, {cache: 'reload'}); if (!r.ok) return;
      const n = (await r.text()).match(/neu\.js\?v=(\w+)/)?.[1];
      if (!n || n <= v || sessionStorage.getItem('bnfl-neu') === n || !start && belegt() || start && document.querySelector('main form')) return;
      sessionStorage.setItem('bnfl-neu', n); location.reload();
    } catch (e) { /* offline oder gesperrter Speicher: Seite bleibt, wie sie ist */ }
  }
  pruefe(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefe(false); });
  addEventListener('pageshow', e => { if (e.persisted) pruefe(false); });
})();
// Knopf im Balken oben: holt Seite und Daten frisch vom Server und laedt neu. Wichtig fuer die App auf dem Handy, die keine Adresszeile hat
(() => {
  const k = document.getElementById('neuladen'); if (!k) return;
  k.addEventListener('click', async () => {
    if (k.disabled) return; k.disabled = true; k.classList.add('dreht');
    const uhr = new AbortController(), t = setTimeout(() => uhr.abort(), 8000), los = Date.now();
    try {
      const r = await Promise.all([location.pathname + location.search, '../daten.js', '../sleeper.js', '../awards.js'].map(u => fetch(u, {cache: 'reload', signal: uhr.signal}).then(async x => { await x.arrayBuffer(); return x.ok; })));
      if (!r[0]) throw 0;
      await new Promise(f => setTimeout(f, Math.max(0, 450 - Date.now() + los))); location.reload();
    } catch (e) {
      k.disabled = false; k.classList.remove('dreht'); k.classList.add('fehlt'); const m = document.getElementById('neuinfo'); m.textContent = 'Keine Verbindung. Versuche es gleich noch einmal.';
      setTimeout(() => { k.classList.remove('fehlt'); m.textContent = ''; }, 4000);
    } finally { clearTimeout(t); }
  });
})();
// Seite ganz oben nach unten ziehen: laedt neu wie der Knopf. Das Logo kommt unter dem Kopf hervor, der Ring zeigt, ab wann Loslassen reicht
(() => {
  const k = document.getElementById('neuladen'); if (!k) return; const AB = 62;
  let b = null, x0 = 0, y0 = 0, an = false, zieht = false, weg = 0;
  // Nicht, solange etwas Ungespeichertes auf der Seite steht: getippter Text oder ein Trade, der gerade zusammengestellt wird
  const offen = () => window.TC?.V?.ga?.length || window.TC?.V?.gb?.length || [...document.querySelectorAll('main input:not([type=search]),main textarea')].some(f => /^(checkbox|radio)$/.test(f.type) ? f.checked !== f.defaultChecked : f.value !== f.defaultValue);
  const rollt = n => { for (; n && n !== document.body && n !== document.documentElement; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; return false; };
  const setz = (w, ms) => { weg = w; b.style.transition = ms ? `translate ${ms}ms cubic-bezier(.2,.8,.3,1),opacity ${ms}ms` : 'none'; b.style.translate = `-50% ${w}px`; b.style.opacity = Math.min(1, w / 30); b.style.setProperty('--p', Math.min(1, w / AB)); };
  const bau = () => { if (!b) { b = document.createElement('div'); b.id = 'zieh'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<img src="img/liga/BNFL.webp" alt="">'; document.body.append(b); } b.className = ''; b.style.top = document.querySelector('body>header').getBoundingClientRect().bottom - 52 + 'px'; };
  const fort = () => { b?.classList.remove('los'); if (b) setz(0, 240); };
  document.addEventListener('touchstart', e => {
    const z = e.target; an = zieht = false; if (e.touches.length > 1 || scrollY > 0 || k.disabled || document.querySelector('dialog[open]') || document.fullscreenElement || !z.closest || z.closest('#leiste,#laufband,#auftakt,input,textarea,select,.menue') || rollt(z) || offen()) return;
    an = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, {passive: true});
  document.addEventListener('touchmove', e => {
    if (!an) return; const t = e.touches[0], y = t.clientY - y0, x = Math.abs(t.clientX - x0);
    if (e.touches.length > 1) { an = false; if (zieht) fort(); return; }
    // Die erste Bewegung entscheidet: nur senkrecht nach unten zaehlt, sonst wird normal gescrollt oder seitlich gewischt
    if (!zieht) { if (!y && !x) return; if (y <= x || scrollY > 0 || !e.cancelable) { an = false; return; } zieht = true; bau(); }
    if (e.cancelable) e.preventDefault(); const vor = weg >= AB; setz(110 * (1 - Math.exp(-Math.max(0, y) / 130))); if (weg >= AB !== vor) { b.classList.toggle('voll', !vor); if (!vor) navigator.vibrate?.(10); }
  }, {passive: false});
  const los = e => {
    if (!an) return; an = false; if (!zieht) return; zieht = false; if (e.type !== 'touchend' || weg < AB) return fort();
    b.classList.add('los'); setz(AB, 200); k.click();
  };
  document.addEventListener('touchend', los); document.addEventListener('touchcancel', los);
  // Keine Verbindung: Der Knopf meldet es, das Logo geht wieder weg
  new MutationObserver(() => { if (k.classList.contains('fehlt') && b?.classList.contains('los')) fort(); }).observe(k, {attributes: true, attributeFilter: ['class']});
})();
