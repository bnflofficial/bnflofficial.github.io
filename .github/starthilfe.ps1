# Schreibt starthilfe.json: die Daten fuer "Who should I start?" als eigene Kopie auf der Website.
# Damit funktioniert die Seite auch, wenn Sleeper oder ESPN auf einem Geraet nicht erreichbar sind. Aufbau siehe starten.js (K).
# Neu geschrieben wird hoechstens alle drei Stunden, sofort aber, wenn die Week wechselt. Fehlt eine Quelle, bleibt deren letzter Stand.
param([string]$Ziel = (Split-Path $PSScriptRoot), [switch]$Sofort)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; [Net.ServicePointManager]::DefaultConnectionLimit = 8
Add-Type -AssemblyName System.Web.Extensions, System.Net.Http
$inv = [Globalization.CultureInfo]::InvariantCulture; $js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue
$hd = New-Object Net.Http.HttpClientHandler; $hd.AutomaticDecompression = 'GZip,Deflate'; $web = New-Object Net.Http.HttpClient $hd; $web.Timeout = [TimeSpan]::FromSeconds(45)
function Get-Netz([string]$u, [string]$filter) {
  foreach ($i in 0..2) {
    try {
      if ($i) { Start-Sleep ($i * 3) }; $a = if ($i % 2) { $u.Replace('//api.sleeper.com/', '//api.sleeper.app/') } else { $u }
      $q = New-Object Net.Http.HttpRequestMessage ([Net.Http.HttpMethod]::Get), $a; if ($filter) { $null = $q.Headers.TryAddWithoutValidation('x-fantasy-filter', $filter) }
      $r = $web.SendAsync($q).GetAwaiter().GetResult(); $null = $r.EnsureSuccessStatusCode(); return , $js.DeserializeObject($r.Content.ReadAsStringAsync().GetAwaiter().GetResult())
    } catch { $f = $_ }
  }
  throw $f
}
function Get-Kz($k) { switch ($k) { 'WSH' { 'WAS' } 'JAC' { 'JAX' } 'LA' { 'LAR' } default { $k } } }
function Get-Glatt([string]$s) { (($s.ToLowerInvariant().Normalize([Text.NormalizationForm]::FormD) -replace '\b(jr|sr|ii|iii|iv|v)\b\.?', '') -replace '[^a-z]', '') }
$nun = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); $datei = Join-Path $Ziel 'starthilfe.json'; $alt = $null
if (Test-Path $datei) { try { $alt = $js.DeserializeObject([IO.File]::ReadAllText($datei)) } catch { } }

# Saison und Week. Ist die laufende Week mehr als zur Haelfte gespielt, zaehlt die naechste
$sb = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'; $s0 = Get-Netz $sb; $j = [int]$s0['leagues'][0]['season']['year']; $typ = [int]$s0['leagues'][0]['season']['type']['type']; $w = [int]$s0['week']['number']
if ($typ -gt 2 -or $w -gt 17) { Write-Host 'Die Saison der BNFL ist vorbei, nichts zu tun.'; return }; if ($typ -lt 2) { $w = 1 }
$p = Get-Netz "${sb}?dates=$j&seasontype=2&week=$w"; $fertig = @($p['events'] | Where-Object { $_['status']['type']['state'] -eq 'post' }).Count
if ($w -lt 17 -and $fertig * 2 -gt @($p['events']).Count) { $w++; $p = Get-Netz "${sb}?dates=$j&seasontype=2&week=$w" }
if ($alt -and -not $Sofort -and $alt['j'] -eq $j -and $alt['w'] -eq $w -and $nun - [double]$alt['z'] -lt 170 * 6e4) { Write-Host 'Start-Hilfe ist aktuell, nichts zu tun.'; return }
$a = if ($alt -and $alt['j'] -eq $j -and $alt['w'] -eq $w) { $alt } else { $null }

