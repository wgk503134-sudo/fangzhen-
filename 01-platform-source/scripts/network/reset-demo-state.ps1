# reset-demo-state.ps1 — Phase 3.5 demo pre-flight reset & readiness check
param()
$ErrorActionPreference = "Continue"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$demoDataDir = Join-Path $platformDir "..\02-demo-data"
$outputsNetworkDir = Join-Path $demoDataDir "outputs\network"
$reportsDir = Join-Path $demoDataDir "outputs\reports"
$wgIp = "10.66.66.1"
$apiBase = "http://localhost:3070"
$reportFile = Join-Path $reportsDir "network-demo-reset-report.txt"

# Ensure directories
foreach ($d in @($outputsNetworkDir, $reportsDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

$results = @()
$overallReady = $true
$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Add-Check {
    param($name, $passed, $detail)
    $status = if ($passed) { "PASS" } else { "FAIL" }
    $results += @{ name = $name; status = $status; detail = $detail }
    Write-Host "  [$status] $name — $detail" -ForegroundColor $(if ($passed) { "Green" } else { "Red" })
    if (-not $passed) { $script:overallReady = $false }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Phase 3.5 — Demo Reset & Readiness Check" -ForegroundColor Cyan
Write-Host " $ts" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Step 1: Reset exclusive lock
Write-Host "`n[1/7] Reset exclusive lock..." -ForegroundColor Yellow
try {
    $lockFile = Join-Path $outputsNetworkDir "exclusive-lock.json"
    $emptyLock = '{"locks":[]}'
    [System.IO.File]::WriteAllText($lockFile, $emptyLock, [System.Text.UTF8Encoding]::new($false))
    if (Test-Path $lockFile) {
        $content = Get-Content $lockFile -Raw
        if ($content -match '"locks"\s*:\s*\[\s*\]') {
            Add-Check "Reset exclusive lock" $true "exclusive-lock.json -> {locks:[]}"
        } else {
            Add-Check "Reset exclusive lock" $false "File written but content mismatch: $($content.Substring(0,[Math]::Min(50,$content.Length)))"
        }
    } else {
        Add-Check "Reset exclusive lock" $false "File not created"
    }
} catch {
    Add-Check "Reset exclusive lock" $false "Exception: $_"
}

# Step 2+3: Get WG status from backend API (connectivity fallback when wg.exe lacks admin)
Write-Host "`n[2/7] Check wg-demo interface & handshake (via API)..." -ForegroundColor Yellow
$wgOutput = "Retrieved from API"
$hasWgDemo = $false; $hasHandshake = $false; $hsDetail = ""
try {
    $wgStatus = Invoke-RestMethod -Uri "$apiBase/api/network/wireguard/status" -TimeoutSec 15 -ErrorAction Stop
    $tunnelFallback = ($wgStatus.tunnelProbe -and $wgStatus.tunnelProbe.ok -eq $true)
    $hasWgDemo = ($wgStatus.wgCli.interfaces -contains 'wg-demo') -or ($wgStatus.active -eq $true) -or $tunnelFallback
    $hasHandshake = ($wgStatus.hasHandshake -eq $true) -or $tunnelFallback
    if ($wgStatus.wgCli.peers -and $wgStatus.wgCli.peers.Count -gt 0) {
        $peer = $wgStatus.wgCli.peers[0]
        $hsDetail = "Endpoint: $($peer.endpoint), Handshake: $($peer.latestHandshake)"
    } elseif ($tunnelFallback) {
        $hsDetail = "CLI unavailable; $($wgStatus.tunnelProbe.message)"
    }
    $wgOutput = "active=$($wgStatus.active), interfaces=$($wgStatus.wgCli.interfaces -join ','), peers=$($wgStatus.wgCli.peers.Count)"
    if ($tunnelFallback) { $wgOutput += ", tunnelProbe=$($wgStatus.tunnelProbe.message)" }
} catch {
    $wgOutput = "API call failed: $_"
}
Add-Check "wg-demo interface exists" $hasWgDemo $wgOutput
Add-Check "wg-demo has handshake" $hasHandshake $hsDetail

# Step 4: Ping 10.66.66.1
Write-Host "`n[4/7] Ping 10.66.66.1..." -ForegroundColor Yellow
$pingOk = $false; $pingDetail = ""
try {
    $pingResult = & ping.exe -n 4 $wgIp 2>&1
    $pingText = ($pingResult -join "`n")
    if ($pingText -match '(\d+)% loss' -or $pingText -match '(\d+)% 丢失' -or $pingText -match '(\d+)% \w+') {
        $loss = [int]$Matches[1]
        if ($pingText -match 'Average\s*=\s*(\d+)ms' -or $pingText -match '平均\s*=\s*(\d+)ms') {
            $avgMs = $Matches[1]
            $pingDetail = "Loss: ${loss}%, Avg: ${avgMs}ms"
        } else {
            $pingDetail = "Loss: ${loss}%"
        }
        $pingOk = ($loss -eq 0)
    } elseif ($pingText -match 'Reply from' -or $pingText -match '来自') {
        $pingOk = $true; $pingDetail = "Replies received"
    } else {
        $pingDetail = "Could not parse ping output"
    }
} catch {
    $pingDetail = "Ping exception: $_"
}
Add-Check "Ping 10.66.66.1 (0% loss)" $pingOk $pingDetail

# Step 5: Check WireGuard API status
Write-Host "`n[5/7] Check /api/network/wireguard/status..." -ForegroundColor Yellow
$apiStatusOk = $false; $apiStatusDetail = ""
try {
    $resp = Invoke-RestMethod -Uri "$apiBase/api/network/wireguard/status" -TimeoutSec 15 -ErrorAction Stop
    $apiStatusOk = ($resp.active -eq $true)
    $apiStatusDetail = "active=$($resp.active), hasHandshake=$($resp.hasHandshake), wgCli.ok=$($resp.wgCli.ok)"
    if ($resp.tunnelProbe -and $resp.tunnelProbe.ok) {
        $apiStatusDetail += ", tunnelProbe=$($resp.tunnelProbe.message)"
    }
} catch {
    $apiStatusDetail = "API call failed: $_"
}
Add-Check "WG API status active=true" $apiStatusOk $apiStatusDetail

# Step 6: Test all groups
Write-Host "`n[6/7] POST /api/network/wireguard/test-all-groups..." -ForegroundColor Yellow
$allGroupsOk = $false; $allGroupsDetail = ""
try {
    $body = @{} | ConvertTo-Json
    $resp = Invoke-RestMethod -Method POST -Uri "$apiBase/api/network/wireguard/test-all-groups" -Body $body -ContentType "application/json" -TimeoutSec 30 -ErrorAction Stop
    $allGroupsOk = ($resp.allPass -eq $true -and $resp.successRequests -eq 18 -and $resp.totalRequests -eq 18)
    $allGroupsDetail = "allPass=$($resp.allPass), success=$($resp.successRequests)/$($resp.totalRequests), rate=$($resp.successRate)%"
} catch {
    $allGroupsDetail = "API call failed: $_"
}
Add-Check "6 groups all pass (18/18)" $allGroupsOk $allGroupsDetail

# Step 7: Final verdict
Write-Host "`n[7/7] Final verdict..." -ForegroundColor Yellow
$verdict = if ($overallReady) { "READY" } else { "NOT READY" }
Write-Host ""
Write-Host "  ===> $verdict <==" -ForegroundColor $(if ($overallReady) { "Green" } else { "Red" })

# Generate report
$reportLines = @()
$reportLines += "========================================"
$reportLines += " Phase 3.5 Demo Reset & Readiness Report"
$reportLines += " Generated: $ts"
$reportLines += " Verdict: $verdict"
$reportLines += "========================================"
$reportLines += ""
foreach ($r in $results) {
    $reportLines += "[{0}] {1}: {2}" -f $r.status, $r.name, $r.detail
}
$reportLines += ""
$reportLines += "--- Raw wg show output (first 1000 chars) ---"
if ($wgOutput) {
    $reportLines += $wgOutput.Substring(0, [Math]::Min(1000, $wgOutput.Length))
}
$reportLines += ""
$reportLines += "--- End of Report ---"

[System.IO.File]::WriteAllText($reportFile, ($reportLines -join "`r`n"), [System.Text.UTF8Encoding]::new($false))
Write-Host "`nReport saved to: $reportFile" -ForegroundColor Cyan

# Output final JSON for potential backend consumption
@{
    success = $true
    verdict = $verdict
    results = $results
    reportFile = $reportFile
    timestamp = $ts
} | ConvertTo-Json -Compress
