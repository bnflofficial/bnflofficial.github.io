// Oeffnet Hauptseite und Testseite unsichtbar, liest die Lage der Liga und verschickt neue Mitteilungen. Laufen NFL-Spiele, bleiben die Seiten offen und werden alle 20 Sekunden gelesen.
// Aufruf: node lauf.js <Ordner fuer den Stand>. Der Schluessel kommt aus dem GitHub-Secret MITTEILUNGEN: base64 von {"v": Absender, "k": Verschluesselung}. Ausgegeben werden nur Anzahlen.
import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {oeffne, huelle, ausweis, erlaubt, neues, b64} from './kern.js';
const KONTAKT = 'https://bnflofficial.github.io/', ordner = process.argv[2], beginn = Date.now(), ENDE = 50 * 6e4, mindest = +process.env.RUNDEN || 1;
const warte = ms => new Promise(r => setTimeout(r, ms)), sage = t => console.log(`::notice::${t}`), warne = t => console.log(`::warning::${t}`), json = async u => { const r = await fetch(u, {signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(`Datenbank ${r.status}`); return r.json(); };
const {MITTEILUNGEN: geheim, ...umgebung} = process.env, K = geheim ? JSON.parse(Buffer.from(geheim.trim(), 'base64').toString('utf8')) : null;  // der Browser bekommt den Schluessel nicht

// Angemeldete Geraete als [Team, verschluesselter Eintrag] und die aktuelle Zugangsnummer je Team
const RT = 'https://bnfl-test-default-rtdb.europe-west1.firebasedatabase.app', FS = 'https://firestore.googleapis.com/v1/projects/bnfl-73d52/databases/(default)/documents';
const alle = async pfad => { const l = []; let s = ''; do { const j = await json(`${FS}/${pfad}?pageSize=300${s && `&pageToken=${encodeURIComponent(s)}`}`); l.push(...(j.documents || [])); s = j.nextPageToken || ''; } while (s); return l.map(d => [decodeURIComponent(d.name.split('/').pop()), Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue]))]); };
const SEITEN = [
  {n: 'v2', url: 'https://bnflofficial.github.io/test/', port: 9222, async geraete() { const [p, c] = await Promise.all([json(`${RT}/push.json`), json(`${RT}/coach.json`)]); return [Object.entries(p || {}).flatMap(([t, l]) => Object.values(l || {}).slice(-20).map(x => [t, x])), t => c?.[t]?.nr]; }},
  {n: 'v1', url: 'https://bnflofficial.github.io/', port: 9223, async geraete() { const [p, c] = await Promise.all([alle('push'), alle('coach').then(Object.fromEntries)]); return [p.map(([, x]) => [x.t, x.x]), t => c[t]?.nr]; }}
];

async function oeffneSeite(s) {
  s.c = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${s.port}`, `--user-data-dir=${process.env.RUNNER_TEMP || '/tmp'}/chrome-${s.n}`, s.url], {stdio: 'ignore', env: umgebung});
  let tab = null; while (!tab && Date.now() - beginn < 60000) { await warte(500); try { tab = (await (await fetch(`http://127.0.0.1:${s.port}/json`)).json()).find(x => x.type === 'page' && x.url.startsWith(s.url)); } catch {} }
  if (!tab) throw Error('Seite liess sich nicht oeffnen');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = () => n(Error('Browser nicht erreichbar')); });
  let nr = 0; const offen = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); offen.get(m.id)?.(m.result?.result?.value); offen.delete(m.id); };
  s.frage = t => Promise.race([new Promise(r => { offen.set(++nr, r); ws.send(JSON.stringify({id: nr, method: 'Runtime.evaluate', params: {expression: t, returnByValue: true}})); }), warte(5000)]);
}
const liesLage = async (s, ms) => { for (const bis = Date.now() + ms; Date.now() < bis; await warte(1000)) { const t = await s.frage('JSON.stringify(window.MITT?.lage?.() ?? null)'); if (t && t !== 'null') return JSON.parse(t); } return null; };

async function sende(s, neu, stand) {
  const [geraete, nummer] = await s.geraete(), tot = new Set(stand.tot);
  await Promise.all(geraete.map(async ([t, text]) => {
    const fuer = neu.filter(x => x.t === t); if (!fuer.length) return; let g; try { g = await oeffne(text, K.k); } catch { return; }  // mit alten Schluesseln angemeldet
    const id = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(g.abo?.endpoint || ''))); if (!erlaubt(g.abo?.endpoint) || tot.has(id) || String(g.nr) !== String(nummer(t) ?? '1')) return;
    for (const x of fuer.filter(x => g.arten?.includes(x.art)).slice(0, 6)) try {
      const r = await fetch(g.abo.endpoint, {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: {Authorization: await ausweis(g.abo.endpoint, K.v, KONTAKT), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: x.art === 'td' ? '1800' : '21600', Urgency: 'high'}, body: await huelle(JSON.stringify({titel: x.titel, text: x.text, url: x.url, tag: x.tag}), g.abo.keys)});
      if (r.ok) s.gut++; else { s.schlecht++; warne(`Mitteilungsdienst antwortet mit ${r.status}`); if (r.status === 404 || r.status === 410) { tot.add(id); break; } }
    } catch { s.schlecht++; }
  })); stand.tot = [...tot].slice(-300);
}

async function betreue(s) {  // eine Seite von Anfang bis Ende
  const merk = `${ordner}/${s.n}.json`; let runden = 0, l = null, anzahl = 0; s.gut = s.schlecht = 0; await oeffneSeite(s);
  for (;;) {
    let x = await liesLage(s, runden ? 30000 : 45000); if (!x) { await s.frage("location.replace(location.pathname + '?neu=' + Date.now())"); await warte(3000); x = await liesLage(s, 60000); } runden++;  // klemmt die Seite oder war sie noch alt: einmal neu laden
    if (x) { l = x; const {neu, stand} = neues(l, existsSync(merk) ? JSON.parse(readFileSync(merk, 'utf8')) : null); anzahl += neu.length;
      if (K) try { if (neu.length) await sende(s, neu, stand); writeFileSync(merk, JSON.stringify(stand)); } catch (e) { warne(`${s.n}: ${e.message}, neuer Versuch in der naechsten Runde`); } }  // Stand bleibt alt, damit nichts verloren geht
    if (runden >= mindest && !(K && l?.live) || Date.now() - beginn > ENDE) break; await warte(20000);
  }
  if (!l) warne(`${s.n}: Die Lage der Liga war nicht lesbar. ${await s.frage("document.readyState + ', Week ' + (window.NF?.stand?.w ?? '-') + ', Markt ' + !!window.MARKT?.d + ', Mitteilungen ' + !!window.MITT")}`);
  else sage(`${s.n}, Week ${l.w}, ${runden} Runden: ${l.ende.length} Endstaende, ${l.aus.length} Ausfaelle, ${l.td?.length || 0} Punkte, ${l.trade.length} Angebote, ${l.waiver.length} Waiver. Neu: ${anzahl}. ${K ? `Verschickt: ${s.gut}, nicht angekommen: ${s.schlecht}.` : 'Kein Schluessel hinterlegt, es wird nichts verschickt.'}`);
}
await Promise.all(SEITEN.map(s => betreue(s).catch(e => warne(`${s.n}: ${e.message}`)).finally(() => s.c?.kill()))); process.exit(0);
