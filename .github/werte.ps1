# Haelt einmal pro Woche (dienstags ab 10 Uhr deutscher Zeit, von Februar bis August ab 5 Uhr) die Grundlagen der Trade-Werte fest und schreibt werte.js.
# Quellen: Sleeper (Stats, Prognosen) und FantasyCalc (Marktwerte). Die Werte selbst rechnet trade.js daraus.
# Der Stand der Vorwoche bleibt als "alt" erhalten, damit die Website die Veraenderung zeigen kann.
param([string]$Ziel = (Split-Path $PSScriptRoot), [string]$Liga = '1312025554710429696', [switch]$Sofort)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; [Net.ServicePointManager]::DefaultConnectionLimit = 8
Add-Type -AssemblyName System.Web.Extensions, System.Net.Http
$inv = [Globalization.CultureInfo]::InvariantCulture; $js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue
$jetzt = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'UTC', 'W. Europe Standard Time')
$di = $jetzt.AddHours($(if ($jetzt.Month -in 2..8) { -5 } else { -10 })); $di = $di.Date.AddDays(-(([int]$di.DayOfWeek + 5) % 7)); $ab = $di.ToString('yyyy-MM-dd')
$datei = Join-Path $Ziel 'werte.js'; $alt = $null
if (Test-Path $datei) { $alt = $js.DeserializeObject(([IO.File]::ReadAllText($datei) -replace '^window\.WERTE=', '').TrimEnd(';', "`n", "`r")) }
if ($alt -and $alt['ab'] -eq $ab -and -not $Sofort) { Write-Host "Trade-Werte sind vom $ab, nichts zu tun."; return }

$hd = New-Object Net.Http.HttpClientHandler; $hd.AutomaticDecompression = 'GZip,Deflate'; $web = New-Object Net.Http.HttpClient $hd; $web.Timeout = [TimeSpan]::FromSeconds(60)
function Get-Netz([string[]]$adressen) {
  $l = @(foreach ($a in $adressen) { , @($a, $web.GetStringAsync($a)) }); $r = @{}
  foreach ($x in $l) { try { $t = $x[1].GetAwaiter().GetResult() } catch { Start-Sleep 2; $t = $web.GetStringAsync($x[0]).GetAwaiter().GetResult() }; $r[$x[0]] = $js.DeserializeObject($t) }
  return $r
}
$api = 'https://api.sleeper.app/v1/'; $r = Get-Netz "${api}state/nfl", "${api}league/$Liga"; $st = $r["${api}state/nfl"]; $s = [int]$st['season']
$R0 = @{}; foreach ($k in $r["${api}league/$Liga"]['scoring_settings'].GetEnumerator()) { if ([double]$k.Value) { $R0[$k.Key] = [double]$k.Value } }
# Letzte Woche, in der alle NFL-Spiele beendet sind
$pu = "https://api.sleeper.app/schedule/nfl/regular/$s"; $plan = @(); try { $plan = (Get-Netz $pu)[$pu] } catch { if ($st['season_type'] -ne 'off') { throw } }
$bis = 0; foreach ($w in 1..18) { $g = @($plan | Where-Object { $_['week'] -eq $w }); if ($g.Count -and -not @($g | Where-Object { $_['status'] -ne 'complete' }).Count) { $bis = $w } else { break } }
$fc = 'https://api.fantasycalc.com/values/current?numQbs=1&numTeams=16&ppr=1&isDynasty='; $pos = ('QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL' | ForEach-Object { "position[]=$_" }) -join '&'
$u = @{ r = "${fc}false"; d = "${fc}true"; v = "${api}projections/nfl/regular/$s"; j1 = "${api}stats/nfl/regular/$($s - 1)"; j2 = "${api}stats/nfl/regular/$($s - 2)"; i = "https://api.sleeper.com/projections/nfl/$s/$([Math]::Min(18, $bis + 1))?season_type=regular&$pos" }
$wo = @(if ($bis) { 1..$bis | ForEach-Object { "${api}stats/nfl/regular/$s/$_" } }); $n = Get-Netz (@($u.Values) + $wo)
function Get-Punkte($x) { $q = 0.0; if ($x) { foreach ($k in $R0.Keys) { $z = $x[$k]; if ($z) { $q += [double]$z * $R0[$k] } } }; return $q }

