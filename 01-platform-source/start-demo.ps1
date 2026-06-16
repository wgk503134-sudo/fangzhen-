<#
.SYNOPSIS
    Start Bidding Demo Platform — backend + frontend, one click.
.DESCRIPTION
    1. Reads config/tools.json (no hardcoded paths).
    2. Starts Express backend on port 3070.
    3. Starts Vite frontend dev server on port 5173.
    4. Opens browser at http://localhost:5173
.NOTES
    Requires: Node.js, npm (verified by check-tools.ps1)
#>

$ErrorActionPreference = "Stop"

# Locate platform root (this script's directory)
$platformDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir  = Join-Path $platformDir "backend"
$frontendDir = Join-Path $platformDir "frontend"
$configPath  = Join-Path $platformDir "config\tools.json"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Bidding Demo Platform v0.5" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Platform: $platformDir"
Write-Host "Config:   $configPath"

# ---------------------------------------------------------------------------
# Verify config exists
# ---------------------------------------------------------------------------
if (-not (Test-Path $configPath)) {
    Write-Error "Config not found: $configPath"
    exit 1
}
$toolsConfig = Get-Content $configPath -Raw | ConvertFrom-Json
Write-Host "Config loaded OK" -ForegroundColor Green

# Verify reports dir (from config, not hardcoded)
$reportsDir = $toolsConfig.reportsDir
if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir -Force | Out-Null
}

# ---------------------------------------------------------------------------
# Install dependencies if needed
# ---------------------------------------------------------------------------
Write-Host "`n--- Checking dependencies ---" -ForegroundColor Yellow

$backendNodeModules  = Join-Path $backendDir  "node_modules"
$frontendNodeModules = Join-Path $frontendDir "node_modules"

if (-not (Test-Path $backendNodeModules)) {
    Write-Host "Installing backend dependencies..." -ForegroundColor Yellow
    Push-Location $backendDir
    npm install --no-audit --no-fund
    Pop-Location
    Write-Host "Backend dependencies installed." -ForegroundColor Green
} else {
    Write-Host "Backend dependencies: OK" -ForegroundColor Green
}

if (-not (Test-Path $frontendNodeModules)) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    Push-Location $frontendDir
    npm install --no-audit --no-fund
    Pop-Location
    Write-Host "Frontend dependencies installed." -ForegroundColor Green
} else {
    Write-Host "Frontend dependencies: OK" -ForegroundColor Green
}

# ---------------------------------------------------------------------------
# Start backend
# ---------------------------------------------------------------------------
Write-Host "`n--- Starting backend (port 3070) ---" -ForegroundColor Yellow

$backendJob = Start-Job -Name "bidding-backend" -ScriptBlock {
    param($dir)
    Set-Location $dir
    node server.js 2>&1 | Out-File -FilePath (Join-Path $dir "server.log") -Append
} -ArgumentList $backendDir

Write-Host "Backend starting (Job ID: $($backendJob.Id))..." -ForegroundColor Green

# Wait for backend to be ready
$backendReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $res = Invoke-RestMethod -Uri "http://localhost:3070/api/health" -TimeoutSec 2 -ErrorAction Stop
        if ($res.status -eq 'ok') {
            $backendReady = $true
            Write-Host "Backend ready: $($res.status)" -ForegroundColor Green
            break
        }
    } catch {
        # not ready yet
    }
    Start-Sleep -Seconds 1
}

if (-not $backendReady) {
    Write-Error "Backend did not become ready after 30s. Check $backendDir\server.log"
    Stop-Job -Name "bidding-backend" -ErrorAction SilentlyContinue
    exit 1
}

# ---------------------------------------------------------------------------
# Start frontend
# ---------------------------------------------------------------------------
Write-Host "`n--- Starting frontend (port 5173) ---" -ForegroundColor Yellow

$frontendJob = Start-Job -Name "bidding-frontend" -ScriptBlock {
    param($dir)
    Set-Location $dir
    npx vite --host 2>&1 | Out-File -FilePath (Join-Path $dir "vite.log") -Append
} -ArgumentList $frontendDir

Write-Host "Frontend starting (Job ID: $($frontendJob.Id))..." -ForegroundColor Green

# Wait for frontend to be ready
$frontendReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $res = Invoke-WebRequest -Uri "http://localhost:5173" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
        if ($res.StatusCode -eq 200) {
            $frontendReady = $true
            Write-Host "Frontend ready: HTTP $($res.StatusCode)" -ForegroundColor Green
            break
        }
    } catch {
        # not ready yet
    }
    Start-Sleep -Seconds 1
}

if (-not $frontendReady) {
    Write-Error "Frontend did not become ready after 30s. Check $frontendDir\vite.log"
    Stop-Job -Name "bidding-backend" -ErrorAction SilentlyContinue
    Stop-Job -Name "bidding-frontend" -ErrorAction SilentlyContinue
    exit 1
}

# ---------------------------------------------------------------------------
# Open browser
# ---------------------------------------------------------------------------
$url = "http://localhost:5173"
Write-Host "`nOpening browser: $url" -ForegroundColor Cyan
Start-Process $url

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  Platform running!" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:5173" -ForegroundColor White
Write-Host "  Backend  : http://localhost:3070" -ForegroundColor White
Write-Host "  API Docs : http://localhost:3070/api/health" -ForegroundColor White
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C to stop. Or run:"
Write-Host "  Stop-Job -Name 'bidding-backend'"
Write-Host "  Stop-Job -Name 'bidding-frontend'"

# Keep script alive until user presses Ctrl+C
try {
    while ($true) {
        Start-Sleep -Seconds 5
        # Check if jobs are still running
        $bState = (Get-Job -Name "bidding-backend" -ErrorAction SilentlyContinue).State
        $fState = (Get-Job -Name "bidding-frontend" -ErrorAction SilentlyContinue).State
        if ($bState -eq "Failed" -or $fState -eq "Failed") {
            Write-Host "WARNING: A service has stopped!" -ForegroundColor Red
            Write-Host "Backend state: $bState, Frontend state: $fState"
            break
        }
    }
} finally {
    Write-Host "`nShutting down..." -ForegroundColor Yellow
    Stop-Job -Name "bidding-backend" -ErrorAction SilentlyContinue
    Stop-Job -Name "bidding-frontend" -ErrorAction SilentlyContinue
    Remove-Job -Name "bidding-backend" -ErrorAction SilentlyContinue
    Remove-Job -Name "bidding-frontend" -ErrorAction SilentlyContinue
    Write-Host "Stopped." -ForegroundColor Green
}
