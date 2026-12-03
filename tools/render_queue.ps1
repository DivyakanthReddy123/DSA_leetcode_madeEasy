# Render a queue of episodes at full quality (1080p60, crf 20) + their posters, one after another.
# Detached-friendly: logs to tools\render_log.txt and keeps going if one episode fails.
# Usage:  powershell -ExecutionPolicy Bypass -File leetcode\tools\render_queue.ps1 -Episodes "ep01,ep02,ep03"
#   (no -Episodes = every dev entry in studio\src\dev except posters)
param([string]$Episodes = "")
$root = Split-Path $PSScriptRoot -Parent
$log = Join-Path $PSScriptRoot "render_log.txt"
$outDir = Join-Path $PSScriptRoot "render_out"
New-Item -ItemType Directory -Force $outDir | Out-Null
Set-Location (Join-Path $root "studio")
$list = @($Episodes -split "[,\s]+" | Where-Object { $_ })
if ($list.Count -eq 0) {
  $list = @(Get-ChildItem "src\dev" -Filter "*.tsx" | Where-Object { $_.BaseName -ne "posters" } | ForEach-Object { $_.BaseName } | Sort-Object)
}
function Log($msg) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format "HH:mm:ss"), $msg) -Encoding utf8 }
Log ("queue: " + ($list -join " "))
foreach ($ep in $list) {
  $t0 = Get-Date
  Log "start $ep"
  cmd /c "npx remotion render src/dev/$ep.tsx $ep ../site/media/$ep.mp4 --concurrency=8 --crf=20 --log=error > `"$outDir\$ep.txt`" 2>&1"
  if ($LASTEXITCODE -eq 0) { Log ("done {0} in {1:N0}s" -f $ep, ((Get-Date) - $t0).TotalSeconds) } else { Log "FAILED $ep (exit $LASTEXITCODE)" }
  cmd /c "npx remotion still src/dev/posters.tsx poster-$ep ../site/media/$ep.jpg --image-format=jpeg --jpeg-quality=88 --log=error > `"$outDir\$ep-poster.txt`" 2>&1"
  if ($LASTEXITCODE -ne 0) { Log "poster $ep FAILED (exit $LASTEXITCODE)" }
}
Log "ALL DONE"
