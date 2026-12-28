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
