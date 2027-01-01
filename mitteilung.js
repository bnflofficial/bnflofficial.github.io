'use strict';
// Mitteilungen aufs Geraet, auch wenn die App zu ist. Hier: Anmeldung des Geraets, Seite #mitteilungen und die Lage der Liga fuer den Versand.
// Verschickt wird auf dem Server (.github/mitteilungen). Die Adresse des Geraets liegt nur verschluesselt in der Datenbank, oeffnen kann sie allein der Server.
// push.json enthaelt die oeffentlichen Schluessel: v = Absender der Mitteilungen, k = Verschluesselung. Fehlt die Datei, bleibt alles unsichtbar.
window.MITTEILUNG = ({S, SL, O, G, T, X, LIVE, NF, jetzt, esc, sp, zahl, farbe, logo, url, runde, zeige}) => {
  const FAN_NUR = !!window.FAN?.nur, ALT5 = ['td', 'ende', 'aus', 'trade', 'waiver'], KEY = 'bnfl-push', ARTEN = [['td', 'Touchdown und Field Goal', 'Wenn einer deiner Starter punktet'], ['ende', 'Endstand', 'Sobald dein Match vorbei ist'], ['aus', 'Starter fällt aus', 'Wenn ein Starter vor dem Kickoff OUT ist'], ['trade', 'Trade-Angebot', 'Wenn dir jemand einen Trade anbietet'], ['waiver', 'Waiver-Ergebnis', 'Wenn über deinen Antrag entschieden ist'],
    ['chat', 'Chat', 'Neue Nachricht im Liga-Chat oder an dich'], ['bald', 'Wichtige Termine', FAN_NUR ? 'Vor Spielwoche, Trade Deadline, Keeperday und Draft' : 'Vor Spielwoche, Waiver, Trade Deadline, Keeperday und Draft'], ['news', 'News zu deinem Team', 'Verletzungen und Meldungen zu deinen Spielern'], ['nfl', 'News aus der NFL', 'Trades und große Schlagzeilen']].filter(a => !window.FAN?.nur || a[0] !== 'trade');  // v1 liest nur aus Sleeper, dort sind Angebote nicht sichtbar
  const lies = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, merke = x => { try { x ? localStorage.setItem(KEY, JSON.stringify(x)) : localStorage.removeItem(KEY); } catch {} };
  const team = () => window.Cloud?.wer?.team || '', hier = () => location.hash === '#mitteilungen', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), roh = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const kann = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, apfel = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1, alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let K = null, N = null, beschaeftigt = false, wahl = lies()?.arten || ARTEN.map(a => a[0]);
  // Kommt eine neue Art dazu, ist sie auf schon angemeldeten Geraeten eingeschaltet. kenn = Arten, die dieses Geraet schon kannte
  const fehlt = x => ARTEN.map(a => a[0]).filter(k => !(x.kenn || ALT5).includes(k)); { const x = lies(); if (x) wahl = [...wahl, ...fehlt(x)]; }
  const neu = () => { if (hier()) zeige(true); };

  // Verschluesselt fuer den Server: eigener Schluessel je Vorgang, ECDH P-256, HKDF, AES-GCM
  async function packe(o) {
    const c = crypto.subtle, p = await c.generateKey({name: 'ECDH', namedCurve: 'P-256'}, false, ['deriveBits']), k = await c.importKey('raw', roh(K.k), {name: 'ECDH', namedCurve: 'P-256'}, false, []), g = await c.deriveBits({name: 'ECDH', public: k}, p.privateKey, 256);
    const a = await c.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('bnfl-push')}, await c.importKey('raw', g, 'HKDF', false, ['deriveKey']), {name: 'AES-GCM', length: 256}, false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
    return JSON.stringify({e: b64(await c.exportKey('raw', p.publicKey)), i: b64(iv), d: b64(await c.encrypt({name: 'AES-GCM', iv}, a, new TextEncoder().encode(JSON.stringify(o))))});
  }
  const bereit = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(() => n(Error('Die App ist noch nicht bereit. Lade sie einmal neu.')), 9000))]);
  // Ablage: v2 in der Testdatenbank, v1 in der Hauptdatenbank, am eigenen Rechner nirgends
  const lege = (t, g, x) => window.NETZ ? NETZ.setze(`push/${t}/${g}`, x) : Cloud.setzePush ? Cloud.setzePush(t, g, x) : Promise.resolve(), nummer = async t => String((window.NETZ ? (await NETZ.hole(`coach/${t}`))?.nr : await Cloud.nummer?.(t)) ?? '1');
  async function speichere(abo, arten, t, g) {
    await lege(t, g, await packe({abo: abo.toJSON(), arten, nr: await nummer(t)})); merke({t, g, arten, kenn: ARTEN.map(a => a[0]), v: K.v, e: abo.endpoint, z: Date.now()});
  }
  async function an() {
    if (await Notification.requestPermission() !== 'granted') throw Error('Dein Gerät erlaubt keine Mitteilungen. Schalte sie in den Einstellungen des Geräts für diese App ein.');
    const t = team(), r = await bereit(); let abo = await r.pushManager.getSubscription(); if (abo && b64(abo.options.applicationServerKey || new ArrayBuffer(0)) !== K.v) { await abo.unsubscribe(); abo = null; }
    abo ??= await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: roh(K.v)});
    await speichere(abo, wahl, t, lies()?.g || Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join(''));
  }
  async function aus(auchDatenbank) {
    const x = lies(); merke(null); if (!kann || !x) return; const r = await navigator.serviceWorker.getRegistration(), abo = await r?.pushManager.getSubscription(); await abo?.unsubscribe().catch(() => {});  // ab hier kommt nichts mehr an, auch wenn der Eintrag noch steht
    if (auchDatenbank) await lege(x.t, x.g, null).catch(() => {});
  }
  // Beim Oeffnen: Hat das Geraet eine neue Adresse bekommen oder der Server neue Schluessel, wird still neu angemeldet. Nach dem Abmelden bekommt dieses Geraet nichts mehr
  let geprueft = '';
  async function abgleich() {
    const x = lies(); if (!K || !kann || !x || !window.Cloud?.bereit) return; const t = team(); if (geprueft === t) return;
    if (!t) { if (Cloud.wer === null && abgleich.war) { geprueft = t; await aus(false); neu(); } return; } geprueft = t; if (x.t !== t) { await aus(false); return neu(); }
    if (Notification.permission !== 'granted') { await aus(true); return neu(); }
    try { const r = await bereit(), abo = await r.pushManager.getSubscription(); if (!abo || abo.endpoint !== x.e || x.v !== K.v || fehlt(x).length || Date.now() - x.z > 7 * 864e5) await an(); } catch { geprueft = ''; }
  }
  setInterval(() => { if (document.hidden) return; if (team()) abgleich.war = true; abgleich().catch(() => {}); }, 4000);

  S.mitteilungen = () => {
    const t = team(), x = lies(), ein = !!x && x.t === t, m = N ? `<p class="esm${N.s ? ' schlecht' : ''}" role="status">${esc(N.t)}</p>` : ''; N = null;
    const kopf = text => `<section class="band b"${t ? ` style="${farbe(t)}"` : ''}><h1>Mitteilungen</h1><p>${text}</p>${m}</section>`;
    if (!K) return kopf('Die Mitteilungen werden gerade eingerichtet.');
    if (!t) return `${kopf('Melde dich mit deinem Team an, dann bekommst du Mitteilungen auf dieses Gerät.')}<section class="band"><p class="wahl"><a class="knopf voll" href="#anmelden">Anmelden</a></p></section>`;
    if (apfel && !alsApp) return `${kopf('Auf dem iPhone und iPad gibt es Mitteilungen nur für Apps auf dem Home-Bildschirm.')}<section class="band"><h2>So geht es</h2><ol class="mtl"><li>Öffne diese Seite in Safari und tippe auf Teilen.</li><li>Wähle „Zum Home-Bildschirm“.</li><li>Öffne die App vom Home-Bildschirm, melde dich an und schalte hier die Mitteilungen ein.</li></ol></section>`;
    if (!kann) return kopf('Dieser Browser kann keine Mitteilungen empfangen.');
    return `${kopf(ein ? 'Dieses Gerät bekommt Mitteilungen, auch wenn die App geschlossen ist.' : 'Bekomme das Wichtigste zu deinem Team, auch wenn die App geschlossen ist.')}
      <section class="band"><div class="mta">${ARTEN.map(([k, n, u]) => `<div><span><b>${n}</b><small>${u}</small></span><button type="button" class="esw" role="switch" aria-checked="${wahl.includes(k)}" aria-label="${n}" data-mt="${k}" ${beschaeftigt ? 'disabled' : ''}><i></i></button></div>`).join('')}</div>
      <p class="wahl">${ein ? `<button type="button" class="knopf" data-mt="probe">Probe anzeigen</button>${window.NETZ || Cloud.setzePush ? '<button type="button" class="knopf" data-mt="server">Test vom Server</button>' : ''}<button type="button" class="knopf" data-mt="weg" ${beschaeftigt ? 'disabled' : ''}>Ausschalten</button>` : `<button type="button" class="knopf voll" data-mt="ein" ${beschaeftigt ? 'disabled' : ''}>${beschaeftigt ? 'Wird eingeschaltet …' : 'Mitteilungen einschalten'}</button>`}</p>
      <p class="leise">Während der NFL-Spiele kommen Mitteilungen meist innerhalb einer Minute, sonst nach 1 bis 3 Minuten. Zwischen 0 und 8 Uhr kann es länger dauern. News und Termine kommen nur zwischen 8 und 23 Uhr. Die Wahl gilt nur für dieses Gerät.${window.NETZ || Cloud.setzePush ? '' : ' Am eigenen Rechner gibt es keinen Versand, nur die Probe.'}</p></section>`;
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('[data-mt]'); if (!b || beschaeftigt) return; const k = b.dataset.mt, x = lies();
    try {
      if (k === 'probe') return await (await bereit()).showNotification('PROBE', {body: 'SO SEHEN DEINE MITTEILUNGEN AUS.', icon: 'img/app/app-192.png', tag: 'probe', data: {url: '#mitteilungen'}});
      if (k === 'server') { await klingel('', true); N = {t: 'Test angefordert. Schließe jetzt die App, die Mitteilung kommt meist nach 1 bis 3 Minuten.'}; return; }
      if (ARTEN.some(a => a[0] === k)) { const vor = wahl; wahl = wahl.includes(k) ? wahl.filter(y => y !== k) : [...wahl, k]; if (!x) return neu(); beschaeftigt = true; neu(); try { const abo = await (await bereit()).pushManager.getSubscription(); if (!abo) throw Error('Schalte die Mitteilungen bitte noch einmal ein.'); await speichere(abo, wahl, x.t, x.g); } catch (f) { wahl = vor; throw f; } }
      else { beschaeftigt = true; neu(); if (k === 'ein') { await an(); N = {t: 'Mitteilungen sind eingeschaltet.'}; } else { await aus(true); N = {t: 'Mitteilungen sind ausgeschaltet.'}; } }
    } catch (f) { N = {t: f.message || 'Das hat nicht geklappt.', s: true}; } finally { if (beschaeftigt || N) { beschaeftigt = false; neu(); } }
  });

  // ---------- Klingel fuer den Chat: Der Server darf Nachrichten nicht lesen. Deshalb hinterlegt das sendende Geraet im eigenen Team einen verschluesselten Zettel: wem es wann geschrieben hat, nie was
  const KL = 'bnfl-klingel';
  async function klingel(an, test) {  // test: bittet den Server um eine echte Mitteilung an die Geraete des eigenen Teams
    const t = team(); if (!K || !t || !(window.NETZ || Cloud.setzePush)) return;
    try {
      let x = null; try { x = JSON.parse(localStorage.getItem(KL)); } catch {} if (x?.t !== t) x = {t, g: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), l: {}};
      const z = Cloud.uhr(); x.l = {...Object.fromEntries(Object.entries(x.l).filter(([, y]) => z - y < 6 * 36e5)), ...(test ? {} : {[an || '']: z})}; if (test) x.pr = z; localStorage.setItem(KL, JSON.stringify(x)); await lege(t, x.g, await packe({kl: x.l, ...(x.pr ? {pr: x.pr} : {})}));
    } catch (e) { if (test) throw Error('Der Test ging nicht raus. Prüfe die Verbindung und versuche es noch einmal.'); }  // die Nachricht selbst ist schon gesendet
  }

  // ---------- Lage der Liga fuer den Versand, mit denselben Zahlen wie auf der Seite. Der Server ruft dafuer MITT.lage() auf
  const RAUS = {Out: 'OUT', IR: 'IR', PUP: 'PUP', DNR: 'OUT', COV: 'OUT', NA: 'OUT', Sus: 'GESPERRT'}, name = id => window.MARKT?.istPick?.(id) ? MARKT.pname(id) : sp(id)[0];
  let zuletzt = 0;  // letzter Moment mit laufendem Spiel. Der Endstand wartet danach zwei Minuten, bis alle Punkte da sind
  // News werden im Hintergrund geholt. Beim ersten Mal wartet die Lage kurz darauf
  const beginn = Date.now(); let fr = null, frZeit = 0, frLauf = false;
  function holeFrisch() { if (frLauf || Date.now() - frZeit < 5 * 6e4) return; frLauf = true; frZeit = Date.now(); PR.frisch().then(x => { fr = x; }, () => {}).finally(() => { frLauf = false; }); }
  // Wichtige Termine kurz vorher. vor = Vorlauf in Stunden, grosszuegig, weil der Versand nicht auf die Minute laeuft. Die Uhrzeit steht im Text
  function bald() {
    const Z = X.zeit, C = window.Cloud, M = FAN_NUR ? null : window.MARKT, u = C.uhr(), l = []; if (!Z) return l; const alle = Object.keys(T).filter(t => T[t].aktiv), tagU = ms => new Date(ms).toLocaleDateString('de-DE', {timeZone: 'Europe/Berlin'});
    const wann = (ms, h = new Date(ms).toLocaleTimeString('de-DE', {timeZone: 'Europe/Berlin', hour: 'numeric', minute: '2-digit'})) => /^0?0:00$/.test(h) ? wann(ms - 1, '24:00') : `${tagU(ms) === tagU(u) ? 'Heute' : tagU(ms) === tagU(u + 864e5) ? 'Morgen' : new Date(ms).toLocaleDateString('de-DE', {timeZone: 'Europe/Berlin', weekday: 'long'})}, ${h} Uhr`;
    const dazu = (k, ms, vor, titel, text, href, teams = alle) => { for (const v of [].concat(vor).sort((a, b) => a - b)) if (ms && u < ms && u >= ms - v * 36e5) { for (const t of teams) l.push({k: `${k}|${ms}|${v}`, t, titel, text: typeof text === 'function' ? text(t, wann(ms)) : `${wann(ms)}. ${text}`, url: href}); break; } };
    const {p, j} = Z.phase(u), tm = C.termine[j] || {}, com = !!M?.fenster?.().com, w = NF.stand?.jahr === jetzt ? NF.stand.w : 0;
    if (w && NF.geladen(w)) { const g = O.filter(g => g.s === jetzt && g.w === w), erst = Math.min(...NF.liste(w).map(x => +x.d)), von = t => g.find(y => y.a === t || y.b === t), name = g.find(y => y.typ === 'PO') ? runde(jetzt, w, 'PO') : '';
      if (g.length) dazu('woche', erst, 9, `Week ${w} beginnt`, (t, z) => { const y = von(t); return `${z}. ${y.typ === 'PO' && name ? `${name}: ` : ''}Du spielst gegen ${y.a === t ? y.b : y.a}. Prüfe deine Aufstellung.`; }, '#aufstellung', alle.filter(von)); const f = w === 17 && g.find(y => y.typ === 'PO'); if (f) dazu('finale', erst, 9, name, `${f.a} gegen ${f.b}.`, '#nfl', alle.filter(t => !von(t))); }
    if (M?.d && M.offen()) dazu('waiver', M.haupt(u), 14, 'Waiver-Auswertung', 'Stelle bis dahin deine Anträge.', '#waiver', alle.filter(t => !M.raus(t)));
    if (!com && p.k === 'rs' && !(M && M.fenster && !M.fenster().bis)) dazu('deadline', p.bis, [24, 4], 'Trade Deadline', 'Danach sind keine Trades mehr möglich.', '#trade'); if (!com && p.k === 'off' && !(tm.keeperday && tm.keeperday <= p.bis)) dazu('fzu', p.bis, 24, 'Tradefenster schließt', 'Danach ist Pause bis zum Keeperday.', '#trade'); if (!com && p.k === 'zu') dazu('fauf', p.bis, 14, 'Trades öffnen', 'Dann startet das Off-Season-Tradefenster.', '#trade');
    for (const s of [j, j + 1]) { const t = C.termine[s] || {}, da = C.abgaben?.[s] || {}; dazu('keeper', t.keeperday, [24, 4], `Keeperday ${s}`, x => da[x] ? `${wann(t.keeperday)}. Deine Keeper sind abgegeben.` : `${wann(t.keeperday)}. Gib bis dahin deine Keeper ab.`, '#keeperday'); dazu('draft', t.draft, [24, 2], `Draft ${s}`, 'Halte dich bereit.', '#draft'); }
    return l;
  }
  function lage() {
    if (window.PR?.frisch) { holeFrisch(); if (!fr && frLauf && Date.now() - frZeit < 25000) return null; }
    const l = spiele() || (!O.some(g => g.s === jetzt) && Date.now() - beginn > 3e4 ? {z: Date.now(), jahr: jetzt, w: 0, live: false, ende: [], aus: [], td: [], trade: [], waiver: []} : null); if (!l) return null;  // ausserhalb der Saison fehlt der Spielstand
    return {...l, teams: Object.keys(T).filter(t => T[t].aktiv).map(t => [t, url('chat', t)]), bald: bald(), ...(fr || {})};
  }
  function spiele() {
    const M = window.MARKT, D = M?.d, w = NF.stand?.w; if (M && !D || !w || !NF.geladen(w)) return null;
    const ende = G.filter(g => g.s === jetzt && g.w >= w - 1 && g.pa > 0 && g.pb > 0).map(g => ({w: g.w, a: g.a, b: g.b, pa: g.pa, pb: g.pb})), aus = [], td = []; let live = false;
    if (O.some(g => g.s === jetzt)) {
      if (!LIVE.w || !LIVE.st || !NF.geladen(LIVE.w)) return null; const p = ST.prog(LIVE.w); if (!p.ok) return null;
      if (NF.liste(LIVE.w).some(x => x.st === 'in' || x.st === 'pre' && x.d - Date.now() < 15 * 6e4 && Date.now() - x.d < 36e5)) zuletzt = Date.now(); const ruhe = Date.now() - zuletzt; live = ruhe < 15e4;
      for (const d of window.LB?.alle || []) if (d.wz && Date.now() - d.wz < 20 * 6e4) td.push({id: d.id, t: d.t, n: d.wer.join(' und '), was: d.was, p: d.p, fg: !!d.fg});

      for (const g of O.filter(g => g.s === jetzt && g.w === LIVE.w)) {
        const st = t => (LIVE.st[t] || []).map(id => ({id, t, g: NF.inWoche(LIVE.w, NF.team(id))})), alle = [...st(g.a), ...st(g.b)];
        for (const x of alle) if (x.g?.st === 'pre' && RAUS[p.v[x.id]]) aus.push({w: LIVE.w, t: x.t, id: x.id, n: name(x.id), s: RAUS[p.v[x.id]]});
        if (ruhe > 12e4 && alle.length && st(g.a).length && st(g.b).length && NF.liste(LIVE.w).some(x => x.st === 'post') && alle.every(x => !x.g || x.g.st === 'post') && LIVE.p[g.a] > 0 && LIVE.p[g.b] > 0) ende.push({w: LIVE.w, a: g.a, b: g.b, pa: LIVE.p[g.a], pb: LIVE.p[g.b]});
      }
    }
    return {z: Date.now(), jahr: jetzt, w, live, ende, aus, td, trade: !M ? [] : M.trades().filter(x => x.st === 'offen').map(x => ({id: `${D.start}-${x.id}`, z: x.z, von: M.zeig(x.a), an: M.fehlen(x)})), waiver: !M ? [] : D.tx.filter(x => x.art === 'waiver' && x.rein && Date.now() - x.z < 8 * 864e5).map(x => ({z: x.z, t: M.zeig(x.n), rein: name(x.rein), raus: x.raus ? name(x.raus) : '', grund: x.grund || ''}))};
  }

  fetch('push.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(j => { if (j?.v && j.k) { K = j; neu(); } }).catch(() => {});
  return {get da() { return !!K && !!team(); }, lage, bald, klingel, deutsch: l => PR.aufDeutsch(l), packe, _setze: x => { K = x; }};
};
