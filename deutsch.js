'use strict';
// Reports auf Deutsch oder Englisch. Jeder waehlt selbst, gemerkt wird es auf dem Geraet.
// Spielberichte und Fitness-Meldungen folgen festen Mustern und werden hier nach Regeln uebersetzt. Passt eine Meldung nicht vollstaendig auf ein Muster,
// uebersetzt sie der kostenlose Dienst MyMemory (bekommt nur den oeffentlichen Meldungstext, begrenzte Menge am Tag). Klappt auch das nicht, bleibt das Original stehen
window.DEUTSCH = (() => {
  const WAHL = 'bnfl-reports', MERK = 'bnfl-deutsch', PAUSE = 'bnfl-deutsch-pause', lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, merke = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch {} };
  let sprache = lies(WAHL) === 'en' ? 'en' : 'de', da = new Map(lies(MERK) || []);
  const ZAHL = {no: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10}, Z = '(?:\\d+|no|an?|one|two|three|four|five|six|seven|eight|nine|ten)', zahl = s => ZAHL[s.toLowerCase()] ?? +s, mz = (n, e, m) => `${n || 'keine'} ${n === 1 ? e : m}`;
  const TAG = {Monday: 'Montag', Tuesday: 'Dienstag', Wednesday: 'Mittwoch', Thursday: 'Donnerstag', Friday: 'Freitag', Saturday: 'Samstag', Sunday: 'Sonntag'}, T = '(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';
  const TEIL = {ankle: 'Knöchel', knee: 'Knie', knees: 'Knie', hamstring: 'Oberschenkel', quadriceps: 'Oberschenkel', quad: 'Oberschenkel', thigh: 'Oberschenkel', shoulder: 'Schulter', concussion: 'Gehirnerschütterung', head: 'Kopf', groin: 'Leiste', calf: 'Wade', foot: 'Fuß', back: 'Rücken', hip: 'Hüfte', toe: 'Zeh', hand: 'Hand', wrist: 'Handgelenk', elbow: 'Ellenbogen', ribs: 'Rippen', rib: 'Rippen', neck: 'Nacken', illness: 'Krankheit', achilles: 'Achillessehne', finger: 'Finger', thumb: 'Daumen', chest: 'Brust', oblique: 'Bauchmuskel', abdomen: 'Bauch', pectoral: 'Brustmuskel', pelvis: 'Becken', forearm: 'Unterarm', biceps: 'Bizeps', triceps: 'Trizeps', arm: 'Arm', heel: 'Ferse', shin: 'Schienbein', leg: 'Bein', fibula: 'Wadenbein', tibia: 'Schienbein', collarbone: 'Schlüsselbein', clavicle: 'Schlüsselbein', core: 'Rumpf', jaw: 'Kiefer', eye: 'Auge', personal: 'persönliche Gründe', rest: 'Schonung', "coach's decision": 'Entscheidung des Trainers', suspension: 'Sperre'};
  // Ergebnis: "in Sunday's 16-6 win over the Steelers" oder "in the Bills' 24-20 win over the Broncos on Friday". Im Deutschen steht das eigene Ergebnis vorn
  const SPIEL = new RegExp(`^,? ?(?:in|during) (?:${T}(?: (night|afternoon|evening))?'s|the [A-Z0-9][\\w. ]*?'s?|[A-Z][\\w. ]*?'s?) (\\d+)-(\\d+) (overtime )?(win|victory|loss|defeat|tie|draw) (?:over|to|against|versus|vs\\.?|with|at) (the )?([A-Z0-9][\\w. ]*?)(?: on ${T}(?: (night|afternoon|evening))?)?\\.`);
  function spiel(s) {
    const m = SPIEL.exec(s); if (!m) return null; const verl = /loss|defeat/.test(m[6]), tag = m[1] || m[9], nacht = (m[2] || m[10]) === 'night', gegner = m[8].trim();
    return {rest: s.slice(m[0].length).trim(), text: `${tag ? `${TAG[tag]}${nacht ? 'abend' : ''}: ` : ''}${verl ? `${m[4]}:${m[3]}` : `${m[3]}:${m[4]}`}${/tie|draw/.test(m[6]) ? '-Unentschieden' : verl ? '-Niederlage' : '-Sieg'}${m[5] ? ' nach Overtime' : ''} gegen ${m[7] ? 'die ' : ''}${gegner}.`};
  }
  const FANG = '(?:caught|gathered in|secured|brought in|hauled in|reeled in|corralled|catching|securing|bringing in|hauling in)', R = s => new RegExp('^(?:' + s.replace(/#/g, `(${Z})`) + ')', 'i'), yds = n => `${zahl(n)} Yard${zahl(n) === 1 ? '' : 's'}`;
  // Bausteine eines Spielberichts: [Muster, Uebersetzung]
  const BAU = [
    [R('(?:rushed|rushing|added|adding|gained|had|logged|with) (?:# (?:carries|carry|rushes|rush|rushing attempts?)) for # (?:rushing )?yards?'), m => `${mz(zahl(m[1]), 'Rush', 'Rushes')} für ${yds(m[2])}`],
    [R('(?:churned out|added|adding) # (?:rushing |scoreless )?yards? on (?:(his (?:only|lone|sole))|(?:his )?#) (?:carries|carry|rushing attempts?|rush(?:es)?)'), m => `${mz(m[2] ? 1 : zahl(m[3]), 'Rush', 'Rushes')} für ${yds(m[1])}`],
    [R('(?:(?:did not|didn\'t) catch any of (?:his )?#|failed to catch (either) of (?:his )?(?:two )?) ?targets'), m => `kein Catch bei ${m[2] ? 2 : zahl(m[1])} Targets`],
    [R('(?:did not|didn\'t) (?:garner|earn) (?:any targets|a target)'), () => 'keine Targets'],
    [R('went (\\d+)-for-(\\d+) on field[- ]goal (?:attempts|tries)'), m => `${m[1]} von ${m[2]} Field Goals`],
    [R('(?:completed|completing|connected on) # of (?:his )?# (?:passes|pass attempts|passing attempts|attempts)(?: for # yards?)?'), m => `${mz(zahl(m[1]), 'Completion', 'Completions')} bei ${mz(zahl(m[2]), 'Pass', 'Pässen')}${m[3] ? ` für ${yds(m[3])}` : ''}`],
    [R('(?:rushed|rushing|carried the ball|carrying the ball|ran) (?:(once|twice)|# times) for # yards?'), m => { const n = m[1] ? {once: 1, twice: 2}[m[1].toLowerCase()] : zahl(m[2]); return `${mz(n, 'Rush', 'Rushes')} für ${yds(m[3])}`; }],
    [R('(?:rushed|rushing|ran|gained|had|gaining) (?:for )?# (?:rushing )?yards? on (?:his )?# (?:carries|carry|rushing attempts|attempts|rushes)'), m => `${mz(zahl(m[2]), 'Rush', 'Rushes')} für ${yds(m[1])}`],
    [R(`${FANG} (?:(both|all #)(?: of)?(?: his)?(?: #)? targets|(his (?:only|lone|sole) target)|# of (?:his )?# targets) for (?:# yards?|an? (\\d+)-yard touchdown)`), m => { const n = m[4] ? 1 : m[1] ? /both/i.test(m[1]) ? 2 : zahl(m[2]) : zahl(m[5]), v = m[4] || m[1] ? n : zahl(m[6]); return `${mz(n, 'Catch', 'Catches')} bei ${mz(v, 'Target', 'Targets')} für ${m[8] ? `${m[8]} Yards und 1 Touchdown` : yds(m[7])}`; }],
    [R(`${FANG} # pass(?:es)? for # yards?`), m => `${mz(zahl(m[1]), 'Catch', 'Catches')} für ${yds(m[2])}`],
    [R('failed to (?:catch|haul in|bring in|secure) (?:(either)|(his (?:only|lone|sole) target)|(?:any|all)(?: of his #)?)(?: of his targets| of his two targets| targets?)?'), m => `kein Catch${m[1] ? ' bei 2 Targets' : m[2] ? ' bei 1 Target' : m[3] ? ` bei ${zahl(m[3])} Targets` : ''}`],
    [R('(?:did not|didn\'t) (?:log|draw|see|receive|record|have|get) (?:any targets or touches|a target or (?:a )?touch)'), () => 'keine Targets und keine Touches'],
    [R('(?:did not|didn\'t) (?:log|draw|see|receive|record|have) (?:any targets|a target)'), () => 'keine Targets'],
    [R('was not targeted|wasn\'t targeted'), () => 'keine Targets'],
    [R('(?:made|converted|hit|making|converting|connected on|nailed) (?:(both|all #)(?: of)?(?: his)?|(his (?:only|lone|sole))|# of (?:his )?#) field[- ]goals?(?: attempts?| tries| try)?'), m => { const n = m[3] ? 1 : m[1] ? /both/i.test(m[1]) ? 2 : zahl(m[2]) : zahl(m[4]); return `${n} von ${mz(m[3] || m[1] ? n : zahl(m[5]), 'Field Goal', 'Field Goals')}`; }],
    [R('missed (?:his (?:only|lone|sole)|#) field[- ]goal(?:s| attempts?| tries| try)?'), m => mz(m[1] ? zahl(m[1]) : 1, 'Field Goal verschossen', 'Field Goals verschossen')],
    [R('(?:went (\\d+)-for-(\\d+) on|(?:made |converted )?(?:(both|all #)(?: of)?(?: his)?|(his (?:only|lone|sole))|# of (?:his )?#|#)) (?:PATs?|extra[- ]points?(?: attempts?| tries| try)?)(?: attempts?| tries)?'), m => { const [n, v] = m[1] ? [+m[1], +m[2]] : m[3] ? [/both/i.test(m[3]) ? 2 : zahl(m[4])] : m[5] ? [1] : m[6] ? [zahl(m[6]), zahl(m[7])] : [zahl(m[8])]; return `${n} von ${mz(v ?? n, 'Extra Point', 'Extra Points')}`; }],
    [R('(?:lost|losing) (?:his |her )?# fumbles?'), m => `${mz(zahl(m[1]), 'Fumble', 'Fumbles')} verloren`], [R('# (?:lost fumbles?|fumbles? lost)'), m => `${mz(zahl(m[1]), 'Fumble', 'Fumbles')} verloren`],
    [R('(?:returned|returning) # (punts?|kickoffs?|kicks?) for # yards?'), m => `${mz(zahl(m[1]), /punt/.test(m[2]) ? 'Punt-Return' : 'Kick-Return', /punt/.test(m[2]) ? 'Punt-Returns' : 'Kick-Returns')} für ${yds(m[3])}`],
    [R('(?:recorded|tallied|logged|posted|registered|finished with|totaled) # (?:total )?tackles?(?: \\(# solo\\))?'), m => `${mz(zahl(m[1]), 'Tackle', 'Tackles')}${m[2] ? ` (${zahl(m[2])} solo)` : ''}`],
    [R('(?:including |scored )?# (passing |rushing |receiving )?(?:touchdowns?|scores?)(?: passes)?'), m => { const a = {passing: 'Passing ', rushing: 'Rushing ', receiving: 'Receiving '}[(m[2] || '').trim().toLowerCase()] || ''; return mz(zahl(m[1]), `${a}Touchdown`, `${a}Touchdowns`); }],
    [R('no touchdowns? (?:or|and no) interceptions?'), () => 'keine Touchdowns, keine Interceptions'], [R('(?:threw )?# interceptions?'), m => mz(zahl(m[1]), 'Interception', 'Interceptions')],
    [R('# sacks?'), m => mz(zahl(m[1]), 'Sack', 'Sacks')], [R('# (?:pass(?:es)? defensed|pass breakups?|passes defended)'), m => mz(zahl(m[1]), 'Pass Defended', 'Passes Defended')]];
  BAU.unshift(BAU.splice(BAU.findIndex(b => b[0].source.includes('no touchdowns?')), 1)[0]);
  const BINDE = /^(?:,? (?:and|while|but|with|as well as|plus|to go with)(?: also)?(?: his)? |, | )/i;
  function bausteine(s) {  // -> {l, rest}: so viele Bausteine wie moeglich vom Anfang an
    const l = []; for (let i = 0; i < 14; i++) { const x = l.length ? BINDE.exec(s) : null, t = x ? s.slice(x[0].length) : s; if (l.length && !x) break; const b = BAU.map(([r, f]) => [r.exec(t), f]).find(([m]) => m); if (!b) break; l.push(b[1](b[0])); s = t.slice(b[0][0].length); }
    return {l, rest: s};
  }
  const NAME = /^((?:[A-Z][\w.'’-]+ ){0,2}?[A-Z][\w.'’-]+(?: (?:Jr|Sr)\.| I{2,3}| IV)?)(?: \(([^)]+)\))? /;
  const teile = s => { const l = s.split(/\/| and |, /).map(x => TEIL[x.trim().toLowerCase().replace(/^(?:left|right) /, '')]); return l.every(Boolean) ? [...new Set(l)].join(', ') : null; };
  function bericht(en) {
    const n = NAME.exec(en); if (!n) return null; const w = n[2] ? teile(n[2]) : ''; if (n[2] && !w) return null; const a = bausteine(en.slice(n[0].length)); if (!a.l.length) return null; const sp = spiel(a.rest); if (!sp) return null; let rest = sp.rest, mehr = '';
    while (rest) { const m = /^(?:He|[A-Z][\w'’-]+) (?:also |additionally )?/.exec(rest); if (!m) return null; const b = bausteine(rest.slice(m[0].length)); if (!b.l.length || !/^\.(?: |$)/.test(b.rest)) return null; mehr += `, dazu ${b.l.join(', ')}`; rest = b.rest.slice(1).trim(); }
    return `${n[1]}${w ? ` (${w})` : ''}: ${a.l.join(', ')}${mehr}. ${sp.text}`;
  }
  // ---------- Fitness-Meldungen
  const ST = {questionable: 'fraglich', doubtful: 'sehr fraglich', out: 'nicht dabei', active: 'dabei', inactive: 'nicht dabei', probable: 'wahrscheinlich dabei'}, STW = 'questionable|doubtful|out|active|inactive|probable';
  const LAGE = [
    [`(?:is|was|has been|remains) (?:officially )?(?:listed as |considered |deemed )?(${STW})`, m => `ist {} ${ST[m[1]]}`], ['(?:has been|was|is) (?:officially )?ruled out', () => 'fällt {} aus'], [`(?:has been|was) (?:downgraded|upgraded) (?:from (?:${STW}) )?to (${STW})`, m => `ist {} jetzt ${ST[m[1]]}`],
    ["(?:doesn't|does not) (?:have|carry) an? (?:injury |game )?designation", () => 'geht {} ohne Einschränkung ins Spiel'], ["(?:isn't|is not) expected to play", () => 'spielt {} voraussichtlich nicht'], ['is (?:fully )?expected to play', () => 'spielt {} voraussichtlich'], ['is likely to play', () => 'spielt {} wahrscheinlich'], ["is unlikely to play|isn't likely to play", () => 'spielt {} wahrscheinlich nicht'], ["(?:won't|will not) play", () => 'spielt {} nicht'], ['will play', () => 'spielt {}'],
    ['is being evaluated for a concussion', () => 'wird {} auf eine Gehirnerschütterung untersucht']].map(([r, f]) => [new RegExp(`^(?:${r})`), f]);
  const WANN = new RegExp(`^(?: (?:for|in|on|ahead of))? (?:${T}(?: (night|afternoon|evening))?(?:'s (?:game|contest|matchup|tilt))?|(?:the )?Week (\\d+)(?:'s)?(?: (?:game|contest|matchup))?)(?: (against|versus|vs\\.|at|in) (the )?([A-Z0-9][\\w. ]*?))?(?= after missing practice all week|[,.]|$)`);
  const QUELLE = /^, (?:according to |per )?((?:[A-Z][\w.'’-]*,? ){1,5}?)of (?:the )?([A-Z][\w.'’& -]*?(?: official (?:web)?site)?)(?: reports?)?\.$/, quelle = m => `. Quelle: ${m[1].trim()}, ${m[2].replace(/['’]s? official (?:web)?site$/, ' (offizielle Seite)')}.`;
  function fitness(en) {
    const n = NAME.exec(en); if (!n) return null; const w = n[2] ? teile(n[2]) : ''; if (n[2] && !w) return null; const wer = n[1] + (w ? ` (${w})` : ''), s = en.slice(n[0].length), ende = r => { if (r === '.') return '.'; const q = QUELLE.exec(r); return q ? quelle(q) : null; };
    let m = new RegExp(`^(?:was|is|remained) (?:listed as )?an? (limited|full) participant (?:in|at) ${T}'s (?:practice|walkthrough|session)`).exec(s) || new RegExp(`^(practiced (?:in full|fully)|(?:did not|didn't) (?:practice|participate in practice)|was absent from practice|was limited (?:in|at) practice)(?: on)? ${T}`).exec(s);
    m ||= new RegExp(`^(did not participate|didn't participate|was absent|was a non-participant|was limited)(?: in| from| at) ${T}'s practice`).exec(s);
    if (m) { const e = ende(s.slice(m[0].length)); return e && `${wer} hat am ${TAG[m[2]]} ${/limited/.test(m[1]) ? 'eingeschränkt' : /full/.test(m[1]) ? 'voll' : 'nicht'} trainiert${e}`; }
    m = /^(?:has been|was|is being) placed on (?:the )?injured reserve/.exec(s); if (m) { const e = ende(s.slice(m[0].length)); return e && `${wer} steht jetzt auf der Injured-Reserve-Liste${e}`; }
    for (const [r, f] of LAGE) {
      m = r.exec(s); if (!m) continue; let rest = s.slice(m[0].length); const z = WANN.exec(rest); if (!z) return null; rest = rest.slice(z[0].length); const woche = / after missing practice all week/.exec(rest); if (woche?.index === 0) rest = rest.slice(woche[0].length); const e = ende(rest); if (!e) return null;
      const t = `${z[1] ? `am ${TAG[z[1]]}${z[2] === 'night' ? 'abend' : ''}` : `in Week ${z[3]}`}${z[6] ? `${z[4] === 'in' ? ' in ' : ' gegen '}${z[5] ? 'die ' : ''}${z[6]}` : ''}`; return `${wer} ${f(m).replace('{}', t)}${woche?.index === 0 ? ', hat die ganze Woche nicht trainiert' : ''}${e}`;
    }
    return null;
  }
  const regel = en => { const s = en.replace(/’/g, "'").replace(/\s+/g, ' ').trim(); try { return bericht(s) || fitness(s); } catch { return null; } };

  // ---------- Dienst fuer alle freien Saetze, hoechstens drei Anfragen gleichzeitig
  const roh = t => { const e = document.createElement('textarea'); e.innerHTML = t; return e.value; }, wartet = []; let laufen = 0; const offen = new Map();
  async function dienst(en) {
    if ((lies(PAUSE) || 0) > Date.now()) return null; const q = en.length <= 480 ? en : en.slice(0, en.lastIndexOf(' ', 480));
    const j = await fetch(`https://api.mymemory.translated.net/get?langpair=en%7Cde&q=${encodeURIComponent(q)}`, {referrerPolicy: 'no-referrer', credentials: 'omit'}).then(r => { if (r.status === 429) return {quotaFinished: true}; if (!r.ok) throw r.status; return r.json(); });
    if (j.quotaFinished || +j.responseStatus === 429 || /MYMEMORY WARNING/i.test(j.responseData?.translatedText || '')) { merke(PAUSE, Date.now() + 2 * 36e5); return null; }
    const t = roh((j.matches || []).find(m => /^MT/.test(m['created-by'] || ''))?.translation || (j.responseData?.match >= .85 && j.responseData.translatedText) || '').trim(); if (!t || +j.responseStatus !== 200) return null;
    da.set(en, t); while (da.size > 400) da.delete(da.keys().next().value); merke(MERK, [...da]); return begriffe(t, en);
  }
  const naechste = () => { while (laufen < 3 && wartet.length) { const [en, ok] = wartet.shift(); laufen++; dienst(en).catch(() => null).then(t => { laufen--; offen.delete(en); ok(t); naechste(); }); } };
  // Typische Football-Begriffe bleiben auch im Deutschen Englisch: Catch, Rush, Target ... Der Dienst uebersetzt sie mit, hier kommen sie zurueck
  const FB = [[/\bF[aä]nge?n?\b/g, (w) => /ä/.test(w) ? 'Catches' : 'Catch'], [/\bLaufversuche?n?\b/g, w => /versuch$/.test(w) ? 'Rush' : 'Rushes'], [/\bL[aä]ufen? für\b/g, 'Rushes für'], [/\b(\d+|einen|einem|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn) (Lauf|Läufen?)\b/g, (w, n, l) => `${n} ${l === 'Lauf' ? 'Rush' : 'Rushes'}`], [/\bLauf-?[Yy]ards\b/g, 'Rushing Yards'], [/\b(?:Fang|Empfangs)-?[Yy]ards\b/g, 'Receiving Yards'], [/\bPass-?[Yy]ards\b/g, 'Passing Yards'], [/\bLauf-?[Tt]ouchdown(s?)\b/g, 'Rushing Touchdown$1'], [/\b(?:Fang|Empfangs)-?[Tt]ouchdown(s?)\b/g, 'Receiving Touchdown$1'], [/\bPass-?[Tt]ouchdown(s?)\b/g, 'Passing Touchdown$1'],
    [/\bVerletztenliste\b/g, 'Injured Reserve'], [/\bExtrapunkt(?:e|en)?\b/g, w => w === 'Extrapunkt' ? 'Extra Point' : 'Extra Points'], [/\bFeldtore?n?\b/g, w => w === 'Feldtor' ? 'Field Goal' : 'Field Goals'], [/\b(?:in der|nach) Verlängerung\b/g, w => /^in/.test(w) ? 'in Overtime' : 'nach Overtime'], [/\bBallverluste?n?\b/g, w => w === 'Ballverlust' ? 'Turnover' : 'Turnovers'], [/\bBallkontakte?n?\b/g, w => w === 'Ballkontakt' ? 'Touch' : 'Touches'], [/\bPassversuche?n?\b/g, w => w === 'Passversuch' ? 'Pass Attempt' : 'Pass Attempts'], [/\bWoche (?=\d)/g, 'Week '], [/\bNFL-Entwurf\b/g, 'NFL-Draft'], [/\b(Erst|Zweit|Dritt|Viert)runden-?([Pp]icks?)\b/g, (w, r, p) => `${{Erst: '1st', Zweit: '2nd', Dritt: '3rd', Viert: '4th'}[r]}-Round-${p[0].toUpperCase()}${p.slice(1)}`]];
  const ZIEL = [[/\b(\S+) von (\S+) (?:Pässen|Zielen|Anspielen|Pass Attempts)/g, '$1 von $2 Targets'], [/\b(\S+ )?angespielten (?:Pässen|Bällen)/g, '$1Targets'], [/\bPass Attempts\b/g, 'Targets'], [/\bPass Attempt\b/g, 'Target'], [/\bkeinen Target\b/g, 'kein Target']];
  const begriffe = (t, en) => { if (!t) return t; for (const [a, b] of FB) t = t.replace(a, b); if (/\btarget/i.test(en) && !/\bpass(?:es|ing)\b/i.test(en)) for (const [a, b] of ZIEL) t = t.replace(a, b); return t; };
  const fertig = new Map(), sofort = en => { if (fertig.has(en)) return fertig.get(en); const t = regel(en) || (da.has(en) ? begriffe(da.get(en), en) : null); if (t) fertig.set(en, t); return t; };
  const text = en => { if (sprache === 'en') return Promise.resolve(en); const t = sofort(en); if (t) return Promise.resolve(t); if (!offen.has(en)) offen.set(en, new Promise(ok => { wartet.push([en, ok]); naechste(); })); return offen.get(en).then(t => t || en); };

  // ---------- Anzeige: erst wenn eine Meldung zu sehen ist, wird sie uebersetzt. Das spart Anfragen
  const kurz = (s, n = 230) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + ' …', esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const setze = (e, t, l) => { e.textContent = kurz(t, +e.dataset.n || undefined); e.lang = l; e.classList.remove('wart'); };
  const blick = new IntersectionObserver(l => l.forEach(x => { if (!x.isIntersecting) return; const e = x.target, en = e.dataset.rep; blick.unobserve(e); if (sprache === 'de') text(en).then(t => { if (sprache === 'de' && e.dataset.rep === en) setze(e, t, t === en ? 'en' : 'de'); }); }), {rootMargin: '120px'});
  let bald = 0; const suche = () => { bald ||= setTimeout(() => { bald = 0; document.querySelectorAll('.rep.wart').forEach(e => blick.observe(e)); }, 30); };
  const zeig = (en, n) => { const t = sprache === 'de' ? sofort(en) : en; if (!t) suche(); return `<span class="rep${t ? '' : ' wart'}" data-rep="${esc(en)}"${n ? ` data-n="${n}"` : ''} lang="${t && sprache === 'de' ? 'de' : 'en'}">${esc(kurz(t || en, n))}</span>`; };
  const knopf = () => `<span class="rspr" role="group" aria-label="Sprache der Meldungen">${[['de', 'DE', 'Deutsch'], ['en', 'EN', 'Englisch']].map(([k, n, a]) => `<button type="button" data-rspr="${k}" aria-pressed="${sprache === k}" aria-label="${a}">${n}</button>`).join('')}</span>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-rspr]'); if (!b || b.dataset.rspr === sprache) return; sprache = b.dataset.rspr; merke(WAHL, sprache);
    document.querySelectorAll('[data-rspr]').forEach(x => x.setAttribute('aria-pressed', x.dataset.rspr === sprache)); document.querySelectorAll('.rhin').forEach(x => { x.textContent = hinweis(); });
    document.querySelectorAll('.rep').forEach(x => { const en = x.dataset.rep, t = sprache === 'de' ? sofort(en) : en; if (t) setze(x, t, sprache === 'de' ? 'de' : 'en'); else x.classList.add('wart'); }); suche();
  });
  const hinweis = () => sprache === 'de' ? 'Automatisch übersetzt. Im Zweifel gilt das Original auf Englisch.' : 'Originaltext auf Englisch.';
  return {zeig, text, knopf, hinweis, regel, begriffe, get sprache() { return sprache; }};
})();
