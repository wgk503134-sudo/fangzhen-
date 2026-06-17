# auto-recovery-test.ps1 — Phase 3.5 automatic WireGuard recovery test
param()
$ErrorActionPreference = "Continue"
$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

$serviceName = "WireGuardTunnel`$wg-demo"
$wgIp = "10.66.66.1"
$apiBase = "http://localhost:3070"
$thresholdSec = 30
$stepResults = @()

function Add-Step {
    param($name, $ok, $detail)
    $stepResults += @{ step = $name; ok = $ok; detail = $detail }
    $color = if ($ok) { "Green" } else { "Red" }
    $statusLabel = if ($ok) { "PASS" } else { "FAIL" }
    Write-Host "  [$statusLabel] $name — $detail" -ForegroundColor $color
}

# Helper: call API
function Call-Api {
    param($method, $path)
    try {
        $uri = "$apiBase$path"
        if ($method -eq "GET") {
            $resp = Invoke-RestMethod -Uri $uri -Method GET -TimeoutSec 10 -ErrorAction Stop
        } else {
            $resp = Invoke-RestMethod -Uri $uri -Method POST -ContentType "application/json" -Body "{}" -TimeoutSec 15 -ErrorAction Stop
        }
        return @{ ok = $true; data = $resp }
    } catch {
        return @{ ok = $false; error = $_.Exception.Message }
    }
}

# Helper: check if WG is active
function Test-WgActive {
    $r = Call-Api "GET" "/api/network/wireguard/status"
    if ($r.ok -and $r.data.active -eq $true) { return $true }
    return $false
}

# Helper: check if all groups online
function Test-GroupsOnline {
    $r = Call-Api "POST" "/api/network/wireguard/test-all-groups"
    if ($r.ok -and $r.data.allPass -eq $true -and $r.data.successRequests -ge 18) { return $true }
    return $false
}

# Helper: ping WG IP
function Test-PingOk {
    try {
        $ping = & ping.exe -n 1 -w 2000 $wgIp 2>&1 | Out-String
        if ($ping -match 'TTL=' -or $ping -match 'time[=<]') { return $true }
    } catch {}
    return $false
}

# Helper: check handshake
function Test-HandshakeOk {
    $r = Call-Api "GET" "/api/network/wireguard/status"
    if ($r.ok -and $r.data.hasHandshake -eq $true) { return $true }
    return $false
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Phase 3.5 Auto Recovery Test" -ForegroundColor Cyan
Write-Host " Service: $serviceName" -ForegroundColor Cyan
Write-Host " Threshold: ${thresholdSec}s" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# === Step 1: Verify baseline ===
Write-Host "`n[Step 1] Verify baseline..." -ForegroundColor Yellow
$baselineApi = Test-WgActive
$baselineGroups = Test-GroupsOnline
if (-not $baselineApi -or -not $baselineGroups) {
    Add-Step "baseline-check" $false "API active=$baselineApi, groups=$baselineGroups — WireGuard must be healthy before recovery test"
    $result = @{
        success = $false; testName = "auto-recovery"; serviceName = $serviceName
        result = "FAIL"; failedStep = "baseline"; error = "Baseline not healthy"
        steps = $stepResults; timestamp = $ts
    } | ConvertTo-Json -Compress
    Write-Output $result
    exit 1
}
Add-Step "baseline-check" $true "WG active, 18/18 online"

# === Step 2: Stop service ===
Write-Host "`n[Step 2] Stop WireGuard service..." -ForegroundColor Yellow
try {
    Stop-Service -Name $serviceName -Force -ErrorAction Stop
    Start-Sleep 2
    $svc = Get-Service -Name $serviceName -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -eq "Stopped") {
        Add-Step "stop-service" $true "Service stopped"
    } else {
        Add-Step "stop-service" $true "Service stop requested (status: $($svc.Status))"
    }
} catch {
    Add-Step "stop-service" $false "Stop failed: $_"
    $result = @{
        success = $false; testName = "auto-recovery"; serviceName = $serviceName
        result = "FAIL"; failedStep = "stop-service"; error = $_.Exception.Message
        steps = $stepResults; timestamp = $ts
    } | ConvertTo-Json -Compress
    Write-Output $result
    exit 1
}

