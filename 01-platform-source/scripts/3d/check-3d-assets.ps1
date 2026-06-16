# Phase 1.4 — 3D Asset Library Validation Script
# Checks all devices under assets/3d/models/ and generates JSON + HTML report

param(
    $OutputDir
)

$ErrorActionPreference = "Continue"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"

# Load config
if (-not (Test-Path $configPath)) {
    $result = @{ success=$false; error="Config not found: $configPath"; verdict="FAIL" } | ConvertTo-Json -Compress
    Write-Host $result
    exit 1
}
$tools = Get-Content $configPath -Raw -Encoding UTF8 | ConvertFrom-Json

$modelsDir = Join-Path $tools.demoDataDir "assets\3d\models"
$reportsDir = if ($OutputDir) { $OutputDir } else { $tools.reportsDir }

if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir -Force | Out-Null
}

# Device entries to check
$entries = @()
if (Test-Path $modelsDir) {
    $dirs = Get-ChildItem -Path $modelsDir -Directory
    foreach ($d in $dirs) {
        $entries += @{
            deviceType = $d.Name
            dir = $d.FullName
        }
    }
}

if ($entries.Count -eq 0) {
    $summary = @{
        success=$false; error="No device directories found in $modelsDir"; verdict="FAIL"
        checkCount=0; passCount=0; warnCount=0; failCount=0
    }
    $report = @{ title="3D Asset Check"; generatedAt=(Get-Date -Format "yyyy-MM-dd HH:mm:ss"); summary=$summary; items=@() }
    $jsonPath = Join-Path $reportsDir "phase-1-4-3d-assets-check.json"
    $htmlPath = Join-Path $reportsDir "phase-1-4-3d-assets-check.html"
    [System.IO.File]::WriteAllText($jsonPath, ($report | ConvertTo-Json -Depth 6), [System.Text.UTF8Encoding]::new($false))
    Write-Host ($summary | ConvertTo-Json -Compress)
    exit 0
}

# Check each device
$items = @()
$totalChecks = 0; $passCount = 0; $warnCount = 0; $failCount = 0

