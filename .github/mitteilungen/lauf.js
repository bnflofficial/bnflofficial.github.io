// Verschickt neue Mitteilungen an die angemeldeten Geraete. Aufruf: node lauf.js <lage.html> <stand.json>
// Der Schluessel kommt aus dem GitHub-Secret MITTEILUNGEN: base64 von {"v": Absender, "k": Verschluesselung}. Ausgegeben werden nur Anzahlen.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {oeffne, huelle, ausweis, erlaubt, neues, b64} from './kern.js';
const DB = 'https://bnfl-test-default-rtdb.europe-west1.firebasedatabase.app', KONTAKT = 'https://bnflofficial.github.io/', [, , datei, merk] = process.argv;
const sage = t => console.log(`::notice::${t}`), hole = async p => { const r = await fetch(`${DB}/${p}.json`, {signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(`Datenbank ${r.status}`); return r.json(); };
const m = /<script[^>]*id="lage"[^>]*>([\s\S]*?)<\/script>/.exec(readFileSync(datei, 'utf8')); if (!m) { console.log('::warning::Die Lage der Liga war nicht lesbar.'); process.exit(0); }
const lage = JSON.parse(m[1]), alt = existsSync(merk) ? JSON.parse(readFileSync(merk, 'utf8')) : null, {neu, stand} = neues(lage, alt);
sage(`Lage Week ${lage.w}: ${lage.ende.length} Endstaende, ${lage.aus.length} Ausfaelle, ${lage.trade.length} Angebote, ${lage.waiver.length} Waiver. Neu: ${neu.length}.`);
if (!process.env.MITTEILUNGEN) { sage('Kein Schluessel hinterlegt, es wird nichts verschickt.'); process.exit(0); }
const K = JSON.parse(Buffer.from(process.env.MITTEILUNGEN.trim(), 'base64').toString('utf8')); let gut = 0, schlecht = 0, geraete = 0;
if (neu.length) {
  const [push, coach] = await Promise.all([hole('push'), hole('coach')]), tot = new Set(stand.tot);
  for (const [t, l] of Object.entries(push || {})) for (const text of Object.values(l || {}).slice(-20)) {
    const fuer = neu.filter(x => x.t === t); if (!fuer.length) continue; let g; try { g = await oeffne(text, K.k); } catch { continue; }  // mit alten Schluesseln angemeldet
    const id = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(g.abo?.endpoint || ''))); if (!erlaubt(g.abo?.endpoint) || tot.has(id) || String(g.nr) !== String(coach?.[t]?.nr ?? '1')) continue; geraete++;
    for (const x of fuer.filter(x => g.arten?.includes(x.art)).slice(0, 5)) try {
      const r = await fetch(g.abo.endpoint, {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: {Authorization: await ausweis(g.abo.endpoint, K.v, KONTAKT), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '21600', Urgency: 'high'}, body: await huelle(JSON.stringify({titel: x.titel, text: x.text, url: x.url, tag: x.tag}), g.abo.keys)});
      if (r.ok) gut++; else { schlecht++; console.log(`::warning::Mitteilungsdienst antwortet mit ${r.status}`); if (r.status === 404 || r.status === 410) { tot.add(id); break; } }
    } catch { schlecht++; }
  }
  stand.tot = [...tot].slice(-300);
}
writeFileSync(merk, JSON.stringify(stand)); sage(`Verschickt: ${gut} an ${geraete} Geraete, nicht angekommen: ${schlecht}.`);
