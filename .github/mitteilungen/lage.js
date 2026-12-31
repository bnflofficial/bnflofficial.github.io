// Oeffnet die Testseite unsichtbar und liest die Lage der Liga, sobald die Seite sie berechnet hat. Aufruf: node lage.js <lage.json>
import {spawn} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const SEITE = 'https://bnflofficial.github.io/test/?lage=1', warte = ms => new Promise(r => setTimeout(r, ms)), bis = Date.now() + 100000;
const c = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9222', `--user-data-dir=${process.env.RUNNER_TEMP || '/tmp'}/chrome`, SEITE], {stdio: 'ignore'});
let seite = null, text = null;
while (!seite && Date.now() < bis) { await warte(500); try { seite = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(x => x.type === 'page' && x.url.startsWith('https://bnflofficial.github.io/')); } catch {} }
if (seite) {
  const ws = new WebSocket(seite.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = () => n(Error('Browser nicht erreichbar')); });
  let nr = 0; const offen = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); offen.get(m.id)?.(m.result?.result?.value); offen.delete(m.id); };
  const frage = s => Promise.race([new Promise(r => { offen.set(++nr, r); ws.send(JSON.stringify({id: nr, method: 'Runtime.evaluate', params: {expression: s, returnByValue: true}})); }), warte(5000)]);
  while (!text && Date.now() < bis) { await warte(1000); text = await frage("document.getElementById('lage')?.textContent || ''"); }
  if (!text) console.log(`::warning::Keine Lage. Seite: ${await frage("document.readyState + ', ' + document.title + ', Week ' + (window.NF?.stand?.w ?? '-') + ', Markt ' + !!window.MARKT?.d")}`);
}
c.kill(); if (text) writeFileSync(process.argv[2], text); process.exit(0);
