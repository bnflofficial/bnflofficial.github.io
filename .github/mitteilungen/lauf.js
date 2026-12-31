// Oeffnet die Testseite unsichtbar, liest die Lage der Liga und verschickt neue Mitteilungen. Laufen NFL-Spiele, bleibt die Seite offen und wird alle 20 Sekunden gelesen.
// Aufruf: node lauf.js <stand.json>. Der Schluessel kommt aus dem GitHub-Secret MITTEILUNGEN: base64 von {"v": Absender, "k": Verschluesselung}. Ausgegeben werden nur Anzahlen.
import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {oeffne, huelle, ausweis, erlaubt, neues, b64} from './kern.js';
const SEITE = 'https://bnflofficial.github.io/test/', DB = 'https://bnfl-test-default-rtdb.europe-west1.firebasedatabase.app', KONTAKT = 'https://bnflofficial.github.io/', merk = process.argv[2], beginn = Date.now(), ENDE = 50 * 6e4, mindest = +process.env.RUNDEN || 1;
const warte = ms => new Promise(r => setTimeout(r, ms)), sage = t => console.log(`::notice::${t}`), hole = async p => { const r = await fetch(`${DB}/${p}.json`, {signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(`Datenbank ${r.status}`); return r.json(); };
const {MITTEILUNGEN: geheim, ...umgebung} = process.env, K = geheim ? JSON.parse(Buffer.from(geheim.trim(), 'base64').toString('utf8')) : null;  // der Browser bekommt den Schluessel nicht

const c = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9222', `--user-data-dir=${process.env.RUNNER_TEMP || '/tmp'}/chrome`, SEITE], {stdio: 'ignore', env: umgebung});
let seite = null; while (!seite && Date.now() - beginn < 60000) { await warte(500); try { seite = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(x => x.type === 'page' && x.url.startsWith(SEITE)); } catch {} }
if (!seite) { console.log('::warning::Die Testseite liess sich nicht oeffnen.'); c.kill(); process.exit(0); }
const ws = new WebSocket(seite.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = () => n(Error('Browser nicht erreichbar')); });
let nr = 0; const offen = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); offen.get(m.id)?.(m.result?.result?.value); offen.delete(m.id); };
const frage = s => Promise.race([new Promise(r => { offen.set(++nr, r); ws.send(JSON.stringify({id: nr, method: 'Runtime.evaluate', params: {expression: s, returnByValue: true}})); }), warte(5000)]);
const liesLage = async ms => { for (const bis = Date.now() + ms; Date.now() < bis; await warte(1000)) { const t = await frage('JSON.stringify(window.MITT?.lage?.() ?? null)'); if (t && t !== 'null') return JSON.parse(t); } return null; };

const summe = {gut: 0, schlecht: 0};
async function sende(neu, stand) {
  const [push, coach] = await Promise.all([hole('push'), hole('coach')]), tot = new Set(stand.tot), auf = [];
  for (const [t, l] of Object.entries(push || {})) { const fuer = neu.filter(x => x.t === t); if (fuer.length) for (const text of Object.values(l || {}).slice(-20)) auf.push(geraet(t, text, fuer)); }
  async function geraet(t, text, fuer) {
    let g; try { g = await oeffne(text, K.k); } catch { return; }  // mit alten Schluesseln angemeldet
    const id = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(g.abo?.endpoint || ''))); if (!erlaubt(g.abo?.endpoint) || tot.has(id) || String(g.nr) !== String(coach?.[t]?.nr ?? '1')) return;
    for (const x of fuer.filter(x => g.arten?.includes(x.art)).slice(0, 6)) try {
      const r = await fetch(g.abo.endpoint, {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: {Authorization: await ausweis(g.abo.endpoint, K.v, KONTAKT), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: x.art === 'td' ? '1800' : '21600', Urgency: 'high'}, body: await huelle(JSON.stringify({titel: x.titel, text: x.text, url: x.url, tag: x.tag}), g.abo.keys)});
      if (r.ok) summe.gut++; else { summe.schlecht++; console.log(`::warning::Mitteilungsdienst antwortet mit ${r.status}`); if (r.status === 404 || r.status === 410) { tot.add(id); break; } }
    } catch { summe.schlecht++; }
  }
  await Promise.all(auf); stand.tot = [...tot].slice(-300);
}

let runden = 0, l = null, neuGesamt = 0;
for (;;) {
  const x = await liesLage(runden ? 30000 : 90000); runden++;
  if (x) { l = x; const {neu, stand} = neues(l, existsSync(merk) ? JSON.parse(readFileSync(merk, 'utf8')) : null); neuGesamt += neu.length;
    if (K) try { if (neu.length) await sende(neu, stand); writeFileSync(merk, JSON.stringify(stand)); } catch (e) { console.log(`::warning::${e.message}, neuer Versuch in der naechsten Runde`); } }  // Stand bleibt alt, damit nichts verloren geht
  if (runden >= mindest && !(K && l?.live) || Date.now() - beginn > ENDE) break; await warte(20000);
}
if (!l) console.log(`::warning::Die Lage der Liga war nicht lesbar. ${await frage("document.readyState + ', Week ' + (window.NF?.stand?.w ?? '-') + ', Markt ' + !!window.MARKT?.d")}`);
else sage(`Week ${l.w}, ${runden} Runden: ${l.ende.length} Endstaende, ${l.aus.length} Ausfaelle, ${l.td?.length || 0} Punkte, ${l.trade.length} Angebote, ${l.waiver.length} Waiver. Neu: ${neuGesamt}.`);
sage(K ? `Verschickt: ${summe.gut}, nicht angekommen: ${summe.schlecht}.` : 'Kein Schluessel hinterlegt, es wird nichts verschickt.'); c.kill(); process.exit(0);
