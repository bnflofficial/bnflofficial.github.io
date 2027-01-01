// Oeffnet Hauptseite und Testseite unsichtbar, liest die Lage der Liga und verschickt neue Mitteilungen. Laufen NFL-Spiele, bleiben die Seiten offen und werden alle 20 Sekunden gelesen.
// GitHub startet geplante Laeufe oft erst nach 30 bis 75 Minuten. Deshalb bleibt ein Lauf von 8 bis 24 Uhr bis zu 80 Minuten wach und schaut jede Minute nach, sobald Geraete angemeldet sind. Wartet ein neuer Lauf, uebergibt er.
// Aufruf: node lauf.js <Ordner fuer den Stand>. Der Schluessel kommt aus dem GitHub-Secret MITTEILUNGEN: base64 von {"v": Absender, "k": Verschluesselung}. Ausgegeben werden nur Anzahlen.
import {spawn} from 'node:child_process';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {oeffne, huelle, ausweis, erlaubt, neues, klingeln, stunde, b64} from './kern.js';
const KONTAKT = 'https://bnflofficial.github.io/', ordner = process.argv[2], beginn = Date.now(), ENDE = 80 * 6e4, mindest = +process.env.RUNDEN || 1;
const warte = ms => new Promise(r => setTimeout(r, ms)), sage = t => console.log(`::notice::${t}`), warne = t => console.log(`::warning::${t}`), json = async u => { const r = await fetch(u, {signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(`Datenbank ${r.status}`); return r.json(); };
const {MITTEILUNGEN: geheim, GITHUB_TOKEN: marke, ...umgebung} = process.env, K = geheim ? JSON.parse(Buffer.from(geheim.trim(), 'base64').toString('utf8')) : null;  // der Browser bekommt beides nicht

// Angemeldete Geraete als [Team, verschluesselter Eintrag] und die aktuelle Zugangsnummer je Team
const RT = 'https://bnfl-test-default-rtdb.europe-west1.firebasedatabase.app', FS = 'https://firestore.googleapis.com/v1/projects/bnfl-73d52/databases/(default)/documents';
const alle = async pfad => { const l = []; let s = ''; do { const j = await json(`${FS}/${pfad}?pageSize=300${s && `&pageToken=${encodeURIComponent(s)}`}`); l.push(...(j.documents || [])); s = j.nextPageToken || ''; } while (s); return l.map(d => [decodeURIComponent(d.name.split('/').pop()), Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue]))]); };
const SEITEN = [
  {n: 'v2', url: 'https://bnflofficial.github.io/test/', port: 9222, zettel: async () => Object.entries(await json(`${RT}/push.json`) || {}).flatMap(([t, l]) => Object.values(l || {}).slice(-60).map(x => [t, x])), async geraete() { const [p, c] = await Promise.all([json(`${RT}/push.json`), json(`${RT}/coach.json`)]); return [Object.entries(p || {}).flatMap(([t, l]) => Object.values(l || {}).slice(-60).map(x => [t, x])), t => c?.[t]?.nr]; }},
  {n: 'v1', url: 'https://bnflofficial.github.io/', port: 9223, zettel: async () => (await alle('push')).map(([, x]) => [x.t, x.x]), async geraete() { const [p, c] = await Promise.all([alle('push'), alle('coach').then(Object.fromEntries)]); return [p.map(([, x]) => [x.t, x.x]), t => c[t]?.nr]; }}
];

async function oeffneSeite(s) {
  s.c = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${s.port}`, `--user-data-dir=${process.env.RUNNER_TEMP || '/tmp'}/chrome-${s.n}`, s.url], {stdio: 'ignore', env: umgebung});
  let tab = null; while (!tab && Date.now() - beginn < 60000) { await warte(500); try { tab = (await (await fetch(`http://127.0.0.1:${s.port}/json`)).json()).find(x => x.type === 'page' && x.url.startsWith(s.url)); } catch {} }
  if (!tab) throw Error('Seite liess sich nicht oeffnen');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = () => n(Error('Browser nicht erreichbar')); });
  let nr = 0; const offen = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); offen.get(m.id)?.(m.result?.result?.value); offen.delete(m.id); };
  s.frage = (t, ms = 5000) => Promise.race([new Promise(r => { offen.set(++nr, r); ws.send(JSON.stringify({id: nr, method: 'Runtime.evaluate', params: {expression: t, returnByValue: true, awaitPromise: true}})); }), warte(ms)]);
}
const liesLage = async (s, ms) => { for (const bis = Date.now() + ms; Date.now() < bis; await warte(1000)) { const t = await s.frage('JSON.stringify(window.MITT?.lage?.() ?? null)'); if (t && t !== 'null') return JSON.parse(t); } return null; };

