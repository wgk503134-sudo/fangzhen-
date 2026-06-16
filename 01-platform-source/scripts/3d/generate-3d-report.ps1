<#
.SYNOPSIS
    Generate Phase 1.0 3D module acceptance report (JSON + HTML).
.DESCRIPTION
    Reads report-template.html (UTF-8), inspects 3D output files,
    fills in data markers, writes phase-1-3d-check-report.json/.html.
    All display text is in the template to avoid .ps1 encoding corruption.
    ANSI escape codes from gltf-transform output are stripped.
#>
param(
    [string]$OutputDir = $null
)

$ErrorActionPreference = "Continue"

# ---------------------------------------------------------------------------
# Resolve paths from config/tools.json (no hardcoded paths)
# ---------------------------------------------------------------------------
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$tools = Get-Content $configPath -Raw | ConvertFrom-Json

$outputs3dDir = $tools.outputs3dDir
$reportsDir  = $tools.reportsDir
$logs3dDir   = Join-Path $outputs3dDir "..\logs\3d"
$templatePath = Join-Path $scriptDir "report-template.html"

if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir -Force | Out-Null
}

# ---------------------------------------------------------------------------
# ASCII-only helper functions (no Chinese chars in .ps1 body)
# ---------------------------------------------------------------------------
function Check-File {
    param([string]$Path, [string]$Label)
    if ($Path -and (Test-Path $Path)) {
        $size = (Get-Item $Path).Length
        $sizeKb = [math]::Round($size / 1024.0, 1)
        return @{ label = $Label; path = $Path; exists = $true; sizeBytes = $size; sizeKb = $sizeKb }
    }
    return @{ label = $Label; path = $Path; exists = $false; sizeBytes = 0; sizeKb = 0 }
}

function Strip-ANSI {
    param([string]$Text)
    $esc = [char]0x1B
    return $Text -replace "$esc\[[0-9;]*[a-zA-Z]", ''
}

function Esc-Html {
    param([string]$T)
    return $T -replace '&','&amp;' -replace '<','&lt;' -replace '>','&gt;' -replace '"','&quot;'
}

# ---------------------------------------------------------------------------
# Gather all data (ASCII-only strings)
# ---------------------------------------------------------------------------
$reportTime = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
$failReasons = @()

$sceneFile     = Check-File (Join-Path $outputs3dDir "scene.json")            "Scene JSON"
$originalGlb   = Check-File (Join-Path $outputs3dDir "security-demo-original.glb")   "Original GLB"
$compressedGlb = Check-File (Join-Path $outputs3dDir "security-demo-compressed.glb") "Compressed GLB"

# Device types
$deviceTypes = @("security","rack","auxiliary")
$deviceCheck = @{}
$deviceCount = 0
if ($sceneFile.exists) {
    $rawBytes = [System.IO.File]::ReadAllBytes($sceneFile.path)
    $sceneData = [System.Text.Encoding]::UTF8.GetString($rawBytes) | ConvertFrom-Json
    $devices = $sceneData.devices
    $deviceCount = $devices.Count
    foreach ($dt in $deviceTypes) {
        $found = @($devices | Where-Object { $_.type -eq $dt })
        $deviceCheck[$dt] = @{ required = $true; present = ($found.Count -gt 0); count = $found.Count }
        if (-not $deviceCheck[$dt].present) { $failReasons += "Missing device type: $dt" }
    }
} else {
    foreach ($dt in $deviceTypes) { $deviceCheck[$dt] = @{ required = $true; present = $false; count = 0 } }
    $failReasons += "scene.json not found"
}

# Compression stats
$compressionRatio = $null; $targetMet = $false
if ($originalGlb.exists -and $compressedGlb.exists -and $originalGlb.sizeBytes -gt 0) {
    $compressionRatio = [math]::Round(($compressedGlb.sizeBytes / $originalGlb.sizeBytes) * 100.0, 1)
    $targetMet = $compressionRatio -le 80.0
    if (-not $targetMet) { $failReasons += "Compression ratio ${compressionRatio}% exceeds 80% target" }
} else {
    if (-not $originalGlb.exists)   { $failReasons += "Original GLB not found" }
    if (-not $compressedGlb.exists) { $failReasons += "Compressed GLB not found" }
}