$sp = @{}; function Get-Zeile($id) { if (-not $sp.ContainsKey($id)) { $sp[$id] = New-Object 'object[]' 16; for ($i = 0; $i -lt 13; $i++) { $sp[$id][$i] = 0 }; $sp[$id][4] = ''; foreach ($i in 13..15) { $sp[$id][$i] = @{} } }; return , $sp[$id] }
# Stats fuer das Ranking, je Saison als Nummer: Wert. Die Reihenfolge muss zu KAT in trade.js passen
$kat = 'pass_cmp', 'pass_yd', 'pass_td', 'rush_att', 'rush_yd', 'rush_td', 'rec_tgt', 'rec', 'rec_yd', 'rec_td', 'fgm', 'fgm_40_49', 'f50', 'xpm', 'sack', 'int', 'fum_rec', 'dtd', 'pts_allow', 'yds_allow', 'idp_tkl', 'idp_sack', 'idp_tkl_loss', 'idp_qb_hit', 'idp_ff'
$summe = @{ f50 = 'fgm_50_59', 'fgm_60p'; dtd = 'def_td', 'def_st_td' }
function Add-Stats($ziel, $x) { for ($i = 0; $i -lt $kat.Count; $i++) { $q = 0.0; foreach ($k in $(if ($summe[$kat[$i]]) { $summe[$kat[$i]] } else { $kat[$i] })) { if ($x[$k]) { $q += [double]$x[$k] } }; if (-not $q -and $kat[$i] -eq 'f50' -and $x['fgm_50p']) { $q = [double]$x['fgm_50p'] }; if ($q) { $ziel[[string]$i] = [double]$ziel[[string]$i] + $q } } }
# Reihenfolge: 0 Punkte, 1 Spiele, 2 Saisonprognose, 3 Wochenprognose, 4 Verletzung, 5 Markt Saison, 6 Markt langfristig, 7 Trend, 8 Alter, 9/10 Punkte und Spiele im Vorjahr, 11/12 im Jahr davor, 13 bis 15 Stats dieser und der letzten beiden Saisons
foreach ($w in $wo) { foreach ($e in $n[$w].GetEnumerator()) { if ($e.Key -notlike 'TEAM*' -and $e.Value['gp']) { $z = Get-Zeile $e.Key; $z[0] += Get-Punkte $e.Value; $z[1] += 1; Add-Stats $z[13] $e.Value } } }
foreach ($e in $n[$u.v].GetEnumerator()) { if ($e.Key -like 'TEAM*') { continue }; $q = Get-Punkte $e.Value; if ($q -gt 20) { (Get-Zeile $e.Key)[2] = $q } }
foreach ($x in $n[$u.i]) { $q = Get-Punkte $x['stats']; $v = [string]$x['player']['injury_status']; if ($q -gt 0 -or $v) { $z = Get-Zeile $x['player_id']; $z[3] = $q; $z[4] = $v } }
foreach ($a in @('r', 5), @('d', 6)) { foreach ($x in $n[$u[$a[0]]]) { $id = $x['player']['sleeperId']; if ($id) { $z = Get-Zeile $id; $z[$a[1]] = $x['value']; $z[7] = $x['trend30Day']; if ($x['player']['maybeAge']) { $z[8] = $x['player']['maybeAge'] } } } }
foreach ($a in @('j1', 9, 14), @('j2', 11, 15)) { foreach ($e in $n[$u[$a[0]]].GetEnumerator()) { if ($sp.ContainsKey($e.Key) -and $e.Value['gp']) { $sp[$e.Key][$a[1]] = Get-Punkte $e.Value; $sp[$e.Key][$a[1] + 1] = $e.Value['gp']; Add-Stats $sp[$e.Key][$a[2]] $e.Value } } }
$weg = @($sp.Keys | Where-Object { $z = $sp[$_]; $z[0] -lt 15 -and $z[2] -lt 40 -and -not $z[5] -and -not $z[6] }); foreach ($k in $weg) { $sp.Remove($k) }
if ($sp.Count -lt 250 -or @($n[$u.r]).Count -lt 100) { throw "Unvollstaendige Daten ($($sp.Count) Spieler), werte.js bleibt wie es ist." }

function ConvertTo-Js($x) {
  if ($null -eq $x) { return 'null' }; if ($x -is [string]) { return $js.Serialize([string]$x) }; if ($x -is [ValueType]) { return ([double]$x).ToString('0.##', $inv) }
  if ($x -is [Collections.IDictionary]) { return '{' + (@(foreach ($k in $x.Keys) { $js.Serialize([string]$k) + ':' + (ConvertTo-Js $x[$k]) }) -join ',') + '}' }
  return '[' + (@(foreach ($e in $x) { ConvertTo-Js $e }) -join ',') + ']'
}
$o = [ordered]@{}; foreach ($k in ($sp.Keys | Sort-Object)) { $o[$k] = $sp[$k] }
$vor = if ($alt) { if ($alt['ab'] -eq $ab) { $alt['alt'] } else { $alt.Remove('alt') | Out-Null; $alt } }
[IO.File]::WriteAllText($datei, 'window.WERTE=' + (ConvertTo-Js ([ordered]@{ ab = $ab; saison = $s; woche = $bis; sp = $o; alt = $vor })) + ';', (New-Object Text.UTF8Encoding $false))
Write-Host "Trade-Werte vom $ab gespeichert: $($sp.Count) Spieler, Stand nach Week $bis."