foreach ($e in $entries) {
    $dt = $e.deviceType
    $dir = $e.dir
    $checks = @()

    # 1. model.glb exists
    $glbPath = Join-Path $dir "model.glb"
    $hasGlb = Test-Path $glbPath
    $glbSizeKb = 0
    if ($hasGlb) {
        $glbSize = (Get-Item $glbPath).Length
        $glbSizeKb = [math]::Round($glbSize / 1024.0, 1)
        $checks += @{ check="model.glb exists"; status="PASS"; value="$glbSizeKb KB" }
    } else {
        $checks += @{ check="model.glb exists"; status="FAIL"; value="MISSING" }
    }

    # 2. metadata.json exists
    $metaPath = Join-Path $dir "metadata.json"
    $hasMeta = Test-Path $metaPath
    if ($hasMeta) {
        $checks += @{ check="metadata.json exists"; status="PASS"; value="Found" }
    } else {
        $checks += @{ check="metadata.json exists"; status="FAIL"; value="MISSING" }
    }

    # 3-8. Parse metadata if exists
    $meta = $null
    $hasPorts3d = $false; $portsOk = $false; $hasMountTypes = $false
    $hasRefLevel = $false; $labelZh = $dt; $portCount = 0
    $switchPortsOk = $true

    if ($hasMeta) {
        try {
            $rawBytes = [System.IO.File]::ReadAllBytes($metaPath)
            $rawText = [System.Text.Encoding]::UTF8.GetString($rawBytes)
            if ($rawText[0] -eq [char]0xFEFF) { $rawText = $rawText.Substring(1) }
            $meta = $rawText | ConvertFrom-Json

            $labelZh = if ($meta.labelZh) { $meta.labelZh } else { $dt }

            # 3. ports3d exists
            if ($meta.ports3d -and $meta.ports3d.Count -gt 0) {
                $hasPorts3d = $true
                $portCount = $meta.ports3d.Count
                $checks += @{ check="ports3d present"; status="PASS"; value="$portCount ports" }

                # 4. ports3d have position/normal/cableTypes
                $allPortsOk = $true
                foreach ($p in $meta.ports3d) {
                    if (-not ($p.position -and $p.normal -and $p.cableTypes)) {
                        $allPortsOk = $false
                    }
                }
                if ($allPortsOk) {
                    $portsOk = $true
                    $checks += @{ check="ports3d fields (position/normal/cableTypes)"; status="PASS"; value="All valid" }
                } else {
                    $checks += @{ check="ports3d fields (position/normal/cableTypes)"; status="WARNING"; value="Some ports missing fields" }
                }
            } else {
                $checks += @{ check="ports3d present"; status="WARNING"; value="No ports defined" }
            }

            # 5. mountTypes
            if ($meta.mountTypes -and $meta.mountTypes.Count -gt 0) {
                $hasMountTypes = $true
                $checks += @{ check="mountTypes present"; status="PASS"; value=($meta.mountTypes -join ',') }
            } else {
                $checks += @{ check="mountTypes present"; status="WARNING"; value="Not set" }
            }

            # 6. referenceLevel
            if ($meta.referenceLevel) {
                $hasRefLevel = $true
                $checks += @{ check="referenceLevel present"; status="PASS"; value=$meta.referenceLevel }
            } else {
                $checks += @{ check="referenceLevel present"; status="WARNING"; value="Not set" }
            }

            # 7. Switch port count check
            if ($dt -eq "switch" -and $portCount -lt 2) {
                $switchPortsOk = $false
                $checks += @{ check="switch port count >= 2"; status="FAIL"; value="Only $portCount ports" }
            } elseif ($dt -eq "switch") {
                $checks += @{ check="switch port count >= 2"; status="PASS"; value="$portCount ports" }
            }

            # 8. thumbnail.png check
            $thumbPath = Join-Path $dir "thumbnail.png"
            if (Test-Path $thumbPath) {
                $checks += @{ check="thumbnail.png exists"; status="PASS"; value="Found" }
            } else {
                $checks += @{ check="thumbnail.png exists"; status="INFO"; value="Not found (optional)" }
            }

        } catch {
            $checks += @{ check="metadata.json parse"; status="FAIL"; value=$_.Exception.Message }
        }
    }

    # Count results
    $totalChecks += $checks.Count
    foreach ($c in $checks) {
        switch ($c.status) {
            "PASS"  { $passCount++ }
            "WARNING" { $warnCount++ }
            "FAIL"  { $failCount++ }
        }
    }

    # Device-level verdict
    $deviceFails = ($checks | Where-Object { $_.status -eq "FAIL" }).Count
    $deviceVerdict = if ($deviceFails -gt 0 -or -not $hasGlb -or -not $hasMeta) { "FAIL" }
                     elseif (($checks | Where-Object { $_.status -eq "WARNING" }).Count -gt 0) { "WARNING" }
                     else { "PASS" }

    $items += @{
        deviceType = $dt
        labelZh = $labelZh
        hasModelGlb = $hasGlb
        modelSizeKb = $glbSizeKb
        hasMetadata = $hasMeta
        portCount = $portCount
        mountTypes = if ($meta.mountTypes) { $meta.mountTypes } else { @() }
        referenceLevel = if ($meta.referenceLevel) { $meta.referenceLevel } else { "" }
        deviceVerdict = $deviceVerdict
        checks = $checks
    }
}

# Overall verdict
$overallVerdict = if ($failCount -gt 0) { "FAIL" }
                  elseif ($warnCount -gt 0) { "WARNING" }
                  else { "PASS" }

$summary = @{
    success = $true
    verdict = $overallVerdict
    checkCount = $totalChecks
    passCount = $passCount
    warnCount = $warnCount
    failCount = $failCount
    deviceCount = $entries.Count
    modelsDir = $modelsDir
}

# Build report
$report = @{
    title = "Phase 1.4 — 3D Asset Library Check"
    generatedAt = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
    summary = $summary
    items = $items
}

# Save JSON
$jsonPath = Join-Path $reportsDir "phase-1-4-3d-assets-check.json"
$jsonStr = $report | ConvertTo-Json -Depth 8 -Compress
[System.IO.File]::WriteAllText($jsonPath, $jsonStr, [System.Text.UTF8Encoding]::new($false))
Write-Host "JSON report: $jsonPath"

# Build HTML report
$verdictColor = if ($overallVerdict -eq "PASS") { "#27ae60" } elseif ($overallVerdict -eq "WARNING") { "#e67e22" } else { "#e74c3c" }

