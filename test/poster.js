'use strict';
// Poster direkt auf der Website hochladen, ansehen und loeschen. Nur fuer Commissioner, zu sehen sind sie fuer alle in der Ruhmeshalle.
// Das Bild wird schon auf dem Geraet verkleinert (dabei fallen auch Ort und Aufnahmedaten weg) und dann in der Datenbank abgelegt:
// inhalt/poster = Verzeichnis [{id, s: Saison, n: Titel, b: auch im Hauptbanner, z: hochgeladen, ab: sichtbar ab, bis: Ende im Hauptbanner}], inhalt/bild-ID = das Bild selbst
window.PO = (() => {
  const C = window.Cloud, KEY = 'bnfl-poster', LAGER = 'bnfl-poster', KANTE = 1600, MAX = 420000, FRISCH = 14 * 864e5, lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  let l = lies(), z = 0, auf = '', stand = '', S, esc, zeige, jetzt, bowl, wahl = null, bild = null, text = '', art = '';
  const url = {}, holt = {}, chef = () => C.wer?.rolle === 'admin' || C.wer?.team === 'CHEESIES' || !!window.FAN && !FAN.nur && !!C.wer && FAN.commish(), setze = x => { l = x; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} };
  const hier = () => /^#poster$/.test(location.hash), neu = () => { if (!document.querySelector('dialog[open]') && !wahl && !auf && (hier() || /^#ruhmeshalle/.test(location.hash) || /^(#start)?$/.test(location.hash))) zeige(true); };
  async function lade(alt = 3e5) { if (!C.bereit || !C.holeInhalt || Date.now() - z < alt) return; z = Date.now(); try { const x = await C.holeInhalt('poster') || [], war = JSON.stringify(l); if (Array.isArray(x) && JSON.stringify(x) !== war) { setze(x); neu(); } } catch { z = 0; } }
  // Bild holen: erst vom Geraet, sonst aus der Datenbank
  const hole = id => url[id] ? Promise.resolve(url[id]) : holt[id] ??= (async () => {
    const k = new URL(`poster-${id}.jpg`, document.baseURI).href; let c = null, b = null; try { c = await caches.open(LAGER); b = await (await c.match(k))?.blob(); } catch {}
    if (!b) { const d = await C.holeInhalt(`bild-${id}`); if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(d || '')) throw Error('Bild fehlt'); b = await (await fetch(d)).blob(); c?.put(k, new Response(b)).catch(() => {}); }
    return url[id] = URL.createObjectURL(b);
  })().finally(() => { delete holt[id]; });
  const LEER = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const kachel = x => `<button type="button" class="pok${url[x.id] ? '' : ' laedt'}" data-po="${esc(x.id)}" data-gross="${url[x.id] || ''}" aria-label="${esc(x.n)} vergrößern"><img src="${url[x.id] || LEER}" alt="${esc(x.n)}"></button>`;
  // Zeiten: ab wann ein Poster zu sehen ist und bis wann es im Hauptbanner steht (ohne Angabe zwei Wochen)
  const uhr = () => C.uhr?.() || Date.now(), abZeit = x => x.ab || x.z, bisZeit = x => x.b ? x.bis || abZeit(x) + FRISCH : 0, da = x => abZeit(x) <= uhr(), imBanner = x => da(x) && bisZeit(x) > uhr();
  const TAG = 864e5, DAUER = [[1, '1 Tag'], [3, '3 Tage'], [7, '1 Woche'], [14, '2 Wochen'], [28, '4 Wochen'], [56, '8 Wochen']];
  const zwei = n => String(n).padStart(2, '0'), feldTag = t => { const d = new Date(t); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`; }, feldZeit = t => `${feldTag(t)}T${zwei(new Date(t).getHours())}:${zwei(new Date(t).getMinutes())}`;
  const wann = (t, mitUhr = true) => { const d = new Date(t); return d.toLocaleDateString('de-DE', {day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date(uhr()).getFullYear() ? {year: 'numeric'} : {})}) + (mitUhr ? `, ${zwei(d.getHours())}:${zwei(d.getMinutes())} Uhr` : ''); };
  const zustand = x => !da(x) ? `Erscheint am ${wann(abZeit(x))}${bisZeit(x) ? `, im Hauptbanner bis ${wann(bisZeit(x))}` : ''}` : imBanner(x) ? `Im Hauptbanner bis ${wann(bisZeit(x))}` : 'Nur in der Ruhmeshalle';
  // Felder fuer neue Poster (ohne x) und zum Aendern
  const zeitfelder = x => { const plan = x && !da(x), lauf = x && bisZeit(x) > uhr(), morgen = new Date(uhr() + TAG).setHours(18, 0, 0, 0);
    return `<label>Sichtbar<select name="wann">${x && !plan ? '<option value="alt">Ist schon sichtbar</option>' : '<option value="jetzt">Sofort</option>'}<option value="zeit" ${plan ? 'selected' : ''}>Ab einem Zeitpunkt</option></select></label><label data-zeig="zeit" ${plan ? '' : 'hidden'}>Erscheint am<input type="datetime-local" name="ab" value="${feldZeit(plan ? abZeit(x) : morgen)}"></label>
      <label>Im Hauptbanner<select name="dauer">${lauf ? `<option value="alt" selected>Wie bisher, bis ${wann(bisZeit(x))}</option>` : ''}<option value="0" ${x && !lauf ? 'selected' : ''}>Nicht zeigen</option>${DAUER.map(([t, n]) => `<option value="${t}" ${!x && t === 14 ? 'selected' : ''}>${n}</option>`).join('')}<option value="datum">Bis zu einem Datum</option></select></label><label data-zeig="datum" hidden>Letzter Tag im Hauptbanner<input type="date" name="bis" value="${feldTag((lauf ? bisZeit(x) : uhr() + FRISCH))}"></label>`; };
  const zeiten = (f, x) => { const jetztZ = uhr(), w = f.wann.value, d = f.dauer.value; let ab = w === 'zeit' ? Date.parse(f.ab.value) : w === 'alt' ? abZeit(x) : jetztZ;
    if (!(ab > 0)) throw Error('Gib an, wann das Poster erscheinen soll.'); if (w === 'zeit' && ab <= jetztZ) throw Error('Der Zeitpunkt liegt schon in der Vergangenheit.');
    if (d === '0') return {b: false, ab, bis: 0}; if (d === 'alt') { if (bisZeit(x) <= ab) throw Error('Das Ende im Hauptbanner liegt vor dem Erscheinen. Wähle dort eine neue Dauer.'); return {b: true, ab, bis: bisZeit(x)}; }
    const bis = d === 'datum' ? Date.parse(`${f.bis.value}T23:59:00`) : Math.max(ab, jetztZ) + d * TAG; if (!(bis > 0)) throw Error('Gib den letzten Tag im Hauptbanner an.'); if (bis <= Math.max(ab, jetztZ)) throw Error('Der letzte Tag im Hauptbanner liegt zu früh.'); return {b: true, ab, bis}; };
  const von = s => l.filter(x => x.s === s && da(x)).sort((a, b) => abZeit(b) - abZeit(a));
  const fuelle = () => document.querySelectorAll('.pok.laedt:not([data-holt])').forEach(b => { b.dataset.holt = 1; hole(b.dataset.po).then(u => { b.querySelector('img').src = u; b.dataset.gross = u; b.classList.remove('laedt'); }, () => { b.hidden = true; }); });
  // Karten fuer den Hauptbanner: so lange wie eingestellt, sobald das Bild da ist
  const karten = () => l.filter(imBanner).sort((a, b) => abZeit(b) - abZeit(a)).slice(0, 5).filter(x => { if (!url[x.id]) { if (!holt[x.id]) hole(x.id).then(neu, () => {}); return false; } return true; }).map(x => ({art: 'pob', key: `poster|${x.id}`, name: 'Poster', aria: x.n, gross: url[x.id], stil: `--a:#22306e;--b:#22306e;${window.BL?.farben(jetzt) || ''}`, html: () => `<span class="pon"><small>Saison ${x.s}</small><b class="pot">${esc(x.n)}</b></span><img src="${url[x.id]}" alt="${esc(x.n)}"><span></span>`}));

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
    if (!chef()) return S.anmelden(); lade(); const js = Array.from({length: jetzt - 2016}, (_, i) => jetzt + 1 - i), alle = [...l].sort((a, b) => abZeit(b) - abZeit(a)), t = text; text = '';
    return `<section class="band b"><h1>Poster hochladen</h1><p>Wähle ein Bild vom Tablet, Handy oder PC. Du bestimmst, ab wann es in der Ruhmeshalle erscheint und wie lange es im Hauptbanner bleibt.</p></section>
    <section class="band"><form id="poform" class="vform pof"><label class="pow" id="pow"><input type="file" id="podatei" accept="image/jpeg,image/png,image/webp">${wahl ? `<img src="${wahl}" alt="Vorschau">` : '<b>Bild auswählen</b><small>JPG oder PNG</small>'}</label>
      <div class="pox"><label>Titel<input name="n" maxlength="60" autocomplete="off" placeholder="z. B. Brezel Bowl IX" required></label><label>Saison<select name="s">${js.map(s => `<option ${s === jetzt ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      ${zeitfelder()}<button class="knopf voll">Poster veröffentlichen</button></div><p id="pomeld" class="${art}" role="status">${esc(t)}</p></form></section>
    <section class="band"><h2>Hochgeladene Poster</h2>${alle.length ? `<div class="pol">${alle.map(x => `<div>${kachel(x)}<p><b>${esc(x.n)}</b><small>Saison ${x.s}</small><small class="${da(x) ? '' : 'poplan'}">${zustand(x)}</small></p><span class="pokn"><button type="button" class="knopf" data-pozeit="${esc(x.id)}" aria-expanded="${auf === x.id}">${auf === x.id ? 'Abbrechen' : 'Zeit ändern'}</button><button type="button" class="knopf" data-poweg="${esc(x.id)}">Löschen</button></span>${auf === x.id ? `<form class="vform pozf" data-id="${esc(x.id)}">${zeitfelder(x)}<button class="knopf voll">Zeit speichern</button></form>` : ''}</div>`).join('')}</div>` : '<p class="leise">Noch kein Poster hochgeladen.</p>'}</section>`;
  };
  document.addEventListener('change', e => { const f = e.target.closest('#poform,.pozf'); if (f && /^(wann|dauer)$/.test(e.target.name)) f.querySelectorAll('[data-zeig]').forEach(x => { x.hidden = x.dataset.zeig !== (x.querySelector('input').name === 'ab' ? f.wann : f.dauer).value; }); });
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.matches('.pozf')) return; e.preventDefault(); const b = f.querySelector('.voll'), id = f.dataset.id, x = l.find(y => y.id === id); if (b.disabled || !x) return; let t; try { t = zeiten(f, x); } catch (y) { return zeigeFehler(f, y.message); }
    b.disabled = true; try { await aendere(a => a.map(y => y.id === id ? {...y, ...t} : y)); auf = ''; stand = lage(); text = ''; if (hier()) zeige(true); } catch (y) { b.disabled = false; zeigeFehler(f, y.message || 'Das hat nicht geklappt.'); }
  });
  const zeigeFehler = (f, t) => { f.querySelector('.schlecht')?.remove(); f.insertAdjacentHTML('beforeend', `<p class="schlecht" role="alert">${esc(t)}</p>`); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-pozeit]'); if (!b) return; auf = auf === b.dataset.pozeit ? '' : b.dataset.pozeit; zeige(true); });
  // Erscheint ein geplantes Poster oder laeuft eine Zeit ab, aktualisiert sich die Seite von selbst
  const lage = () => l.map(x => `${x.id}${+da(x)}${+imBanner(x)}`).join();
  document.addEventListener('change', async e => {
    if (e.target.id !== 'podatei') return; const d = e.target.files[0]; if (!d) return; leer(); sage('Bild wird vorbereitet …');
    try { bild = await klein(d); wahl = URL.createObjectURL(bild); const w = document.getElementById('pow'); w.querySelectorAll('b,small,img').forEach(x => x.remove()); w.insertAdjacentHTML('beforeend', `<img src="${wahl}" alt="Vorschau">`); sage('Zum Ändern tippe noch einmal auf das Bild.'); } catch (x) { sage(x.message, 'schlecht'); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target; if (f.id !== 'poform') return; e.preventDefault(); const b = f.querySelector('.voll'); if (b.disabled) return; if (!bild) return sage('Wähle zuerst ein Bild aus.', 'schlecht'); const n = f.n.value.trim(); if (!n) return sage('Gib dem Poster einen Titel.', 'schlecht');
    let zt; try { zt = zeiten(f); } catch (y) { return sage(y.message, 'schlecht'); } b.disabled = true; sage('Poster wird hochgeladen …'); const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x = {id, s: +f.s.value, n, z: Date.now(), ...zt};
    try { await C.setzeInhalt(`bild-${id}`, await daten(bild)); await aendere(a => [...a.filter(y => y.id !== id), x]); url[id] = URL.createObjectURL(bild); leer(); stand = lage(); text = da(x) ? 'Das Poster ist online.' : `Das Poster erscheint am ${wann(x.ab)}.`; art = 'gut'; if (hier()) zeige(true); }
    catch (y) { sage(y.message || 'Das hat nicht geklappt.', 'schlecht'); b.disabled = false; }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-poweg]'); if (!b) return; if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich löschen?'; return; }
    const id = b.dataset.poweg; b.disabled = true; try { await aendere(a => a.filter(y => y.id !== id)); await C.setzeInhalt(`bild-${id}`, '').catch(() => {}); caches.open(LAGER).then(c => c.delete(new URL(`poster-${id}.jpg`, document.baseURI).href)).catch(() => {}); text = 'Das Poster ist gelöscht.'; art = 'gut'; if (hier()) zeige(true); } catch (y) { b.disabled = false; sage(y.message, 'schlecht'); }
  });
  addEventListener('hashchange', () => { if (!hier()) { leer(); auf = ''; } });
  return {von, kachel, karten, fuelle, chef, lade, jahre: () => l.filter(da).map(x => x.s), start: o => { ({S, esc, zeige, jetzt, bowl} = o); S.poster = seite; const ab = () => lade(0); setTimeout(ab, 1500); stand = lage(); setInterval(() => { const n = lage(); if (n !== stand) { stand = n; neu(); } }, 2e4); setInterval(() => { if (!document.hidden) lade(); }, 3e5); new MutationObserver(fuelle).observe(document.getElementById('inhalt'), {childList: true}); }};
})();
