'use strict';
// Anlaesse fuer Hauptbanner und Pop-up (sieger.js zeigt sie an): vollzogene Trades und Termine der Liga.
// Trades kommen live von Sleeper und laufen 48 Stunden. Termine kommen aus den Tradefenstern (tools.js) und der Verwaltung.
window.ANLASS = ({SL, X, T, TITEL, jetzt, esc, url, logo, farbe, bg, datei, stand, sp, posi, spielerBild, bowl}) => {
  const C = window.Cloud, Z = X.zeit, TAG = 864e5, DAUER = 2 * TAG, VORLAUF = 7 * TAG, HOECHSTENS = 8, saison = Math.max(0, ...Object.keys(SL?.liga || {}).map(Number)), uhr = () => C?.uhr?.() ?? Date.now();
  const wt = ms => new Date(ms).toLocaleDateString('de-DE', {timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long'}), zeit = ms => `${new Date(ms).toLocaleTimeString('de-DE', {timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit'})} Uhr`;
  const teams = Object.keys(T).filter(t => T[t].aktiv).sort(), und = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`, gross = t => `img/teams3d/${datei(t)}.webp`;

  // ---------- Trades: jedes Teil mit Absender und Empfaenger
  // Eintrag wie in sleeper.js: [Zeit, 'trade', Woche, [[Team, neu, abgegeben, Picks], ...]]
  const ausDatei = ([ms, , , teile]) => {
    const ts = teile.map(x => x[0]), andere = t => ts.find(x => x !== t);
    return {id: ms, ms, ts, teile: teile.flatMap(([zu, rein, , picks]) => [...rein.map(id => ({id, zu, von: teile.find(x => x[2].includes(id))?.[0] || andere(zu)})), ...picks.map(([j, r, o]) => ({j, r, o, zu, von: ts.length === 2 ? andere(zu) : ts.includes(o) && o !== zu ? o : andere(zu)}))])};
  };
  const vonSleeper = x => {
    const n = SL.roster[saison] || {}, gab = id => Object.entries(x.drops || {}).find(([k]) => k === id)?.[1], ts = x.roster_ids.map(r => n[r]);
    return {id: x.created, ms: x.status_updated || x.created, ts, teile: [...Object.entries(x.adds || {}).map(([id, r]) => ({id, zu: n[r], von: n[gab(id)] || ts.find(t => t !== n[r])})),
      ...(x.draft_picks || []).map(p => ({j: +p.season, r: p.round, o: n[p.roster_id], zu: n[p.owner_id], von: n[p.previous_owner_id]})), ...(x.waiver_budget || []).map(g => ({geld: g.amount, zu: n[g.receiver], von: n[g.sender]}))]};
  };
  let live = [], start = null, geholt = 0;
  async function hole() {
    if (!SL?.liga[saison] || Date.now() - geholt < 3e5) return; geholt = Date.now();
    const f = p => fetch('https://api.sleeper.app/v1/' + p).then(r => { if (!r.ok) throw r.status; return r.json(); });
    try { const st = await f('state/nfl'), w = +st.leg || 1; start = st.season_start_date;
      const l = await Promise.all([...new Set([w - 1, w, 1, 17, 18])].filter(x => x > 0 && x < 19).map(x => f(`league/${SL.liga[saison]}/transactions/${x}`)));
      live = l.flat().filter(x => x.type === 'trade' && x.status === 'complete').map(vonSleeper);
    } catch { geholt = 0; }  // ohne Sleeper bleibt es beim letzten Stand aus sleeper.js
  }
  const trades = () => {
    const m = new Map((SL?.transfers?.[saison] || []).filter(x => x[1] === 'trade').map(x => [x[0], ausDatei(x)])), u = uhr(); live.forEach(x => m.set(x.id, x));
    return [...m.values()].filter(x => x.ms <= u && u - x.ms < DAUER && x.ts.length > 1 && x.ts.every(t => T[t]) && x.teile.length && x.teile.every(y => T[y.zu])).sort((a, b) => b.ms - a.ms).slice(0, HOECHSTENS);
  };
  const karte = (y, i) => { const [n, p, v] = y.id ? sp(y.id) : [], name = y.id ? (n === y.id ? 'Neuer Spieler' : n) : y.geld ? `${y.geld} $ Budget` : `Runde ${y.r}`, klein = y.id ? `${posi(p)}${p === 'DEF' ? '' : esc(v || '')}` : y.geld ? 'für Waiver' : y.o && y.o !== y.von ? `${y.j}, von ${esc(y.o)}` : `Draft ${y.j}`;
    return `<span class="trk${y.id ? '' : ' pick'}" style="${farbe(y.zu)};--tv:${esc(bg(y.von) || bg(y.zu))};--f:${i}">${y.id ? spielerBild(y.id, p, y.zu).replace(' loading="lazy"', '') : `<span class="trp">${y.geld ? '$' : y.r}</span>`}<span class="trx"><b>${esc(name)}</b><small>${klein}</small></span></span>`; };
  const seite = (t, i, inhalt) => `<span class="trs s${i}" style="${farbe(t)}" aria-hidden="true"></span>${inhalt}`;
  // Mehr als 8 Teile je Team: 7 zeigen, den Rest zaehlen
  const karten = (l, i) => (l.length > 8 ? l.slice(0, 7) : l).map((y, k) => karte(y, i + k)).join('') + (l.length > 8 ? `<span class="trk pick trmehr" style="${farbe(l[0].zu)}"><span class="trx"><b>+ ${l.length - 7} weitere</b></span></span>` : '');
  const tauschSzene = x => { const m = Math.min(8, Math.max(...x.ts.map(t => x.teile.filter(y => y.zu === t).length))); let f = 0;
    return `<span class="trz n${x.ts.length} ${m > 6 ? 'eng' : m > 3 ? 'viel' : ''}" style="--r:${m > 6 ? Math.ceil(m / 2) : m}">${x.ts.map((t, i) => seite(t, i, '')).join('')}<span class="trb" aria-hidden="true"></span>
      ${x.ts.map((t, i) => `<span class="trc c${i}" style="${farbe(t)}"><span class="trn">${stand(t)}<span class="tnx"><b>${esc(t)}</b><small><em>bekommen</em></small></span></span><span class="tra">${(l => { const h = karten(l, f); f += Math.min(8, l.length); return h; })(x.teile.filter(y => y.zu === t)) || '<span class="trk pick"><span class="trx"><b>Nichts</b></span></span>'}</span></span>`).join('')}
      <span class="trm" aria-hidden="true"><svg viewBox="0 0 100 100"><g><path d="M20 42A32 32 0 0 1 76 31M80 58A32 32 0 0 1 24 69"/><path class="sp" d="M84 17v22H62zM16 83V61h22z"/></g></svg><b>Trade</b></span></span>`; };
  const tradeAnlass = x => ({art: 'trade', key: `trade|${x.id}`, name: 'Trade', aria: `Trade zwischen ${und(x.ts)}: ${x.ts.map(t => `${t} bekommen ${und(x.teile.filter(y => y.zu === t).map(y => y.id ? sp(y.id)[0] : y.geld ? `${y.geld} Dollar Budget` : `Runde ${y.r} im Draft ${y.j}`)) || 'nichts'}`).join('; ')}`, stil: farbe(x.ts[0]), href: url('saison', saison, 'transfers'), html: () => tauschSzene(x), knopf: 'Alle Trades'});

  // ---------- Duell um den Brezel Bowl, sobald beide Conference Champions feststehen
  // Beide Logos stehen gross und frei am Horizont, das Logo des Brezel Bowls hat darunter (am PC dazwischen) seinen eigenen Platz
  const duellSzene = (a, b, ms) => { const bild = `img/bowls3d/${jetzt}.webp`, name = (t, i, c) => `<span class="fzn s${i}"><small>${c} Champion</small><b>${esc(t)}</b></span>`;
    return `<span class="fz" style="--a:${esc(bg(a))};--b:${esc(bg(b))}"><span class="fzi" aria-hidden="true"></span><span class="fzw" aria-hidden="true"></span>${window.BL.feier(0, 9)}${stand(a, 's0')}${stand(b, 's1')}<span class="fzl" aria-hidden="true"></span><span class="fzb bb"><span><img src="${bild}" alt="${esc(bowl(jetzt))}"><span class="sgx" style="--m:url(${bild})" aria-hidden="true"></span></span></span>${name(a, 0, 'AFC')}${name(b, 1, 'BFC')}${uhr() < ms ? `<span class="anu">${Z.uhrHTML(ms)}</span>` : ''}</span>`; };

  // ---------- Termine: Symbol, Titel, Text und Countdown vor den Logos der Liga
  const linie = (d, k = '') => `<path class="${k}" pathLength="1" d="${d}"/>`;
  const ZEICHEN = {
    deadline: `<circle cx="60" cy="66" r="44"/><path d="M50 10h20M60 10v12M94 28l7 7"/>${Array.from({length: 12}, (_, i) => `<path d="M60 28v${i % 3 ? 4 : 8}" transform="rotate(${i * 30} 60 66)"/>`).join('')}<path class="rest" pathLength="1" d="M60 22a44 44 0 1 1-.1 0"/><g class="zeiger"><path d="M60 66V36"/></g><circle class="voll" cx="60" cy="66" r="4"/>`,
    auf: '<path d="M18 112V14h84v98M8 112h104"/><g class="tl"><path d="M22 18h36v90H22z"/><path class="voll" d="M50 60h4v9h-4z"/></g><g class="tr"><path d="M62 18h36v90H62z"/><path class="voll" d="M66 60h4v9h-4z"/></g><g class="innen"><path d="M36 54h44M68 42l13 12-13 12M84 82H40M52 70L39 82l13 12"/></g>',
    keeper: [[0, 6], [0, 44], [0, 82]].map(([w, x], i) => `<g class="kk" style="--i:${i}"><g transform="rotate(${w} ${x + 16} 110)"><path class="karte" d="M${x} 28h32a5 5 0 0 1 5 5v56a5 5 0 0 1-5 5H${x}a5 5 0 0 1-5-5V33a5 5 0 0 1 5-5z"/><path class="voll" d="M${x + 16} 44l4.7 10 11 1.3-8 7.5 2 10.800-9.7-5.3-9.7 5.3 2-10.800-8-7.5 11-1.300z"/></g></g>`).join(''),
    draft: '<path d="M22 14h76v92a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8zM44 8h32v14H44z"/>' + [0, 1, 2, 3].map(i => `<g class="zl" style="--i:${i}">${linie(`M34 ${43 + i * 18}l5 5 9-11`)}${linie(`M56 ${44 + i * 18}h30`)}</g>`).join(''),
    kickoff: '<g class="ball"><path d="M60 14c22 12 30 32 30 47s-8 33-30 45c-22-12-30-30-30-45s8-35 30-47z"/><path d="M60 38v46M52 44h16M52 54h16M52 64h16M52 74h16M42 27q18 12 36 0M42 94q18-12 36 0"/></g><path d="M36 114h48"/>',
    playoffs: `${linie('M8 16h26v28H8M8 76h26v28H8M34 30h20v60H34M54 60h12', 'baum')}${linie('M112 16H86v28h26M112 76H86v28h26M86 30H66v60h20', 'baum')}<path class="voll stern" d="M60 43l5.300 11 12 1.5-8.8 8.3 2.3 12L60 70l-10.800 5.8 2.3-12-8.8-8.3 12-1.500z"/>`
  };
  const lauf = (l, k) => `<span class="anr ${k}">${[...l, ...l].map(t => `<span>${stand(t)}</span>`).join('')}</span>`;
  const terminSzene = x => `<span class="ant ${x.symbol}"><span class="anh" aria-hidden="true">${lauf(teams, 'a')}</span><svg class="ans" viewBox="0 0 120 120" aria-hidden="true">${ZEICHEN[x.symbol]}</svg><b class="anw">${x.titel.split(' ').map((w, i) => `<i style="--i:${i}">${esc(w)}</i>`).join(' ')}</b><span class="anx">${esc(x.text)}</span>${x.bis ? `<span class="anu">${Z.uhrHTML(x.bis)}</span>` : ''}</span>`;
  // Jeder Termin zeigt sein Pop-up einmal beim Start des Banners, die mit "letzter" noch einmal am letzten Tag
  function termine() {
    if (!C || !Z) return []; const u = uhr(), {j, p, l} = Z.phase(u), t = C.termine[j] || {}, f = Object.fromEntries(l.map(x => [x.k, x])), aus = [];
    const bald = (k, bis, o, vor = VORLAUF) => { if (bis && u >= bis - vor && u < bis) aus.push({...o, k, bis, key: `${k}|${j}|${o.letzter && bis - u <= TAG ? 'letzter Tag' : 'bald'}`}); }, seit = (k, von, o) => { if (von && u >= von && u - von < DAUER) aus.push({...o, k, key: `${k}|${j}`}); };
    const handel = {symbol: 'auf', titel: 'Trades sind offen', href: url('trade'), knopf: 'Zum Trade'};
    bald('deadline', f.rs.bis, {symbol: 'deadline', titel: 'Trade Deadline', text: `Trades sind noch bis ${wt(f.rs.bis - 1)}, ${zeit(f.rs.bis - 6e4)} möglich.`, href: url('trade'), knopf: 'Zum Trade', letzter: true});
    bald('pause', p.k === 'off' && !(t.keeperday && t.keeperday <= f.off.bis) ? f.off.bis : 0, {symbol: 'deadline', titel: 'Tradefenster schließt', text: `Trades sind noch bis ${wt(f.off.bis - 1)} möglich. Danach ist Pause bis zum Keeperday.`, href: url('trade'), knopf: 'Zum Trade', letzter: true});
    if (p.k === 'zu') bald('oeffnet', p.bis, {symbol: 'auf', titel: 'Trades öffnen bald', text: `Das Off-Season-Tradefenster öffnet am ${wt(p.bis)}.`, href: url('trade'), knopf: 'Zum Trade'}, 3 * TAG);
    seit('offen-off', f.off.von, {...handel, text: `Das Off-Season-Tradefenster läuft bis ${wt(f.off.bis - 1)}.`});
    bald('keeperday', t.keeperday, {symbol: 'keeper', titel: 'Keeperday', text: `${wt(t.keeperday)}, ${zeit(t.keeperday)}. Bis dahin müssen alle Keeper abgegeben sein.`, href: '#keeperday', knopf: 'Zum Keeperday', letzter: true});
    seit('offen-vd', t.keeperday, {...handel, text: 'Der Keeperday ist vorbei. Bis zum Draft sind Trades wieder möglich.'});
    bald('draft', t.draft, {symbol: 'draft', titel: `Draft ${j}`, text: `${wt(t.draft)}, ${zeit(t.draft)}. Danach startet das Saison-Tradefenster.`, href: '#draft', knopf: 'Zum Draftboard', letzter: true});
    seit('offen-rs', t.draft, {...handel, text: `Der Draft ist vorbei. Trades sind bis ${wt(f.rs.bis - 1)} möglich.`});
    const kick = start?.startsWith(j + '-') ? Z.berlin(...start.split('-').map(Number)) : Z.berlin(...Z.nflDo(j, 1));
    bald('kickoff', kick, {symbol: 'kickoff', titel: `Kickoff ${j}`, text: `Week 1 beginnt am ${wt(kick)}.`, href: url('saison', j), knopf: 'Zur Saison'});
    const po = Z.berlin(...Z.nflDo(j, 14)); bald('playoffs', j === jetzt ? po : 0, {symbol: 'playoffs', titel: `Playoffs ${j}`, text: `Die Wild Card Round in Week 14 beginnt am ${wt(po)}.`, href: url('saison', j, 'playoffs'), knopf: 'Zu den Playoffs'}, 3 * TAG);
    const l2 = aus.map(x => ({art: `anlass ${x.symbol}`, key: x.key, name: x.titel, aria: `${x.titel}: ${x.text}`, stil: '', href: x.href, knopf: x.knopf, html: () => terminSzene(x), rang: x.bis ? x.bis - u : DAUER}));
    const z = TITEL[jetzt]; if (z?.afc && z.bfc && !z.bb) { const ms = Z.berlin(...Z.nflDo(jetzt, 17)); l2.push({art: 'trade duellbanner', key: `finale|${jetzt}`, name: `Finale um ${bowl(jetzt)}`, aria: `${bowl(jetzt)}: ${z.afc} gegen ${z.bfc}`, stil: `${farbe(z.afc)};${window.BL.farben(jetzt)}`, href: url('saison', jetzt, 'playoffs'), knopf: 'Zu den Playoffs', html: () => duellSzene(z.afc, z.bfc, ms), rang: 0}); }
    return l2.sort((a, b) => a.rang - b.rang);
  }
  // Titel bleiben zwei Wochen im Banner, gerechnet ab dem Dienstag nach der entscheidenden Week
  const frisch = w => !C || !Z || uhr() - Z.berlin(...Z.nflDo(jetzt, w + 1)) + 2 * TAG < 14 * TAG;
  // Fuer die Abspielseite (animationen.js): Beispiele mit frei gewaehlten Teams, unabhaengig von echten Trades und Terminen
  const muster = t => {
    const o = teams.filter(x => x !== t), [b, c] = [o[(teams.indexOf(t) + 5) % o.length], o[(teams.indexOf(t) + 10) % o.length]], z = TITEL[jetzt] || {}, gegner = z.afc === t ? z.bfc : z.bfc === t ? z.afc : b, bis = uhr() + 3 * TAG - 6e4;
    const ids = [...new Set((SL?.transfers?.[saison] || []).filter(x => x[1] === 'trade').flatMap(x => x[3].flatMap(y => y[1])))], id = (i, zu, von) => ({id: ids[i % ids.length], zu, von}), r = (n, zu, von) => ({j: saison + 1, r: n, o: von, zu, von}), h = (n, ts, teile) => ({n, ids: teile.flatMap(x => x.id || []), ...tradeAnlass({id: 'muster', ms: uhr(), ts, teile})});
    const te = (symbol, titel, text, mit = true) => ({n: titel, art: `anlass ${symbol}`, stil: '', html: () => terminSzene({symbol, titel, text, bis: mit ? bis : 0})});
    return {trades: ids.length ? [h('Trade mit zwei Teams', [t, b], [id(0, t, b), r(3, t, b), id(1, b, t), r(7, b, t)]), h('Trade mit vielen Teilen', [t, b], [id(0, t, b), id(2, t, b), id(3, t, b), r(2, t, b), r(9, t, b), id(1, b, t), id(4, b, t), id(5, b, t), r(4, b, t), r(11, b, t)]), h('Trade mit drei Teams', [t, b, c], [id(0, t, b), r(3, t, c), id(1, b, c), r(7, b, t), id(2, c, t), r(5, c, b)])] : [],
      finale: {n: 'Finale', art: 'trade duellbanner', stil: `${farbe(t)};${window.BL.farben(jetzt)}`, html: () => duellSzene(t, gegner, 0)},
      termine: [te('deadline', 'Trade Deadline', 'Trades sind nur noch wenige Tage möglich.'), te('auf', 'Trades sind offen', 'Das Tradefenster ist geöffnet.', false), te('keeper', 'Keeperday', 'Bis dahin müssen alle Keeper abgegeben sein.'), te('draft', `Draft ${jetzt + 1}`, 'Danach startet das Saison-Tradefenster.'), te('kickoff', `Kickoff ${jetzt + 1}`, 'Week 1 beginnt am Donnerstag.'), te('playoffs', `Playoffs ${jetzt}`, 'Die Wild Card Round beginnt in Week 14.')]};
  };
  return {muster, hole, frisch, liste: () => [...trades().map(tradeAnlass), ...termine()]};
};
