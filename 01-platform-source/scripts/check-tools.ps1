<#
.SYNOPSIS
    Detect project tools: existence, executability, and version info.
.DESCRIPTION
    Reads config/tools.json, checks each tool, and outputs JSON + TXT reports.
    Phase 1 only — no business logic. QCAD / LibreCAD: Test-Path only, no GUI.
.NOTES
    Reports:
      D:\bidding-demo-work\02-demo-data\outputs\reports\check-tools-report.json
      D:\bidding-demo-work\02-demo-data\outputs\reports\check-tools-report.txt
#>

$ErrorActionPreference = "Continue"

# ---------------------------------------------------------------------------
# 1. Locate config/tools.json (relative to this script)
# ---------------------------------------------------------------------------
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$configPath = Join-Path $scriptDir "..\config\tools.json" | Resolve-Path
if (-not $configPath) {
    Write-Error "Config not found: $scriptDir\..\config\tools.json"
    exit 1
}
$configPath = $configPath.ToString()
Write-Host "Config: $configPath" -ForegroundColor Cyan

$tools = Get-Content $configPath -Raw | ConvertFrom-Json

# Report output paths — from tools.json, not hardcoded
$reportsDir = $tools.reportsDir
if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir -Force | Out-Null
}
$jsonReportPath = Join-Path $reportsDir "check-tools-report.json"
$txtReportPath  = Join-Path $reportsDir "check-tools-report.txt"

# ---------------------------------------------------------------------------
# 2. Tool definitions
# ---------------------------------------------------------------------------
$toolList = @(
    @{
        name        = "Blender"
        configKey   = "blenderExe"
        detectPath  = ""
        tryExecute  = '{path}'
        versionArgs = '--version'
        checkType   = "run"
    },
    @{
        name        = "glTF-Transform"
        configKey   = "gltfTransformExe"
        detectPath  = ""
        tryExecute  = '{path}'
        versionArgs = '--version'
        checkType   = "run"
    },
    @{
        name        = "QCAD"
        configKey   = "qcadExe"
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "pathOnly"
    },
    @{
        name        = "LibreCAD"
        configKey   = "libreCadExe"
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "pathOnly"
    },
    @{
        name        = "Verge3D Directory"
        configKey   = "verge3dDir"
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "pathOnly"
    },
    @{
        name        = "Verge3D Addon Directory"
        configKey   = "verge3dAddonDir"
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "pathOnly"
    },
    @{
        name        = "WireGuard GUI"
        configKey   = "wireguardExe"
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "pathOnly"
    },
    @{
        name        = "wg CLI (wireguard-tools)"
        configKey   = "wgExe"
        detectPath  = ""
        tryExecute  = '{path}'
        versionArgs = '--version'
        checkType   = "run"
    },
    @{
        name        = "Node.js"
        configKey   = $null
        detectPath  = ""
        tryExecute  = 'node'
        versionArgs = '--version'
        checkType   = "run"
    },
    @{
        name        = "npm"
        configKey   = $null
        detectPath  = ""
        tryExecute  = 'npm'
        versionArgs = '--version'
        checkType   = "run"
    },
    @{
        name        = "netclient"
        configKey   = "netclientExe"
        detectPath  = ""
        tryExecute  = '{path}'
        versionArgs = 'version'
        checkType   = "run"
    },
    @{
        name        = "WireGuard Interface"
        configKey   = $null
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "wg-iface"
    },
    @{
        name        = "Netmaker API"
        configKey   = $null
        detectPath  = ""
        tryExecute  = $null
        versionArgs = $null
        checkType   = "netmaker"
    }
)

