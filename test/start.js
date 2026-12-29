'use strict';
// Kurzer Auftakt beim Oeffnen der Seite: Das BNFL-Logo dreht sich raeumlich ein, dahinter wandern alle Teamlogos klein und Ton in Ton vorbei. Einmal je Sitzung
// (sessionStorage), also nicht beim Aktualisieren, nicht bei der Rueckkehr aus dem Hintergrund und nicht, wenn sich die Seite selbst neu laedt.
// Antippen ueberspringt ihn. Die Seite laedt darunter weiter. Das Muster (img/liga3d/muster.webp) enthaelt die 16 Teams nahtlos kachelbar.
(() => {
  const KEY = 'bnfl-auftakt'; try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch { return; }
  if (document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const d = document.createElement('div'), img = new Image(); let aus = false, uhr = 0;
  d.id = 'auftakt'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<div class="am"><i></i></div><div class="ag"></div><div class="al"><div class="ad">${Array.from({length: 7}, (_, i) => `<u style="--z:${-2 * (7 - i)}px"></u>`).join('')}<b></b></div></div>`;
  img.alt = ''; img.src = 'img/liga3d/BNFL-gross.webp'; d.querySelector('b').before(img); document.documentElement.append(d);
  const weg = () => { if (aus) return; aus = true; clearTimeout(uhr); d.classList.add('weg'); setTimeout(() => d.remove(), 520); };
  const los = () => { if (aus || d.className) return; d.className = 'los'; clearTimeout(uhr); uhr = setTimeout(weg, 2450); };
  uhr = setTimeout(weg, 2500); img.decode().then(los, weg); d.addEventListener('click', weg); document.addEventListener('visibilitychange', () => { if (document.hidden) d.remove(); });
})();