# Log files
$logFiles = @()
if (Test-Path $logs3dDir) {
    $logFiles = Get-ChildItem $logs3dDir -File | Sort-Object LastWriteTime -Descending | ForEach-Object {
        @{ name = $_.Name; sizeKb = [math]::Round($_.Length / 1024.0, 1); modified = $_.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss") }
    }
}

# GLB inspect — save raw txt log, extract key fields
$inspectResult = $null
$inspectFields = $null
$gltfTransform = $tools.gltfTransformExe
if ($compressedGlb.exists -and $gltfTransform -and (Test-Path $gltfTransform)) {
    try {
        $tmpOut = [System.IO.Path]::GetTempFileName(); $tmpErr = [System.IO.Path]::GetTempFileName()

        # Use --format=csv for machine-parseable output (no box-art, no ANSI)
        $cmdArgs = "/c `"`"$gltfTransform`" inspect `"$($compressedGlb.path)`" --format csv`""
        $proc = Start-Process -FilePath "cmd.exe" -ArgumentList $cmdArgs `
            -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tmpOut -RedirectStandardError $tmpErr

        $rawOut = [System.IO.File]::ReadAllText($tmpOut, [System.Text.Encoding]::UTF8)
        $rawErr = [System.IO.File]::ReadAllText($tmpErr, [System.Text.Encoding]::UTF8)
        Remove-Item $tmpOut, $tmpErr -ErrorAction SilentlyContinue

        # Strip ANSI escape codes (CSV format still has color codes)
        $rawOut = Strip-ANSI $rawOut
        $rawErr = Strip-ANSI $rawErr

        if ($proc.ExitCode -eq 0) {
            # Save raw CSV output as .txt log (ANSI-stripped)
            $inspectLogPath = Join-Path $reportsDir "phase-1-3d-inspect-log.txt"
            [System.IO.File]::WriteAllText($inspectLogPath, $rawOut.Trim(), [System.Text.UTF8Encoding]::new($false))

            # Parse key fields directly via regex (avoid line-split encoding issues)
            $fields = @{}
            if ($rawOut -match '\bversion\s*,\s*([\d.]+)')                              { $fields.version = $matches[1] }
            if ($rawOut -match '\bgenerator\s*,\s*(glTF-Transform\s+v[\d.]+)')           { $fields.generator = $matches[1] }
            if ($rawOut -match '\bextensionsUsed\s*,\s*"([^"]+)"')                       { $fields.extensionsUsed = $matches[1] }
            if ($rawOut -match '\bextensionsRequired\s*,\s*"([^"]+)"')                   { $fields.extensionsRequired = $matches[1] }

            # Split for section-by-section parsing of MESHES/MATERIALS
            $lines = $rawOut -split '\r?\n|\r'

            # Count meshes / materials / vertices from MESHES and MATERIALS CSV sections
            $section = ''
            $meshCount = 0; $matCount = 0; $vertCount = 0

            foreach ($line in $lines) {
                $t = $line.Trim()
                if ($t -eq 'MESHES')   { $section = 'mesh'; continue }
                if ($t -eq 'MATERIALS') { $section = 'mat'; continue }
                if ($t -eq 'TEXTURES' -or $t -eq 'ANIMATIONS' -or $t -eq 'SKINS') { $section = ''; continue }
                if ($t -eq '') { if ($section -eq 'mesh' -or $section -eq 'mat') { $section = '' }; continue }

                if ($section -eq 'mesh' -and $t -notmatch '^index,') {
                    # CSV: index,name,mode,meshPrimitives,glPrimitives,vertices,indices,attributes,instances,size
                    if ($t -match '^\d+,') {
                        $meshCount++
                        $cols = $t -split ','
                        # vertices is column 5 (0-based index)
                        if ($cols.Count -gt 5) {
                            $v = $cols[5].Trim() -replace ',',''
                            try { $vertCount += [int]$v } catch {}
                        }
                    }
                }
                if ($section -eq 'mat' -and $t -notmatch '^index,') {
                    if ($t -match '^\d+,') { $matCount++ }
                }
            }

            $fields.meshCount = $meshCount
            $fields.materialCount = $matCount
            $fields.vertexCount = $vertCount
            $inspectFields = $fields

            $inspectResult = @{
                success = $true
                summary = ""
                error = ""
                fields = $fields
                logFile = $inspectLogPath
            }
        } else {
            $inspectResult = @{ success = $false; summary = ""; error = (Strip-ANSI $rawErr.Trim()); fields = $null; logFile = "" }
        }
    } catch {
        $inspectResult = @{ success = $false; summary = ""; error = $_.Exception.Message; fields = $null; logFile = "" }
    }
}

# ---------------------------------------------------------------------------
# Verdict (ASCII-only check names)
# ---------------------------------------------------------------------------
$mandatoryChecks = @(
    @{ name = "scene.json exists";           pass = $sceneFile.exists }
    @{ name = "Original GLB exists";         pass = $originalGlb.exists }
    @{ name = "Compressed GLB exists";       pass = $compressedGlb.exists }
    @{ name = "3 device types present";      pass = ($deviceCheck.security.present -and $deviceCheck.rack.present -and $deviceCheck.auxiliary.present) }
    @{ name = "Compression ratio <= 80%";    pass = $targetMet }
)
$allPass = ($mandatoryChecks | Where-Object { -not $_.pass }).Count -eq 0
$verdict = if ($allPass) { "PASS" } else { "FAIL" }

# ---------------------------------------------------------------------------
# Write JSON report (no Chinese chars needed here)
# ---------------------------------------------------------------------------
$reportData = @{
    reportTitle    = "Phase 1.0 -- 3D Module Acceptance Report"
    generatedAt    = $reportTime
    platformDir    = $platformDir
    verdict        = $verdict
    failReasons    = $failReasons
    mandatoryChecks = $mandatoryChecks
    scene          = @{ file = $sceneFile; deviceCount = $deviceCount; deviceTypes = $deviceCheck }
    originalGlb    = $originalGlb
    compressedGlb  = $compressedGlb
    compression    = @{
        originalSizeBytes = $originalGlb.sizeBytes; originalSizeKb = $originalGlb.sizeKb
        compressedSizeBytes = $compressedGlb.sizeBytes; compressedSizeKb = $compressedGlb.sizeKb
        compressionRatio = $compressionRatio; targetMet = $targetMet
    }
    urls = @{
        originalGlb   = "/outputs/3d/security-demo-original.glb"
        compressedGlb = "/outputs/3d/security-demo-compressed.glb"
        originalGlbFull   = "http://localhost:3070/outputs/3d/security-demo-original.glb"
        compressedGlbFull = "http://localhost:3070/outputs/3d/security-demo-compressed.glb"
    }
    logs   = @{ directory = $logs3dDir; files = $logFiles }
    inspect = if ($inspectFields) {
        @{ success = $true; fields = $inspectFields; logFile = $inspectResult.logFile }
    } else {
        $inspectResult
    }
}

$jsonPath = Join-Path $reportsDir "phase-1-3d-check-report.json"
$reportData | ConvertTo-Json -Depth 6 | Out-File -FilePath $jsonPath -Encoding UTF8

# ---------------------------------------------------------------------------
# Build HTML from UTF-8 template (all Chinese text lives here)
# ---------------------------------------------------------------------------
$templateBytes = [System.IO.File]::ReadAllBytes($templatePath)
$html = [System.Text.Encoding]::UTF8.GetString($templateBytes)

# --- Verdict ---
$html = $html.Replace('__VERDICT_ICON__',  $(if ($verdict -eq 'PASS') { '&#x2705;' } else { '&#x274C;' }))
$html = $html.Replace('__VERDICT_COLOR__', $(if ($verdict -eq 'PASS') { '#27ae60' } else { '#e74c3c' }))
$html = $html.Replace('__VERDICT__',        $(if ($verdict -eq 'PASS') { 'PASS - 验收通过' } else { 'FAIL - 验收未通过' }))
$html = $html.Replace('__REPORT_TIME__',    $reportTime)
$html = $html.Replace('__PLATFORM_DIR__',   (Esc-Html $platformDir))

# --- Fail reasons ---
$failHtml = ""
if ($failReasons.Count -gt 0) {
    $items = ($failReasons | ForEach-Object { "<li>$_</li>" }) -join ""
    $failHtml = "<h2>失败原因</h2><ul>$items</ul>"
}
$html = $html.Replace('__FAIL_SECTION__', $failHtml)

# --- Check rows (display names mapped here) ---
$checkNames = @{
    "scene.json exists"           = "scene.json 存在"
    "Original GLB exists"         = "原始 GLB 存在"
    "Compressed GLB exists"       = "压缩 GLB 存在"
    "3 device types present"      = "3 类设备齐全"
    "Compression ratio <= 80%"    = "压缩比例小于等于 80%"
}
$checkRows = ($mandatoryChecks | ForEach-Object {
    $icon = if ($_.pass) { '&#x2705;' } else { '&#x274C;' }
    $color = if ($_.pass) { '#27ae60' } else { '#e74c3c' }
    $cn = $checkNames[$_.name]
    "<tr><td style='color:$color'>$icon</td><td>$cn</td></tr>"
}) -join ""
$html = $html.Replace('__CHECK_ROWS__', $checkRows)

# --- Scene ---
$sceneExistsText = if ($sceneFile.exists) { '是' } else { '否' }
$html = $html.Replace('__SCENE_EXISTS__', $sceneExistsText)
$html = $html.Replace('__SCENE_SIZE__', "$($sceneFile.sizeKb)")
$html = $html.Replace('__DEVICE_COUNT__', "$deviceCount")

# --- Device rows (with Chinese type labels) ---
$dtLabels = @{ security = "安防设备"; rack = "台架设备"; auxiliary = "辅助设备" }
$deviceRows = ($deviceTypes | ForEach-Object {
    $d = $deviceCheck[$_]
    $icon = if ($d.present) { '&#x2705;' } else { '&#x274C;' }
    $color = if ($d.present) { '#27ae60' } else { '#e74c3c' }
    $label = $dtLabels[$_]
    "<tr><td style='color:$color'>$icon</td><td>$label</td><td>$($d.count)</td></tr>"
}) -join ""
$html = $html.Replace('__DEVICE_ROWS__', $deviceRows)

# --- GLB ---
$html = $html.Replace('__ORIGINAL_SIZE__', "$($originalGlb.sizeKb)")
$html = $html.Replace('__COMPRESSED_SIZE__', "$($compressedGlb.sizeKb)")
$html = $html.Replace('__ORIGINAL_PATH__', (Esc-Html $originalGlb.path))
$html = $html.Replace('__COMPRESSED_PATH__', (Esc-Html $compressedGlb.path))

# --- Compression ---
$html = $html.Replace('__COMPRESSION_RATIO__', "$compressionRatio")
$tgtText = if ($targetMet) { '通过' } else { '未通过' }
$tgtColor = if ($targetMet) { '#27ae60' } else { '#e74c3c' }
$html = $html.Replace('__TARGET_RESULT__', $tgtText)
$html = $html.Replace('__TARGET_COLOR__', $tgtColor)

# --- URLs ---
$html = $html.Replace('__URL_ORIGINAL__', 'http://localhost:3070/outputs/3d/security-demo-original.glb')
$html = $html.Replace('__URL_COMPRESSED__', 'http://localhost:3070/outputs/3d/security-demo-compressed.glb')

# --- Inspect (key fields table + log file reference) ---
$inspectHtml = ""
if ($inspectResult -and $inspectResult.success -and $inspectResult.fields) {
    $f = $inspectResult.fields
    $inspectHtml = @"
<h2>glTF-Transform 检查结果（压缩 GLB）</h2>
<table>
<tr><th>字段</th><th>值</th></tr>
<tr><td>version</td><td><code>$($f.version)</code></td></tr>
<tr><td>generator</td><td><code>$($f.generator)</code></td></tr>
<tr><td>extensionsUsed</td><td><code>$($f.extensionsUsed)</code></td></tr>
<tr><td>extensionsRequired</td><td><code>$($f.extensionsRequired)</code></td></tr>
<tr><td>mesh 数量</td><td>$($f.meshCount)</td></tr>
<tr><td>vertex 数量</td><td>$($f.vertexCount)</td></tr>
<tr><td>material 数量</td><td>$($f.materialCount)</td></tr>
</table>
<p class="meta">完整 inspect 日志: <code>$($inspectResult.logFile)</code></p>
"@
} elseif ($inspectResult -and -not $inspectResult.success) {
    $inspectHtml = "<h2>glTF-Transform 检查结果</h2><p style='color:#e74c3c'>检查失败: $(Esc-Html $inspectResult.error)</p>"
}
$html = $html.Replace('__INSPECT_SECTION__', $inspectHtml)

# --- Log rows ---
$logRows = ($logFiles | ForEach-Object { "<tr><td>$($_.name)</td><td>$($_.sizeKb) KB</td><td>$($_.modified)</td></tr>" }) -join ""
$html = $html.Replace('__LOG_ROWS__', $logRows)

# --- Generated files ---
$htmlPath = Join-Path $reportsDir "phase-1-3d-check-report.html"
$html = $html.Replace('__JSON_PATH__', (Esc-Html $jsonPath))
$html = $html.Replace('__HTML_PATH__', (Esc-Html $htmlPath))

# --- Write HTML (UTF-8 without BOM) ---
[System.IO.File]::WriteAllText($htmlPath, $html, [System.Text.UTF8Encoding]::new($false))

Write-Host "JSON report: $jsonPath"
Write-Host "HTML report: $htmlPath"
Write-Host "Verdict: $verdict"

@{
    success    = $true
    verdict    = $verdict
    jsonReport = $jsonPath
    htmlReport = $htmlPath
    summary    = "$verdict -- $($originalGlb.sizeKb)KB -> $($compressedGlb.sizeKb)KB ($compressionRatio%)"
} | ConvertTo-Json -Compress
