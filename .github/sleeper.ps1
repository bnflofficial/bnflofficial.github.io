# Holt Kader, Aufstellungen, Transfers und Drafts der BNFL von Sleeper und schreibt sleeper.js in den Zielordner.
# Massgebend fuer Spielplan, Ergebnisse und Teams ist daten.js. Weichen Punkte ab, wird das nur gemeldet ("korr").
# Laeuft stuendlich bei GitHub, siehe workflows/sleeper.yml.
# Benutzernamen werden nicht gespeichert, nur die Teamnamen der BNFL.
param([string]$Ziel = (Split-Path $PSScriptRoot), [string]$Cache = (Join-Path $env:TEMP 'bnfl-sleeper-spieler.json'), [string]$Liga = '1312025554710429696', [string]$Probe)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Web.Extensions
$inv = [Globalization.CultureInfo]::InvariantCulture; $utf8 = New-Object Text.UTF8Encoding $false
$js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue
$wc = New-Object Net.WebClient; $wc.Encoding = [Text.Encoding]::UTF8
function Get-Api($p) {
  for ($i = 1; ; $i++) { try { return , $js.DeserializeObject($wc.DownloadString("https://api.sleeper.app/v1/$p")) } catch { if ($i -ge 3) { throw }; Start-Sleep 2 } }
}
# Mehrere Adressen gleichzeitig laden (hoechstens 8 Verbindungen)
[Net.ServicePointManager]::DefaultConnectionLimit = 8
function Get-Viele($pfade) {
  $l = foreach ($p in $pfade) { $c = New-Object Net.WebClient; $c.Encoding = [Text.Encoding]::UTF8; , @($p, $c.DownloadStringTaskAsync("https://api.sleeper.app/v1/$p")) }
  $r = @{}; foreach ($x in $l) { try { $r[$x[0]] = $js.DeserializeObject($x[1].GetAwaiter().GetResult()) } catch { $r[$x[0]] = Get-Api $x[0] } }
  return $r
}
function ConvertTo-Js($x) {
  if ($null -eq $x) { return 'null' }
  if ($x -is [string]) { return $js.Serialize([string]$x) }
  if ($x -is [bool]) { return "$x".ToLower() }
  if ($x -is [ValueType]) { return ([double]$x).ToString('0.##', $inv) }
  if ($x -is [Collections.IDictionary]) { return '{' + (@(foreach ($k in $x.Keys) { $js.Serialize([string]$k) + ':' + (ConvertTo-Js $x[$k]) }) -join ',') + '}' }
  return '[' + (@(foreach ($e in $x) { ConvertTo-Js $e }) -join ',') + ']'
}
$web = $Ziel
# Uhrzeit in Deutschland, egal wo das Skript laeuft
function Get-Jetzt { [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'UTC', 'W. Europe Standard Time') }
$bnfl = $js.DeserializeObject([regex]::Match([IO.File]::ReadAllText((Join-Path $web 'daten.js')), '(?s)\{.*\}').Value)

# --- Alle Saisons der Liga: rueckwaerts ueber previous_league_id, vorwaerts ueber die Ligen eines Mitglieds
$ligen = @(); $id = $Liga
while ($id -and $id -ne '0') { $l = Get-Api "league/$id"; $ligen = @($l) + $ligen; $id = $l['previous_league_id'] }
do {
  $l = $ligen[-1]; $neu = $null
  $besitzer = @(Get-Api "league/$($l['league_id'])/rosters" | ForEach-Object { $_ } | ForEach-Object { $_['owner_id'] } | Where-Object { $_ } | Select-Object -First 3)
  foreach ($o in $besitzer) { foreach ($x in (Get-Api "user/$o/leagues/nfl/$([int]$l['season'] + 1)")) { if ($x['previous_league_id'] -eq $l['league_id']) { $neu = $x } }; if ($neu) { break } }
  if ($neu) { $ligen += $neu }
} while ($neu)

