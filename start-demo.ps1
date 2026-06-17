<#
.SYNOPSIS  Start WireGuard Network Demo — backend + frontend only.
#>
$ErrorActionPreference = "Stop"
$platformDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir  = Join-Path $platformDir "backend"
$frontendDir = Join-Path $platformDir "frontend"
$configPath  = Join-Path $platformDir "config\tools.json"
$reportsDir  = Join-Path $platformDir "demo-data\outputs\reports"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Fangzhen Network Demo (Phase 3.5)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

if (-not (Test-Path $configPath)) { Write-Error "Config not found: $configPath"; exit 1 }
if (-not (Test-Path $reportsDir)) { New-Item -ItemType Directory -Path $reportsDir -Force | Out-Null }

foreach ($pair in @(@("Backend", $backendDir), @("Frontend", $frontendDir))) {
  $nm = Join-Path $pair[1] "node_modules"
  if (-not (Test-Path $nm)) {
    Write-Host "Installing $($pair[0]) dependencies..." -ForegroundColor Yellow
    Push-Location $pair[1]; npm install --no-audit --no-fund; Pop-Location
  } else { Write-Host "$($pair[0]) dependencies: OK" -ForegroundColor Green }
}

Write-Host "`n--- Starting backend (3070) ---" -ForegroundColor Yellow
$backendJob = Start-Job -Name "network-backend" -ScriptBlock {
  param($dir); Set-Location $dir; node server.js 2>&1 | Out-File (Join-Path $dir "server.log") -Append
} -ArgumentList $backendDir

$backendReady = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $res = Invoke-RestMethod "http://localhost:3070/api/health" -TimeoutSec 2 -ErrorAction Stop
    if ($res.status -eq 'ok') { $backendReady = $true; Write-Host "Backend ready" -ForegroundColor Green; break }
  } catch {}
  Start-Sleep -Seconds 1
}
if (-not $backendReady) { Write-Error "Backend failed. See backend\server.log"; exit 1 }

Write-Host "`n--- Starting frontend (5173) ---" -ForegroundColor Yellow
$frontendJob = Start-Job -Name "network-frontend" -ScriptBlock {
  param($dir); Set-Location $dir; npx vite --host 2>&1 | Out-File (Join-Path $dir "vite.log") -Append
} -ArgumentList $frontendDir

$frontendReady = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    if ((Invoke-WebRequest "http://localhost:5173" -TimeoutSec 2 -UseBasicParsing).StatusCode -eq 200) {
      $frontendReady = $true; Write-Host "Frontend ready" -ForegroundColor Green; break
    }
  } catch {}
  Start-Sleep -Seconds 1
}
if (-not $frontendReady) { Write-Error "Frontend failed. See frontend\vite.log"; exit 1 }

$url = "http://localhost:5173/network-demo"
Write-Host "`nOpening: $url" -ForegroundColor Cyan
Start-Process $url
Write-Host "`nPress Ctrl+C to stop." -ForegroundColor Yellow

try {
  while ($true) { Start-Sleep -Seconds 5 }
} finally {
  Stop-Job -Name "network-backend","network-frontend" -ErrorAction SilentlyContinue
  Remove-Job -Name "network-backend","network-frontend" -ErrorAction SilentlyContinue
}
