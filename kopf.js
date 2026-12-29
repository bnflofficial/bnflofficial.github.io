// Mitlaufende Leiste unter dem Menue: zeigt die Spaltennamen der Tabelle, sobald sie nach oben aus dem Bild gescrollt sind
(() => {
  const main = document.getElementById('inhalt'), kopf = document.querySelector('body > header');
  const leiste = document.createElement('div'); leiste.className = 'mitlauf'; leiste.setAttribute('aria-hidden', 'true'); leiste.hidden = true; kopf.after(leiste);
  let stand = '', plan = 0, tasten = [];
  const e = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const text = h => [...h.childNodes].map(n => n.nodeType === 1 && !n.offsetHeight ? '' : n.textContent.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
  function male() {
    plan = 0;
    const kr = kopf.getBoundingClientRect(), led = document.querySelector('#laufband.oben:not([hidden],.spitze)')?.getBoundingClientRect(), oben = (led || kr).bottom + (kopf.querySelector('.lichter')?.offsetHeight ? 13 : 0), lr = {l: kr.left, r: kr.right};
    const zellen = []; tasten = []; let hoch = 0; const start = oben;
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
    const da = zellen.length;
    const h = da ? `<div style="top:4px;height:${hoch}px">${zellen.map(x => x.h).join('')}</div>` : '';
    leiste.hidden = !da; if (!da) { stand = leiste.innerHTML = ''; return; }
    const mitte = Math.round(led ? led.height / 2 + oben - led.bottom : kr.height / 2 + oben - kr.bottom);  // haengt das LED-Band oben, beginnt die Leiste unter ihm
    leiste.style.cssText = `left:${kr.left}px;width:${kr.width}px;top:${oben - mitte}px;padding-top:${mitte}px;height:${hoch + 8}px`;
    if (h !== stand) { stand = h; leiste.innerHTML = `<div class="mlin">${h}</div>`; }
  }
  const los = () => { plan ||= requestAnimationFrame(male); };
  // Tippen auf einen Spaltennamen sortiert wie der echte Kopf, auf ein Team im Draft hebt es dessen Picks hervor
  leiste.addEventListener('click', ev => { const k = ev.target.closest('[data-k]'); if (k) { tasten[+k.dataset.k]?.click(); los(); } });
  // Breite Tabellen: Sobald sie zur Seite gewischt sind, bleibt die Teamspalte stehen
  document.addEventListener('scroll', ev => { const s = ev.target; if (s.classList?.contains('scroll')) s.classList.toggle('gew', s.scrollLeft > 0); los(); }, {capture: true, passive: true});
  addEventListener('resize', los); addEventListener('hashchange', los); new MutationObserver(los).observe(main, {childList: true, subtree: true}); new ResizeObserver(los).observe(kopf);
})();