# ---------------------------------------------------------------------------
# 3. Helper: run a command and capture version output
#    Uses temp files to avoid .NET Process stdout/stderr deadlocks
# ---------------------------------------------------------------------------
function Get-VersionOutput {
    param([string]$ExePath, [string]$VersionArgs)
    try {
        $tmpOut = [System.IO.Path]::GetTempFileName()
        $tmpErr = [System.IO.Path]::GetTempFileName()

        if ($VersionArgs) {
            $proc = Start-Process -FilePath $ExePath -ArgumentList $VersionArgs `
                -NoNewWindow -Wait `
                -RedirectStandardOutput $tmpOut `
                -RedirectStandardError $tmpErr `
                -PassThru
        } else {
            $proc = Start-Process -FilePath $ExePath `
                -NoNewWindow -Wait `
                -RedirectStandardOutput $tmpOut `
                -RedirectStandardError $tmpErr `
                -PassThru
        }

        $out = Get-Content $tmpOut -Raw -ErrorAction SilentlyContinue
        $err = Get-Content $tmpErr -Raw -ErrorAction SilentlyContinue
        Remove-Item $tmpOut, $tmpErr -ErrorAction SilentlyContinue
        $code = $proc.ExitCode
        $out = if ($out) { $out.Trim() } else { "" }
        $err = if ($err) { $err.Trim() } else { "" }
        # Many tools (Blender, Node) write version to stderr; prefer stdout, fall back to stderr
        $combined = if ($out) { $out } else { $err }
        return @{ ExitCode = $code; Output = $combined; Error = $err }
    } catch {
        return @{ ExitCode = -1; Output = ""; Error = $_.Exception.Message }
    }
}

# ---------------------------------------------------------------------------
# 4. Check each tool
# ---------------------------------------------------------------------------
$results = @()
$summary = @{ total = $toolList.Count; pass = 0; fail = 0; skipped = 0 }

