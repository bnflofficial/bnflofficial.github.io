'use strict';
// Anmeldung, Termine, Regeln und Keeper-Auswahl. Gespeichert wird bei Firebase (Firestore), angesprochen ohne Zusatzbibliothek.
// Ohne Zugangsdaten laeuft am eigenen Rechner und auf der Testseite (window.TEST) ein Probebetrieb, der nur in diesem Browser speichert.
window.CLOUD ??= {};
window.Cloud = (() => {
  const {projekt, schluessel, db: rt} = window.CLOUD, echt = !!(projekt && schluessel), probe = !echt && (!!window.TEST || /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  const ADMIN = 'commish@bnfl.example', lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } }, merke = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const C = {bereit: echt || probe, probe, wer: null, termine: {}, regeln: null, abgaben: {}, keeper: {}, vergeben: {}, fehler: ''};
  C.uhr = () => Date.now() + (probe ? lies('bnfl-probe-uhr', 0) : 0);
  C.stelleUhr = ms => merke('bnfl-probe-uhr', ms == null ? null : ms - Date.now());
  // Auswahl unleserlich ablegen, damit beim Blick in die Datenbank nichts aus Versehen verraten wird. Das ist kein Schutz gegen absichtliches Entschluesseln.
  const packe = o => btoa(JSON.stringify(o).padEnd(160)).split('').reverse().join(''), oeffne = t => JSON.parse(atob(t.split('').reverse().join('')));
  // Coach-Konto: Team plus laufende Nummer. Beim Zuruecksetzen zaehlt die Nummer hoch, der Coach waehlt dann eine neue PIN.
  const konto = (t, nr) => `${t.toLowerCase()}-${nr}@coach.bnfl.example`, pruefe = p => { if (!/^\d{6}$/.test(p)) throw Error('Die PIN besteht aus 6 Ziffern.'); };


  if (probe) {  // ---------- Probebetrieb
    const db = () => lies('bnfl-probe', {termine: {}, regeln: null, keeper: {}, abgaben: {}, zugang: {}}), sichere = f => { const d = db(); f(d); merke('bnfl-probe', d); };
    C.lade = async () => { const d = db(); Object.assign(C, {termine: d.termine, regeln: d.regeln, abgaben: d.abgaben, vergeben: Object.fromEntries(Object.entries(d.zugang).map(([t, z]) => [t, !!z.pin]))}); C.wer ??= lies('bnfl-probe-wer', null); };
    C.anmelden = async (art, geheim, team) => {
      if (art === 'admin') C.wer = {rolle: 'admin'};
      else { pruefe(geheim); const z = db().zugang[team]; if (!z?.pin) sichere(d => d.zugang[team] = {pin: geheim, nr: z?.nr || 1}); else if (z.pin !== geheim) throw Error('Diese PIN stimmt nicht.'); C.wer = {rolle: 'coach', team}; }
      merke('bnfl-probe-wer', C.wer); await C.lade(); };

    C.abmelden = () => { C.wer = null; merke('bnfl-probe-wer', null); };
    C.setzeTermine = async (s, t) => { sichere(d => d.termine[s] = t); await C.lade(); };
    C.setzeRegeln = async r => { sichere(d => d.regeln = r); await C.lade(); };
    C.holeInhalt = async k => db().inhalt?.[k] ?? null; C.setzeInhalt = async (k, x) => sichere(d => (d.inhalt ??= {})[k] = x);
    const vorbei = s => { const k = db().termine[s]?.keeperday; return k && C.uhr() >= k; };
    C.setzeKeeper = async (s, wahl, t = C.wer?.team) => { if (!db().termine[s]?.keeperday) throw Error('Der Keeperday hat noch keinen Termin.'); if (vorbei(s)) throw Error('Die Abgabe ist geschlossen.'); sichere(d => { (d.keeper[s] ??= {})[t] = {json: packe(wahl), uid: d.zugang[t]?.nr || 0}; (d.abgaben[s] ??= {})[t] = C.uhr(); }); await C.lade(); };
    C.meineKeeper = async s => { const d = db(), x = d.keeper[s]?.[C.wer?.team]; return x && x.uid === d.zugang[C.wer.team]?.nr ? oeffne(x.json) : null; };
    C.alleKeeper = async s => { if (!vorbei(s)) return null; return C.keeper[s] = Object.fromEntries(Object.entries(db().keeper[s] || {}).map(([t, x]) => [t, oeffne(x.json)])); };
    C.neuePin = async t => { sichere(d => d.zugang[t] = {nr: (d.zugang[t]?.nr || 1) + 1}); await C.lade(); };
    C.leeren = () => { merke('bnfl-probe', null); merke('bnfl-probe-uhr', null); C.abmelden(); C.keeper = {}; C.lade(); };
    return C;
  }
  if (!echt) { C.lade = async () => {}; C.alleKeeper = async () => null; return C; }

  // ---------- Firebase
  const FS = `https://firestore.googleapis.com/v1/projects/${projekt}/databases/(default)/documents`, ID = `${window.CLOUD.anm || 'https://identitytoolkit.googleapis.com'}/v1/accounts:`;
  const TEXT = {INVALID_LOGIN_CREDENTIALS: 'PIN oder Passwort stimmt nicht.', INVALID_PASSWORD: 'PIN oder Passwort stimmt nicht.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche. Bitte später noch einmal.', PERMISSION_DENIED: 'Dafür fehlt die Berechtigung, oder die Frist ist vorbei.'};
  let sitzung = lies('bnfl-sitzung', null);  // {marke, erneuern, bis, uid, mail}
  const hole = async (u, o = {}) => { const r = await fetch(u, o), j = await r.json().catch(() => ({})); if (!r.ok) { const m = j.error?.status === 'PERMISSION_DENIED' || r.status === 401 ? 'PERMISSION_DENIED' : String(j.error?.message || r.status).split(' ')[0]; throw Object.assign(Error(TEXT[m] || 'Das hat nicht geklappt. Bitte später noch einmal versuchen.'), {art: r.status === 401 ? 403 : r.status, kurz: m}); } return j; };
  const post = o => ({method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)});
  const marke = async () => {
    if (!sitzung) return ''; if (sitzung.bis > Date.now() + 60000) return sitzung.marke;
    const r = await hole(`${window.CLOUD.anm || 'https://securetoken.googleapis.com'}/v1/token?key=${schluessel}`, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: sitzung.erneuern})});
    sitzung = {...sitzung, marke: r.id_token, erneuern: r.refresh_token, bis: Date.now() + r.expires_in * 1000}; merke('bnfl-sitzung', sitzung); return sitzung.marke;
  };
  const kopf = async () => { const m = await marke(); return m ? {Authorization: `Bearer ${m}`} : {}; };
  const wert = v => v == null ? {nullValue: null} : v instanceof Date ? {timestampValue: v.toISOString()} : {stringValue: String(v)};
  const aus = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, 'timestampValue' in v ? Date.parse(v.timestampValue) : v.stringValue ?? null])), name = d => decodeURIComponent(d.name.split('/').pop());
  C.marke = marke; C.uid = () => sitzung?.uid;
  // Testseite: dieselben Daten in der Realtime Database statt in Firestore
  const RT = async (pfad, mit, o) => { const m = mit ? await marke() : ''; return hole(`${rt.replace(/\/$/, '')}/${pfad}.json${m ? `?auth=${encodeURIComponent(m)}` : ''}`, o || {cache: 'no-store'}); };
  const dok = rt ? (pfad, mit) => RT(pfad, mit) : async (pfad, mit) => { try { return aus(await hole(`${FS}/${pfad}?key=${schluessel}`, {headers: mit ? await kopf() : {}, cache: 'no-store'})); } catch (e) { if (e.art === 404) return null; throw e; } };
  const liste = rt ? async (pfad, mit) => Object.entries(await RT(pfad, mit) || {}).filter(x => x[1]) : async (pfad, mit) => ((await hole(`${FS}/${pfad}?key=${schluessel}&pageSize=100`, {headers: mit ? await kopf() : {}, cache: 'no-store'})).documents || []).map(d => [name(d), aus(d)]);
  const schreibe = rt ? (pfad, o) => RT(pfad, true, {method: 'PUT', body: JSON.stringify({...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? null : v instanceof Date ? +v : String(v)])), von: C.wer?.team || o.von || ''})}) : async (pfad, o) => hole(`${FS}/${pfad}?key=${schluessel}`, {method: 'PATCH', headers: {'Content-Type': 'application/json', ...await kopf()}, body: JSON.stringify({fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, wert(v)]))})});
  const nummer = {}, holeCoaches = async () => { for (const [t, x] of await liste('coach')) { nummer[t] = +x.nr || 1; C.vergeben[t] = !!x.seit; } };
  const rolle = () => !sitzung ? null : sitzung.mail === ADMIN ? {rolle: 'admin'} : sitzung.team && sitzung.mail === konto(sitzung.team, nummer[sitzung.team] || 1) ? {rolle: 'coach', team: sitzung.team} : null;
  C.lade = async () => {
    const [t, r] = await Promise.all([liste('termine'), dok('inhalt/regeln'), holeCoaches()]);
    C.termine = Object.fromEntries(t); C.regeln = r?.json ? JSON.parse(r.json) : null; C.wer = rolle();
    await Promise.all(Object.keys(C.termine).map(async s => { C.abgaben[s] = Object.fromEntries((await liste(`saison/${s}/abgabe`)).map(([k, x]) => [k, x.zeit])); }));
  };
  C.anmelden = async (art, geheim, team) => {
    const rein = async (was, email, password, t) => { const r = await hole(`${ID}${was}?key=${schluessel}`, post({email, password, returnSecureToken: true})); sitzung = {marke: r.idToken, erneuern: r.refreshToken, bis: Date.now() + r.expiresIn * 1000, uid: r.localId, mail: r.email, team: t}; };
    if (art === 'admin') await rein('signInWithPassword', ADMIN, geheim);
    else {
      pruefe(geheim); await holeCoaches(); const nr = nummer[team] || 1, mail = konto(team, nr);
      if (C.vergeben[team]) await rein('signInWithPassword', mail, geheim, team);
      else {  // erste Anmeldung: Konto mit der gewaehlten PIN anlegen
        try { await rein('signUp', mail, geheim, team); } catch (e) { if (e.kurz !== 'EMAIL_EXISTS') throw e; await rein('signInWithPassword', mail, geheim, team); }
        await schreibe(`coach/${team}`, {seit: new Date(), nr}); C.vergeben[team] = true;
      }
    }
    C.wer = rolle(); merke('bnfl-sitzung', sitzung);
  };
  C.abmelden = () => { sitzung = null; C.wer = null; merke('bnfl-sitzung', null); };
  C.setzeTermine = async (s, t) => { await schreibe(`termine/${s}`, {keeperday: t.keeperday && new Date(t.keeperday), draft: t.draft && new Date(t.draft)}); C.termine[s] = t; };
  C.setzeRegeln = async r => { await schreibe('inhalt/regeln', {json: r ? JSON.stringify(r) : ''}); C.regeln = r; };
  C.holeInhalt = async k => { const r = await dok(`inhalt/${k}`); return r?.json ? JSON.parse(r.json) : null; }; C.setzeInhalt = async (k, x) => schreibe(`inhalt/${k}`, {json: JSON.stringify(x)});
  C.setzeKeeper = async (s, wahl) => { const t = encodeURIComponent(C.wer.team); await schreibe(`saison/${s}/keeper/${t}`, {json: packe(wahl), uid: sitzung.uid}); await schreibe(`saison/${s}/abgabe/${t}`, {zeit: new Date()}); (C.abgaben[s] ??= {})[C.wer.team] = Date.now(); };
  C.meineKeeper = async s => { try { const x = await dok(`saison/${s}/keeper/${encodeURIComponent(C.wer.team)}`, true); return x?.json ? oeffne(x.json) : null; } catch (e) { if (e.art === 403) return null; throw e; } };  // 403: Auswahl gehoert zu einem frueheren Zugang
  C.alleKeeper = async s => { try { return C.keeper[s] = Object.fromEntries((await liste(`saison/${s}/keeper`)).map(([t, x]) => [t, oeffne(x.json)])); } catch { return null; } };
  C.neuePin = async t => { await holeCoaches(); const nr = (nummer[t] || 1) + 1; await schreibe(`coach/${t}`, {seit: null, nr}); nummer[t] = nr; C.vergeben[t] = false; };
  return C;
})();
