# Regenerate narration and re-render every episode + poster into site/media.
# Usage (from anywhere):  powershell -ExecutionPolicy Bypass -File leetcode\tools\render_all.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

Write-Host "== narration (Kokoro, cached per line) ==" -ForegroundColor Cyan
& "$root\.venv\Scripts\python.exe" -I "$root\tools\tts\build_audio.py" all

Push-Location "$root\studio"
try {
  $eps = Get-ChildItem "src\episodes" -Directory | Where-Object { Test-Path "$($_.FullName)\scenes.tsx" } | ForEach-Object { $_.Name } | Sort-Object
  foreach ($ep in $eps) {
    Write-Host "== rendering $ep ==" -ForegroundColor Cyan
    npx remotion render "src/dev/$ep.tsx" $ep "../site/media/$ep.mp4" --crf=20 --log=error
    npx remotion still src/dev/posters.tsx "poster-$ep" "../site/media/$ep.jpg" --image-format=jpeg --jpeg-quality=88 --log=error
  }
} finally {
  Pop-Location
}
Write-Host "Done. Open the site with PLAY.bat" -ForegroundColor Green