$db = [ordered]@{ stand = (Get-Jetzt).ToString('yyyy-MM-ddTHH:mm'); liga = [ordered]@{}; roster = [ordered]@{}; fertig = [ordered]@{}; w = [ordered]@{}; korr = @(); kader = [ordered]@{}; transfers = [ordered]@{}; draft = [ordered]@{}; spieler = [ordered]@{} }
$plaene = @{}
$ids = @{}; $vonBesitzer = @{}
foreach ($l in $ligen) {
  $s = $l['season']; $id = $l['league_id']; $fertig = [int]$l['settings']['last_scored_leg']
  # Eine Woche gilt erst als beendet, wenn auch alle NFL-Spiele vorbei sind
  $plan = @(); try { $plan = $js.DeserializeObject($wc.DownloadString("https://api.sleeper.app/schedule/nfl/regular/$s")) } catch { if ($fertig -lt 17 -and $fertig -gt 0) { throw } }  # vor der Saison gibt es noch keinen NFL-Spielplan
  $plaene[[int]$s] = $plan
  $laeuft = @($plan | Where-Object { $_['status'] -match 'pre_game|in_game|in_progress' } | ForEach-Object { [int]$_['week'] } | Sort-Object)
  if ($laeuft) { $fertig = [Math]::Min($fertig, $laeuft[0] - 1) }

  $netz = Get-Viele (@(1..17 | ForEach-Object { "league/$id/matchups/$_" }) + @(1..18 | ForEach-Object { "league/$id/transactions/$_" }))
  $wochen = @{}; foreach ($w in 1..17) { $wochen[$w] = $netz["league/$id/matchups/$w"] }
  $rosters = Get-Api "league/$id/rosters"
  $spiele = @($bnfl['spiele'] | Where-Object { $_[0] -eq [int]$s })

  # Roster-Nummer -> BNFL-Team: das Team, dessen Punkte in den meisten Wochen genau passen
  $soll = @{}; foreach ($g in $spiele) { $soll["$($g[1])|$($g[3])"] = $g[5]; $soll["$($g[1])|$($g[4])"] = $g[6] }
  $plansp = $spiele + @($bnfl['offen'] | Where-Object { $_[0] -eq [int]$s }); $namen = @($plansp | ForEach-Object { $_[3]; $_[4] } | Sort-Object -Unique)
  $team = @{}; $pkt = @{}; foreach ($w in 1..17) { foreach ($m in $wochen[$w]) { $pkt["$w|$($m['roster_id'])"] = [double]$m['points'] } }
  foreach ($r in $rosters) {
    $rid = $r['roster_id']; $best = 0
    foreach ($n in $namen) {
      $z = 0; foreach ($w in 1..17) { $p = $soll["$w|$n"]; if ($null -ne $p -and $null -ne $pkt["$w|$rid"] -and [Math]::Abs($pkt["$w|$rid"] - [double]$p) -lt 0.005) { $z++ } }
      if ($z -gt $best) { $best = $z; $team[$rid] = $n }
    }
  }
  # Noch ohne Ergebnis: das Team desselben Besitzers, sofern es in dieser Saison antritt
  foreach ($r in $rosters) { $rid = $r['roster_id']; $o = $vonBesitzer["$($r['owner_id'])"]; if (-not $team[$rid] -and $o -and $namen -contains $o -and $team.Values -notcontains $o) { $team[$rid] = $o } }
  # Neue Teams: ueber den Teamnamen in Sleeper (z. B. "A Town Warriors"), sonst das einzige noch freie Team. Der Spielplan von Sleeper zaehlt nicht, massgebend ist daten.js.
  $offen = @($rosters | Where-Object { -not $team[$_['roster_id']] })
  if ($offen) { $nutzer = Get-Api "league/$id/users"
    foreach ($r in $offen) { $u = $nutzer | Where-Object { $_['user_id'] -eq $r['owner_id'] } | Select-Object -First 1; $tn = "$($u['metadata']['team_name'])".ToUpper() -replace '[^A-Z0-9]', ''
      $wer = $namen | Where-Object { $team.Values -notcontains $_ -and $tn.Contains(($_ -replace '[^A-Za-z0-9]', '').ToUpper()) } | Sort-Object { $tn.IndexOf(($_ -replace '[^A-Za-z0-9]', '').ToUpper()) } | Select-Object -First 1; if ($wer) { $team[$r['roster_id']] = $wer } }
    $rest = @($offen | Where-Object { -not $team[$_['roster_id']] }); $frei = @($namen | Where-Object { $team.Values -notcontains $_ }); if ($rest.Count -eq 1 -and $frei.Count -eq 1) { $team[$rest[0]['roster_id']] = $frei[0] } }
  foreach ($r in $rosters) { if ($team[$r['roster_id']]) { $vonBesitzer["$($r['owner_id'])"] = $team[$r['roster_id']] } }
  if (@($team.Values | Where-Object { $_ } | Sort-Object -Unique).Count -ne $rosters.Count) { throw "Saison ${s}: Die Teams von Sleeper liessen sich nicht eindeutig zuordnen." }
  $db.liga[$s] = $id; $db.fertig[$s] = $fertig
  $db.roster[$s] = [ordered]@{}; foreach ($k in ($team.Keys | Sort-Object)) { $db.roster[$s]["$k"] = $team[$k] }

  # Aufstellungen: je Team [Punkte, Punkte auf der Bank, [[Spieler, Punkte], ...]]
  $db.w[$s] = [ordered]@{}; $ist = @{}
  foreach ($w in 1..17) {
    if ($w -gt $fertig -or -not $wochen[$w]) { continue }
    $x = [ordered]@{}
    foreach ($m in $wochen[$w]) {
      $t = $team[$m['roster_id']]; $pp = $m['players_points']; $p = if ($null -ne $m['custom_points']) { $m['custom_points'] } else { $m['points'] }
      $ist["$w|$t"] = [double]$p; $st = @(); $bank = 0.0
      foreach ($q in $m['starters']) { if ($q -ne '0') { $ids[$q] = 1; $st += , @($q, [double]$pp[$q]) } }
      if ($pp) { foreach ($q in $pp.Keys) { if ($m['starters'] -notcontains $q) { $bank += [double]$pp[$q] } } }
      $x[$t] = @([double]$p, $bank, $st)
    }
    $db.w[$s]["$w"] = $x
  }
  foreach ($k in ($soll.Keys | Sort-Object)) { $w, $t = $k -split '\|', 2; if ($ist[$k] -gt 0 -and [Math]::Abs($ist[$k] - [double]$soll[$k]) -ge 0.005) { $db.korr += , @([int]$s, [int]$w, $t, $ist[$k], [double]$soll[$k]) } }

  # Transfers: [Zeit, Art, Woche, [[Team, neu, abgegeben, Picks], ...]]
  $tx = @(foreach ($w in 1..18) { foreach ($t in $netz["league/$id/transactions/$w"]) { if ($t['status'] -eq 'complete') { $t } } })
  $db.transfers[$s] = @(foreach ($t in ($tx | Sort-Object { [int64]$_['created'] } -Descending)) {
    $teile = @(foreach ($rid in $t['roster_ids']) {
      $rein = @(if ($t['adds']) { foreach ($q in $t['adds'].Keys) { if ($t['adds'][$q] -eq $rid) { $ids[$q] = 1; $q } } })
      $raus = @(if ($t['drops']) { foreach ($q in $t['drops'].Keys) { if ($t['drops'][$q] -eq $rid) { $ids[$q] = 1; $q } } })
      $pick = @(foreach ($q in $t['draft_picks']) { if ($q['owner_id'] -eq $rid) { , @([int]$q['season'], [int]$q['round'], $team[$q['roster_id']]) } })
      , @($team[$rid], $rein, $raus, $pick) })
    , @([double][int64]$t['created'], $t['type'], [int]$t['leg'], $teile) })

  # Draft: [Pick, Runde, Team, Spieler, Keeper]
  if ($l['draft_id']) { $picks = Get-Api "draft/$($l['draft_id'])/picks"
    if ($picks) { $db.draft[$s] = @(foreach ($p in $picks) { $ids[$p['player_id']] = 1; , @([int]$p['pick_no'], [int]$p['round'], $team[$p['roster_id']], $p['player_id'], [int][bool]$p['is_keeper']) }) } }

  # Kader der neuesten Saison: Team -> [Aufstellung, Bank, Verletztenliste]
  if ($l -eq $ligen[-1]) { foreach ($r in $rosters) {
    $st = @($r['starters'] | Where-Object { $_ -and $_ -ne '0' }); $ir = @($r['reserve'] | Where-Object { $_ })
    $bk = @($r['players'] | Where-Object { $_ -and $st -notcontains $_ -and $ir -notcontains $_ })
    foreach ($q in $st + $ir + $bk) { $ids[$q] = 1 }
    $db.kader[$team[$r['roster_id']]] = @($st, $bk, $ir) }
    # Getauschte Picks der kommenden Drafts: [Saison, Runde, urspruengliches Team, neuer Besitzer]
    $db.picks = @(foreach ($q in (Get-Api "league/$id/traded_picks")) { if ([int]$q['season'] -gt [int]$s -or -not $db.draft[$s]) { , @([int]$q['season'], [int]$q['round'], $team[$q['roster_id']], $team[$q['owner_id']]) } }) }
}