foreach ($tool in $toolList) {
    Write-Host "--- Checking: $($tool.name) ---" -ForegroundColor Yellow

    # Resolve config path
    $cfgPath = ""
    if ($tool.configKey) {
        $cfgPath = $tools.$($tool.configKey)
        if (-not $cfgPath) { $cfgPath = "" }
    }

    # Node.js / npm: resolve from PATH; prefer .cmd over .ps1 for direct launch
    if ($tool.name -eq "Node.js") {
        $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
        $cfgPath = if ($nodeCmd) { $nodeCmd.Source } else { "node (from PATH)" }
    }
    if ($tool.name -eq "npm") {
        $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npmCmd) { $npmCmd = Get-Command npm -ErrorAction SilentlyContinue }
        $cfgPath = if ($npmCmd) { $npmCmd.Source } else { "npm (from PATH)" }
    }
    # netclient: first from tools.json, then from PATH
    if ($tool.name -eq "netclient") {
        if (-not $cfgPath -or -not (Test-Path $cfgPath)) {
            $ncCmd = Get-Command netclient -ErrorAction SilentlyContinue
            $cfgPath = if ($ncCmd) { $ncCmd.Source } else { "netclient (not found in PATH)" }
        }
    }

    $detectPath = if ($tool.detectPath) { $tool.detectPath } else { $cfgPath }

    # Check existence (netmaker type bypasses path check)
    $exists = $false
    if ($tool.checkType -eq "netmaker") {
        $exists = $true
    } elseif ($detectPath -and (Test-Path $detectPath)) {
        $exists = $true
    }

    if (-not $exists) {
        $isWarning = ($tool.name -eq "netclient")
        $status = if ($isWarning) { "WARNING" } else { "FAILED" }
        $result = @{
            name       = $tool.name
            configPath = $cfgPath
            exists     = $false
            executable = $false
            version    = ""
            versionRaw = ""
            exitCode   = $null
            error      = if ($isWarning) { "Not installed (optional for demo)" } else { "Path does not exist or is empty" }
            status     = $status
        }
        $results += $result
        if ($isWarning) { $summary.fail++ } else { $summary.fail++ }
        Write-Host "  $status`: path not found — $cfgPath" -ForegroundColor $(if ($isWarning) { "Yellow" } else { "Red" })
        continue
    }
    Write-Host "  Path exists: $detectPath" -ForegroundColor Green

    # pathOnly: done after existence check
    if ($tool.checkType -eq "pathOnly") {
        $result = @{
            name       = $tool.name
            configPath = $cfgPath
            exists     = $true
            executable = $true
            version    = "Path check only, not executed"
            versionRaw = ""
            exitCode   = $null
            error      = ""
            status     = "PASSED"
        }
        $results += $result
        $summary.pass++
        Write-Host "  PASSED (path only)" -ForegroundColor Green
        continue
    }

    # wg-iface: check WireGuard interface via wg.exe show
    if ($tool.checkType -eq "wg-iface") {
        $wgExePath = $tools.wgExe
        $wgOk = $false; $wgIfaceNames = @(); $wgMsg = ""
        if ($wgExePath -and (Test-Path $wgExePath)) {
            try {
                $tmpOut = [System.IO.Path]::GetTempFileName()
                $p = Start-Process -FilePath $wgExePath -ArgumentList "show" -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tmpOut
                $show = Get-Content $tmpOut -Raw -ErrorAction SilentlyContinue
                Remove-Item $tmpOut -ErrorAction SilentlyContinue
                $wgIfaceNames = @([regex]::Matches($show,'interface:\s*(\S+)') | ForEach-Object { $_.Groups[1].Value })
                if ($wgIfaceNames.Count -gt 0) {
                    $wgOk = $true; $wgMsg = "active: $($wgIfaceNames -join ', ')"
                    $result = @{ name=$tool.name; configPath="wg.exe show"; exists=$true; executable=$true; version=$wgMsg; versionRaw=$show; exitCode=0; error=""; status="PASSED" }
                    $results += $result; $summary.pass++
                    Write-Host "  PASSED — WireGuard interface: $wgMsg" -ForegroundColor Green
                } else {
                    $wgMsg = "no interface (wg CLI OK, no tunnel configured)"
                    $result = @{ name=$tool.name; configPath="wg.exe show"; exists=$true; executable=$true; version=$wgMsg; versionRaw=$show; exitCode=0; error=""; status="WARNING" }
                    $results += $result; $summary.warn++
                    Write-Host "  WARNING — WireGuard: no active interface" -ForegroundColor Yellow
                }
            } catch {
                $result = @{ name=$tool.name; configPath="wg.exe"; exists=$false; executable=$false; version="failed"; versionRaw=""; exitCode=-1; error="wg show failed: $_"; status="FAILED" }
                $results += $result; $summary.fail++
                Write-Host "  FAILED — WireGuard: wg show error" -ForegroundColor Red
            }
        } else {
            $result = @{ name=$tool.name; configPath="wg.exe"; exists=$false; executable=$false; version="missing"; versionRaw=""; exitCode=$null; error="wg.exe not found"; status="WARNING" }
            $results += $result; $summary.warn++
            Write-Host "  WARNING — WireGuard: wg.exe not found" -ForegroundColor Yellow
        }
        continue
    }

    # netmaker: check network-demo.json for config
    if ($tool.checkType -eq "netmaker") {
        $nmConfigPath = Join-Path $scriptDir "..\config\network-demo.json"
        $nmEnabled = $false; $nmBaseUrl = ""; $nmApiToken = ""; $nmNetworkId = ""; $nmServerIp = ""; $nmEnv = ""
        if (Test-Path $nmConfigPath) {
            try {
                $nmCfg = Get-Content $nmConfigPath -Raw | ConvertFrom-Json
                $nm = $nmCfg.netmaker
                if ($nm) {
                    $nmEnabled = $nm.enabled -eq $true
                    $nmBaseUrl = $nm.baseUrl
                    $nmApiToken = $nm.apiToken
                    $nmNetworkId = $nm.networkId
                    $nmServerIp = $nm.serverIp
                    $nmEnv = $nm.environment
                }
            } catch {}
        }
        # Mask token
        $tokenDisp = if ($nmApiToken -and $nmApiToken.Length -gt 8) {
            $nmApiToken.Substring(0,4) + "****" + $nmApiToken.Substring($nmApiToken.Length - 4)
        } elseif ($nmApiToken) {
            $nmApiToken.Substring(0,[Math]::Min(2,$nmApiToken.Length)) + "****"
        } else { "(empty)" }

        if (-not $nmEnabled) {
            $result = @{ name=$tool.name; configPath=$nmConfigPath; exists=$true; executable=$true; version="disabled"; versionRaw=""; exitCode=$null; error="netmaker.enabled=false"; status="PASSED"; tokenMasked=$tokenDisp; serverIp=$nmServerIp; environment=$nmEnv }
            $results += $result; $summary.pass++
            Write-Host "  PASSED — Netmaker API disabled (enabled=false)" -ForegroundColor Yellow
        } elseif (-not $nmBaseUrl -or -not $nmApiToken) {
            $missing = @()
            if (-not $nmBaseUrl) { $missing += "baseUrl" }
            if (-not $nmApiToken) { $missing += "apiToken" }
            $result = @{ name=$tool.name; configPath=$nmConfigPath; exists=$true; executable=$false; version="misconfigured"; versionRaw=""; exitCode=$null; error="Missing: $($missing -join ', ')"; status="FAILED"; tokenMasked=$tokenDisp; serverIp=$nmServerIp; environment=$nmEnv }
            $results += $result; $summary.fail++
            Write-Host "  FAILED: Netmaker misconfigured — $($missing -join ', ')" -ForegroundColor Red
        } else {
            try {
                $headers = @{ Authorization = "Bearer $nmApiToken" }
                $apiUrl = "$($nmBaseUrl.TrimEnd('/'))/api/networks/$nmNetworkId"
                $res = Invoke-RestMethod -Uri $apiUrl -Headers $headers -TimeoutSec 10 -ErrorAction Stop
                $result = @{ name=$tool.name; configPath=$nmConfigPath; exists=$true; executable=$true; version="connected"; versionRaw=""; exitCode=0; error=""; status="PASSED"; tokenMasked=$tokenDisp; serverIp=$nmServerIp; environment=$nmEnv; networkId=$nmNetworkId }
                $results += $result; $summary.pass++
                Write-Host "  PASSED — Netmaker API connected ($nmEnv, server=$nmServerIp)" -ForegroundColor Green
            } catch {
                $errMsg = $_.Exception.Message -replace '[^\x00-\x7F]','?'
                $status = if ($errMsg -match '401|403|auth|unauthor') { "FAILED" } else { "FAILED" }
                $result = @{ name=$tool.name; configPath=$nmConfigPath; exists=$true; executable=$false; version="failed"; versionRaw=""; exitCode=-1; error="API: $errMsg"; status=$status; tokenMasked=$tokenDisp; serverIp=$nmServerIp; environment=$nmEnv }
                $results += $result; $summary.fail++
                Write-Host "  FAILED: Netmaker API ($nmServerIp) — $errMsg" -ForegroundColor Red
            }
        }
        continue
    }

    # run: execute and capture version
    $exeToRun = $tool.tryExecute -replace '\{path\}', $cfgPath

    # .cmd / .bat files must be launched through cmd.exe
    $isCmdFile = ($exeToRun -match '\.(cmd|bat)$') -or ($cfgPath -match '\.(cmd|bat)$')
    if ($isCmdFile) {
        # Use the actual .cmd path, wrapped in cmd /c
        $cmdTarget = if ($cfgPath -match '\.(cmd|bat)$') { $cfgPath } else { $exeToRun }
        $allArgs = "/c `"$cmdTarget`" $($tool.versionArgs)"
        $versionInfo = Get-VersionOutput -ExePath "cmd" -VersionArgs $allArgs
    } else {
        $versionInfo = Get-VersionOutput -ExePath $exeToRun -VersionArgs $tool.versionArgs
    }

    if ($versionInfo.ExitCode -eq 0 -and $versionInfo.Output) {
        # Clean run with output — got version info
        $result = @{
            name       = $tool.name
            configPath = $cfgPath
            exists     = $true
            executable = $true
            version    = ($versionInfo.Output -split "`n")[0].Trim()
            versionRaw = $versionInfo.Output
            exitCode   = 0
            error      = ""
            status     = "PASSED"
        }
        $results += $result
        $summary.pass++
        Write-Host "  PASSED — $($result.version)" -ForegroundColor Green
    } elseif ($versionInfo.Output) {
        # Ran but non-zero exit or usage output — executable, version unknown
        $result = @{
            name       = $tool.name
            configPath = $cfgPath
            exists     = $true
            executable = $true
            version    = "(version info not available via $($tool.versionArgs))"
            versionRaw = $versionInfo.Output
            exitCode   = $versionInfo.ExitCode
            error      = "Tool executed but --version not supported; output captured"
            status     = "PASSED"
        }
        $results += $result
        $summary.pass++
        Write-Host "  PASSED (executable, version not from --version)" -ForegroundColor Yellow
    } else {
        # No output at all — truly broken
        $result = @{
            name       = $tool.name
            configPath = $cfgPath
            exists     = $true
            executable = $false
            version    = ""
            versionRaw = ""
            exitCode   = $versionInfo.ExitCode
            error      = if ($versionInfo.Error) { $versionInfo.Error } else { "Cannot execute or no output" }
            status     = "FAILED"
        }
        $results += $result
        $summary.fail++
        Write-Host "  FAILED: $($result.error)" -ForegroundColor Red
    }
}

