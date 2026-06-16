<#
.SYNOPSIS
    Compress a GLB file using glTF-Transform (draco + meshopt).
.DESCRIPTION
    Reads gltfTransformExe from config/tools.json.
    Compresses the input GLB and writes the compressed version.
    Returns size comparison data.
#>
param(
    [string]$InputGlb = "",
    [string]$OutputGlb = ""
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"

$tools = Get-Content $configPath -Raw | ConvertFrom-Json
$gltfTransform = $tools.gltfTransformExe

if (-not $InputGlb) {
    $InputGlb = Join-Path $tools.outputs3dDir "security-demo-original.glb"
}
if (-not $OutputGlb) {
    $OutputGlb = Join-Path $tools.outputs3dDir "security-demo-compressed.glb"
}

$logDir = Join-Path $tools.outputs3dDir "..\logs\3d"
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

if (-not (Test-Path $InputGlb)) {
    Write-Error "Input GLB not found: $InputGlb"
    @{
        success = $false
        error = "Input file not found: $InputGlb"
    } | ConvertTo-Json -Compress
    exit 1
}

$originalSize = (Get-Item $InputGlb).Length
$originalKb = [math]::Round($originalSize / 1024.0, 1)

Write-Host "Input:  $InputGlb ($originalKb KB)"
Write-Host "Output: $OutputGlb"

# Run gltf-transform optimize + draco
# Step 1: draco compression
$tmpFile = Join-Path (Split-Path -Parent $OutputGlb) "temp-draco.glb"

Write-Host "Step 1: Draco compression..."
$proc1 = Start-Process -FilePath $gltfTransform -ArgumentList "draco $InputGlb $tmpFile" `
    -NoNewWindow -Wait -PassThru `
    -RedirectStandardOutput (Join-Path $logDir "draco-stdout.log") `
    -RedirectStandardError (Join-Path $logDir "draco-stderr.log")

if ($proc1.ExitCode -ne 0) {
    $stderr = Get-Content (Join-Path $logDir "draco-stderr.log") -Raw -ErrorAction SilentlyContinue
    Write-Error "Draco failed: $stderr"
    @{
        success = $false
        error = "Draco compression failed (exit code $($proc1.ExitCode))"
        stderr = ($stderr -split "`n" | Select-Object -First 10) -join "`n"
    } | ConvertTo-Json -Compress
    exit 1
}

# Step 2: meshopt
Write-Host "Step 2: Meshopt compression..."
$proc2 = Start-Process -FilePath $gltfTransform -ArgumentList "meshopt $tmpFile $OutputGlb" `
    -NoNewWindow -Wait -PassThru `
    -RedirectStandardOutput (Join-Path $logDir "meshopt-stdout.log") `
    -RedirectStandardError (Join-Path $logDir "meshopt-stderr.log")

Remove-Item $tmpFile -ErrorAction SilentlyContinue

if ($proc2.ExitCode -ne 0) {
    $stderr = Get-Content (Join-Path $logDir "meshopt-stderr.log") -Raw -ErrorAction SilentlyContinue
    Write-Error "Meshopt failed: $stderr"
    @{
        success = $false
        error = "Meshopt compression failed (exit code $($proc2.ExitCode))"
        stderr = ($stderr -split "`n" | Select-Object -First 10) -join "`n"
    } | ConvertTo-Json -Compress
    exit 1
}

if (-not (Test-Path $OutputGlb)) {
    Write-Error "Compressed GLB not created"
    @{
        success = $false
        error = "Compressed file not created"
    } | ConvertTo-Json -Compress
    exit 1
}

$compressedSize = (Get-Item $OutputGlb).Length
$compressedKb = [math]::Round($compressedSize / 1024.0, 1)

if ($originalSize -gt 0) {
    $ratio = [math]::Round(($compressedSize / $originalSize) * 100.0, 1)
} else {
    $ratio = 100.0
}
$targetMet = $ratio -le 80.0

Write-Host "Original:   $originalKb KB"
Write-Host "Compressed: $compressedKb KB"
Write-Host "Ratio:      ${ratio}%"
Write-Host "Target (<=80%): $targetMet"

@{
    success = $true
    inputFile = $InputGlb
    outputFile = $OutputGlb
    originalSizeBytes = $originalSize
    compressedSizeBytes = $compressedSize
    originalSizeKb = $originalKb
    compressedSizeKb = $compressedKb
    compressionRatio = $ratio
    targetMet = $targetMet
} | ConvertTo-Json -Compress