# === Step 3: Detect disconnect ===
Write-Host "`n[Step 3] Detecting disconnect..." -ForegroundColor Yellow
$disconnected = $false; $disconnectAt = Get-Date; $maxWait = 15
for ($i = 0; $i -lt $maxWait; $i++) {
    $pingOk = Test-PingOk
    $apiActive = Test-WgActive
    if (-not $pingOk -and -not $apiActive) {
        $disconnected = $true; $disconnectAt = Get-Date
        Write-Host "  Disconnect confirmed after $($i+1)s" -ForegroundColor Green
        break
    }
    Write-Host "  Waiting... ping=$pingOk api=$apiActive" -ForegroundColor Gray
    Start-Sleep 1
}
if (-not $disconnected) {
    Add-Step "disconnect-detected" $false "Still connected after ${maxWait}s"
    # Try to restart anyway
    try { Start-Service -Name $serviceName -ErrorAction SilentlyContinue } catch {}
    $result = @{
        success = $false; testName = "auto-recovery"; serviceName = $serviceName
        result = "FAIL"; failedStep = "disconnect"; error = "Disconnect not detected within ${maxWait}s"
        steps = $stepResults; timestamp = $ts
    } | ConvertTo-Json -Compress
    Write-Output $result
    exit 1
}
Add-Step "disconnect-detected" $true "Disconnected after $($i+1)s"

# === Step 4: Start service ===
Write-Host "`n[Step 4] Start WireGuard service..." -ForegroundColor Yellow
try {
    Start-Service -Name $serviceName -ErrorAction Stop
    Add-Step "start-service" $true "Service started"
} catch {
    Add-Step "start-service" $false "Start failed: $_"
}

# === Step 5: Detect handshake restored ===
Write-Host "`n[Step 5] Waiting for handshake..." -ForegroundColor Yellow
$hsRestored = $false; $hsRestoredAt = Get-Date; $maxWaitHs = 20
for ($i = 0; $i -lt $maxWaitHs; $i++) {
    if (Test-HandshakeOk) {
        $hsRestored = $true; $hsRestoredAt = Get-Date
        Write-Host "  Handshake restored after $($i+1)s" -ForegroundColor Green
        break
    }
    Start-Sleep 1
}
Add-Step "handshake-restored" $hsRestored $(if ($hsRestored) { "Restored" } else { "Timeout" })

# === Step 6: Groups restored ===
Write-Host "`n[Step 6] Waiting for groups to come online..." -ForegroundColor Yellow
$groupsOk = $false; $groupsAt = Get-Date; $maxWaitGrp = 20
for ($i = 0; $i -lt $maxWaitGrp; $i++) {
    $gr = Call-Api "POST" "/api/network/wireguard/test-all-groups"
    if ($gr.ok -and $gr.data.allPass -eq $true -and $gr.data.successRequests -ge 18) {
        $groupsOk = $true; $groupsAt = Get-Date
        Write-Host "  Groups restored after $($i+1)s — $($gr.data.successRequests)/$($gr.data.totalRequests)" -ForegroundColor Green
        break
    }
    if ($gr.ok) {
        Write-Host "  Waiting... $($gr.data.successRequests)/$($gr.data.totalRequests) online" -ForegroundColor Gray
    }
    Start-Sleep 1
}
Add-Step "groups-restored" $groupsOk $(if ($groupsOk) { "$($gr.data.successRequests)/$($gr.data.totalRequests) online" } else { "Timeout" })

# === Compute result ===
$recoveryOk = $hsRestored -and $groupsOk
$recoverySec = if ($recoveryOk) {
    [math]::Round(($groupsAt - $disconnectAt).TotalSeconds, 1)
} else { -1 }

$passed = $recoveryOk -and ($recoverySec -le $thresholdSec)
$verdict = if ($passed) { "PASS" } else { "FAIL" }

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " Recovery: ${recoverySec}s | Threshold: ${thresholdSec}s | Verdict: $verdict" -ForegroundColor $(if ($passed) { "Green" } else { "Red" })
Write-Host "========================================" -ForegroundColor Cyan

$result = @{
    success = $true
    testName = "auto-recovery"
    serviceName = $serviceName
    disconnectDetected = $disconnected
    recovered = $recoveryOk
    recoverySeconds = $recoverySec
    thresholdSeconds = $thresholdSec
    result = $verdict
    passed = $passed
    steps = $stepResults
    timestamp = $ts
} | ConvertTo-Json -Compress

Write-Output $result
