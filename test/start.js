'use strict';
// Kurzer Auftakt beim Oeffnen der Seite: nur das BNFL-Logo. Einmal je Sitzung (sessionStorage), also nicht beim Aktualisieren, nicht bei der Rueckkehr
// aus dem Hintergrund und nicht, wenn sich die Seite selbst neu laedt. Antippen ueberspringt ihn. Die Seite laedt darunter weiter.
(() => {
  const KEY = 'bnfl-auftakt'; try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch { return; }
  if (document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const d = document.createElement('div'), img = new Image(); let aus = false, uhr = 0;
  d.id = 'auftakt'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<i></i><span><b></b></span>'; img.alt = ''; img.src = 'img/liga/BNFL.webp'; d.children[1].prepend(img); document.documentElement.append(d);
  const weg = () => { if (aus) return; aus = true; clearTimeout(uhr); d.classList.add('weg'); setTimeout(() => d.remove(), 460); };
  const los = () => { if (aus || d.className) return; d.className = 'los'; clearTimeout(uhr); uhr = setTimeout(weg, 1500); };
  uhr = setTimeout(weg, 2500); img.decode().then(los, weg); d.addEventListener('click', weg); document.addEventListener('visibilitychange', () => { if (document.hidden) d.remove(); });
})();
