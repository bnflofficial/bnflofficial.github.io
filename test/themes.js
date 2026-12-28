'use strict';
// Themes: Weihnachten, Throwback Week, Halloween, Germany Game und Thanksgiving. Sie kommen und gehen jedes Jahr von selbst.
// Aussehen: stil.css (Klasse t-<name> an <html>), Bilder: img/themen
window.THEMA = (() => {
  const TAG = 864e5, H = 36e5, wurzel = document.documentElement, meta = document.querySelector('meta[name=theme-color]'), normal = meta?.content, start = Date.now();
  // Deutsche Uhrzeit, als waere sie UTC. So stimmen Beginn und Ende ueberall gleich
  const wand = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'}).formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  const tag = ms => new Date(ms).getUTCDay();
  // NFL-Woche: Week 1 beginnt am Dienstag nach dem Labor Day (erster Montag im September). Wechsel ist dienstags um 10 Uhr, nach dem Monday Night Game
  const woche = (j, w) => { const a = Date.UTC(j, 8, 1), d = a + (8 - tag(a)) % 7 * TAG + TAG + 10 * H + (w - 1) * 7 * TAG; return [d, d + 7 * TAG]; };
  const danksagung = j => { const a = Date.UTC(j, 10, 1); return a + ((11 - tag(a)) % 7 + 21) * TAG; };  // vierter Donnerstag im November
  const dienstag = a => a + (9 - tag(a)) % 7 * TAG;  // naechster Dienstag, der Tag selbst zaehlt mit
  const GER = {};  // Saison -> Woche mit dem Germany Game, kommt aus dem Spielplan der BNFL
  function plan(j) {  // Reihenfolge = Vorrang, falls sich zwei Zeitraeume beruehren
    const d = danksagung(j);
    return [['xmas', Date.UTC(j, 11, 1), Date.UTC(j + 1, 0, 7)], ['throwback', ...woche(j, 7)], ['thanksgiving', d - 2 * TAG + 10 * H, d + 5 * TAG + 10 * H], ['halloween', Date.UTC(j, 9, 25), Math.min(dienstag(Date.UTC(j, 10, 1)) + 10 * H, Date.UTC(j, 10, 5))], ['germany', ...woche(j, GER[j] || 10)]];
  }
  const fuer = ms => { const u = wand(ms), j = new Date(u).getUTCFullYear(); return [...plan(j), ...plan(j - 1)].find(([, a, b]) => u >= a && u < b)?.[0] || ''; };

  const FARBE = {halloween: '#120506', xmas: '#22344f', thanksgiving: '#1a0e07', germany: '#0d0d10', throwback: '#0b1f1f'};
  const FALL = {thanksgiving: {n: 18, b: ['blatt1', 'blatt2', 'blatt3', 'blatt4'], g: [14, 28]}, germany: {n: 13, b: ['brezel'], g: [18, 32]}, throwback: {n: 10, b: ['ball'], g: [20, 34]}, halloween: {n: 9, b: ['fledermaus'], g: [28, 58], flug: true}};
  const zuf = (a, b) => a + Math.random() * (b - a);
  let an = null, fest = '', horcher = () => {};
  function deko(k) {
    document.querySelectorAll('.lichter, .schnee').forEach(e => e.remove()); if (!k) return;
    document.querySelector('body > header').insertAdjacentHTML('beforeend', `<span class="lichter" aria-hidden="true">${'<i></i>'.repeat(20)}</span>`);
    const f = FALL[k], teil = !f ? () => { const g = zuf(2.5, 6.5), d = zuf(13, 26); return `<i style="left:${zuf(0, 100).toFixed(1)}%;width:${g.toFixed(1)}px;height:${g.toFixed(1)}px;opacity:${zuf(.3, .7).toFixed(2)};--x:${zuf(-60, 60).toFixed(0)}px;animation-duration:${d.toFixed(1)}s;animation-delay:-${zuf(0, d).toFixed(1)}s"></i>`; }
      : (_, i) => { const g = zuf(...f.g), d = f.flug ? zuf(16, 30) : zuf(17, 32); return `<i style="${f.flug ? `top:${zuf(6, 70).toFixed(1)}%;--y:${zuf(-90, 90).toFixed(0)}px` : `left:${zuf(0, 98).toFixed(1)}%;--x:${zuf(-90, 90).toFixed(0)}px;--d:${zuf(-300, 300).toFixed(0)}deg`};width:${g.toFixed(0)}px;height:${g.toFixed(0)}px;opacity:${zuf(.45, .8).toFixed(2)};animation-duration:${d.toFixed(1)}s;animation-delay:-${zuf(0, d).toFixed(1)}s"><b style="background-image:url(img/themen/${f.b[i % f.b.length]}.svg)"></b></i>`; };
    document.body.insertAdjacentHTML('beforeend', `<div class="schnee${f ? f.flug ? ' flug' : ' fall' : ''}" aria-hidden="true">${Array.from({length: f?.n || 26}, teil).join('')}</div>`);
  }
  function pruefe() {
    const k = fest === 'aus' ? '' : fest || fuer(Date.now()); if (k === an) return;
    const alt = an; an = k; wurzel.classList.remove('xmas', ...Object.keys(FARBE).map(x => 't-' + x), 'thema'); if (k) wurzel.classList.add(...(k === 'xmas' ? ['xmas'] : ['thema', 't-' + k])); if (meta) meta.content = wurzel.classList.contains('bau') ? normal : FARBE[k] || normal; deko(k); if (alt !== null) horcher(k, alt);
  }
  pruefe(); setInterval(pruefe, 30000); document.addEventListener('visibilitychange', () => document.hidden || pruefe());
  return {jetzt: () => an, fuer, plan: j => plan(j).map(([k, a, b]) => [k, new Date(a).toISOString().slice(0, 16), new Date(b).toISOString().slice(0, 16)]), setze: k => { fest = k; pruefe(); }, beiWechsel: f => { horcher = f; },
    spiele: l => { for (const g of l) if (/\bGER\b/.test(g.tag || '')) GER[g.s] = Math.min(GER[g.s] || 99, g.w); pruefe(); }};
})();