# Wie stark entscheidet ein Spiel ueber Playoffs und Division-Titel? Spielt den Rest der Regular Season 4000-mal durch.
# Rueckgabe je Spiel dieser Woche: Unterschied Sieg/Niederlage fuer [A Playoffs, B Playoffs, A Division, B Division], 0 bis 1
Add-Type -TypeDefinition @"
using System; using System.Linq;
public static class BnflDuell {
  public static double[][] Rechne(int[] cf, int[] dv, int[] a, int[] b, double[] pa, double[] pb, int alt, int jetzt) {
    int T = cf.Length, N = 4000, G = a.Length; var r = new Random(7); var w0 = new double[T,4]; var n = new int[T];
    Action<double[,],int,double,double> plus = (s, g, x, y) => { int i = a[g], j = b[g], k = x > y ? i : j; s[i,3] += x; s[j,3] += y; s[k,0]++; if (cf[i] == cf[j]) s[k,1]++; if (dv[i] == dv[j]) s[k,2]++; };
    for (int g = 0; g < alt; g++) { plus(w0, g, pa[g], pb[g]); n[a[g]]++; n[b[g]]++; }
    var av = Enumerable.Range(0, T).Select(t => n[t] == 0 ? 126 : .6 * w0[t,3] / n[t] + .4 * 126).ToArray();
    Func<double> z = () => 25 * Math.Sqrt(-2 * Math.Log(1 - r.NextDouble())) * Math.Cos(2 * Math.PI * r.NextDouble());
    var c = new double[jetzt,4,2]; var sieg = new double[jetzt]; var res = new bool[jetzt];
    for (int q = 0; q < N; q++) {
      var s = (double[,])w0.Clone();
      for (int g = alt; g < G; g++) { double x = av[a[g]] + z(), y = av[b[g]] + z(); plus(s, g, x, y); if (g - alt < jetzt) res[g - alt] = x > y; }
      var ein = new bool[T]; var dt = new bool[T];
      foreach (int d in dv.Distinct()) { int m = Enumerable.Range(0, T).Where(t => dv[t] == d).OrderByDescending(t => s[t,0]).ThenByDescending(t => s[t,2]).ThenByDescending(t => s[t,3]).First(); ein[m] = dt[m] = true; }
      foreach (int k in cf.Distinct()) foreach (int t in Enumerable.Range(0, T).Where(t => cf[t] == k && !dt[t]).OrderByDescending(t => s[t,0]).ThenByDescending(t => s[t,1]).ThenByDescending(t => s[t,3]).Take(4).ToArray()) ein[t] = true;
      for (int g = 0; g < jetzt; g++) { int i = a[alt + g], j = b[alt + g], e = res[g] ? 1 : 0; sieg[g] += e; if (ein[i]) c[g,0,e]++; if (ein[j]) c[g,1,1 - e]++; if (dt[i]) c[g,2,e]++; if (dt[j]) c[g,3,1 - e]++; }
    }
    return Enumerable.Range(0, jetzt).Select(g => { double A = Math.Max(1, sieg[g]), B = Math.Max(1, N - sieg[g]); return new[] { c[g,0,1] / A - c[g,0,0] / B, c[g,1,1] / B - c[g,1,0] / A, c[g,2,1] / A - c[g,2,0] / B, c[g,3,1] / B - c[g,3,0] / A }; }).ToArray();
  }
}
"@

