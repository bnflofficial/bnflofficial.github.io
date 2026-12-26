// Mitlaufende Leiste unter dem Menue: zeigt die Ueberschrift des Bereichs und die Spaltennamen der Tabelle, sobald beides nach oben aus dem Bild gescrollt ist
(() => {
  const main = document.getElementById('inhalt'), kopf = document.querySelector('body > header');
  const HOCH = 32;  // Hoehe der Zeile mit der Ueberschrift
  const leiste = document.createElement('div'); leiste.className = 'mitlauf'; leiste.setAttribute('aria-hidden', 'true'); leiste.hidden = true; kopf.after(leiste);
  let stand = '', plan = 0, tasten = [];
  const e = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const text = h => [...h.childNodes].map(n => n.nodeType === 1 && !n.offsetHeight ? '' : n.textContent.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
  // Bereich einer Ueberschrift: der kleinste Block, der mehr enthaelt als sie selbst
  function bereich(h) {
    if (h.tagName === 'H1') return main.getBoundingClientRect();  // der Seitentitel gilt, bis ein eigener Bereich uebernimmt
    let p = h.parentElement; const r = h.getBoundingClientRect();
    while (p !== main && (p.matches('.kopf,.tkkopf') || p.getBoundingClientRect().bottom - r.bottom < 60)) p = p.parentElement;
    return p.getBoundingClientRect();
  }
  function male() {
    plan = 0;
    const kr = kopf.getBoundingClientRect(), oben = kr.bottom + (kopf.querySelector('.lichter')?.offsetHeight ? 13 : 0), lr = {l: kr.left, r: kr.right};
    let titel = [];
    for (const h of main.querySelectorAll('h1,h2,h3')) {
      const r = h.getBoundingClientRect(); if (!r.height || r.bottom > oben + 4) continue;
      const b = bereich(h); if (b.bottom < oben + HOCH + 60 || b.bottom - r.top < 240) continue;
      titel = titel.filter(t => t.r <= r.left + 2 || t.l >= b.right - 2); titel.push({l: r.left, r: Math.min(b.right, lr.r) - 8, t: text(h)});
    }
    const zellen = []; tasten = []; let hoch = 0; const start = oben + (titel.length ? HOCH : 0);
    const zelle = (el, x, z, inhalt, art, stil, fest) => { const l = Math.max(x.left, z.left), r = Math.min(x.right, z.right); if (r - l < 4) return; const k = el.querySelector('button') || (el.matches('button') ? el : null); if (k) tasten.push(k);
      zellen.push({fest, h: `<span class="${art}" ${k ? `data-k="${tasten.length - 1}"` : ''} style="left:${Math.round(l - lr.l)}px;width:${Math.round(r - l)}px;${stil}"><i style="left:${Math.round(x.left - l)}px;width:${Math.round(x.width)}px">${inhalt}</i></span>`}); };
    for (const t of main.querySelectorAll('.scroll > table, .tkliste > table')) {
      const tr = t.tHead?.rows[0]; if (!tr) continue; const r = tr.getBoundingClientRect(), b = t.getBoundingClientRect();
      if (!r.height || r.top > start || b.bottom < start + 80 || getComputedStyle(tr).display !== 'table-row') continue;  // Karten am Handy tragen die Namen in jeder Zelle
      const z = t.parentElement.getBoundingClientRect(), rutscht = t.parentElement.scrollLeft > 0; hoch = Math.max(hoch, 28);
      for (const th of tr.cells) { const c = getComputedStyle(th), fest = c.position === 'sticky' && rutscht;
        zelle(th, th.getBoundingClientRect(), z, e(th.innerText.replace(/\s+/g, ' ').trim()), 'ms0' + (fest ? ' fest' : '') + (th.hasAttribute('aria-sort') ? ' an' : ''), `text-align:${c.textAlign === 'start' ? 'left' : c.textAlign};--pl:${c.paddingLeft};--pr:${c.paddingRight}`, fest); }
    }
    for (const d of main.querySelectorAll('.dscroll')) {
      const ks = [...d.querySelectorAll('.dk')]; if (!ks.length) continue; const r = ks[0].getBoundingClientRect(), z = d.getBoundingClientRect();
      if (r.top > start - 8 || z.bottom < start + 110) continue; hoch = Math.max(hoch, 40);
      for (const k of ks) zelle(k, k.getBoundingClientRect(), z, `${k.querySelector('img')?.outerHTML || ''}<b>${e(text(k.querySelector('b')))}</b>`, 'mdk' + (k.getAttribute('aria-pressed') === 'true' ? ' an' : ''), `--tb:${k.style.getPropertyValue('--tb')}`);
    }
    zellen.sort((a, b) => !!a.fest - !!b.fest);
    const da = titel.length || zellen.length;
    const h = da ? titel.map(t => `<strong style="left:${Math.round(t.l - lr.l)}px;width:${Math.max(0, Math.round(t.r - t.l))}px">${e(t.t)}</strong>`).join('') + (zellen.length ? `<div style="top:${titel.length ? HOCH : 4}px;height:${hoch}px">${zellen.map(x => x.h).join('')}</div>` : '') : '';
    leiste.hidden = !da; if (!da) { stand = leiste.innerHTML = ''; return; }
    const mitte = Math.round(kr.height / 2 + oben - kr.bottom);
    leiste.style.cssText = `left:${kr.left}px;width:${kr.width}px;top:${oben - mitte}px;padding-top:${mitte}px;height:${(titel.length ? HOCH : 4) + hoch + (hoch ? 4 : 2)}px`;
    if (h !== stand) { stand = h; leiste.innerHTML = `<div class="mlin">${h}</div>`; }
  }
  const los = () => { plan ||= requestAnimationFrame(male); };
  // Tippen auf einen Spaltennamen sortiert wie der echte Kopf, auf ein Team im Draft hebt es dessen Picks hervor
  leiste.addEventListener('click', ev => { const k = ev.target.closest('[data-k]'); if (k) { tasten[+k.dataset.k]?.click(); los(); } });
  // Breite Tabellen: Sobald sie zur Seite gewischt sind, bleibt die Teamspalte stehen
  document.addEventListener('scroll', ev => { const s = ev.target; if (s.classList?.contains('scroll')) s.classList.toggle('gew', s.scrollLeft > 0); los(); }, {capture: true, passive: true});
  addEventListener('resize', los); addEventListener('hashchange', los); new MutationObserver(los).observe(main, {childList: true, subtree: true}); new ResizeObserver(los).observe(kopf);
})();
