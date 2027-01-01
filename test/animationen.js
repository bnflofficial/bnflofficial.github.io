'use strict';
// Abspielseite (#animationen, nur Version 2): spielt jede Animation der Website einzeln oder alle nacheinander ab, mit frei waehlbarem Team.
// Alles sind Beispiele, gespeichert wird nichts. Neue Animation: unten in liste() eintragen.
window.ANI = ({T, SL, jetzt, esc, sp, AN, SG, X, NEU, champion, ltl, roadTo, infos, LB}) => {
  document.head.insertAdjacentHTML('beforeend', `<style>
.anik{display:grid;gap:14px}.anik .kopf{margin:0}.anit{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.anit select{min-height:44px}
.anig{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(158px,100%),1fr));gap:8px;margin-top:12px}.anig button{width:100%;min-height:50px;text-align:left;justify-content:flex-start;padding:8px 14px;white-space:normal;line-height:1.15}
#anib{position:fixed;z-index:2147483000;inset:0;display:grid;grid-template-columns:minmax(0,1fr);align-items:center;overflow:hidden auto;padding:calc(84px + env(safe-area-inset-top)) 0 calc(20px + env(safe-area-inset-bottom));background:#04050b;box-sizing:border-box}
#anib.frei{display:none}#anib>.sgd,#anib>.sg,#anib>.aniw{width:min(1240px,100% - 24px);margin:0 auto;box-sizing:border-box}#anib>.aniw .ltl{margin:0}#anib .sg .sgr{box-shadow:none}#anib .updt{margin:0 auto}#anib .sg.sg{--h:452px!important}#anib .sgi>.pdw{height:var(--h)}@media(min-width:641px){#anib .sg.sg{--h:min(480px,36vw + 40px)!important}}#anib a{pointer-events:none}body:has(>#anib:not(.frei)) :is(.schnee i,.schnee b,.lichter i::after){animation-play-state:paused}
#anib #auftakt{position:absolute;z-index:0;cursor:default}#anib #zieh{position:relative;top:auto;left:auto;translate:none;margin:0 auto;opacity:1;--p:1;scale:2.2}
#anis{position:fixed;z-index:2147483600;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 10px 8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;color:#fff;background:#0b1024;border-bottom:1px solid #ffffff2e}
#anis.unten{top:auto;bottom:0;padding:8px 10px calc(8px + env(safe-area-inset-bottom));border:0;border-top:1px solid #ffffff2e}
#anis small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#anis b{display:block;font-size:16px;line-height:1.1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#anis small{font-size:13px;color:#c3cbe0}#anis div{display:flex;gap:6px}
#anis button{width:44px;height:44px;padding:0;display:grid;place-items:center;border-radius:12px;border:1px solid #ffffff38;background:#ffffff14;color:#fff;cursor:pointer}#anis svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#anis#anis#anis button{position:relative!important;inset:auto!important;width:44px!important;height:44px!important;margin:0!important;transform:none!important;translate:none!important;opacity:1!important}#anis>i{position:absolute;left:0;right:0;bottom:-1px;height:2px;background:#fff;transform-origin:0 50%;transform:scaleX(0)}</style>`);
  const teams = Object.keys(T).filter(t => T[t].aktiv).sort(), IK = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, warte = ms => new Promise(r => setTimeout(r, ms));
  const ICON = {zurueck: ['Zurück', '<path d="M18 5v14L8 12zM5 5v14"/>'], neu: ['Noch einmal', '<path d="M20 11.5A8 8 0 1 0 18 17.300M20.500 5.500v6h-6"/>'], halt: ['Pause', '<path d="M8 5v14M16 5v14"/>'], los: ['Abspielen', '<path d="M7 5v14l11-7z"/>'], weiter: ['Weiter', '<path d="M6 5v14l10-7zM19 5v14"/>'], zu: ['Schließen', '<path d="M5 5l14 14M19 5 5 19"/>']};
  const chef = () => window.Cloud?.wer?.rolle === 'admin' || !!window.FAN && !FAN.nur && FAN.commish() && window.Cloud?.wer?.team === FAN.HAUPT; let eigen = '';
  let team = teams.includes(window.Cloud?.wer?.team) ? window.Cloud.wer.team : teams.includes('CHEESIES') ? 'CHEESIES' : teams[0];

  // ---------- Was es gibt: [Gruppe, Name, Dauer in ms, Funktion]. Die Funktion bekommt die Buehne und gibt zurueck, wie wieder aufgeraeumt wird
  const tafel = x => async b => { const ich = lauf, h = `<div class="sgd">${SG.tafel(x)}</div>`; await SG.vorab(h); if (ich === lauf) b.innerHTML = h; };
  const karte = h => b => { b.innerHTML = `<div class="sg"><div class="sgr"><div class="sgi an">${h}</div></div></div>`; };
  const led = (d, voll) => b => {
    b.classList.add('frei'); const k = document.getElementById('laufband'), zu = k?.classList.contains('zu'); if (zu) k.querySelector('[data-led=klapp]').click();
    if (voll) document.querySelector('[data-led=voll]')?.click(); const u = setTimeout(() => LB()?.td({...d, t: team}), voll ? 900 : 200);
    return () => { clearTimeout(u); document.querySelector('#ledbuehne[open]>button')?.click(); if (zu) k.querySelector('[data-led=klapp]').click(); };
  };
  const td = {id: 'muster', p: 12.4, wer: ['Christian Watson'], was: '54 Yd Pass', z: 1}, fg = {id: 'muster', p: 4, wer: ['Tyler Bass'], was: '48 Yd Field Goal', z: 1, fg: true}, aus = {meld: true, kopf: 'OUT', art: 'aus', name: 'Beispiel Spieler', text: 'Kehrt nicht zurück, Knie'};
  // Theme zum Testen: Die Auswahl bleibt auf allen Seiten, bis die App neu geladen oder wieder Automatisch gewaehlt wird. aus = Standard ohne Theme
  const THEMEN = [['aus', 'Standard'], ['xmas', 'Weihnachten'], ['halloween', 'Halloween'], ['germany', 'Germany Game'], ['thanksgiving', 'Thanksgiving'], ['throwback', 'Throwback Week']]; let wahlT = '';
  const theme = k => b => { b.classList.add('frei'); window.THEMA?.setze(k); return () => window.THEMA?.setze(wahlT); };
  function liste() {
    const m = AN.muster(team), l = [], dazu = (g, n, ms, f) => l.push({g, n, ms, f});
    dazu('Start', 'Startanimation', 3600, async b => { const p = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html').getElementById('auftakt'); if (!p || !b.isConnected) return; const a = document.importNode(p, true); await Promise.all([...a.querySelectorAll('.ad img')].map(x => x.decode().catch(() => {}))); b.replaceChildren(a); void a.offsetWidth; a.classList.add('los'); });
    dazu('Finale und Sieger', m.finale.n, 6500, tafel(m.finale)); SG.muster(team).forEach(x => dazu('Finale und Sieger', x.titel, 8000, tafel(x)));
    const s = [jetzt, jetzt - 1].map(j => [j, champion(j)]).filter(x => x[1]); s.forEach(([j, h]) => dazu('Finale und Sieger', `Champion-Leiste ${j}`, 6500, b => { b.innerHTML = `<div class="aniw">${h}</div>`; }));
    m.trades.forEach(x => dazu('Trades', x.n, 6500, tafel(x))); m.termine.forEach(x => dazu('Termine', x.n, 5000, tafel(x)));
    dazu('Banner', 'Road to', 4500, karte(roadTo(false))); infos().forEach(x => dazu('Banner', x.gruppe, 4500, karte(x.html)));
    for (const [n, d, ms] of [['Touchdown', td, 9500], ['Field Goal', fg, 10700], ['Ausfall', aus, 9500]]) { dazu('LED-Anzeige', `${n} im Band`, ms, led(d)); dazu('LED-Anzeige', `${n} im Vollbild`, ms + 900, led(d, true)); }
    dazu('LED-Anzeige', 'Updates-Tafel', 6000, b => { b.innerHTML = `<div class="aniw">${NEU.html()}</div>`; b.querySelectorAll('h1').forEach(x => x.remove()); NEU.start(); });
    const ids = [...new Set(m.trades.flatMap(x => x.ids || []))].filter(i => ['QB', 'RB', 'WR', 'TE'].includes(sp(i)[1]));
    if (ids.length > 2) dazu('Shows', 'Keeperday-Show', 11500, b => { b.classList.add('frei'); X.show(jetzt + 1, {[team]: {k: ids.slice(0, 3)}}); return () => document.querySelector('#kshow [data-ks=zu]')?.click(); });
    const lt = [team, ...teams].find(t => ltl(t)); if (lt) dazu('Shows', 'Logo-Timeline', 11000, b => { b.innerHTML = `<div class="aniw">${ltl(lt)}</div>`; });
    for (const [k, n] of THEMEN) dazu('Themes', n, 7000, theme(k));
    // Nur fuer den Commissioner und mit einem alten Logo als Platzhalter, damit vorher nichts verraten wird
    if (window.EH && chef()) { const probe = (u, t) => b => { b.classList.add('frei'); let zu = null, weg = false; window.EH.zeige(u, t, () => { if (!weg) schluss(); }).then(f => { zu = f; if (weg) f?.(); }); return () => { weg = true; zu?.(); }; };
      dazu('Enthüllung', 'Tuch fällt (Platzhalter)', 11000, probe(`img/bowls3d/${jetzt - 2}.webp`, 'Beispiel')); if (eigen) dazu('Enthüllung', 'Mit eigenem Bild', 11000, probe(eigen, 'Eigenes Bild')); }
    dazu('Bedienung', 'Seitenwechsel', 3600, b => { b.classList.add('frei'); const h = document.getElementById('inhalt'), f = () => { h.classList.remove('wechselt'); void h.offsetWidth; h.classList.add('wechselt'); }; f(); const u = setInterval(f, 1200); return () => { clearInterval(u); h.classList.remove('wechselt'); }; });
    dazu('Bedienung', 'Fenster', 3600, b => { b.classList.add('frei'); const d = document.createElement('dialog'); d.className = 'sk'; d.innerHTML = '<div style="height:100%;box-sizing:border-box;display:grid;place-items:center;border-radius:24px;background:#141c3a;border:1px solid #ffffff38"><h2>So öffnet sich ein Fenster</h2></div>'; document.body.append(d); d.showModal(); return () => { d.close(); d.remove(); }; });
    dazu('Bedienung', 'Neu laden', 3600, b => { b.innerHTML = '<div id="zieh" class="voll los"><img src="img/liga/BNFL.webp" alt=""></div>'; });
    return l;
  }

  // ---------- Abspieler: eine Buehne ueber der Seite und eine Leiste mit den Knoepfen
  let L = [], i = 0, alle = false, pause = false, buehne = null, leiste = null, raeume = null, uhr = 0, lauf = 0, takt = 0;
  const weg = () => { clearTimeout(uhr); lauf++; const r = raeume; raeume = null; try { r?.(); } catch {} document.body.append(leiste); };
  // Oeffnet die Animation ein eigenes Fenster, wandert die Leiste mit hinein, sonst waere sie dort gesperrt. Zeichnet es sich neu, kommt sie wieder dazu
  const haus = () => { if (!leiste) return; const z = document.querySelector("dialog[open]") || document.body; if (leiste.parentNode !== z) z.append(leiste); const k = document.getElementById("laufband")?.getBoundingClientRect(); leiste.classList.toggle("unten", buehne.className === "frei" && z === document.body && !!k && k.top < 120); };
  const knopf = k => `<button type="button" data-ani="${k}" aria-label="${ICON[k][0]}" title="${ICON[k][0]}">${IK(ICON[k][1])}</button>`;
  const balken = ms => { const e = leiste.querySelector(':scope>i'); e.getAnimations().forEach(a => a.cancel()); if (alle && !pause) e.animate([{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: ms, fill: 'forwards'}); };
  async function spiele() {
    weg(); const x = L[i], ich = lauf; buehne.className = ''; buehne.replaceChildren(); buehne.scrollTop = 0;
    leiste.innerHTML = `<span><b>${esc(x.n)}</b><small>${i + 1} von ${L.length}, ${esc(x.g)}</small></span><div>${['zurueck', 'neu', alle && !pause ? 'halt' : 'los', 'weiter', 'zu'].map(knopf).join('')}</div><i></i>`;
    let r; try { r = await x.f(buehne); } catch (e) { console.warn('Animation', x.n, e); } if (ich !== lauf) return r?.(); raeume = r || null;
    haus();

    document.documentElement.style.overflow = buehne.className === 'frei' ? '' : 'hidden';
    // Einzeln abgespielt schliesst sich der Abspieler danach von selbst, sonst laege er weiter ueber der Seite
    balken(x.ms); if (alle && !pause) uhr = setTimeout(() => i < L.length - 1 ? (i++, spiele()) : schluss(), x.ms); else if (!alle) uhr = setTimeout(schluss, x.ms + 1500);
  }
  function schluss() { if (!buehne) return; weg(); buehne.remove(); leiste.remove(); buehne = leiste = null; clearInterval(takt); removeEventListener('keydown', taste, true); document.documentElement.style.overflow = ''; }
  function tu(a) {
    if (a === 'zu') return schluss(); if (a === 'halt') { pause = true; clearTimeout(uhr); leiste.querySelector('[data-ani=halt]').outerHTML = knopf('los'); return balken(0); }
    if (a === 'los') { alle = true; pause = false; } else if (a !== 'neu') i = (i + (a === 'weiter' ? 1 : -1) + L.length) % L.length; spiele();
  }
  const taste = e => { const a = {ArrowRight: 'weiter', ArrowLeft: 'zurueck', Escape: 'zu'}[e.key]; if (!a) return; e.preventDefault(); e.stopImmediatePropagation(); tu(a); };
  function start(n, nacheinander) {
    schluss(); L = liste(); i = Math.max(0, Math.min(n, L.length - 1)); alle = nacheinander; pause = false; buehne = document.createElement('div'); buehne.id = 'anib'; leiste = document.createElement('div'); leiste.id = 'anis'; leiste.setAttribute('role', 'toolbar'); leiste.setAttribute('aria-label', 'Animationen abspielen');
    leiste.addEventListener('click', e => { const b = e.target.closest('[data-ani]'); e.stopPropagation(); if (b) tu(b.dataset.ani); }); buehne.addEventListener('click', schluss); document.body.append(buehne, leiste); takt = setInterval(haus, 250); addEventListener('keydown', taste, true); spiele();
  }
  addEventListener('hashchange', () => { if (buehne && location.hash !== '#animationen') schluss(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-anis]'); if (b) start(b.dataset.anis === 'alle' ? 0 : +b.dataset.anis, b.dataset.anis === 'alle'); });
  document.addEventListener('change', e => { if (e.target.id === 'aniteam') team = e.target.value; if (e.target.id === 'anibild' && e.target.files[0]) { if (eigen) URL.revokeObjectURL(eigen); eigen = URL.createObjectURL(e.target.files[0]); const n = liste().findIndex(x => x.n === 'Mit eigenem Bild'); if (n >= 0) start(n, false); } if (e.target.id === 'anitheme') window.THEMA?.setze(wahlT = e.target.value); });

  return () => { const l = liste(), g = [...new Set(l.map(x => x.g))];
    return `<section class="band anik"><h1>Animationen</h1><p>${l.length} Animationen zum Ansehen, einzeln oder alle nacheinander. Alles sind Beispiele.</p><div class="anit"><button type="button" class="knopf voll" data-anis="alle">Alle abspielen</button><label>Team <select id="aniteam">${teams.map(t => `<option ${t === team ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label>Theme <select id="anitheme">${[['', 'Automatisch'], ...THEMEN].map(([k, n]) => `<option value="${k}" ${k === wahlT ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><p class="leise">Das gewählte Theme gilt auf allen Seiten, bis du die App neu lädst.</p>
      ${g.map(n => `<div><h2>${esc(n)}</h2><div class="anig">${l.map((x, k) => x.g === n ? `<button type="button" class="knopf" data-anis="${k}">${esc(x.n)}</button>` : '').join('')}</div>${n === 'Enthüllung' ? '<p class="leise">Diesen Bereich siehst nur du als Commissioner. Ein eigenes Bild bleibt auf deinem Gerät und wird nicht hochgeladen.</p><label>Eigenes Bild <input type="file" id="anibild" accept="image/*"></label>' : ''}</div>`).join('')}</section>`; };
};
