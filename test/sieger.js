'use strict';
// Hauptbanner der Startseite: Week, Road to ..., Sieger und Anlaesse im Wechsel, dazu ein Pop-up beim ersten Besuch.
// Die Infokarten baut app.js (infos), die Knoepfe darunter schalten um. Mehrere Karten einer Gruppe teilen sich einen Knopf.
// Neue Titel erscheinen von selbst, sobald sie feststehen. Trades und Termine kommen aus anlass.js.
window.SIEGER = ({TITEL, jetzt, esc, url, logo, farbe, stand, bowl, roadTo, AN, infos}) => {
  const TAKT = 9000, LANGE = 20000;
  let aktuell = 0, pause = false, uhr = 0, bewegt = 0;  // Der Wechsel laeuft immer von selbst, nur der Pause-Knopf haelt ihn an

  // ---------- Titel der Saison, der wichtigste zuerst
  const titel = () => {
    const z = TITEL[jetzt]; return z ? reihe(z).filter(x => !AN || AN.frisch({bowl: 17, conf: 16}[x.art] || 13)) : [];
  };
  const reihe = z => { const d = z.div || {};
    return [['bowl', z.bb, 'Brezel Bowl Champion', bowl(jetzt), `img/bowls3d/${jetzt}.webp`], ['conf', z.afc, 'Conference Champion', 'AFC', 'img/liga3d/AFC.webp'], ['conf', z.bfc, 'Conference Champion', 'BFC', 'img/liga3d/BFC.webp'],
      ['rs', z.rs, 'Regular Season Champion', `Saison ${jetzt}`, 'img/liga3d/RS.webp'], ...['NORTH', 'SOUTH', 'WEST', 'EAST'].map(k => ['div', d[k], 'Division Champion', `Division ${k[0] + k.slice(1).toLowerCase()}`, `img/liga3d/${k}.webp`])]
      .filter(x => x[1]).map(([art, t, name, wo, bild]) => ({art, t, name, wo, bild, titel: {bowl: `${wo} Champion`, conf: `${wo} Champion`, rs: `Regular Season Champion ${jetzt}`, div: `${wo} Champion`}[art], key: `${jetzt}|${art}|${wo}|${t}`}));
  };

  // ---------- Poster: je Saison eins, laeuft im Banner mit und oeffnet sich einmal je Geraet als Pop-up. Endet wie der Brezel Bowl zwei Wochen nach dem Finale
  const POSTER = {2026: ['2026-duell', 17]};
  const poster = () => { const [d, w] = POSTER[jetzt] || [], z = TITEL[jetzt] || {}; if (!d || AN && !AN.frisch(w)) return [];
    const seite = (k, t) => t ? `<span class="pon"><small>${k} Champion</small><b>${esc(t)}</b></span>` : '<span></span>';
    return [{art: 'pob', key: `poster|${d}`, name: 'Poster', aria: `Poster zum ${bowl(jetzt)}`, gross: `img/poster/${d}.jpg`, stil: `${farbe(z.afc)};--a:var(--tb);--b:${/--tb:([^;]+)/.exec(farbe(z.bfc))?.[1] || '#222'};${window.BL.farben(jetzt)}`, knopf: 'Zur Galerie', href: '#ruhmeshalle', html: () => `${seite('AFC', z.afc)}<img src="img/poster/${d}.jpg" alt="Poster zum ${esc(bowl(jetzt))}">${seite('BFC', z.bfc)}`}]; };

  // ---------- Szene: das Team in seinem Licht, dazu der Titel und der Name
  const szene = x => { if (x.html) return x.html(); const bb = x.art === 'bowl';
    return `<span class="fz sz" style="--a:var(--tb);--b:var(--tb)"><span class="fzi" aria-hidden="true"></span><span class="fzw" aria-hidden="true"></span>${window.BL.feier(bb ? 26 : 18, true)}${stand(x.t, 's0')}<span class="fzl" aria-hidden="true"></span><span class="fzb${bb ? ' bb' : ''}"><span><img src="${esc(x.bild)}" alt=""></span></span><span class="fzn"><small>${esc(x.titel)}</small><b style="--n:${x.t.length}">${esc(x.t)}</b></span></span>`; };

  // ---------- Banner: Road to ... und alle Sieger im Wechsel
  let liste = [], fertig = false;
  const alle = () => [...poster(), ...(AN?.liste() || []), ...titel()], stil = x => x.stil ?? farbe(x.t) + (x.art === 'bowl' ? `;${window.BL.farben(jetzt)}` : ''), kurz = x => x.gruppe || (x.art === 'trade' ? 'Trade' : x.t ? 'Sieger' : x.name),
    karten = () => { const i = infos(), an = [...poster(), ...(AN?.liste() || [])], w = i.filter(x => x.key === 'info|week'); return [...w, ...(window.EH?.karten() || []), ...window.PO.karten(), ...an, {road: true, key: 'road', gruppe: 'Road to', aria: 'Road to'}, ...titel(), ...i.filter(x => !w.includes(x))]; }, ansage = x => x.aria || `${x.name} ${jetzt}: ${x.t}, ${x.wo}`;
  const banner = vorbei => {
    liste = karten(); aktuell %= liste.length; const g = [...new Set(liste.map(kurz))];
    return `<section class="sg" aria-roledescription="Karussell" aria-label="Aktuelles aus der BNFL"><div class="sgr">${liste.map(x => `<div class="sgi">${x.road ? roadTo(vorbei) : x.info ? x.html : x.gross ? `<button type="button" class="sgs ${x.art}" style="${stil(x)}" data-gross="${x.gross}" aria-label="${esc(ansage(x))} vergrößern"></button>` : `<a class="sgs ${x.art} b${jetzt}" style="${stil(x)}" href="${x.href || url('team', x.t)}" aria-label="${esc(ansage(x))}"></a>`}</div>`).join('')}</div>
      <nav class="sgn wahl" aria-label="Banner umschalten">${g.map(n => { const z = liste.filter(x => kurz(x) === n).length; return `<button type="button" data-sg="${esc(n)}">${esc(n)}${z > 1 ? `<i>${z}</i>` : ''}</button>`; }).join('')}<button type="button" class="sgz" data-sg="pause"></button></nav></section>`;
  };
  const kasten = () => document.querySelector('main .sg');
  const fuelle = i => { const x = liste[i], a = x && !x.info && !x.road && kasten()?.querySelectorAll('.sgi')[i]?.firstElementChild; if (a && !a.firstChild) { a.innerHTML = szene(x); entpacke(a); } };
  // Bilder vor dem Auftritt entpacken, sonst stockt die Animation beim ersten Bild. Wartet hoechstens eine Sekunde
  const entpacke = e => Promise.race([Promise.all([...e.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => {}) : 0)), new Promise(r => setTimeout(r, 1000))]), vorab = html => { const e = document.createElement('div'); e.innerHTML = html; return entpacke(e); };
  let zuletzt = '', seit = 0;
  function zeig(i, ms) {
    const k = kasten(); if (!k) return; const n = liste.length; aktuell = (i + n) % n; fuelle(aktuell);
    // Wurde nur die Seite neu gezeichnet, spielt derselbe Banner seinen Auftritt nicht noch einmal ab
    const key = liste[aktuell].key, alt = key === zuletzt && Date.now() - seit > 5000 && Date.now() - seit < 3e5; if (key !== zuletzt) { zuletzt = key; seit = Date.now(); } k.classList.toggle('ruhe', alt);
    k.querySelectorAll('.sgi').forEach((e, j) => { e.classList.toggle('an', j === aktuell); e.inert = j !== aktuell; });
    k.querySelectorAll('.sgn [data-sg]:not(.sgz)').forEach(b => b.dataset.sg === kurz(liste[aktuell]) ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); takt(ms);
  }
  function takt(ms = TAKT) {
    clearTimeout(uhr); const k = kasten(); if (!k) return; k.classList.toggle('halt', pause);
    const z = k.querySelector('.sgz'); z.setAttribute('aria-label', pause ? 'Wechsel starten' : 'Wechsel anhalten'); z.classList.toggle('los', pause);
    if (!pause) uhr = setTimeout(() => { const f = kasten(); if (!f) return; if (document.hidden || document.querySelector('dialog[open]') || Date.now() - bewegt < 3000 || f.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return takt(3000); zeig(aktuell + 1); }, ms);
    setTimeout(() => fuelle((aktuell + 1) % liste.length), 1500);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-sg]'); if (!b) return; if (b.dataset.sg === 'pause') { pause = !pause; takt(); } else { const l = liste.flatMap((x, i) => kurz(x) === b.dataset.sg ? [i] : []); zeig(l[(l.indexOf(aktuell) + 1) % l.length], LANGE); } });  // selbst gewaehlt: bleibt laenger stehen, dann geht es weiter
  document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.target.closest?.('.sgr')) bewegt = Date.now(); }, {passive: true});  // solange sich die Maus im Banner bewegt, wechselt nichts
  // Am Handy wischen
  let x0 = null, y0 = 0; document.addEventListener('touchstart', e => { x0 = e.target.closest?.('.sgr') ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, {passive: true});
  document.addEventListener('touchend', e => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0, h = Math.abs(e.changedTouches[0].clientY - y0); x0 = null; if (Math.abs(d) > 45 && h < 60) zeig(aktuell + (d < 0 ? 1 : -1)); }, {passive: true});

  // ---------- Pop-up: jeder Titel einmal je Browser, mehrere neue nacheinander
  const KEY = 'bnfl-sieger', lies = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const gesehen = new Set(lies()), merke = l => { l.forEach(x => gesehen.add(x.key)); try { localStorage.setItem(KEY, JSON.stringify([...gesehen])); } catch {} };
  function popup(l) {
    if (!l.length || document.querySelector('dialog[open]')) return; merke(l);
    const d = document.createElement('dialog'); d.className = 'sgd'; document.body.append(d); let i = 0;
    const male = () => { if (l[i + 1]) vorab(szene(l[i + 1])); const x = l[i], ende = i === l.length - 1; d.setAttribute('aria-label', ansage(x));
      d.innerHTML = `<div class="sgs ${x.art} b${jetzt}" style="${stil(x)}">${szene(x)}</div><div class="sgu">${l.length > 1 ? `<span>${i + 1} von ${l.length}</span>` : ''}${ende ? '' : '<button type="button" class="knopf" data-sgp="zu">Alle schließen</button>'}${x.knopf ? `<a class="knopf" data-sgp="zu" href="${x.href}">${x.knopf}</a>` : ''}<button type="button" class="knopf voll" data-sgp="${ende ? 'zu' : 'weiter'}">${ende ? 'Schließen' : 'Weiter'}</button></div>`; d.querySelector('.voll').focus(); };
    d.addEventListener('click', e => { const a = e.target.closest('[data-sgp]')?.dataset.sgp; if (a === 'weiter') { i++; male(); } else if (a === 'zu' || e.target === d) d.close(); });
    d.addEventListener('close', () => { d.remove(); takt(); }); d.showModal(); male();
  }
  // Erst zeigen, was schon da ist, dann mit frischen Trades von Sleeper ergaenzen. Frische Anlaesse stehen beim ersten Aufruf vorn
  const keys = l => l.map(x => x.key).join();
  function frisch() { const k = kasten() || main()?.querySelector(':scope > .road'), l = karten(); if (!k || keys(l) === keys(liste)) return; const an = liste[aktuell]?.key; k.outerHTML = banner(!!TITEL[jetzt]?.bb); aktuell = Math.max(0, liste.findIndex(x => x.key === an)); if (kasten()) zeig(aktuell); }
  const main = () => document.getElementById('inhalt'), da = () => !!document.querySelector('.sg');
  const start = () => { const heim = main()?.querySelector(':scope > .sg, :scope > .road'); if (!heim) return clearTimeout(uhr); if (kasten()) zeig(aktuell);
    Promise.all([AN?.hole(), new Promise(r => setTimeout(r, 900))]).then(() => { frisch(); if (!da() || document.querySelector('dialog[open]')) return; const neu = liste.findIndex(x => !x.info && x.html); if (!fertig && !pause && neu >= 0) { fertig = true; zeig(neu); } const neue = liste.filter(x => !x.info && !x.road && !gesehen.has(x.key)); if (neue.length) vorab(szene(neue[0])).then(() => da() && !document.querySelector('dialog[open]') && popup(neue)); }); };
  // Bleibt die Startseite offen (z. B. als App am Handy), holt sie sich beim Zurueckkommen nach einer Stunde den neuen Stand samt neuen Titeln
  const geladen = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - geladen > 36e5 && document.querySelector('.sg, .road') && !document.querySelector('dialog[open]')) location.reload(); });
  // Fuer die Abspielseite (animationen.js): alle Sieger-Banner mit einem Beispielteam und jede Szene als fertige Tafel
  const muster = t => reihe({bb: t, afc: t, bfc: t, rs: t, div: {NORTH: t, SOUTH: t, WEST: t, EAST: t}}), tafel = x => `<div class="sgs ${x.art} b${jetzt}" style="${stil(x)}">${szene(x)}</div>`;
  return {muster, tafel, vorab, titel, alle, banner, start, popup, vergiss: () => { gesehen.clear(); try { localStorage.removeItem(KEY); } catch {} }};
};