// Chat: Zettel der Geraete lesen, hoechstens jede Minute. Darin steht nur, wer wem wann geschrieben hat
async function chat(s) {
  if (Date.now() - (s.chatZeit || 0) > 50000) { s.chatZeit = Date.now(); try { const c = [], pr = []; let n = 0, fremd = 0; for (const [t, x] of await s.zettel()) try { const y = await oeffne(x, K.k); if (y.abo) n++; c.push(...klingeln(t, y.kl)); if (Number.isFinite(y.pr)) pr.push({von: t, z: y.pr}); } catch { fremd++; } Object.assign(s, {chat: c, probe: pr, anzahl: n, fremd}); } catch (e) { warne(`${s.n}: Chat nicht lesbar, ${e.message}`); } }
  return s.chat || [];
}
// Nur was verschickt wird, wird uebersetzt. Klappt das nicht, bleibt es Englisch
async function uebersetze(s, neu) {
  const en = [...new Set(neu.map(x => x.en).filter(Boolean))].slice(0, 40); if (!en.length) return; const t = await s.frage(`window.MITT.deutsch(${JSON.stringify(en)}).then(JSON.stringify)`, 20000), l = t ? JSON.parse(t) : en;
  for (const x of neu) if (x.en) x.text = String(l[en.indexOf(x.en)] || x.en).slice(0, 220).toUpperCase();
}
// Wartet schon ein neuer Lauf, etwa nach einer Aenderung, hoert dieser auf und gibt seinen Stand weiter
let geprueft = 0, wartet = false;
async function abloesung() {
  const {GITHUB_REPOSITORY: r, GITHUB_RUN_ID: ich} = process.env; if (!r || !marke || Date.now() - geprueft < 50000) return wartet; geprueft = Date.now();
  try { const a = await fetch(`https://api.github.com/repos/${r}/actions/workflows/mitteilungen.yml/runs?per_page=10`, {headers: {Authorization: `Bearer ${marke}`}, signal: AbortSignal.timeout(10000)}), j = await a.json(); wartet = (j.workflow_runs || []).some(x => x.id > +ich && x.event !== 'schedule' && x.status !== 'completed'); } catch {} return wartet;
}
async function sende(s, neu, stand) {
  const [geraete, nummer] = await s.geraete(), tot = new Set(stand.tot);
  await Promise.all(geraete.map(async ([t, text]) => {
    const fuer = neu.filter(x => x.t === t); if (!fuer.length) return; let g; try { g = await oeffne(text, K.k); } catch { return; }  // mit alten Schluesseln angemeldet
    const id = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(g.abo?.endpoint || ''))); if (!erlaubt(g.abo?.endpoint) || tot.has(id) || String(g.nr) !== String(nummer(t) ?? '1')) return;
    for (const x of fuer.filter(x => (x.art === 'probe' || g.arten?.includes(x.art)) && !(x.statt && g.arten.includes(x.statt))).slice(0, 10)) try {
      const r = await fetch(g.abo.endpoint, {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: {Authorization: await ausweis(g.abo.endpoint, K.v, KONTAKT), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: x.art === 'td' ? '1800' : '21600', Urgency: 'high'}, body: await huelle(JSON.stringify({titel: x.titel, text: x.text, url: x.url, tag: x.tag}), g.abo.keys)});
      if (r.ok) s.gut++; else { s.schlecht++; warne(`Mitteilungsdienst antwortet mit ${r.status}`); if (r.status === 404 || r.status === 410) { tot.add(id); break; } }
    } catch { s.schlecht++; }
  })); stand.tot = [...tot].slice(-300);
}

async function betreue(s) {  // eine Seite von Anfang bis Ende
  const merk = `${ordner}/${s.n}.json`; let runden = 0, l = null, wach = false, anzahl = 0; s.gut = s.schlecht = 0; await oeffneSeite(s);
  for (;;) {
    let x = await liesLage(s, runden ? 30000 : 45000); if (!x) { await s.frage("location.replace(location.pathname + '?neu=' + Date.now())"); await warte(3000); x = await liesLage(s, 60000); } runden++;  // klemmt die Seite oder war sie noch alt: einmal neu laden
    if (x) { if (K) { x.chat = await chat(s); x.probe = s.probe; } wach = !!s.anzahl && stunde(Date.now()) >= 8 || (x.chat || []).some(y => Date.now() - y.z < 15 * 6e4); l = x; const {neu, stand} = neues(l, existsSync(merk) ? JSON.parse(readFileSync(merk, 'utf8')) : null); anzahl += neu.length;
      if (K) try { if (neu.length) { const v = s.gut; await uebersetze(s, neu); await sende(s, neu, stand); const je = {}; for (const y of neu) je[y.art] = (je[y.art] || 0) + 1; sage(`${s.n}: neu ${JSON.stringify(je)}, verschickt ${s.gut - v}, nicht angekommen bisher ${s.schlecht}, Geraete ${s.anzahl || 0}`); } writeFileSync(merk, JSON.stringify(stand)); } catch (e) { warne(`${s.n}: ${e.message}, neuer Versuch in der naechsten Runde`); } }  // Stand bleibt alt, damit nichts verloren geht
    if (runden >= mindest && !(K && (l?.live || wach)) || Date.now() - beginn > ENDE || await abloesung()) break; await warte(l?.live ? 20000 : 60000);  // wird gerade geschrieben, bleibt der Lauf wach, damit Antworten schnell ankommen
  }
  if (!l) warne(`${s.n}: Die Lage der Liga war nicht lesbar. ${await s.frage("document.readyState + ', Week ' + (window.NF?.stand?.w ?? '-') + ', Markt ' + !!window.MARKT?.d + ', Mitteilungen ' + !!window.MITT")}`);
  else sage(`${s.n}, Week ${l.w}, ${runden} Runden: ${l.ende.length} Endstaende, ${l.aus.length} Ausfaelle, ${l.td?.length || 0} Punkte, ${l.trade.length} Angebote, ${l.waiver.length} Waiver, ${l.chat?.length || 0} Chat, ${l.bald?.length || 0} Termine, ${l.news?.length ?? 'keine'} Team-News, ${l.nfl?.length ?? 'keine'} NFL-News. Neu: ${anzahl}. ${K ? `Verschickt: ${s.gut}, nicht angekommen: ${s.schlecht}. Geraete: ${s.anzahl || 0}${s.fremd ? `, nicht lesbar: ${s.fremd}` : ''}.` : 'Kein Schluessel hinterlegt, es wird nichts verschickt.'}`);
}
await Promise.all(SEITEN.map(s => betreue(s).catch(e => warne(`${s.n}: ${e.message}`)).finally(() => s.c?.kill()))); process.exit(0);