$rowsHtml = ""
foreach ($item in $items) {
    $bg = if ($item.deviceVerdict -eq "PASS") { "#d4edda" } elseif ($item.deviceVerdict -eq "WARNING") { "#fff3cd" } else { "#f8d7da" }
    $statusEmoji = if ($item.deviceVerdict -eq "PASS") { "PASS" } elseif ($item.deviceVerdict -eq "WARNING") { "WARN" } else { "FAIL" }

    $checksHtml = ""
    foreach ($c in $item.checks) {
        $cEmoji = if ($c.status -eq "PASS") { "#x2705;" } elseif ($c.status -eq "WARNING") { "#x26A0;" } elseif ($c.status -eq "FAIL") { "#x274C;" } else { "#x2139;" }
        $checksHtml += "<tr><td style='padding:2px 8px;font-size:11px'>$cEmoji $($c.check)</td><td style='padding:2px 8px;font-size:11px'>$($c.value)</td></tr>"
    }

    $rowsHtml += @"
    <tr style='background:$bg'>
      <td style='padding:8px'><b>$($item.deviceType)</b></td>
      <td style='padding:8px'>$($item.labelZh)</td>
      <td style='padding:8px;text-align:center'>$(if ($item.hasModelGlb) { 'Yes' } else { 'NO' })</td>
      <td style='padding:8px;text-align:right'>$($item.modelSizeKb) KB</td>
      <td style='padding:8px;text-align:center'>$($item.portCount)</td>
      <td style='padding:8px'>$($item.referenceLevel)</td>
      <td style='padding:8px;font-weight:bold;color:$verdictColor'>$statusEmoji</td>
    </tr>
    <tr>
      <td colspan='7' style='padding:4px'>
        <table style='width:100%;font-size:11px'>$checksHtml</table>
      </td>
    </tr>
"@
}

$html = @"
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>3D Asset Check — Phase 1.4</title>
<style>
  body { font-family: 'Microsoft YaHei', sans-serif; margin: 30px; background: #f5f6fa; color: #2c3e50; }
  h1 { color: #1a1a2e; border-bottom: 3px solid #3b7ddd; padding-bottom: 10px; }
  .verdict { padding: 15px 20px; border-radius: 8px; font-size: 24px; font-weight: bold; margin: 15px 0; background: $verdictColor; color: #fff; }
  .summary { display: flex; gap: 15px; margin: 15px 0; flex-wrap: wrap; }
  .summary-card { background: #fff; border-radius: 8px; padding: 15px 25px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1); min-width: 100px; }
  .summary-card .num { font-size: 28px; font-weight: bold; }
  .summary-card .label { font-size: 12px; color: #7f8c8d; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  th { background: #34495e; color: #fff; padding: 10px 8px; text-align: left; font-size: 13px; }
  td { font-size: 12px; }
  .meta { font-size: 12px; color: #95a5a6; margin-top: 20px; }
</style></head>
<body>
<h1>Phase 1.4 — 3D Asset Library Check</h1>
<p>Generated: $($report.generatedAt) | Models Dir: $modelsDir</p>
<div class="verdict">Verdict: $overallVerdict</div>
<div class="summary">
  <div class="summary-card"><div class="num">$($entries.Count)</div><div class="label">Devices</div></div>
  <div class="summary-card"><div class="num" style="color:#27ae60">$passCount</div><div class="label">PASS</div></div>
  <div class="summary-card"><div class="num" style="color:#e67e22">$warnCount</div><div class="label">WARNING</div></div>
  <div class="summary-card"><div class="num" style="color:#e74c3c">$failCount</div><div class="label">FAIL</div></div>
</div>
<table>
<thead><tr><th>Device Type</th><th>Label ZH</th><th>model.glb</th><th>Size</th><th>Ports</th><th>Ref Level</th><th>Verdict</th></tr></thead>
<tbody>$rowsHtml</tbody>
</table>
<p class="meta">Phase 1.4 — 3D Asset Library Validation</p>
</body></html>
"@

[System.IO.File]::WriteAllText($htmlPath, $html, [System.Text.UTF8Encoding]::new($false))
Write-Host "HTML report: $htmlPath"

# Output final JSON for backend
$output = @{
    success = $summary.success
    verdict = $overallVerdict
    summary = "$passCount PASS, $warnCount WARNING, $failCount FAIL across $($entries.Count) devices"
    jsonReport = $jsonPath
    htmlReport = $htmlPath
    report = $summary
    items = ($items | ForEach-Object {
        @{
            deviceType = $_.deviceType
            labelZh = $_.labelZh
            hasModelGlb = $_.hasModelGlb
            modelSizeKb = $_.modelSizeKb
            hasMetadata = $_.hasMetadata
            deviceVerdict = $_.deviceVerdict
        }
    })
} | ConvertTo-Json -Depth 6 -Compress

Write-Host $output
