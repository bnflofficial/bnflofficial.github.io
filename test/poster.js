'use strict';
// Poster direkt auf der Website hochladen, ansehen und loeschen. Nur fuer Commissioner, zu sehen sind sie fuer alle in der Ruhmeshalle.
// Das Bild wird schon auf dem Geraet verkleinert (dabei fallen auch Ort und Aufnahmedaten weg) und dann in der Datenbank abgelegt:
// inhalt/poster = Verzeichnis [{id, s: Saison, n: Titel, b: auch im Hauptbanner, z: Zeit}], inhalt/bild-ID = das Bild selbst
window.PO = (() => {
  const C = window.Cloud, KEY = 'bnfl-poster', LAGER = 'bnfl-poster', KANTE = 1600, MAX = 420000, FRISCH = 14 * 864e5, lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  let l = lies(), z = 0, S, esc, zeige, jetzt, bowl, wahl = null, bild = null, text = '', art = '';
  const url = {}, holt = {}, chef = () => C.wer?.rolle === 'admin' || C.wer?.team === 'CHEESIES' || !!window.FAN && !FAN.nur && !!C.wer && FAN.commish(), setze = x => { l = x; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} };
  const hier = () => /^#poster$/.test(location.hash), neu = () => { if (!document.querySelector('dialog[open]') && !wahl && (hier() || /^#ruhmeshalle/.test(location.hash) || /^(#start)?$/.test(location.hash))) zeige(true); };
  async function lade(alt = 3e5) { if (!C.bereit || !C.holeInhalt || Date.now() - z < alt) return; z = Date.now(); try { const x = await C.holeInhalt('poster') || [], war = JSON.stringify(l); if (Array.isArray(x) && JSON.stringify(x) !== war) { setze(x); neu(); } } catch { z = 0; } }
  // Bild holen: erst vom Geraet, sonst aus der Datenbank
  const hole = id => url[id] ? Promise.resolve(url[id]) : holt[id] ??= (async () => {
    const k = new URL(`poster-${id}.jpg`, document.baseURI).href; let c = null, b = null; try { c = await caches.open(LAGER); b = await (await c.match(k))?.blob(); } catch {}
    if (!b) { const d = await C.holeInhalt(`bild-${id}`); if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(d || '')) throw Error('Bild fehlt'); b = await (await fetch(d)).blob(); c?.put(k, new Response(b)).catch(() => {}); }
    return url[id] = URL.createObjectURL(b);
  })().finally(() => { delete holt[id]; });
  const LEER = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const kachel = x => `<button type="button" class="pok${url[x.id] ? '' : ' laedt'}" data-po="${esc(x.id)}" data-gross="${url[x.id] || ''}" aria-label="${esc(x.n)} vergrößern"><img src="${url[x.id] || LEER}" alt="${esc(x.n)}"></button>`;
  const von = s => l.filter(x => x.s === s).sort((a, b) => b.z - a.z);
  const fuelle = () => document.querySelectorAll('.pok.laedt:not([data-holt])').forEach(b => { b.dataset.holt = 1; hole(b.dataset.po).then(u => { b.querySelector('img').src = u; b.dataset.gross = u; b.classList.remove('laedt'); }, () => { b.hidden = true; }); });
  // Karten fuer den Hauptbanner: zwei Wochen lang, sobald das Bild da ist
  const karten = () => l.filter(x => x.b && Date.now() - x.z < FRISCH).sort((a, b) => b.z - a.z).slice(0, 3).filter(x => { if (!url[x.id]) { if (!holt[x.id]) hole(x.id).then(neu, () => {}); return false; } return true; }).map(x => ({art: 'pob', key: `poster|${x.id}`, name: 'Poster', aria: x.n, gross: url[x.id], stil: `--a:#22306e;--b:#22306e;${window.BL?.farben(jetzt) || ''}`, html: () => `<span class="pon"><small>Saison ${x.s}</small><b class="pot">${esc(x.n)}</b></span><img src="${url[x.id]}" alt="${esc(x.n)}"><span></span>`}));

  // ---------- Hochladen
  async function klein(datei) {
    const i = new Image(), u = URL.createObjectURL(datei); try { await new Promise((ok, nein) => { i.onload = ok; i.onerror = () => nein(Error('Dieses Bild kann ich nicht öffnen. Speichere es als JPG oder PNG.')); i.src = u; });
      let f = Math.min(1, KANTE / Math.max(i.naturalWidth, i.naturalHeight)), b = null;
      for (let q = .88, n = 0; n < 9; n++) { const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * f); c.height = Math.round(i.naturalHeight * f); const g = c.getContext('2d'); g.fillStyle = '#05070f'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (!b) throw Error('Das Bild ließ sich nicht verkleinern.'); if (b.size <= MAX) break; if (q > .7) q -= .06; else f *= .86; }
      if (b.size > MAX) throw Error('Das Bild ist zu groß.'); return b;
    } finally { URL.revokeObjectURL(u); }
  }
  const daten = b => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = nein; r.readAsDataURL(b); });
  const sage = (t, a = 'gut') => { text = t; art = a; const e = document.getElementById('pomeld'); if (e) { e.textContent = t; e.className = a; } };
  // Vor dem Speichern immer den neuesten Stand holen, damit ein zweites Geraet nichts ueberschreibt
  const aendere = async f => { const x = f(await C.holeInhalt('poster') || []); await C.setzeInhalt('poster', x); setze(x); z = Date.now(); };
  const leer = () => { if (wahl) URL.revokeObjectURL(wahl); wahl = bild = null; };
  const seite = () => {
    if (!chef()) return S.anmelden(); lade(); const js = Array.from({length: jetzt - 2016}, (_, i) => jetzt + 1 - i), da = [...l].sort((a, b) => b.z - a.z), t = text; text = '';
    return `<section class="band b"><h1>Poster hochladen</h1><p>Wähle ein Bild vom Tablet, Handy oder PC. Es erscheint sofort für alle in der Ruhmeshalle.</p></section>
    <section class="band"><form id="poform" class="vform pof"><label class="pow" id="pow"><input type="file" id="podatei" accept="image/jpeg,image/png,image/webp">${wahl ? `<img src="${wahl}" alt="Vorschau">` : '<b>Bild auswählen</b><small>JPG oder PNG</small>'}</label>
      <div class="pox"><label>Titel<input name="n" maxlength="60" autocomplete="off" placeholder="z. B. Brezel Bowl IX" required></label><label>Saison<select name="s">${js.map(s => `<option ${s === jetzt ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="poh"><input type="checkbox" name="b" checked><span>Zwei Wochen lang auch im Hauptbanner zeigen</span></label><button class="knopf voll">Poster veröffentlichen</button></div><p id="pomeld" class="${art}" role="status">${esc(t)}</p></form></section>
    <section class="band"><h2>Hochgeladene Poster</h2>${da.length ? `<div class="pol">${da.map(x => `<div>${kachel(x)}<p><b>${esc(x.n)}</b><small>Saison ${x.s}${x.b && Date.now() - x.z < FRISCH ? ', im Hauptbanner' : ''}</small></p><button type="button" class="knopf" data-poweg="${esc(x.id)}">Löschen</button></div>`).join('')}</div>` : '<p class="leise">Noch kein Poster hochgeladen.</p>'}</section>`;
  };
  document.addEventListener('change', async e => {
    if (e.target.id !== 'podatei') return; const d = e.target.files[0]; if (!d) return; leer(); sage('Bild wird vorbereitet …');
    try { bild = await klein(d); wahl = URL.createObjectURL(bild); const w = document.getElementById('pow'); w.querySelectorAll('b,small,img').forEach(x => x.remove()); w.insertAdjacentHTML('beforeend', `<img src="${wahl}" alt="Vorschau">`); sage('Zum Ändern tippe noch einmal auf das Bild.'); } catch (x) { sage(x.message, 'schlecht'); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target; if (f.id !== 'poform') return; e.preventDefault(); const b = f.querySelector('.voll'); if (b.disabled) return; if (!bild) return sage('Wähle zuerst ein Bild aus.', 'schlecht'); const n = f.n.value.trim(); if (!n) return sage('Gib dem Poster einen Titel.', 'schlecht');
    b.disabled = true; sage('Poster wird hochgeladen …'); const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x = {id, s: +f.s.value, n, b: f.b.checked, z: Date.now()};
    try { await C.setzeInhalt(`bild-${id}`, await daten(bild)); await aendere(a => [...a.filter(y => y.id !== id), x]); url[id] = URL.createObjectURL(bild); leer(); text = 'Das Poster ist online.'; art = 'gut'; if (hier()) zeige(true); }
    catch (y) { sage(y.message || 'Das hat nicht geklappt.', 'schlecht'); b.disabled = false; }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-poweg]'); if (!b) return; if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich löschen?'; return; }
    const id = b.dataset.poweg; b.disabled = true; try { await aendere(a => a.filter(y => y.id !== id)); await C.setzeInhalt(`bild-${id}`, '').catch(() => {}); caches.open(LAGER).then(c => c.delete(new URL(`poster-${id}.jpg`, document.baseURI).href)).catch(() => {}); text = 'Das Poster ist gelöscht.'; art = 'gut'; if (hier()) zeige(true); } catch (y) { b.disabled = false; sage(y.message, 'schlecht'); }
  });
  addEventListener('hashchange', () => { if (!hier()) leer(); });
  return {von, kachel, karten, fuelle, chef, lade, jahre: () => l.map(x => x.s), start: o => { ({S, esc, zeige, jetzt, bowl} = o); S.poster = seite; const ab = () => lade(0); setTimeout(ab, 1500); setInterval(() => { if (!document.hidden) lade(); }, 3e5); new MutationObserver(fuelle).observe(document.getElementById('inhalt'), {childList: true}); }};
})();