# ---------------------------------------------------------------------------
# 5. Write JSON report
# ---------------------------------------------------------------------------
$reportObject = @{
    generatedAt = (Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz")
    configFile  = $configPath
    summary     = $summary
    results     = $results
}
$reportObject | ConvertTo-Json -Depth 4 | Out-File -FilePath $jsonReportPath -Encoding UTF8
Write-Host "`nJSON report: $jsonReportPath" -ForegroundColor Cyan

# ---------------------------------------------------------------------------
# 6. Write TXT report
# ---------------------------------------------------------------------------
$txt = @()
$txt += "=============================================="
$txt += "  Tool Check Report — $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
$txt += "=============================================="
$txt += ""
$txt += "Config: $configPath"
$txt += ""
$txt += "--- Summary ---"
$txt += "Total: $($summary.total)  Pass: $($summary.pass)  Fail: $($summary.fail)  Skip: $($summary.skipped)"
$txt += ""
$txt += "--- Detailed Results ---"
$txt += ""

foreach ($r in $results) {
    $icon = if ($r.status -eq "PASSED") { "[PASS]" } else { "[FAIL]" }
    $txt += "$icon $($r.name)"
    $txt += "    Config Path : $($r.configPath)"
    $txt += "    Exists      : $($r.exists)"
    $txt += "    Executable  : $($r.executable)"
    if ($r.version) {
        $txt += "    Version     : $($r.version)"
    }
    if ($r.error) {
        $txt += "    Error       : $($r.error)"
    }
    $txt += ""
}

$txt += "=============================================="
$txt | Out-File -FilePath $txtReportPath -Encoding UTF8
Write-Host "TXT report: $txtReportPath" -ForegroundColor Cyan

# ---------------------------------------------------------------------------
# 7. Terminal summary
# ---------------------------------------------------------------------------
Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "  Check Complete" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "Total: $($summary.total)  Pass: $($summary.pass)  Fail: $($summary.fail)" -ForegroundColor White
Write-Host ""

$passedTools = $results | Where-Object { $_.status -eq "PASSED" } | ForEach-Object { $_.name }
$failedTools = $results | Where-Object { $_.status -eq "FAILED" } | ForEach-Object { $_.name }

if ($passedTools.Count -gt 0) {
    Write-Host "Available tools:" -ForegroundColor Green
    $passedTools | ForEach-Object { Write-Host "  [OK] $_" -ForegroundColor Green }
}

if ($failedTools.Count -gt 0) {
    Write-Host "Tools needing attention:" -ForegroundColor Red
    $failedTools | ForEach-Object { Write-Host "  [XX] $_" -ForegroundColor Red }
}

# Return object for programmatic use
$reportObject
