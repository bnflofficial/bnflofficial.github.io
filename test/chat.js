'use strict';
// Chat im Teambereich: Liga-Chat fuer alle (#chat) und Einzelchats mit jedem Coach (#chat-TEAM). Nur mit Coach-Login, das pruefen die Schutzregeln der Datenbank.
// Hauptseite: Firestore, dort wird in Abstaenden nachgefragt. Testseite: Realtime Database, bei offenem Chat mit stehender Verbindung. Am eigenen Rechner ohne Datenbank: nur dieser Browser.
// Nachricht = {t: Absender, an: Empfaenger (nur Einzelchat), x: Text, z: geschrieben, u: zuletzt geaendert, uid}. Geloescht heisst: x ist leer, so bekommen es auch die anderen mit.
// Liga: Sammlung chat. Einzelchats liegen doppelt, je einmal im Postfach des Absenders und des Empfaengers (post/TEAM/n/ID, Testseite post/TEAM/ID). So braucht jeder Coach nur das eigene Postfach zu lesen.
window.CHAT = ({S, T, esc, logo, farbe, nameIn, url, jetzt, zeige}) => {
  const C = window.Cloud, {projekt, schluessel, db: rt} = window.CLOUD || {}, art = C.probe ? 'probe' : rt ? 'rt' : 'fs', SEITE = 60, MAX = 500, GEL = 'bnfl-chat-gelesen', TAG = 864e5, $ = s => document.querySelector(s);
  const hier = () => /^#chat(-|$)/.test(location.hash), ich = () => C.wer?.team || '', chef = () => C.wer?.rolle === 'admin' || !!window.FAN && !FAN.nur && FAN.commish() && ich() === FAN.HAUPT;
  let wer = null, raum = '', entwurf = {}, wahl = '', unten = true, sendet = false;
  const quelleNeu = () => ({M: new Map(), da: false, alles: false, fehler: '', zuletzt: 0, naechst: 0, holt: false, q: null, lebt: 0, auf: 0}), Q = {liga: quelleNeu(), post: quelleNeu()}, qVon = r => r ? Q.post : Q.liga, pfad = k => k === 'liga' ? 'chat' : `post/${ich()}`;
  const lies = () => { try { return JSON.parse(localStorage.getItem(GEL)) || {}; } catch { return {}; } }, gk = r => r ? `${ich()}|${r}` : ich(), seit = r => lies()[gk(r)] ?? Date.now() - (r ? 30 : 1) * TAG;
  const partner = m => m.t === ich() ? m.an : m.t, liste = r => [...qVon(r).M.values()].filter(m => m.x && (!r || partner(m) === r)).sort((a, b) => a.z - b.z), coaches = () => Object.keys(T).filter(t => T[t].aktiv && t !== ich());
  const neuIn = r => ich() && qVon(r).da ? liste(r).filter(m => m.t !== ich() && m.z > seit(r)).length : 0, neu = () => ich() ? neuIn('') + coaches().reduce((n, t) => n + neuIn(t), 0) : 0;
  const gelesen = () => { if (!hier() || document.hidden || !ich() || !unten || !$('#chl')) return; const z = liste(raum).at(-1)?.z || 0; if (z <= seit(raum)) return; try { localStorage.setItem(GEL, JSON.stringify({...lies(), [gk(raum)]: z})); } catch {} window.MP?.male?.(); leiste(); };
  const nimm = (k, l) => { const q = Q[k]; let n = 0; for (const m of l) { if (!m?.t || !m.z) continue; const a = q.M.get(m.id); if (!a || a.u !== m.u || a.x !== m.x) { q.M.set(m.id, m); n++; } } q.da = true; q.fehler = ''; if (n) window.MP?.male?.(); male(); };
  const holen = async (u, o) => { const r = await fetch(u, {cache: 'no-store', ...o}); if (!r.ok) throw Object.assign(Error(r.status === 401 || r.status === 403 ? 'zu' : 'netz'), {art: r.status}); return r.json(); };

  // ---------- Datenbank
  const FS = `https://firestore.googleapis.com/v1/projects/${projekt}/databases/(default)/documents`, kopf = async () => ({'Content-Type': 'application/json', Authorization: `Bearer ${await C.marke()}`}), dokName = p => `projects/${projekt}/databases/(default)/documents/${p}`;
  const fsPfad = (k, box, id) => k === 'liga' ? `chat/${id}` : `post/${box}/n/${id}`, boxen = m => m.an ? [m.t, m.an] : [''];
  const frage = async (k, feld, op, z) => (await holen(`${FS}${k === 'liga' ? '' : `/post/${encodeURIComponent(ich())}`}:runQuery?key=${schluessel}`, {method: 'POST', headers: await kopf(), body: JSON.stringify({structuredQuery: {from: [{collectionId: k === 'liga' ? 'chat' : 'n'}], ...(z ? {where: {fieldFilter: {field: {fieldPath: feld}, op, value: {timestampValue: new Date(z).toISOString()}}}} : {}), orderBy: [{field: {fieldPath: feld}, direction: 'DESCENDING'}], limit: SEITE}})}))
    .filter(y => y.document).map(({document: d}) => { const f = d.fields; return {id: d.name.split('/').pop(), t: f.t?.stringValue, ...(f.an ? {an: f.an.stringValue} : {}), x: f.x?.stringValue || '', uid: f.uid?.stringValue, z: Date.parse(f.z?.timestampValue), u: Date.parse(f.u?.timestampValue)}; });
  const stapel = async writes => holen(`${FS}:commit?key=${schluessel}`, {method: 'POST', headers: await kopf(), body: JSON.stringify({writes})});
  const RT = async (p, dazu = '') => `${rt.replace(/\/$/, '')}/${p.split('/').map(encodeURIComponent).join('/')}.json?auth=${encodeURIComponent(await C.marke())}${dazu}`, rtl = o => Object.entries(o || {}).filter(x => x[1]).map(([id, m]) => ({...m, id, x: m.x || ''})), JETZT = {'.sv': 'timestamp'};
  const PK = 'bnfl-probe-chat', pdb = () => { try { return JSON.parse(localStorage.getItem(PK)) || {}; } catch { return {}; } }, roh = m => Object.fromEntries(['t', 'an', 'x', 'uid', 'z', 'u'].filter(k => m[k] !== undefined).map(k => [k, m[k]]));
  const DB = {
    probe: {hole: async k => rtl(pdb()).filter(m => k === 'liga' ? !m.an : m.t === ich() || m.an === ich()), alt: async () => [], sende: async (id, m) => localStorage.setItem(PK, JSON.stringify({...pdb(), [id]: {...m, z: Date.now(), u: Date.now()}})), weg: async m => { const d = pdb(); d[m.id] = {...d[m.id], x: '', u: Date.now()}; localStorage.setItem(PK, JSON.stringify(d)); }},
    fs: {hole: k => frage(k, 'u', 'GREATER_THAN', Q[k].zuletzt), alt: (k, z) => frage(k, 'z', 'LESS_THAN', z),
      sende: async (id, m) => stapel(boxen(m).map(b => ({update: {name: dokName(fsPfad(m.an ? 'post' : 'liga', b, id)), fields: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, {stringValue: v}]))}, updateTransforms: ['z', 'u'].map(k => ({fieldPath: k, setToServerValue: 'REQUEST_TIME'})), currentDocument: {exists: false}}))),
      weg: async m => stapel(boxen(m).map(b => ({update: {name: dokName(fsPfad(m.an ? 'post' : 'liga', b, m.id)), fields: {x: {stringValue: ''}}}, updateMask: {fieldPaths: ['x']}, updateTransforms: [{fieldPath: 'u', setToServerValue: 'REQUEST_TIME'}], currentDocument: {exists: true}})))},
    rt: {hole: async k => rtl(await holen(await RT(pfad(k), `&orderBy="u"${Q[k].zuletzt ? `&startAt=${Q[k].zuletzt + 1}` : ''}&limitToLast=${SEITE}`))), alt: async (k, z) => rtl(await holen(await RT(pfad(k), `&orderBy="z"&endAt=${z - 1}&limitToLast=${SEITE}`))),
      sende: async (id, m) => m.an ? holen(await RT('post'), {method: 'PATCH', body: JSON.stringify(Object.fromEntries(boxen(m).map(b => [`${b}/${id}`, {...m, z: JETZT, u: JETZT}])))}) : holen(await RT(`chat/${id}`), {method: 'PUT', body: JSON.stringify({...m, z: JETZT, u: JETZT})}),
      weg: async m => m.an ? holen(await RT('post'), {method: 'PATCH', body: JSON.stringify(Object.fromEntries(boxen(m).map(b => [`${b}/${m.id}`, {...roh(m), x: '', u: JETZT}])))}) : holen(await RT(`chat/${m.id}`), {method: 'PATCH', body: JSON.stringify({x: '', u: JETZT})})}}[art];

  // Testseite: Bei offenem Chat kommt Neues ueber eine stehende Verbindung, sonst wird in Abstaenden nachgefragt. Der Zugang laeuft nach einer Stunde ab, deshalb wird rechtzeitig neu verbunden
  const zu = k => { Q[k].q?.close(); Q[k].q = null; };
  async function horche(k) {
    const s = Q[k], w = wer; zu(k); s.auf = s.lebt = Date.now(); const u = await RT(pfad(k), `&orderBy="u"&limitToLast=${SEITE}`); if (w !== wer || !hier()) return; const q = s.q = new EventSource(u);
    const f = e => { if (s.q !== q) return; s.lebt = Date.now(); const {path: p, data: d} = JSON.parse(e.data); if (!d) return; const [, id, feld] = p.split('/'); if (feld) { const m = s.M.get(id); if (m) nimm(k, [{...m, [feld]: d, ...(feld === 'u' ? {} : {u: m.u + .5})}]); return; } nimm(k, id && e.type === 'patch' ? [{...s.M.get(id), ...d, id}] : id ? rtl({[id]: d}) : e.type === 'patch' ? rtl(d).map(m => ({...s.M.get(m.id), ...m})) : rtl(d)); };
    q.addEventListener('put', f); q.addEventListener('patch', f); q.addEventListener('keep-alive', () => { s.lebt = Date.now(); }); for (const n of ['cancel', 'auth_revoked']) q.addEventListener(n, () => { if (s.q === q) zu(k); });
  }
  async function hole(k) {
    const s = Q[k]; if (s.holt) return; s.holt = true; const w = wer;
    try {
      const l = await DB.hole(k); if (w !== wer) return; if (!s.da && l.length < SEITE) s.alles = true; nimm(k, l); for (const m of l) s.zuletzt = Math.max(s.zuletzt, m.u || 0);
      const letzte = Math.max(0, ...[...s.M.values()].map(m => m.z)); s.naechst = Date.now() + (art === 'probe' ? 1500 : !hier() ? 9e4 : art === 'rt' ? 6e4 : k !== (raum ? 'post' : 'liga') ? 3e4 : Date.now() - letzte < 12e4 ? 6e3 : 15e3);
    } catch (e) { if (w === wer) { s.fehler = e.message === 'zu' ? 'zu' : 'netz'; s.naechst = Date.now() + (s.fehler === 'zu' ? 3e5 : 3e4); male(); } } finally { if (s === Q[k]) s.holt = false; }
  }
  setInterval(() => {
    const w = C.wer ? C.wer.team || C.wer.rolle : ''; if (w !== wer) { const erst = wer === null; wer = w; entwurf = {}; for (const k in Q) { zu(k); Q[k] = quelleNeu(); } if (hier() && !(erst && !w)) zeige(true); }
    if (!w || document.hidden || !navigator.onLine) return;
    for (const k of ich() ? ['liga', 'post'] : ['liga']) { const s = Q[k];
      if (art === 'rt') { if (!hier()) { if (s.q) { zu(k); s.naechst = Date.now() + 9e4; } } else if (s.da && !s.fehler && (!s.q || s.q.readyState === 2 || Date.now() - s.lebt > 75e3 || Date.now() - s.auf > 30e5) && Date.now() - s.auf > 4e3) horche(k).catch(() => {}); }
      if (Date.now() >= s.naechst) hole(k); }
    gelesen();
  }, 1000);
  const gleich = () => { if (art !== 'rt') for (const k in Q) if (Q[k].fehler !== 'zu') Q[k].naechst = 0; };
  addEventListener('hashchange', () => { if (hier()) { unten = true; wahl = ''; gleich(); } else document.documentElement.classList.remove('tippt'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { for (const k in Q) zu(k); } else if (hier()) gleich(); });

  // ---------- Anzeige
  const berlin = (z, o) => new Date(z).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', ...o}), tag = z => berlin(z, {day: 'numeric', month: 'numeric', year: 'numeric'}), uhr = z => berlin(z, {hour: '2-digit', minute: '2-digit'});
  const tagName = z => tag(z) === tag(Date.now()) ? 'Heute' : tag(z) === tag(Date.now() - TAG) ? 'Gestern' : berlin(z, {weekday: 'long', day: 'numeric', month: 'long'}), wann = z => tag(z) === tag(Date.now()) ? uhr(z) : tag(z) === tag(Date.now() - TAG) ? 'Gestern' : berlin(z, {day: 'numeric', month: 'numeric'});
  const text = s => esc(s).replace(/https:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https:\/\/(www\.)?/, '').slice(0, 40)}</a>`).replace(/\n/g, '<br>'), name = t => esc(nameIn(t, jetzt));
  function zeilen() {
    let v = null; return liste(raum).map(m => { const neuTag = !v || tag(v.z) !== tag(m.z), folgt = !neuTag && v.t === m.t && m.z - v.z < 3e5, mein = m.t === ich(), darf = mein || !raum && chef(); v = m;
      return `${neuTag ? `<li class="cht-t"><span>${tagName(m.z)}</span></li>` : ''}<li class="cht-m${mein ? ' ich' : ''}${folgt ? ' folgt' : ''}" style="${farbe(m.t)}">${mein ? '' : `<span class="cht-l">${folgt ? '' : logo(m.t, 80)}</span>`}<div class="cht-b"${darf ? ` data-chm="${esc(m.id)}"` : ''}>${folgt || mein || raum ? '' : `<b>${name(m.t)}</b>`}<p>${text(m.x)}</p><small>${uhr(m.z)}</small>${wahl === m.id ? '<button type="button" data-chweg>Löschen</button>' : ''}</div></li>`; }).join('');
  }
  // Gespraeche: Liga zuerst, dann die Coaches, zuletzt geschriebene vorn. Am Handy eine Reihe zum Wischen, am PC eine Liste mit der letzten Nachricht
  function leiste() {
    const e = $('#chg'); if (!e) return; const l = ['', ...coaches().map(t => [t, liste(t).at(-1)?.z || 0]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0])];
    const h = l.map(r => { const m = liste(r).at(-1), n = r === raum ? 0 : neuIn(r); return `<a href="${r ? url('chat', r) : '#chat'}"${r === raum ? ' aria-current="page"' : ''} style="${r ? farbe(r) : '--tb:#3b2cff'}"><span class="chg-l">${r ? logo(r, 80) : '<img class="logo" src="img/liga3d/BNFL.webp" alt="" width="60" height="80">'}</span><b>${r ? name(r) : 'Liga'}</b><em>${m ? `${m.t === ich() ? 'Du: ' : r ? '' : name(m.t) + ': '}${esc(m.x.slice(0, 60))}` : r ? '' : 'Alle Coaches'}</em>${m ? `<small>${wann(m.z)}</small>` : ''}${n ? `<b class="mp blau">${n > 99 ? '99+' : n}<span class="nur"> neu</span></b>` : ''}</a>`; }).join('');
    if (e._h === h) return; const erst = !e._h, x = e.scrollLeft; e._h = h; e.innerHTML = h; const a = e.querySelector('[aria-current]'); if (erst && a) { e.scrollLeft = a.offsetLeft - e.offsetLeft - (e.clientWidth - a.offsetWidth) / 2; e.scrollTop = Math.max(0, a.offsetTop - e.offsetTop - e.clientHeight / 2); } else e.scrollLeft = x;
  }
  function male() {
    leiste(); const e = $('#chl'); if (!e) return; const q = qVon(raum), h = q.fehler === 'zu' && !q.da ? '<li class="cht-i">Der Chat ist noch nicht freigeschaltet. Der Commissioner muss dafür einmal die Datenbank-Regeln aktualisieren.</li>' : !q.da ? `<li class="cht-i">${q.fehler ? 'Keine Verbindung. Es wird gleich noch einmal versucht.' : 'Nachrichten werden geladen …'}</li>`
      : (q.M.size && !q.alles ? '<li class="cht-i"><button type="button" class="knopf" data-chalt>Ältere laden</button></li>' : '') + (zeilen() || `<li class="cht-i">${raum ? `Noch keine Nachrichten mit ${name(raum)}.${C.vergeben && !C.vergeben[raum] ? '<br>Das Team hat sich noch nie angemeldet und sieht deine Nachricht erst nach dem ersten Login.' : ''}` : 'Noch keine Nachrichten. Schreib die erste.'}</li>`);
    if (e._h !== h) { e._h = h; e.innerHTML = h; if (unten) e.scrollTop = e.scrollHeight; } gelesen();
  }
  const knopf = () => { const t = $('#cht'), b = $('[data-chsend]'), z = $('#chz'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 132) + 'px'; b.disabled = sendet || !t.value.trim(); const r = MAX - t.value.length; z.textContent = r <= 80 ? `Noch ${r} Zeichen` : ''; };
  // Der Chat fuellt genau den Platz zwischen Kopf und Menue. Bei offener Tastatur treten Menue, LED-Anzeige und Gespraechsreihe zurueck
  // Das iPhone schiebt sonst die ganze Seite hoch, um das Textfeld zu zeigen, und meldet den Versatz dabei ungenau. Deshalb steht das Feld schon ueber der Tastatur,
  // bevor sie aufgeht (vor: bis wann diese Annahme gilt), und die Seite dahinter ist solange fest. Masse zaehlen von oben, nicht vom unteren Rand
  const HK = 'bnfl-tastatur', grob = matchMedia('(any-pointer:coarse)').matches, apfel = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; let vor = 0, voll = 0, breit = 0;
  const lage = () => innerWidth > innerHeight ? 'q' : 'h', frei = () => { let x = {}; try { x = JSON.parse(localStorage.getItem(HK)) || {}; } catch {} const h = x[lage()]; return h > 120 && h < voll - 80 ? h : Math.round(voll * (lage() === 'h' ? .5 : .4)); };
  const merkeFrei = h => { try { const x = JSON.parse(localStorage.getItem(HK)) || {}; if (x[lage()] !== h) { x[lage()] = h; localStorage.setItem(HK, JSON.stringify(x)); } } catch {} };
  function passe() {
    const e = $('.cht'); if (!e) { document.documentElement.classList.remove('tippt'); return; } const v = window.visualViewport, t = $('#cht'), an = !!t && document.activeElement === t, hoch = v ? v.height * v.scale : innerHeight; if (!grob || !an || breit !== innerWidth) { breit = innerWidth; voll = innerHeight; } else voll = Math.max(voll, innerHeight);
    const echt = an && !!v && hoch < voll - 80; if (echt) { vor = 0; if (v.scale < 1.02) merkeFrei(Math.round(v.height)); } const tippt = echt || Date.now() < vor; document.documentElement.classList.toggle('tippt', tippt); if (tippt && (scrollY || echt && v.offsetTop > 1 && v.scale < 1.02)) scrollTo({left: 0, top: 0, behavior: 'instant'});
    const k = $('body>header').getBoundingClientRect();
    const band = getComputedStyle(document.documentElement).getPropertyValue('--band') || '0px', oben = document.documentElement.matches('.bandoben:not(.ledspitze)'); const ab = echt ? Math.max(0, v.offsetTop, v.pageTop - scrollY) : 0, o = Math.max(ab, k.bottom) + 6; e.style.top = tippt ? `${o}px` : `calc(${Math.round(k.bottom + 14)}px + ${oben ? band : '0px'})`; e.style.bottom = tippt ? 'auto' : ''; e.style.height = tippt ? `${Math.max(110, ab + (echt ? v.height : frei()) - 6 - o)}px` : ''; const l = $('#chl'); if (unten && l) l.scrollTop = l.scrollHeight;
  }
  async function sende() {
    const t = $('#cht'), x = t?.value.trim().slice(0, MAX), r = raum; if (!x || sendet) return; sendet = true; knopf(); const id = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join(''), m = {t: ich(), ...(r ? {an: r} : {}), x, uid: C.uid?.() || 'probe'}, k = r ? 'post' : 'liga';
    try { await DB.sende(id, m); window.MITT?.klingel(r); entwurf[r] = ''; if (raum === r) { if ($('#cht')) $('#cht').value = ''; if ($('#chf')) $('#chf').textContent = ''; unten = true; } if (art === 'rt') { if (!Q[k].M.has(id)) nimm(k, [{...m, id, z: Date.now(), u: Date.now()}]); } else { Q[k].naechst = 0; await hole(k); } }
    catch (e) { const f = $('#chf'); if (f && raum === r) f.textContent = e.message === 'zu' ? 'Senden nicht erlaubt. Der Chat ist noch nicht freigeschaltet oder dein Login ist abgelaufen.' : 'Nicht gesendet. Prüfe die Verbindung und versuche es noch einmal.'; }
    sendet = false; knopf(); $('#cht')?.focus({preventScroll: true});
  }
  S.chat = r => {
    raum = ich() && r !== ich() && T[r]?.aktiv ? r : ''; if (!C.wer) return '<section class="band b"><h1>Chat</h1><p>Der Chat ist nur für die Coaches der Liga. Melde dich mit deinem Team an, um mitzulesen und zu schreiben.</p><p><a class="knopf voll" href="#anmelden">Zum Coach-Login</a></p></section>';
    const an = raum ? `Nachricht an ${name(raum)}` : 'Nachricht an die Liga';
    return `<h1 class="nur">Chat${raum ? ` mit ${name(raum)}` : ''}</h1><section class="cht${ich() ? '' : ' nurliga'}" aria-label="Chat">${ich() ? '<nav id="chg" aria-label="Gespräche"></nav>' : ''}<ol id="chl" tabindex="0" aria-live="polite" aria-label="Nachrichten"></ol>${ich() ? `<form class="cht-f"><p id="chf" role="alert"></p><textarea id="cht" rows="1" maxlength="${MAX}" placeholder="${an}" aria-label="${an}" enterkeyhint="send"></textarea><button type="submit" data-chsend aria-label="Senden" disabled><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/></svg></button><small id="chz"></small></form>` : ''}</section>`;
  };
  // Nach dem Aufbau der Seite: Liste fuellen, Entwurf zurueckholen
  new MutationObserver(() => { const l = $('#chl'); if (!l || l._an) return; l._an = true; l.addEventListener('scroll', () => { unten = l.scrollHeight - l.scrollTop - l.clientHeight < 60; }, {passive: true}); const t = $('#cht'); if (t) { t.value = entwurf[raum] || ''; knopf(); } passe(); male(); }).observe(document.getElementById('inhalt'), {childList: true});
  document.addEventListener('submit', e => { if (e.target.matches('.cht-f')) { e.preventDefault(); sende(); } });
  document.addEventListener('input', e => { if (e.target.id === 'cht') { entwurf[raum] = e.target.value; knopf(); } });
  document.addEventListener('keydown', e => { if (e.target.id === 'cht' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sende(); } });
  document.addEventListener('click', async e => {
    if (!hier()) return; const m = e.target.closest('[data-chm]'), k = raum ? 'post' : 'liga', q = Q[k];
    if (e.target.closest('[data-chweg]')) { const x = q.M.get(m.dataset.chm); try { await DB.weg(x); q.M.set(x.id, {...x, x: ''}); wahl = ''; male(); } catch { $('#chf') && ($('#chf').textContent = 'Nicht gelöscht. Versuche es noch einmal.'); } return; }
    if (e.target.closest('[data-chalt]')) { const l = $('#chl'), h = l.scrollHeight, n = liste(raum).length; e.target.disabled = true; unten = false; try { for (let i = 0; i < 5 && !q.alles && liste(raum).length === n; i++) { const x = await DB.alt(k, Math.min(...[...q.M.values()].map(y => y.z))); if (x.length < SEITE) q.alles = true; nimm(k, x); } male(); l.scrollTop += l.scrollHeight - h; } catch { e.target.disabled = false; } return; }
    if (e.target.closest('.cht-b a')) return; const n = m && wahl !== m.dataset.chm ? m.dataset.chm : ''; if (n !== wahl) { wahl = n; male(); }
  });
  // Senden laesst die Tastatur offen: Das Textfeld bleibt markiert
  document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-chsend]')) e.preventDefault(); });
  let tipp = null, y0 = 0; document.addEventListener('touchstart', e => { const f = e.touches[0]; y0 = f.clientY; tipp = apfel && e.touches.length === 1 && e.target.id === 'cht' && document.activeElement !== e.target ? [f.clientX, f.clientY, Date.now()] : null; }, {passive: true});
  document.addEventListener('touchend', e => {
    if (!tipp) return; const [x, y, z] = tipp, f = e.changedTouches[0]; tipp = null; if (Math.hypot(f.clientX - x, f.clientY - y) > 10 || Date.now() - z > 450 || !e.cancelable) return;
    e.preventDefault(); const t = $('#cht'); vor = Date.now() + 900; passe(); t.focus({preventScroll: true}); t.setSelectionRange(t.value.length, t.value.length); setTimeout(passe, 950);
  }, {passive: false});
  // Solange getippt wird, rollt nur die Nachrichtenliste (oder ein langes Textfeld), nie die Seite dahinter
  document.addEventListener('touchmove', e => {
    if (!document.documentElement.classList.contains('tippt') || !e.cancelable || e.touches.length > 1) return; const r = e.target.closest?.('#chl,#cht'), d = e.touches[0].clientY - y0;
    if (!r || r.scrollHeight <= r.clientHeight + 2 || d > 0 && r.scrollTop <= 0 || d < 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 1) e.preventDefault();
  }, {passive: false});
  document.addEventListener('focusout', e => { if (e.target.id === 'cht') vor = 0; });
  for (const [o, n] of [[window, 'resize'], [window.visualViewport, 'resize'], [window.visualViewport, 'scroll'], [document, 'focusin']]) o?.addEventListener(n, passe); document.addEventListener('focusout', () => setTimeout(passe, 60)); setInterval(() => { if (hier() && !document.hidden) passe(); }, 1000);
  return {neu};
};