# --- TNF, MNF und Match of the Week selbst auswaehlen (nur Regular Season der neuesten Saison)
# TNF/MNF: das Spiel, dessen Kader die meisten und wichtigsten Spieler am Donnerstag bzw. Montag haben (Summe der Prognosepunkte nach den Ligaregeln).
# MOTW: Week 1 das Spiel des Titelverteidigers, danach das beste verbliebene Spiel ohne die Teams des letzten MOTW. In Week 12 und 13 geht ein entscheidendes Duell vor.
# Entschieden wird einmal je Woche, ab Mittwoch 12 Uhr. Danach bleibt die Wahl stehen. Markierungen in daten.js gehen vor.
function Get-Wahl([int]$s, [int]$w, $plan, $bisher) {
  $id = $db.liga["$s"]; $rs = @($bnfl['spiele'] | Where-Object { $_[0] -eq $s -and $_[2] -eq 'RS' } | ForEach-Object { , @($_[1], $_[3], $_[4], $_[10], $_[5], $_[6]) }) + @($bnfl['offen'] | Where-Object { $_[0] -eq $s -and $_[2] -eq 'RS' } | ForEach-Object { , @($_[1], $_[3], $_[4], $_[5], $null, $null) })
  $l = @($rs | Where-Object { $_[0] -eq $w }); if (-not $l) { return $null }
  # Bilanz und Punkte vor dieser Woche
  $st = @{}; foreach ($g in $l) { foreach ($t in $g[1], $g[2]) { $st[$t] = @(0, 0.0) } }
  foreach ($g in ($rs | Where-Object { $_[0] -lt $w })) {
    $a = $g[4]; $b = $g[5]; $x = $db.w["$s"]["$($g[0])"]
    if ($null -eq $a) { if (-not $x) { return $null }; $a = $x[$g[1]][0]; $b = $x[$g[2]][0] }
    if ($st[$g[1]]) { $st[$g[1]][1] += [double]$a; if ($a -gt $b) { $st[$g[1]][0]++ } }; if ($st[$g[2]]) { $st[$g[2]][1] += [double]$b; if ($b -gt $a) { $st[$g[2]][0]++ } }
  }
  $fest = @{}; $weg = @{}; $neu = [ordered]@{}
  foreach ($g in $l) { foreach ($a in ("$($g[3])" -split ' ')) { if ($a) { $fest[$a] = $g; if (-not ($a -eq 'THX' -and "$($g[3])" -eq 'THX')) { $weg["$($g[1])|$($g[2])"] = 1 } } } }
  $frei = { @($l | Where-Object { -not $weg["$($_[1])|$($_[2])"] }) }
  $nimm = { param($art, $g) if ($g) { $neu[$art] = @($g[1], $g[2]); $weg["$($g[1])|$($g[2])"] = 1 } }
  $meister = $null
  if ($w -eq 1) { $t = $bnfl['titel'] | Where-Object { $_[0] -eq $s - 1 }; $meister = if ($t) { $t[1] }
    if (-not $meister) { $v = "$($s - 1)"; $pw = { param($wo, $t) if ($db.w[$v] -and $db.w[$v]["$wo"]) { $db.w[$v]["$wo"][$t][0] } else { 0 } }
      $hf = @(@($bnfl['spiele']) + @($bnfl['offen']) | Where-Object { $_[0] -eq $s - 1 -and $_[1] -eq 16 -and $_[2] -eq 'PO' } | ForEach-Object { if ((& $pw 16 $_[3]) -gt (& $pw 16 $_[4])) { $_[3] } else { $_[4] } })
      if ($hf.Count -eq 2 -and (& $pw 17 $hf[0]) -gt 0) { $meister = if ((& $pw 17 $hf[0]) -gt (& $pw 17 $hf[1])) { $hf[0] } else { $hf[1] } } }
    if (-not $meister) { Write-Host "Hinweis: Titelverteidiger fuer Week 1 fehlt noch."; return $null }
    if (-not $fest['MOTW']) { & $nimm 'MOTW' (& $frei | Where-Object { $_[1] -eq $meister -or $_[2] -eq $meister } | Select-Object -First 1) } }

  # Prognose je Spieler: Punkte nach den Ligaregeln und Wochentag seines NFL-Spiels
  if (-not $fest['TNF'] -or -not $fest['MNF']) {
    $pos = ('QB','RB','WR','TE','K','DEF','DL','LB','DB' | ForEach-Object { "position[]=$_" }) -join '&'
    $pg = $js.DeserializeObject($wc.DownloadString("https://api.sleeper.app/projections/nfl/$s/${w}?season_type=regular&$pos"))
    $regeln = (Get-Api "league/$id")['scoring_settings']; $wert = @{}
    $tag = @{}; foreach ($g in $plan) { if ($g['week'] -eq $w) { $d = ([datetime]::ParseExact($g['date'], 'yyyy-MM-dd', $inv)).DayOfWeek; $tag[$g['home']] = $d; $tag[$g['away']] = $d } }
    foreach ($p in $pg) { $d = "$($tag["$($p['team'])"])"; if ($d -notin 'Thursday', 'Monday') { continue }; $z = 0.0; foreach ($k in $p['stats'].Keys) { if ($regeln[$k]) { $z += [double]$p['stats'][$k] * [double]$regeln[$k] } }; if ($z -gt 0) { $wert[$p['player_id']] = @($d, $z) } }
    if ($wert.Count -lt 20) { return $null }  # noch keine Prognosen da
    $su = @{}; foreach ($m in (Get-Api "league/$id/matchups/$w")) { $t = $db.roster["$s"]["$($m['roster_id'])"]; $su[$t] = @{ Thursday = 0.0; Monday = 0.0 }; foreach ($q in $m['players']) { $v = $wert[$q]; if ($v) { $su[$t][$v[0]] += $v[1] } } }
    # Beide Spiele gemeinsam waehlen, damit nicht dasselbe Spiel zweimal drankommt
    $k = & $frei; $don = if ($fest['TNF']) { , $null } else { $k }; $mon = if ($fest['MNF']) { , $null } else { $k }; $best = -1; $wt = $wm = $null
    foreach ($a in $don) { foreach ($b in $mon) { if ($a -and $b -and $a[1] -eq $b[1]) { continue }
      $z = 0.0; if ($a) { $z += $su[$a[1]].Thursday + $su[$a[2]].Thursday }; if ($b) { $z += $su[$b[1]].Monday + $su[$b[2]].Monday }; if ($z -gt $best) { $best = $z; $wt = $a; $wm = $b } } }
    & $nimm 'TNF' $wt; & $nimm 'MNF' $wm
  }
  if (-not $fest['MOTW'] -and -not $neu['MOTW']) {
    # Week 12 und 13: Gibt es ein entscheidendes Duell um Playoffs oder Division, geht es vor. Dann duerfen auch die Teams des letzten MOTW noch einmal ran.
    if ($w -ge 12) {
      $dv = @{}; foreach ($d in $bnfl['div']) { if ($d[0] -eq $s) { $dv[$d[1]] = $d } }; $tn = @($dv.Keys | Sort-Object); $ix = @{}; for ($i = 0; $i -lt $tn.Count; $i++) { $ix[$tn[$i]] = $i }
      $al = @($rs | Where-Object { $_[0] -lt $w }); $fo = @($rs | Where-Object { $_[0] -gt $w }); $al2 = $al + $l + $fo; $cn = 'AFC','BFC'; $dn = 'NORTH','SOUTH','WEST','EAST'
      $pk = foreach ($i in 0, 1) { , [double[]]@($al2 | ForEach-Object { if ($_[0] -ge $w) { 0 } elseif ($null -ne $_[4 + $i]) { $_[4 + $i] } else { $db.w["$s"]["$($_[0])"][$_[1 + $i]][0] } }) }
      $e = [BnflDuell]::Rechne([int[]]@($tn | ForEach-Object { $cn.IndexOf($dv[$_][3]) }), [int[]]@($tn | ForEach-Object { $dn.IndexOf($dv[$_][2]) }), [int[]]@($al2 | ForEach-Object { $ix[$_[1]] }), [int[]]@($al2 | ForEach-Object { $ix[$_[2]] }), $pk[0], $pk[1], $al.Count, $l.Count)
      $fr = & $frei; $best = 0; $duell = $null
      for ($i = 0; $i -lt $l.Count; $i++) { $g = $l[$i]; $x = $e[$i]; if ("$($g[3])" -match 'THX' -or -not ($fr | Where-Object { $_[1] -eq $g[1] })) { continue }
        $u = $x[0] + $x[2] / 2; $v = $x[1] + $x[3] / 2  # nur ein Duell, wenn es fuer beide um etwas geht
        if ([Math]::Min($u, $v) -ge 0.1 -and $u + $v -ge 0.5 -and $u + $v -gt $best) { $best = $u + $v; $duell = $g } }
      if ($duell) { & $nimm 'MOTW' $duell; return $neu }
    }
    $v = $rs | Where-Object { $_[0] -eq $w - 1 -and "$($_[3])" -match 'MOTW' } | Select-Object -First 1; $aus = if ($v) { @($v[1], $v[2]) } elseif ($bisher["$($w - 1)"]) { @($bisher["$($w - 1)"]['MOTW']) } else { @() }
    & $nimm 'MOTW' (& $frei | Where-Object { "$($_[3])" -notmatch 'THX' -and $aus -notcontains $_[1] -and $aus -notcontains $_[2] } | Sort-Object { -[Math]::Min($st[$_[1]][0], $st[$_[2]][0]) }, { -($st[$_[1]][0] + $st[$_[2]][0]) }, { -($st[$_[1]][1] + $st[$_[2]][1]) } | Select-Object -First 1)
  }
  return $neu
}
$alt = $null; $datei = Join-Path $web 'sleeper.js'; if (Test-Path $datei) { try { $alt = $js.DeserializeObject([regex]::Match([IO.File]::ReadAllText($datei), '(?s)\{.*\}').Value)['wahl'] } catch { } }
$db.wahl = if ($alt) { $alt } else { [ordered]@{} }
if ($Probe) {  # nur zum Testen: zeigt die Auswahl fuer schon gespielte Wochen neben den eingetragenen Spielen
  foreach ($e in ($Probe -split ' ')) { $s, $w, $fix = $e -split '-'; $n = [int]$s; $l = @($bnfl['spiele'] | Where-Object { $_[0] -eq $n -and $_[1] -eq [int]$w }); $vor = @($l | ForEach-Object { $_[10] })
    $ist = [ordered]@{}; foreach ($g in $l) { foreach ($a in 'MOTW','TNF','MNF') { if ("$($g[10])" -match $a) { $ist[$a] = @($g[3], $g[4]) } }; $g[10] = ("$($g[10])" -replace $(if ($fix) { 'MOTW' } else { 'MOTW|MNF|TNF' }), '').Trim() }
    $r = Get-Wahl $n ([int]$w) $plaene[$n] @{}; for ($i = 0; $i -lt $l.Count; $i++) { $l[$i][10] = $vor[$i] }
    Write-Host "$e auto $(ConvertTo-Js $r)  ist $(ConvertTo-Js $ist)" }
  return
}
try {
  $s = [int]$ligen[-1]['season']; if (-not $db.wahl["$s"]) { $db.wahl["$s"] = @{} }
  foreach ($w in 1..13) {
    if ($db.wahl["$s"]["$w"] -or $db.fertig["$s"] -lt $w - 1) { continue }
    $do = $plaene[$s] | Where-Object { $_['week'] -eq $w } | ForEach-Object { [datetime]::ParseExact($_['date'], 'yyyy-MM-dd', $inv) } | Where-Object { $_.DayOfWeek -eq 'Thursday' } | Select-Object -First 1
    if (-not $do -or (Get-Jetzt) -lt $do.AddHours(-12)) { continue }
    $r = Get-Wahl $s $w $plaene[$s] $db.wahl["$s"]; if ($r -and $r.Count) { $db.wahl["$s"]["$w"] = $r }
  }
} catch { Write-Host "Hinweis: Auswahl der Spiele nicht moeglich ($($_.Exception.Message))." }

