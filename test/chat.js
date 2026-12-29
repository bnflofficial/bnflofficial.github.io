'use strict';
// Liga-Chat: alle Coaches schreiben in einen gemeinsamen Raum (#chat). Lesen und Schreiben geht nur mit Coach-Login, das pruefen die Schutzregeln der Datenbank.
// Hauptseite: Firestore, dort wird in Abstaenden nachgefragt. Testseite: Realtime Database mit stehender Verbindung. Am eigenen Rechner ohne Datenbank: nur dieser Browser.
// Nachricht = {t: Team, x: Text, z: geschrieben, u: zuletzt geaendert, uid}. Geloescht heisst: x ist leer, so bekommen es auch die anderen mit.
window.CHAT = ({S, esc, logo, farbe, nameIn, jetzt, zeige}) => {
  const C = window.Cloud, {projekt, schluessel, db: rt} = window.CLOUD || {}, art = C.probe ? 'probe' : rt ? 'rt' : 'fs', SEITE = 60, MAX = 500, GEL = 'bnfl-chat-gelesen', TAG = 864e5;
  let M = new Map(), wer = null, da = false, fehler = '', naechst = 0, zuletzt = 0, holt = false, alles = false, entwurf = '', wahl = '', unten = true, quelle = null, lebt = 0, auf = 0, sendet = false;
  const hier = () => /^#chat(-|$)/.test(location.hash), ich = () => C.wer?.team || '', chef = () => C.wer?.rolle === 'admin' || !!window.FAN && !FAN.nur && FAN.commish() && ich() === FAN.HAUPT, $ = s => document.querySelector(s);
  const lies = () => { try { return JSON.parse(localStorage.getItem(GEL)) || {}; } catch { return {}; } }, seit = () => lies()[ich()] ?? Date.now() - TAG;
  const liste = () => [...M.values()].filter(m => m.x).sort((a, b) => a.z - b.z), neu = () => ich() && da ? liste().filter(m => m.t !== ich() && m.z > seit()).length : 0;
  const gelesen = () => { const l = liste(), z = l.length ? l[l.length - 1].z : 0; if (!hier() || document.hidden || !ich() || !unten || z <= seit()) return; try { localStorage.setItem(GEL, JSON.stringify({...lies(), [ich()]: z})); } catch {} window.MP?.male?.(); };
  const nimm = l => { let n = 0; for (const m of l) { if (!m?.t || !m.z) continue; const a = M.get(m.id); if (!a || a.u !== m.u || a.x !== m.x) { M.set(m.id, m); n++; } } da = true; fehler = ''; if (n) window.MP?.male?.(); male(); };
  const holen = async (u, o) => { const r = await fetch(u, {cache: 'no-store', ...o}); if (!r.ok) throw Object.assign(Error(r.status === 401 || r.status === 403 ? 'zu' : 'netz'), {art: r.status}); return r.json(); };

  // ---------- Datenbank
  const FS = `https://firestore.googleapis.com/v1/projects/${projekt}/databases/(default)/documents`, kopf = async () => ({'Content-Type': 'application/json', Authorization: `Bearer ${await C.marke()}`}), dokName = id => `projects/${projekt}/databases/(default)/documents/chat/${id}`;
  const frage = async (feld, op, z) => (await holen(`${FS}:runQuery?key=${schluessel}`, {method: 'POST', headers: await kopf(), body: JSON.stringify({structuredQuery: {from: [{collectionId: 'chat'}], ...(z ? {where: {fieldFilter: {field: {fieldPath: feld}, op, value: {timestampValue: new Date(z).toISOString()}}}} : {}), orderBy: [{field: {fieldPath: feld}, direction: 'DESCENDING'}], limit: SEITE}})}))
    .filter(y => y.document).map(({document: d}) => { const f = d.fields; return {id: d.name.split('/').pop(), t: f.t?.stringValue, x: f.x?.stringValue || '', uid: f.uid?.stringValue, z: Date.parse(f.z?.timestampValue), u: Date.parse(f.u?.timestampValue)}; });
  const RT = async (p, dazu = '') => `${rt.replace(/\/$/, '')}/${p}.json?auth=${encodeURIComponent(await C.marke())}${dazu}`, rtl = o => Object.entries(o || {}).filter(x => x[1]).map(([id, m]) => ({...m, id, x: m.x || ''})), JETZT = {'.sv': 'timestamp'};
  const PK = 'bnfl-probe-chat', pdb = () => { try { return JSON.parse(localStorage.getItem(PK)) || {}; } catch { return {}; } };
  const DB = {
    probe: {hole: async () => rtl(pdb()), alt: async () => [], sende: async (id, m) => localStorage.setItem(PK, JSON.stringify({...pdb(), [id]: {...m, z: Date.now(), u: Date.now()}})), weg: async id => { const d = pdb(); d[id] = {...d[id], x: '', u: Date.now()}; localStorage.setItem(PK, JSON.stringify(d)); }},
    fs: {hole: () => frage('u', 'GREATER_THAN', zuletzt), alt: z => frage('z', 'LESS_THAN', z),
      sende: async (id, m) => holen(`${FS}:commit?key=${schluessel}`, {method: 'POST', headers: await kopf(), body: JSON.stringify({writes: [{update: {name: dokName(id), fields: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, {stringValue: v}]))}, updateTransforms: ['z', 'u'].map(k => ({fieldPath: k, setToServerValue: 'REQUEST_TIME'})), currentDocument: {exists: false}}]})}),
      weg: async id => holen(`${FS}:commit?key=${schluessel}`, {method: 'POST', headers: await kopf(), body: JSON.stringify({writes: [{update: {name: dokName(id), fields: {x: {stringValue: ''}}}, updateMask: {fieldPaths: ['x']}, updateTransforms: [{fieldPath: 'u', setToServerValue: 'REQUEST_TIME'}], currentDocument: {exists: true}}]})})},
    rt: {hole: async () => rtl(await holen(await RT('chat', `&orderBy="u"&limitToLast=${SEITE}`))), alt: async z => rtl(await holen(await RT('chat', `&orderBy="z"&endAt=${z - 1}&limitToLast=${SEITE}`))),
      sende: async (id, m) => holen(await RT(`chat/${id}`), {method: 'PUT', body: JSON.stringify({...m, z: JETZT, u: JETZT})}), weg: async id => holen(await RT(`chat/${id}`), {method: 'PATCH', body: JSON.stringify({x: '', u: JETZT})})}}[art];

  // Testseite: Neues kommt ueber eine stehende Verbindung. Der Zugang laeuft nach einer Stunde ab, deshalb wird rechtzeitig neu verbunden
  const zu = () => { quelle?.close(); quelle = null; };
  async function horche() {
    zu(); auf = lebt = Date.now(); const q = quelle = new EventSource(await RT('chat', `&orderBy="u"&limitToLast=${SEITE}`)), k = e => { lebt = Date.now(); const {path: p, data: d} = JSON.parse(e.data); if (!d) return; const id = p.split('/')[1]; nimm(!id ? rtl(d) : p.split('/')[2] ? [] : rtl({[id]: d})); if (id && e.type === 'patch') naechst = 0; };
    q.addEventListener('put', k); q.addEventListener('patch', k); q.addEventListener('keep-alive', () => { lebt = Date.now(); }); for (const n of ['cancel', 'auth_revoked']) q.addEventListener(n, () => { if (quelle === q) zu(); });
  }
  async function hole() {
    if (holt) return; holt = true; const w = wer;
    try {
      const l = await DB.hole(); if (w !== wer) return; if (!da && l.length < SEITE) alles = true; nimm(l); for (const m of l) zuletzt = Math.max(zuletzt, m.u || 0);
      const letzte = liste().at(-1)?.z || 0; naechst = Date.now() + (art === 'probe' ? 1500 : art === 'rt' ? 36e5 : !hier() ? 9e4 : Date.now() - letzte < 12e4 ? 6e3 : 15e3); if (art === 'rt' && !quelle) await horche();
    } catch (e) { fehler = e.message === 'zu' ? 'zu' : 'netz'; naechst = Date.now() + (fehler === 'zu' ? 3e5 : 3e4); male(); } finally { holt = false; }
  }
  setInterval(() => {
    const w = C.wer ? C.wer.team || C.wer.rolle : ''; if (w !== wer) { const erst = wer === null; wer = w; M = new Map(); da = alles = false; zuletzt = naechst = 0; fehler = ''; zu(); if (hier() && !(erst && !w)) zeige(true); }
    if (!w || document.hidden || !navigator.onLine) return; if (art === 'rt' && da && !fehler && (!quelle || quelle.readyState === 2 || Date.now() - lebt > 75e3 || Date.now() - auf > 30e5)) { if (Date.now() - auf > 4e3) horche().catch(() => {}); }
    if (Date.now() >= naechst) hole(); gelesen();
  }, 1000);
  addEventListener('hashchange', () => { if (hier()) { unten = true; wahl = ''; if (art === 'fs') naechst = 0; } else document.documentElement.classList.remove('tippt'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) naechst = Math.min(naechst, art === 'fs' ? 0 : naechst); });

  // ---------- Anzeige
  const berlin = (z, o) => new Date(z).toLocaleString('de-DE', {timeZone: 'Europe/Berlin', ...o}), tag = z => berlin(z, {day: 'numeric', month: 'numeric', year: 'numeric'}), uhr = z => berlin(z, {hour: '2-digit', minute: '2-digit'});
  const tagName = z => tag(z) === tag(Date.now()) ? 'Heute' : tag(z) === tag(Date.now() - TAG) ? 'Gestern' : berlin(z, {weekday: 'long', day: 'numeric', month: 'long'});
  const text = s => esc(s).replace(/https:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https:\/\/(www\.)?/, '').slice(0, 40)}</a>`).replace(/\n/g, '<br>');
  function zeilen() {
    let v = null; return liste().map(m => { const neuTag = !v || tag(v.z) !== tag(m.z), folgt = !neuTag && v.t === m.t && m.z - v.z < 3e5, mein = m.t === ich(), darf = mein || chef(); v = m;
      return `${neuTag ? `<li class="cht-t"><span>${tagName(m.z)}</span></li>` : ''}<li class="cht-m${mein ? ' ich' : ''}${folgt ? ' folgt' : ''}" style="${farbe(m.t)}">${mein ? '' : `<span class="cht-l">${folgt ? '' : logo(m.t, 80)}</span>`}<div class="cht-b"${darf ? ` data-chm="${esc(m.id)}"` : ''}>${folgt || mein ? '' : `<b>${esc(nameIn(m.t, jetzt))}</b>`}<p>${text(m.x)}</p><small>${uhr(m.z)}</small>${wahl === m.id ? '<button type="button" data-chweg>Löschen</button>' : ''}</div></li>`; }).join('');
  }
  function male() {
    const e = $('#chl'); if (!e) return; const h = fehler === 'zu' && !da ? '<li class="cht-i">Der Chat ist noch nicht freigeschaltet. Der Commissioner muss dafür einmal die Datenbank-Regeln aktualisieren.</li>' : !da ? `<li class="cht-i">${fehler ? 'Keine Verbindung. Es wird gleich noch einmal versucht.' : 'Nachrichten werden geladen …'}</li>`
      : (M.size && !alles ? '<li class="cht-i"><button type="button" class="knopf" data-chalt>Ältere laden</button></li>' : '') + (zeilen() || '<li class="cht-i">Noch keine Nachrichten. Schreib die erste.</li>');
    if (e._h !== h) { e._h = h; e.innerHTML = h; if (unten) e.scrollTop = e.scrollHeight; } gelesen();
  }
  const knopf = () => { const t = $('#cht'), b = $('[data-chsend]'), z = $('#chz'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 132) + 'px'; b.disabled = sendet || !t.value.trim(); const r = MAX - t.value.length; z.textContent = r <= 80 ? `Noch ${r} Zeichen` : ''; };
  // Der Chat fuellt genau den Platz zwischen Kopf und Menue. Bei offener Tastatur treten Menue und LED-Anzeige zurueck
  function passe() {
    const e = $('.cht'); if (!e) return; const v = window.visualViewport, t = $('#cht'), tippt = document.activeElement === t && !!v && v.height * v.scale < innerHeight - 80, k = $('body>header').getBoundingClientRect(); document.documentElement.classList.toggle('tippt', tippt);
    const band = getComputedStyle(document.documentElement).getPropertyValue('--band') || '0px', oben = document.documentElement.classList.contains('bandoben'); e.style.top = tippt ? `${Math.max(v.offsetTop + 6, k.bottom + 6)}px` : `calc(${Math.round(k.bottom + 14)}px + ${oben ? band : '0px'})`; e.style.bottom = tippt ? `${Math.max(0, innerHeight - v.offsetTop - v.height) + 6}px` : ''; const l = $('#chl'); if (unten && l) l.scrollTop = l.scrollHeight;
  }
  async function sende() {
    const t = $('#cht'), x = t?.value.trim(); if (!x || sendet) return; sendet = true; knopf(); const id = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');
    try { await DB.sende(id, {t: ich(), x: x.slice(0, MAX), uid: C.uid?.() || 'probe'}); entwurf = ''; if ($('#cht')) $('#cht').value = ''; unten = true; $('#chf').textContent = ''; if (art === 'rt') nimm([{id, t: ich(), x: x.slice(0, MAX), z: Date.now(), u: Date.now()}]); else { naechst = 0; await hole(); } }
    catch (e) { const f = $('#chf'); if (f) f.textContent = e.message === 'zu' ? 'Senden nicht erlaubt. Der Chat ist noch nicht freigeschaltet oder dein Login ist abgelaufen.' : 'Nicht gesendet. Prüfe die Verbindung und versuche es noch einmal.'; }
    sendet = false; knopf(); $('#cht')?.focus({preventScroll: true});
  }
  S.chat = () => !C.wer ? '<section class="band b"><h1>Chat</h1><p>Der Chat ist nur für die Coaches der Liga. Melde dich mit deinem Team an, um mitzulesen und zu schreiben.</p><p><a class="knopf voll" href="#anmelden">Zum Coach-Login</a></p></section>'
    : `<h1 class="nur">Chat</h1><section class="cht" aria-label="Liga-Chat"><ol id="chl" tabindex="0" aria-live="polite" aria-label="Nachrichten"></ol>${ich() ? `<form class="cht-f"><p id="chf" role="alert"></p><textarea id="cht" rows="1" maxlength="${MAX}" placeholder="Nachricht an die Liga" aria-label="Nachricht an die Liga" enterkeyhint="send"></textarea><button type="submit" data-chsend aria-label="Senden" disabled><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/></svg></button><small id="chz"></small></form>` : ''}</section>`;
  // Nach dem Aufbau der Seite: Liste fuellen, Entwurf zurueckholen
  new MutationObserver(() => { const l = $('#chl'); if (!l || l._an) return; l._an = true; l.addEventListener('scroll', () => { unten = l.scrollHeight - l.scrollTop - l.clientHeight < 60; }, {passive: true}); const t = $('#cht'); if (t) { t.value = entwurf; knopf(); } passe(); male(); }).observe(document.getElementById('inhalt'), {childList: true});
  document.addEventListener('submit', e => { if (e.target.matches('.cht-f')) { e.preventDefault(); sende(); } });
  document.addEventListener('input', e => { if (e.target.id === 'cht') { entwurf = e.target.value; knopf(); } });
  document.addEventListener('keydown', e => { if (e.target.id === 'cht' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sende(); } });
  document.addEventListener('click', async e => {
    if (!hier()) return; const m = e.target.closest('[data-chm]');
    if (e.target.closest('[data-chweg]')) { const id = m.dataset.chm; try { await DB.weg(id); M.set(id, {...M.get(id), x: ''}); wahl = ''; male(); } catch { $('#chf') && ($('#chf').textContent = 'Nicht gelöscht. Versuche es noch einmal.'); } return; }
    if (e.target.closest('[data-chalt]')) { const l = $('#chl'), h = l.scrollHeight, a = liste()[0]?.z || Math.min(...[...M.values()].map(y => y.z)); try { const x = await DB.alt(a); if (x.length < SEITE) alles = true; unten = false; nimm(x); l.scrollTop += l.scrollHeight - h; } catch {} return; }
    if (e.target.closest('.cht-b a')) return; const n = m && wahl !== m.dataset.chm ? m.dataset.chm : ''; if (n !== wahl) { wahl = n; male(); }
  });
  for (const [o, n] of [[window, 'resize'], [window.visualViewport, 'resize'], [window.visualViewport, 'scroll'], [document, 'focusin']]) o?.addEventListener(n, passe); document.addEventListener('focusout', () => setTimeout(passe, 60)); setInterval(() => { if (hier() && !document.hidden) passe(); }, 1000);
  return {neu};
};
