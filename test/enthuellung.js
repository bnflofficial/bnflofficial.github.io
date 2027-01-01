'use strict';
// Enthuellung eines neuen Bowl-Logos: Vor "ab" ist nichts davon zu sehen. Von da bis "um" steht auf der Startseite das Tuch mit Countdown, dann faellt es. Wer die Seite danach zum
// ersten Mal oeffnet (bis "ende"), sieht die Enthuellung als Pop-up. Das Logo selbst liegt vorher nirgends auf der Website.
// Die 3D-Szene steht in tuch.js und wird erst geladen, wenn sie gebraucht wird.
window.EH = (() => {
  const S = 2027, AB = Date.parse('2027-01-20T00:00:00+01:00'), UM = Date.parse('2027-02-01T20:00:00+01:00'), ENDE = Date.parse('2027-09-01T00:00:00+02:00'), KARTE = 14 * 864e5, KEY = `enthuellt-${S}`, V = (document.currentScript?.src || '').split('?')[1];
  document.head.insertAdjacentHTML('beforeend', `<style>
.ehb{position:relative;isolation:isolate;overflow:hidden;width:100%;min-height:var(--h);box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:center;gap:10px 34px;padding:22px clamp(16px,3.4vw,46px);border:0;border-radius:var(--r);color:#fff;font:inherit;text-align:left;background:radial-gradient(56% 74% at 29% 56%,#1b2560,#0a0e26 58%,#04050b)}
.ehb::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:21%;height:1.5px;background:linear-gradient(90deg,#0000,#8fa0ff8c 12% 46%,#0000)}
.ehb>img{display:block;width:100%;max-height:300px;object-fit:contain}.ehb.da{cursor:pointer}.ehb.da::before{content:none}
.eht{min-width:0;display:grid;gap:8px}.eht p{margin:0;font-size:17px;line-height:1.3;color:#cdd6f2}.eht h2{margin:0;font-size:clamp(28px,4.3vw,52px);line-height:1}
.ehc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:430px;margin:8px 0 4px}.ehc span{display:grid;justify-items:center;gap:2px;padding:10px 4px 8px;border-radius:15px;border:1px solid #ffffff2e;background:linear-gradient(#ffffff24,#ffffff0d);box-shadow:inset 0 1px 0 #ffffff3d}
.ehc b{font-size:clamp(30px,3.5vw,42px);line-height:1;font-variant-numeric:tabular-nums}.ehc small{font-size:13px;color:#cdd6f2}
@media(max-width:700px){.ehb{grid-template-columns:minmax(0,1fr);justify-items:center;gap:8px;padding:14px 12px 16px;text-align:center;background:radial-gradient(90% 46% at 50% 30%,#1b2560,#0a0e26 62%,#04050b)}.ehb::before{content:none}.ehb>img{max-height:190px}.eht{width:100%;gap:5px}.eht p{font-size:14px}.ehc{max-width:none;margin:6px 0 2px;gap:6px}.ehc b{font-size:30px}.ehc small{font-size:12px}}
.sgi.an .ehb>img{animation:b-nah 1.5s .1s var(--e) backwards}.sgi.an .eht>*{animation:b-hoch 1s .3s var(--e) backwards}
dialog.ehp{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;color:#fff;background:#010104}dialog.ehp::backdrop{background:#010104}
.ehp canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .5s}.ehp.an canvas{opacity:1}
.ehp>img{position:absolute;inset:0 0 16%;margin:auto;max-width:min(84vw,620px);max-height:62vh;opacity:0;transition:opacity 1.2s}.ehp.da>img{opacity:1}
.ehu{position:absolute;left:0;right:0;bottom:0;display:grid;justify-items:center;gap:16px;padding:0 18px calc(26px + env(safe-area-inset-bottom));text-align:center}
.ehu h2{margin:0;font-size:clamp(34px,7vw,64px);line-height:1;opacity:0;transform:translateY(22px);transition:opacity 1.1s,transform 1.4s cubic-bezier(.16,1,.3,1)}.ehu button{opacity:0;transition:opacity .9s .7s;pointer-events:none}.ehp.da h2{opacity:1;transform:none}.ehp.da button{opacity:1;pointer-events:auto}
@media(orientation:portrait){.ehu{gap:26px;bottom:max(0px,13vh)}}@media(max-height:520px){.ehu{grid-auto-flow:column;justify-content:space-between;align-items:end;gap:12px;padding-bottom:12px}.ehu h2{font-size:26px}}
@media(prefers-reduced-motion:reduce){.ehp *{transition:none!important}}</style>`);
  const wann = o => new Date(UM).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', ...o}), zwei = x => String(x).padStart(2, '0'), uhr = () => window.Cloud?.uhr?.() || Date.now();
  const offen = () => uhr() >= UM, rest = () => { const r = Math.max(0, Math.ceil((UM - uhr()) / 1000)); return [Math.floor(r / 86400), Math.floor(r / 3600) % 24, Math.floor(r / 60) % 60, r % 60]; };
  let esc = x => x, bowl = s => s, neu = () => {}, bild = '', laeuft = false, sucht = 0, gesehen = false; try { gesehen = !!localStorage.getItem(KEY); } catch {}
  const name = () => esc(bowl(S)), datum = () => `Enthüllung am ${wann({day: 'numeric', month: 'long'})} um ${wann({hour: '2-digit', minute: '2-digit'})} Uhr`;
  const feld = () => rest().map((x, i) => `<span><b>${zwei(x)}</b><small>${['Tage', 'Std.', 'Min.', 'Sek.'][i]}</small></span>`).join('');
  // ---------- Karte im Hauptbanner: erst das Tuch mit Countdown, danach zwei Wochen lang das neue Logo zum Antippen
  const karte = () => bild ? `<button type="button" class="ehb da" data-eh="zeig"><img src="${bild}" alt="Logo ${name()}"><span class="eht"><p>Das neue Logo ist da</p><h2>${name()}</h2><p>Antippen und die Enthüllung noch einmal ansehen</p></span></button>`
    : `<div class="ehb"><img src="img/enthuellung/tuch.webp" alt="Das Logo ist noch unter einem Tuch verborgen"><div class="eht"><p>Das neue Logo kommt</p><h2>${name()}</h2><div class="ehc" role="timer" aria-label="Countdown bis zur Enthüllung">${feld()}</div><p>${datum()}</p></div></div>`;
  const karten = () => uhr() < AB || uhr() > UM + KARTE ? [] : [{info: true, key: `info|eh|${bild ? 1 : 0}`, gruppe: 'Neues Logo', html: karte()}];
  // ---------- Enthuellung als ganze Seite. logo: Adresse des Bildes, titel: Text darunter
  const hole = () => window.TUCH ? Promise.resolve() : new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'tuch.js' + (V ? '?' + V : ''); s.onload = ok; s.onerror = () => { s.remove(); nein(Error('tuch.js fehlt')); }; document.head.append(s); });
  async function zeige(logo, titel, danach) {
    if (laeuft) return () => {}; laeuft = true; let szene = null, zu = false; const d = document.createElement('dialog'); d.className = 'ehp'; d.setAttribute('aria-label', `Enthüllung: ${titel}`);
    d.innerHTML = `<canvas aria-hidden="true"></canvas><div class="ehu"><h2>${esc(titel)}</h2><button type="button" class="knopf voll">Schließen</button></div>`;
    d.addEventListener('click', e => { if (e.target.closest('.ehu button')) d.close(); }); d.addEventListener('close', () => { zu = true; szene?.ende(); d.remove(); laeuft = false; danach?.(); }); document.body.append(d); d.showModal();
    const still = () => { const i = new Image(); i.alt = `Logo ${titel}`; i.src = logo; d.querySelector('canvas').replaceWith(i); void i.offsetWidth; d.classList.add('da'); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) still(); else try {
      await hole(); if (zu) return; const s = await window.TUCH(d.querySelector('canvas'), {logo, wappen: 'img/liga3d/BNFL.webp'}); if (zu) { s.ende(); return; } szene = s; d.classList.add('an'); s.start(t => { if (t > 5.3) d.classList.add('da'); });
    } catch (e) { console.warn('Enthuellung ohne 3D', e); if (!zu) still(); }
    return () => { if (!zu) d.close(); };
  }
  // ---------- Nach dem Termin: Logo suchen, bis es online ist, dann einmal je Geraet zeigen
  const gibt = u => new Promise(ok => { const i = new Image(); i.onload = () => ok(u); i.onerror = () => ok(''); i.src = u; });
  async function suche() { if (bild || uhr() < sucht) return; sucht = uhr() + 30000; const q = `?e=${Math.floor(uhr() / 6e4)}`, u = await gibt(`img/bowls3d/${S}.webp${q}`) || await gibt(`img/bowls3d/${S}.png${q}`); if (u) { bild = u; neu(); } }
  let frueh = false;
  function takt() {
    if (uhr() < AB) { frueh = true; return; } if (frueh) { frueh = false; neu(); }
    if (offen()) { if (uhr() < ENDE) suche(); if (bild && !gesehen && !laeuft && uhr() < ENDE && !document.hidden && !document.querySelector('dialog[open]')) { gesehen = true; try { localStorage.setItem(KEY, '1'); } catch {} zeige(bild, bowl(S)); } return; }
    const r = rest(); document.querySelectorAll('.ehc').forEach(c => c.querySelectorAll('b').forEach((b, i) => { const x = zwei(r[i]); if (b.textContent !== x) b.textContent = x; }));
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-eh=zeig]') && bild) zeige(bild, bowl(S)); });
  return {S, offen, karten, zeige, start: o => { ({esc, bowl, neu} = o); setInterval(takt, 500); takt(); }};
})();
