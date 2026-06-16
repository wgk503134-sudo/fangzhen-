<#
.SYNOPSIS
    Inspect a GLB file using glTF-Transform.
.DESCRIPTION
    Reads gltfTransformExe from config/tools.json.
    Runs `gltf-transform inspect <file>` and returns the output.
#>
param(
    [string]$GlbFile = ""
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"

$tools = Get-Content $configPath -Raw | ConvertFrom-Json
$gltfTransform = $tools.gltfTransformExe

if (-not $GlbFile) {
    $GlbFile = Join-Path $tools.outputs3dDir "security-demo-compressed.glb"
}

if (-not (Test-Path $GlbFile)) {
    Write-Error "GLB file not found: $GlbFile"
    @{
        success = $false
        error = "File not found: $GlbFile"
    } | ConvertTo-Json -Compress
    exit 1
}

$logDir = Join-Path $tools.outputs3dDir "..\logs\3d"
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

$fileSize = (Get-Item $GlbFile).Length
$sizeKb = [math]::Round($fileSize / 1024.0, 1)
Write-Host "Inspecting: $GlbFile ($sizeKb KB)"

$tmpOut = [System.IO.Path]::GetTempFileName()
$tmpErr = [System.IO.Path]::GetTempFileName()

$proc = Start-Process -FilePath $gltfTransform -ArgumentList "inspect $GlbFile" `
    -NoNewWindow -Wait -PassThru `
    -RedirectStandardOutput $tmpOut `
    -RedirectStandardError $tmpErr

$stdout = Get-Content $tmpOut -Raw -ErrorAction SilentlyContinue
$stderr = Get-Content $tmpErr -Raw -ErrorAction SilentlyContinue
Remove-Item $tmpOut, $tmpErr -ErrorAction SilentlyContinue

if ($proc.ExitCode -ne 0) {
    Write-Error "Inspect failed: $stderr"
    @{
        success = $false
        error = "Inspect failed (exit code $($proc.ExitCode))"
        stderr = ($stderr -split "`n" | Select-Object -First 10) -join "`n"
    } | ConvertTo-Json -Compress
    exit 1
}

# Store full output in log
$logFile = Join-Path $logDir "inspect-output.log"
$stdout | Out-File -FilePath $logFile -Encoding UTF8

Write-Host "Inspect output saved to: $logFile"

@{
    success = $true
    file = $GlbFile
    sizeBytes = $fileSize
    sizeKb = $sizeKb
    summary = ($stdout -split "`n" | Select-Object -First 15) -join "`n"
    fullLog = $logFile
} | ConvertTo-Json -Compress