# --- Spielernamen: die Liste ist gross, deshalb hoechstens einmal am Tag laden
if (-not (Test-Path $cache) -or (Get-Item $cache).LastWriteTime -lt (Get-Date).AddHours(-24)) { $wc.DownloadFile('https://api.sleeper.app/v1/players/nfl', "$cache.neu"); Move-Item "$cache.neu" $cache -Force }
$alle = $js.DeserializeObject([IO.File]::ReadAllText($cache, [Text.Encoding]::UTF8))
$db.rookies = [ordered]@{}  # Spieler je Rookie-Jahrgang, fuer den Rookie Keeper Spot
foreach ($q in ($ids.Keys | Sort-Object)) { $p = $alle[$q]; if (-not $p) { continue }
  $rj = if ($p['metadata']) { "$($p['metadata']['rookie_year'])" }; if ($rj -and $db.liga[$rj]) { $db.rookies[$rj] = @($db.rookies[$rj] | Where-Object { $_ }) + $q }
  $pos = "$($p['position'])"; if ($pos -in 'DE', 'DT', 'NT') { $pos = 'DL' }
  $db.spieler[$q] = @("$($p['first_name']) $($p['last_name'])".Trim(), $pos, "$($p['team'])") }

[IO.File]::WriteAllText((Join-Path $web 'sleeper.js'), 'window.SLEEPER=' + (ConvertTo-Js $db) + ';', $utf8)
Write-Host ("Sleeper: Saisons {0}, {1} Spieler, {2} Abweichungen von daten.js" -f ($db.liga.Keys -join ', '), $db.spieler.Count, $db.korr.Count)
foreach ($k in $db.korr) { Write-Host ("  {0} Week {1} {2}: daten.js {3}, Sleeper {4}" -f $k[0], $k[1], $k[2], $k[4], $k[3]) }
