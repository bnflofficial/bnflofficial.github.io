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
const z = n => n.toFixed(2).replace('.', ','), gross = s => s.toUpperCase();
export function meldungen(l) {
  const r = [], dazu = (art, t, key, titel, text, url) => r.push({art, t, key, titel: gross(titel), text: gross(text), url, tag: key.slice(0, 60)});
  for (const g of l.ende) for (const [t, o, p, q] of [[g.a, g.b, g.pa, g.pb], [g.b, g.a, g.pb, g.pa]]) dazu('ende', t, `ende|${l.jahr}|${g.w}|${t}`, `Endstand Week ${g.w}`, `${t} ${z(p)}, ${o} ${z(q)}. ${p > q ? 'Sieg!' : p < q ? 'Niederlage.' : 'Unentschieden.'}`, '#match');
  for (const x of l.aus) dazu('aus', x.t, `aus|${l.jahr}|${x.w}|${x.t}|${x.id}`, `Starter fällt aus`, `${x.n} ist ${x.s}. Prüfe deine Aufstellung.`, '#aufstellung');
  for (const x of l.td || []) dazu('td', x.t, `td|${l.jahr}|${x.id}`, `${x.fg ? 'Field Goal' : 'Touchdown'} ${x.n}`, `${x.was}. +${z(x.p)} Punkte für ${x.t}.`, '#match');
  for (const x of l.trade) for (const t of x.an) dazu('trade', t, `trade|${x.id}|${t}`, 'Neues Trade-Angebot', `${x.von} bietet dir einen Trade an.`, '#trade-angebote');
  for (const x of l.waiver) dazu('waiver', x.t, `waiver|${x.z}|${x.t}|${x.rein}`, x.grund ? 'Waiver nicht bekommen' : 'Waiver bekommen', x.grund ? `${x.rein}: ${x.grund}` : `${x.rein} ist in deinem Kader${x.raus ? `, dafür geht ${x.raus}` : ''}.`, '#waiver-verlauf');
  return r;
}
// Vergleich mit dem letzten Lauf. Ohne Stand oder nach mehr als sechs Stunden Pause wird nur gemerkt, nichts gesendet
export function neues(l, stand, jetzt = Date.now()) {
  const alle = meldungen(l), frisch = stand && jetzt - stand.z < 6 * 36e5, da = stand?.da || {}, neu = frisch ? alle.filter(x => !da[x.key]) : [];
  const m = Object.fromEntries(Object.entries(da).filter(([, t]) => jetzt - t < 21 * 864e5)); for (const x of alle) m[x.key] ??= jetzt; return {neu, stand: {z: jetzt, da: m, tot: stand?.tot || []}};
}
