# Run from the REPO ROOT (the folder that contains apps\estimos), after unzipping estimos_1.zip over apps\estimos.
# Removes the proprietary files that now live only in the API. Safe to run twice. Use -DryRun to preview.
param([switch]$DryRun, [string]$Dir = "apps\estimos")   # e.g. -Dir app\estimos
$App = $Dir
if (-not (Test-Path $App)) { Write-Host "Run this from the repo root: $App not found."; exit 1 }
if (-not (Test-Path -LiteralPath "$App\src\app\api\engine\[...path]\route.ts")) { Write-Host "Unzip estimos_1.zip over $App first (the API proxy route is missing), otherwise the app would break."; exit 1 }

$targets = @(
  "$App\src\domains\estimos\engine",
  "$App\src\domains\estimos\templates.ts",
  "$App\src\config\constants\begin.json",
  "$App\scripts\blender"
)
$inGit = $false
try { git rev-parse --is-inside-work-tree 2>$null | Out-Null; $inGit = ($LASTEXITCODE -eq 0) } catch {}

foreach ($t in $targets) {
  if (Test-Path -LiteralPath $t) {
    Write-Host "delete: $t"
    if (-not $DryRun) {
      if ($inGit) { git rm -r -q -f --ignore-unmatch -- $t 2>$null }
      if (Test-Path -LiteralPath $t) { Remove-Item -LiteralPath $t -Recurse -Force }
    }
  }
}
foreach ($d in @("$App\src\config\constants", "$App\scripts")) {
  if ((Test-Path $d) -and -not (Get-ChildItem $d -Force)) { Write-Host "delete empty: $d"; if (-not $DryRun) { Remove-Item $d } }
}

Write-Host "--- verifying nothing still points at the deleted files"
$left = Get-ChildItem "$App\src", "$App\README.md" -Recurse -File -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch "__tests__" } |
  Select-String -Pattern "begin\.json|estimos/engine|estimos/templates|boqEngine|estimateCost"
if ($left) { Write-Host "STILL REFERENCED (unzip the full estimos_1.zip over the app first):"; $left | ForEach-Object { $_.ToString() }; exit 2 }
Write-Host "clean. Next: cd $App; npm install; npm test; npm run typecheck; npm run build"
