# Schreibt spielplan.json: der ganze NFL-Spielplan der Saison mit Ergebnissen als eigene Kopie auf der Website.
# sicher.js nimmt sie, wenn ESPN auf einem Geraet nicht erreichbar ist. Aufbau siehe dort. Gespeichert wird nur, wenn sich etwas geaendert hat.
param([string]$Ziel = (Split-Path $PSScriptRoot))
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Web.Extensions, System.Net.Http
$inv = [Globalization.CultureInfo]::InvariantCulture; $js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue
$hd = New-Object Net.Http.HttpClientHandler; $hd.AutomaticDecompression = 'GZip,Deflate'; $web = New-Object Net.Http.HttpClient $hd; $web.Timeout = [TimeSpan]::FromSeconds(30)
function Get-Netz([string]$q) {
  foreach ($i in 0..2) { try { if ($i) { Start-Sleep ($i * 2) }; $h = ('site.api', 'site.web.api')[$i % 2]; return $js.DeserializeObject($web.GetStringAsync("https://$h.espn.com/apis/site/v2/sports/football/nfl/scoreboard$q").GetAwaiter().GetResult()) } catch { $f = $_ } }
  throw $f
}
function Get-Kz($k) { switch ($k) { 'WSH' { 'WAS' } 'JAC' { 'JAX' } 'LA' { 'LAR' } default { $k } } }
function ConvertTo-Js($x) {
  if ($null -eq $x) { return 'null' }; if ($x -is [string]) { return $js.Serialize([string]$x) }; if ($x -is [ValueType]) { return ([double]$x).ToString('0.##', $inv) }
  if ($x -is [Collections.IDictionary]) { return '{' + (@(foreach ($k in $x.Keys) { $js.Serialize([string]$k) + ':' + (ConvertTo-Js $x[$k]) }) -join ',') + '}' }
  return '[' + (@(foreach ($e in $x) { ConvertTo-Js $e }) -join ',') + ']'
}
$datei = Join-Path $Ziel 'spielplan.json'; $alt = $null; $roh = ''; if (Test-Path $datei) { $roh = [IO.File]::ReadAllText($datei); try { $alt = $js.DeserializeObject($roh) } catch { } }
$s = Get-Netz ''; $j = [int]$s['leagues'][0]['season']['year']; $typ = [int]$s['leagues'][0]['season']['type']['type']; $n = [int]$s['week']['number']; $w = switch ($typ) { 1 { 1 } 2 { $n } 3 { [Math]::Min(22, 18 + $n) } default { 22 } }
$sp = [ordered]@{}
foreach ($v in 1..22) {
  # Laengst gespielte und ferne Weeks kommen aus der letzten Fassung, einmal am Tag wird alles neu geholt
  $da = if ($alt -and $alt['j'] -eq $j) { , $alt['sp']["$v"] } else { $null }
  if ($da -and [Math]::Abs($v - $w) -gt 1 -and [DateTime]::UtcNow.Hour -ne 5) { $sp["$v"] = ConvertTo-Js $da; continue }
  $e = Get-Netz $(if ($v -gt 18) { "?dates=$j&seasontype=3&week=$($v - 18)" } else { "?dates=$j&seasontype=2&week=$v" }); $l = @()
  foreach ($x in $e['events']) {
    $c = $x['competitions'][0]; $t = @{}; foreach ($y in $c['competitors']) { $b = ''; if ($y['records']) { $b = [string]@($y['records'])[0]['summary'] }; $p = 0; $null = [int]::TryParse([string]$y['score'], [ref]$p); $t[$y['homeAway']] = @((Get-Kz ([string]$y['team']['abbreviation'])), [string]$y['team']['shortDisplayName'], $p, $b) }
    $l += , @([string]$x['id'], [DateTimeOffset]::Parse($x['date'], $inv, 'AssumeUniversal').ToUnixTimeMilliseconds(), [int]($c['timeValid'] -ne $false), [string]$x['status']['type']['state'], [string]$x['status']['type']['name'], $t['away'], $t['home'])
  }
  if ($l.Count) { $sp["$v"] = ConvertTo-Js $l } elseif ($da) { $sp["$v"] = ConvertTo-Js $da }
}
if ($sp.Count -lt 17) { throw "Unvollstaendiger Spielplan ($($sp.Count) Weeks), spielplan.json bleibt wie sie ist." }
$kern = '"j":' + $j + ',"w":' + $w + ',"typ":' + $typ + ',"sp":{' + (@(foreach ($v in $sp.Keys) { "`"${v}`":" + $sp[$v] }) -join ',') + '}}'
# Der Zeitstempel wird auch ohne Aenderung nach sechs Stunden erneuert
if ($alt -and $roh.EndsWith($kern) -and [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - [double]$alt['z'] -lt 216e5) { Write-Host 'Spielplan unveraendert.'; return }
[IO.File]::WriteAllText($datei, '{"z":' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + ',' + $kern, (New-Object Text.UTF8Encoding $false)); Write-Host "Spielplan gespeichert: $($sp.Count) Weeks, laufende Week $w."