# Punkte nach dem Punktesystem der Website
$R0 = @{}; $t = [IO.File]::ReadAllText((Join-Path $Ziel 'punktesystem.js')); foreach ($m in [regex]::Matches([regex]::Match($t, 'PUNKTESYSTEM = \{([^}]*)\}').Groups[1].Value, '(\w+):\s*(-?[\d.]+)')) { $R0[$m.Groups[1].Value] = [double]::Parse($m.Groups[2].Value, $inv) }
if ($R0.Count -lt 40) { throw 'Punktesystem nicht lesbar.' }
function Get-Punkte($x) { $q = 0.0; if ($x) { foreach ($k in $x.Keys) { if ($R0.ContainsKey($k)) { $q += [double]$x[$k] * $R0[$k] } } }; [Math]::Round($q, 2) }
$ARTEN = 'QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL'; $pq = ($ARTEN | ForEach-Object { "position[]=$_" }) -join '&'; $api = "https://api.sleeper.com"
function Get-Pos($y) { foreach ($x in @($y['fantasy_positions']) + @($y['position'])) { if ($ARTEN -contains $x) { return $x } } }
$sp = @{}; $erl = @{}; $ERLP = 'qb', 'rb', 'wr', 'te', 'k', 'def'
function Get-Zeile($y, $pos) { $id = [string]$y['player_id']; if (-not $sp.ContainsKey($id)) { $l = $y['player']; $sp[$id] = [object[]]@("$($l['first_name']) $($l['last_name'])".Trim(), $pos, (Get-Kz $(if ($pos -eq 'DEF') { $id } else { [string]$l['team'] })), 0.0, '', 0.0, 0, (New-Object Collections.ArrayList)) }; return , $sp[$id] }
foreach ($y in (Get-Netz "$api/projections/nfl/$j/${w}?season_type=regular&$pq")) { if (-not $y['player']) { continue }; $pos = Get-Pos $y['player']; if ($pos) { $z = Get-Zeile $y $pos; $z[3] = Get-Punkte $y['stats']; $z[4] = [string]$y['player']['injury_status'] } }
foreach ($y in (Get-Netz "$api/stats/nfl/${j}?season_type=regular&$pq")) { if (-not $y['player'] -or -not $y['stats'] -or -not $y['stats']['gp']) { continue }; $pos = Get-Pos $y['player']; if (-not $pos) { continue }; $st = $y['stats']
  if ($pos -eq 'DEF') { $erl[(Get-Kz $y['player_id'])] = @([int]$st['gp']) + @($ERLP | ForEach-Object { [Math]::Round([double]$st["fan_pts_allow_$_"], 2) }) }; $z = Get-Zeile $y $pos; $z[5] = Get-Punkte $st; $z[6] = [int]$st['gp'] }
foreach ($k in @($sp.Keys)) { $z = $sp[$k]; if (-not ($z[3] -gt 0 -or $z[6]) -or -not $z[2]) { $sp.Remove($k) } }
$hw = @(); foreach ($v in @(1..5 | ForEach-Object { $w - $_ } | Where-Object { $_ -gt 0 })) { foreach ($y in (Get-Netz "$api/stats/nfl/$j/${v}?season_type=regular&$pq")) { $id = [string]$y['player_id']; if ($y['stats'] -and $y['stats']['gp'] -and $sp.ContainsKey($id)) { $null = $sp[$id][7].Add(@($v, (Get-Punkte $y['stats']))) } }; $hw += $v }
if ($sp.Count -lt 400 -or ($j -and $w -gt 1 -and $erl.Count -lt 28)) { throw "Unvollstaendige Daten ($($sp.Count) Spieler), starthilfe.json bleibt wie sie ist." }

