// Mitteilungen: Verschluesselung (RFC 8291 und 8292) und die Frage, was neu ist. Ohne Zusatzpakete, laeuft in Node und im Browser.
const C = globalThis.crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder(), P = {name: 'ECDH', namedCurve: 'P-256'};
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const roh = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const fest = (...l) => { const r = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of l) { r.set(x, o); o += x.length; } return r; };
const hkdf = async (salz, ikm, info, n) => new Uint8Array(await C.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: salz, info}, await C.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
const jwk = k => ({kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d, ext: true}), punkt = k => fest(new Uint8Array([4]), roh(k.x), roh(k.y));

// Geraeteadresse aus der Datenbank oeffnen
export async function oeffne(text, k) {
  const {e, i, d} = JSON.parse(text), g = await C.deriveBits({name: 'ECDH', public: await C.importKey('raw', roh(e), P, false, [])}, await C.importKey('jwk', jwk(k), P, false, ['deriveBits']), 256);
  const a = await C.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('bnfl-push')}, await C.importKey('raw', g, 'HKDF', false, ['deriveKey']), {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  return JSON.parse(dec.decode(await C.decrypt({name: 'AES-GCM', iv: roh(i)}, a, roh(d))));
}
// Inhalt fuer das Geraet verschluesseln (aes128gcm). test: feste Werte aus RFC 8291, sonst immer zufaellig
export async function huelle(inhalt, keys, test) {
  const ua = roh(keys.p256dh), geheim = roh(keys.auth), paar = test ? {privateKey: await C.importKey('jwk', jwk(test.k), P, false, ['deriveBits']), raw: punkt(test.k)} : await C.generateKey(P, false, ['deriveBits']);
  const as = paar.raw || new Uint8Array(await C.exportKey('raw', paar.publicKey)), salz = test ? roh(test.salz) : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const g = new Uint8Array(await C.deriveBits({name: 'ECDH', public: await C.importKey('raw', ua, P, false, [])}, paar.privateKey, 256)), ikm = await hkdf(geheim, g, fest(enc.encode('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salz, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salz, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const d = new Uint8Array(await C.encrypt({name: 'AES-GCM', iv: nonce}, await C.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), fest(enc.encode(inhalt), new Uint8Array([2]))));
  return fest(salz, new Uint8Array([0, 0, 16, 0, 65]), as, d);
}
// Ausweis des Absenders (VAPID)
export async function ausweis(endpoint, k, kontakt, jetzt = Date.now()) {
  const t = o => b64(enc.encode(JSON.stringify(o))), kopf = `${t({typ: 'JWT', alg: 'ES256'})}.${t({aud: new URL(endpoint).origin, exp: Math.floor(jetzt / 1000) + 12 * 3600, sub: kontakt})}`;
  const s = await C.sign({name: 'ECDSA', hash: 'SHA-256'}, await C.importKey('jwk', jwk(k), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']), enc.encode(kopf)); return `vapid t=${kopf}.${b64(s)}, k=${b64(punkt(k))}`;
}
// Nur an echte Mitteilungsdienste der Browser senden
export const erlaubt = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && !x.username && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(x.hostname); } catch { return false; } };

// Alle Meldungen aus der Lage der Liga. key bleibt gleich, solange es dieselbe Meldung ist
const z = n => n.toFixed(2).replace('.', ','), klar = s => String(s || "").replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|quot|apos|lt|gt|nbsp));/gi, (a, d, h, n) => n ? {amp: "&", quot: "\"", apos: "'", lt: "<", gt: ">", nbsp: " "}[n.toLowerCase()] : String.fromCodePoint(Math.min(d ? +d : parseInt(h, 16), 0x10ffff)));
export function meldungen(l) {
  const r = [], dazu = (art, t, key, titel, text, url) => r.push({art, t, key, titel, text, url, tag: key.slice(0, 60)});
  for (const g of l.ende) for (const [t, o, p, q] of [[g.a, g.b, g.pa, g.pb], [g.b, g.a, g.pb, g.pa]]) dazu('ende', t, `ende|${l.jahr}|${g.w}|${t}`, `Endstand Week ${g.w}`, `${t} ${z(p)}, ${o} ${z(q)}. ${p > q ? 'Sieg!' : p < q ? 'Niederlage.' : 'Unentschieden.'}`, '#match');
  for (const x of l.aus) dazu('aus', x.t, `aus|${l.jahr}|${x.w}|${x.t}|${x.id}`, `Starter fällt aus`, `${x.n} ist ${x.s}. Prüfe deine Aufstellung.`, '#aufstellung');
  for (const x of l.td || []) dazu('td', x.t, `td|${l.jahr}|${x.id}`, `${x.fg ? 'Field Goal' : 'Touchdown'} ${x.n}`, `${x.was}. +${z(x.p)} Punkte für ${x.t}.`, '#match');
  for (const x of l.trade) for (const t of x.an) dazu('trade', t, `trade|${x.id}|${t}`, 'Neues Trade-Angebot', `${x.von} bietet dir einen Trade an.`, '#trade-angebote');
  for (const x of l.waiver) dazu('waiver', x.t, `waiver|${x.z}|${x.t}|${x.rein}`, x.grund ? 'Waiver nicht bekommen' : 'Waiver bekommen', x.grund ? `${x.rein}: ${x.grund}` : `${x.rein} ist in deinem Kader${x.raus ? `, dafür geht ${x.raus}` : ''}.`, '#waiver-verlauf');
  // Chat: Wer seitdem selbst in das Gespraech geschrieben hat, hat die Nachricht schon gesehen
  const jetzt = l.z || Date.now(), teams = new Map(l.teams || []), links = u => /^#[a-z0-9-]*$/i.test(u || '') ? u : '#chat', zuletzt = (von, an) => Math.max(0, ...(l.chat || []).filter(x => x.von === von && x.an === an).map(x => x.z));
  for (const x of l.chat || []) if (jetzt - x.z < 6 * 36e5) for (const t of x.an ? [x.an] : teams.keys()) if (t !== x.von && teams.has(t) && teams.has(x.von) && zuletzt(t, x.an ? x.von : '') < x.z) { dazu('chat', t, `chat|${x.von}|${t}|${x.an ? 1 : 0}|${x.z}`, x.an ? `Nachricht von ${x.von}` : 'Liga-Chat', x.an ? `${x.von} hat dir geschrieben.` : `${x.von} hat in den Liga-Chat geschrieben.`, x.an ? links(teams.get(x.von)) : '#chat'); r.at(-1).tag = x.an ? `chat|${x.von}` : 'chat'; }
  for (const x of l.probe || []) if (jetzt - x.z < 60 * 6e4) dazu('probe', x.von, `probe|${x.von}|${x.z}`, 'Test vom Server', 'Es klappt. Deine Mitteilungen kommen an.', '#mitteilungen');
  for (const x of l.bald || []) { dazu('bald', x.t, `bald|${x.k}|${x.t}`, x.titel, x.text, x.url); r.at(-1).ruhig = true; }
  // News: Faellt ein Starter aus, kommt das schon als eigene Mitteilung. Grosse NFL-News zum eigenen Spieler entfallen, wenn er schon in den Team-News steht
  const aus = new Set(l.aus.map(x => `${x.t}|${x.id}`)), eigen = new Set((l.news || []).map(x => `${x.t}|${x.id}`));
  for (const x of l.news || []) { dazu('news', x.t, `news|${x.id}|${x.z}`, `News zu ${x.n}`, klar(x.en), '#news'); Object.assign(r.at(-1), {ruhig: true, z: x.z, en: x.en && klar(x.en), tag: `news|${x.id}`, statt: aus.has(`${x.t}|${x.id}`) && x.art === 'Fitness' ? 'aus' : ''}); }
  for (const x of l.nfl || []) for (const t of teams.keys()) { dazu('nfl', t, `nfl|${x.k}|${x.z}|${t}`, `NFL: ${x.n}`, klar(x.en || x.text), x.t === t ? '#news' : '#nfl'); Object.assign(r.at(-1), {ruhig: true, z: x.z, en: x.en && klar(x.en), tag: `nfl|${x.k}`.slice(0, 60), statt: x.id && eigen.has(`${t}|${x.id}`) ? 'news' : ''}); }
  return r;
}
// Zettel der Geraete zum Chat: {von, an, z}, an = '' ist der Liga-Chat. Eine falsch gehende Uhr wird auf jetzt begrenzt
export const klingeln = (von, kl, jetzt = Date.now()) => kl && typeof kl === 'object' ? Object.entries(kl).slice(0, 40).filter(([, z]) => Number.isFinite(z) && z < jetzt + 10 * 6e4).map(([an, z]) => ({von, an, z})) : [];
export const stunde = ms => +new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23'}).formatToParts(ms).find(x => x.type === 'hour').value, HOECHSTENS = {news: 4, nfl: 3};
// Vergleich mit dem letzten Lauf. Ohne Stand oder nach mehr als sechs Stunden Pause wird nur gemerkt, nichts gesendet
export function neues(l, stand, jetzt = Date.now()) {
  const nacht = stunde(jetzt) >= 23 || stunde(jetzt) < 8, kennt = new Set(stand?.arten || []), erst = x => (x.art === 'news' || x.art === 'nfl') && !kennt.has(x.art);
  // Nachts warten News und Termine bis 8 Uhr. Beim allerersten Mal werden News nur gemerkt, sonst kaeme alles auf einmal
  const alle = meldungen(l).filter(x => !(nacht && x.ruhig) || erst(x)), frisch = stand && jetzt - stand.z < 6 * 36e5, da = stand?.da || {}, offen = alle.filter(x => !da[x.key] && !erst(x) && (frisch || stand && (x.art === 'chat' || x.art === 'bald' || x.art === 'probe'))), zahl = {};
  const neu = offen.sort((a, b) => !!a.z - !!b.z || (b.z || 0) - (a.z || 0)).filter(x => !HOECHSTENS[x.art] || (zahl[x.art + x.t] = (zahl[x.art + x.t] || 0) + 1) <= HOECHSTENS[x.art]);
  const m = Object.fromEntries(Object.entries(da).filter(([, t]) => jetzt - t < 21 * 864e5)); for (const x of alle) m[x.key] ??= jetzt; return {neu, stand: {z: jetzt, da: m, tot: stand?.tot || [], arten: [...new Set([...kennt, ...['news', 'nfl'].filter(k => l[k])])]}};
}
