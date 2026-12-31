# Schreibt kopien.json: Aufstellungen, Kader, Transaktionen, NFL-Tabellen und NFL-Statistiken als eigene Kopie auf der Website.
# sicher.js nimmt sie, wenn Sleeper oder ESPN auf einem Geraet nicht erreichbar sind und dort noch keine neuere Kopie liegt.
# Schluessel ist die Adresse, die die Website abruft. Behalten wird nur, was die Website zeigt, keine Angaben zu Konten.
param([string]$Ziel = (Split-Path $PSScriptRoot))
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Web.Extensions, System.Net.Http
$inv = [Globalization.CultureInfo]::InvariantCulture; $js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue
$hd = New-Object Net.Http.HttpClientHandler; $hd.AutomaticDecompression = 'GZip,Deflate'; $web = New-Object Net.Http.HttpClient $hd; $web.Timeout = [TimeSpan]::FromSeconds(30)
function Get-Netz([string]$u) {
  foreach ($i in 0..2) { try { if ($i) { Start-Sleep ($i * 2) }; $a = if ($i % 2) { $u.Replace('//api.sleeper.app/', '//api.sleeper.com/').Replace('//site.api.espn', '//site.web.api.espn') } else { $u }; return , $js.DeserializeObject($web.GetStringAsync($a).GetAwaiter().GetResult()) } catch { $f = $_ } }
  throw $f
}
function ConvertTo-Js($x) {
  if ($null -eq $x) { return 'null' }; if ($x -is [string]) { return $js.Serialize([string]$x) }; if ($x -is [bool]) { return "$x".ToLower() }; if ($x -is [ValueType]) { return ([double]$x).ToString('0.######', $inv) }
  if ($x -is [Collections.IDictionary]) { return '{' + (@(foreach ($k in $x.Keys) { $js.Serialize([string]$k) + ':' + (ConvertTo-Js $x[$k]) }) -join ',') + '}' }
  return '[' + (@(foreach ($e in $x) { ConvertTo-Js $e }) -join ',') + ']'
}
# Nur diese Felder behalten beziehungsweise diese weglassen
function Get-Nur($x, [string[]]$f) { $o = [ordered]@{}; foreach ($k in $f) { if ($x.ContainsKey($k)) { $o[$k] = $x[$k] } }; $o }
function Get-Liste($l, [scriptblock]$b) { '[' + (@(foreach ($e in $l) { & $b $e }) -join ',') + ']' }
$nun = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); $datei = Join-Path $Ziel 'kopien.json'; $alt = $null; if (Test-Path $datei) { try { $alt = $js.DeserializeObject([IO.File]::ReadAllText($datei)) } catch { } }
$t = [IO.File]::ReadAllText((Join-Path $Ziel 'sleeper.js')); $lg = @([regex]::Matches([regex]::Match($t, '"liga":\s*\{([^}]*)\}').Groups[1].Value, '"(\d{4})":\s*"(\d+)"') | Sort-Object { $_.Groups[1].Value })[-1]; if (-not $lg) { throw 'Liga nicht gefunden.' }
$j = $lg.Groups[1].Value; $S0 = 'https://api.sleeper.app/v1/'; $L0 = "${S0}league/$($lg.Groups[2].Value)"; $E0 = 'https://site.api.espn.com/apis/'
$st = Get-Netz "${S0}state/nfl"; $w = [Math]::Max(1, [Math]::Min(17, [int]$st['week'])); $neu = [ordered]@{ "${S0}state/nfl" = ConvertTo-Js $st }; $fehlt = 0
$auf = [ordered]@{
  $L0 = { ConvertTo-Js (Get-Nur (Get-Netz $L0) 'league_id', 'name', 'season', 'status', 'settings', 'scoring_settings', 'roster_positions', 'total_rosters') }
  "$L0/rosters" = { Get-Liste (Get-Netz "$L0/rosters") { param($e) ConvertTo-Js (Get-Nur $e 'roster_id', 'players', 'starters', 'reserve', 'taxi', 'keepers', 'settings') } }
  "$L0/traded_picks" = { Get-Liste (Get-Netz "$L0/traded_picks") { param($e) ConvertTo-Js (Get-Nur $e 'season', 'round', 'roster_id', 'owner_id', 'previous_owner_id') } }
  "${E0}v2/sports/football/nfl/standings?season=$j&level=3" = { $d = Get-Netz "${E0}v2/sports/football/nfl/standings?season=$j&level=3"
    '{"children":' + (Get-Liste $d['children'] { param($c) '{"abbreviation":' + (ConvertTo-Js $c['abbreviation']) + ',"children":' + (Get-Liste $c['children'] { param($x) '{"name":' + (ConvertTo-Js $x['name']) + ',"standings":{"entries":' + (Get-Liste $x['standings']['entries'] { param($e) '{"team":' + (ConvertTo-Js (Get-Nur $e['team'] 'abbreviation')) + ',"stats":' + (Get-Liste $e['stats'] { param($q) ConvertTo-Js (Get-Nur $q 'name', 'type', 'value', 'displayValue') }) + '}' }) + '}}' }) + '}' }) + '}' }
  "${E0}site/v3/sports/football/nfl/leaders?season=$j&seasontype=2&limit=5" = { $d = Get-Netz "${E0}site/v3/sports/football/nfl/leaders?season=$j&seasontype=2&limit=5"
    '{"leaders":{"categories":' + (Get-Liste $d['leaders']['categories'] { param($c) '{"name":' + (ConvertTo-Js $c['name']) + ',"leaders":' + (Get-Liste @($c['leaders'] | Select-Object -First 5) { param($e) '{"value":' + (ConvertTo-Js $e['value']) + ',"team":' + (ConvertTo-Js (Get-Nur $e['team'] 'abbreviation')) + ',"athlete":' + (ConvertTo-Js (Get-Nur $e['athlete'] 'id', 'displayName')) + '}' }) + '}' }) + '}}' }
  "${E0}common/v3/sports/football/nfl/statistics/byteam?season=$j&seasontype=2" = { $d = Get-Netz "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byteam?season=$j&seasontype=2"
    '{"categories":' + (Get-Liste $d['categories'] { param($c) ConvertTo-Js (Get-Nur $c 'name', 'names') }) + ',"teams":' + (Get-Liste $d['teams'] { param($e) '{"team":' + (ConvertTo-Js (Get-Nur $e['team'] 'abbreviation')) + ',"categories":' + (Get-Liste $e['categories'] { param($q) ConvertTo-Js (Get-Nur $q 'name', 'values', 'totals') }) + '}' }) + '}' }
}
foreach ($v in @(($w - 1), $w, ($w + 1) | Where-Object { $_ -ge 1 -and $_ -le 17 })) { $u = "$L0/matchups/$v"; $auf[$u] = { Get-Liste (Get-Netz $u) { param($e) ConvertTo-Js $e } }.GetNewClosure() }
foreach ($v in @(1, ($w - 1), $w, ($w + 1) | Where-Object { $_ -ge 1 } | Select-Object -Unique)) { $u = "$L0/transactions/$v"; $auf[$u] = { Get-Liste (Get-Netz $u) { param($e) ConvertTo-Js (Get-Nur $e 'type', 'status', 'transaction_id', 'status_updated', 'created', 'leg', 'roster_ids', 'consenter_ids', 'adds', 'drops', 'draft_picks', 'waiver_budget', 'settings') } }.GetNewClosure() }
foreach ($u in $auf.Keys) { try { $neu[$u] = [string](& $auf[$u]) } catch { $fehlt++; Write-Host "Hinweis: $u nicht erreichbar ($($_.Exception.Message))." } }
# Was sich nicht geaendert hat, wird hoechstens alle sechs Stunden neu gestempelt. Fehlt eine Quelle, bleibt ihr letzter Stand
$z = [ordered]@{}; $d = [ordered]@{}; $anders = -not $alt
foreach ($u in $neu.Keys) { $d[$u] = $neu[$u]; $z[$u] = $nun; if ($alt -and $alt['d'].ContainsKey($u) -and (ConvertTo-Js $alt['d'][$u]) -eq $neu[$u]) { if ($nun - [double]$alt['z'][$u] -gt 216e5) { $anders = $true } } else { $anders = $true } }
if ($alt) { foreach ($u in $auf.Keys) { if (-not $d.Contains($u) -and $alt['d'].ContainsKey($u)) { $d[$u] = ConvertTo-Js $alt['d'][$u]; $z[$u] = $alt['z'][$u] } } }
if ($fehlt -gt 6) { throw 'Zu viele Quellen fehlen, kopien.json bleibt wie sie ist.' }; if (-not $anders) { Write-Host 'Kopien unveraendert.'; return }
[IO.File]::WriteAllText($datei, '{"z":' + (ConvertTo-Js $z) + ',"d":{' + (@(foreach ($u in $d.Keys) { $js.Serialize($u) + ':' + $d[$u] }) -join ',') + '}}', (New-Object Text.UTF8Encoding $false)); Write-Host "Kopien gespeichert: $($d.Count) Quellen, $fehlt fehlen."