# Raenge der ESPN-Experten
$ex = @{}; $xz = 0; $EP = @{ 1 = 'QB'; 2 = 'RB'; 3 = 'WR'; 4 = 'TE'; 5 = 'K'; 16 = 'DEF' }
try {
  $f = '{"players":{"filterSlotIds":{"value":[0,2,4,6,16,17]},"limit":420,"offset":0,"sortPercOwned":{"sortPriority":1,"sortAsc":false},"filterRanksForScoringPeriodIds":{"value":[' + $w + ']},"filterRanksForRankTypes":{"value":["PPR"]},"filterStatsForTopScoringPeriodIds":{"value":1,"additionalValue":["11' + $j + $w + '"]}}}'
  foreach ($e in (Get-Netz "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/$j/segments/0/leaguedefaults/3?scoringPeriodId=$w&view=kona_player_info" $f)['players']) {
    $x = $e['player']; $pos = $EP[[int]$x['defaultPositionId']]; if (-not $pos) { continue }; $r = @(); if ($x['rankings'] -and $x['rankings']["$w"]) { $r = @($x['rankings']["$w"] | Where-Object { $_['rankSourceId'] -and $_['rank'] } | ForEach-Object { [int]$_['rank'] }) }
    $m = $r | Measure-Object -Average -Minimum -Maximum; $sa = if ($x['ownership']) { [int][Math]::Round([double]$x['ownership']['percentStarted']) } else { 0 }
    $ex["$pos|$(Get-Glatt ($x['fullName'] -replace ' D/ST$', ''))"] = if ($r.Count) { @([Math]::Round($m.Average, 1, 'AwayFromZero'), [int]$m.Minimum, [int]$m.Maximum, $r.Count, $sa) } else { @(0, 0, 0, 0, $sa) }
  }
  if (@($ex.Values | Where-Object { $_[3] }).Count) { $xz = $nun }
} catch { Write-Host "Hinweis: Experten nicht erreichbar ($($_.Exception.Message))." }
if (-not $xz -and $a) { $ex = $a['ex']; $xz = $a['xz'] }

# Quoten und Anstosszeiten. Nach dem Anstoss verschwinden die Quoten bei ESPN, dann gilt die letzte
$qu = @{}; if ($a) { foreach ($k in $a['qu'].Keys) { $qu[$k] = $a['qu'][$k] } }; $sl = @()
foreach ($e in $p['events']) {
  $c = $e['competitions'][0]; $k = @{}; foreach ($t in $c['competitors']) { $k[$t['homeAway']] = Get-Kz $t['team']['abbreviation'] }
  $sl += , @($k['away'], $k['home'], [DateTimeOffset]::Parse($e['date'], $inv, 'AssumeUniversal').ToUnixTimeMilliseconds())
  $o = @($c['odds'] | Where-Object { $_ })[0]; if (-not $o -or -not $o['overUnder']) { continue }; $g = [double]$o['overUnder']; $m = [regex]::Match([string]$o['details'], '^([A-Z]+) (-?[\d.]+)$'); $vor = if ($m.Success) { [Math]::Abs([double]::Parse($m.Groups[2].Value, $inv)) } else { 0 }
  foreach ($t in $k.Values) { $qu[$t] = if ($m.Success -and (Get-Kz $m.Groups[1].Value) -eq $t) { ($g + $vor) / 2 } else { ($g - $vor) / 2 } }
}
function ConvertTo-Js($x) {
  if ($null -eq $x) { return 'null' }; if ($x -is [string]) { return $js.Serialize([string]$x) }; if ($x -is [ValueType]) { return ([double]$x).ToString('0.##', $inv) }
  if ($x -is [Collections.IDictionary]) { return '{' + (@(foreach ($k in ($x.Keys | Sort-Object)) { $js.Serialize([string]$k) + ':' + (ConvertTo-Js $x[$k]) }) -join ',') + '}' }
  return '[' + (@(foreach ($e in $x) { ConvertTo-Js $e }) -join ',') + ']'
}
[IO.File]::WriteAllText($datei, (ConvertTo-Js @{ j = $j; w = $w; z = $nun; xz = $xz; hz = $nun; hw = $hw; sp = $sp; erl = $erl; ex = $ex; qu = $qu; sl = $sl }), (New-Object Text.UTF8Encoding $false))
Write-Host "Start-Hilfe fuer Week $w gespeichert: $($sp.Count) Spieler, $(@($ex.Values | Where-Object { $_[3] }).Count) mit Expertenrang."
