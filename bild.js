'use strict';
// Bilder ruhig und schnell laden: Was einmal geladen ist, bleibt beim Neuzeichnen der Seite stehen. Bricht ein Bild ab, wird es
// bis zu dreimal neu geholt, bevor der Ersatz greift. Spielerfotos kommen schon, bevor man bei ihnen ankommt.
window.BILD = (() => {
  const da = new Set(), fehlt = new Set(), offen = new Map(), PAUSE = [700, 2500, 7000], voll = u => new URL(u, document.baseURI).href;
  const wieder = i => { const s = i.getAttribute('src'); i.loading = 'eager'; i.removeAttribute('src'); i.src = s; };
  addEventListener('load', e => { const i = e.target; if (i?.tagName !== 'IMG') return; da.add(i.src); offen.delete(i); }, true);
  // Laeuft vor dem onerror am Bild selbst: solange noch Versuche offen sind, erfaehrt das Bild nichts vom Fehler
  addEventListener('error', e => {
    const i = e.target; if (i?.tagName !== 'IMG' || !i.src || fehlt.has(i.src)) return;
    const n = offen.get(i) || 0; if (n >= PAUSE.length) { offen.delete(i); if (navigator.onLine) fehlt.add(i.src); return; }
    if (n && /\/img\/.*\.webp$/.test(i.src)) { e.stopImmediatePropagation(); i.src = i.src.replace(/webp$/, "png"); return; }  // Reserve: dasselbe Bild als PNG
    e.stopImmediatePropagation(); offen.set(i, n + 1); setTimeout(() => { if (i.isConnected) wieder(i); else offen.delete(i); }, PAUSE[n]);
  }, true);
  addEventListener('online', () => { fehlt.clear(); offen.forEach((n, i) => { if (i.isConnected) { offen.set(i, 0); wieder(i); } }); });
  // Spielerfotos rund zwei Bildschirme im Voraus laden
  const vor = 'IntersectionObserver' in window ? new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.firstElementChild?.setAttribute('loading', 'eager'); vor.unobserve(x.target); } }), {rootMargin: '1800px 600px'}) : null;
  const voraus = el => vor && el.querySelectorAll('.bf>img[loading=lazy]').forEach(i => vor.observe(i.parentNode));
  // Ersetzt den Inhalt und nimmt schon geladene Bilder samt ihren Bilddaten in die neue Fassung mit
  function setze(el, html) {
    const alt = new Map(), v = document.createElement('template'); v.innerHTML = html;
    el.querySelectorAll('img').forEach(i => { if (i.complete && i.naturalWidth) alt.has(i.src) ? alt.get(i.src).push(i) : alt.set(i.src, [i]); });
    v.content.querySelectorAll('img[src]').forEach(n => { const i = alt.get(voll(n.getAttribute('src')))?.pop(); if (!i) return;
      for (const a of [...i.attributes]) if (a.name !== 'src' && !n.hasAttribute(a.name)) i.removeAttribute(a.name);
      for (const a of n.attributes) if (a.name !== 'src' && i.getAttribute(a.name) !== a.value) i.setAttribute(a.name, a.value);
      n.replaceWith(i); i.closest('.bf')?.classList.add('bko'); });
    vor?.disconnect(); el.replaceChildren(v.content); voraus(el);
  }
  // Fenster und Banner zeichnen sich selbst: neue Fotos dort ebenfalls vormerken
  let t = 0; new MutationObserver(l => { if (!t && l.some(x => x.addedNodes.length)) t = setTimeout(() => { t = 0; voraus(document); }, 60); }).observe(document.documentElement, {childList: true, subtree: true});
  return {da: u => da.has(voll(u)), setze};
})();
