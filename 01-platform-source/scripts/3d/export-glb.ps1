<#
.SYNOPSIS
    Export GLB from Blender using the scene Python script.
.DESCRIPTION
    Reads blenderExe from config/tools.json.
    Calls Blender in background mode (no GUI).
    Reads optional scene JSON for device placement.
#>
param(
    [string]$SceneJson = "",
    [string]$OutputGlb = ""
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"

$tools = Get-Content $configPath -Raw | ConvertFrom-Json
$blenderExe = $tools.blenderExe
$pythonScript = Join-Path $scriptDir "blender-create-scene.py"

if (-not $OutputGlb) {
    $OutputGlb = Join-Path $tools.outputs3dDir "security-demo-original.glb"
}
if (-not $SceneJson) {
    $sceneFile = Join-Path $tools.outputs3dDir "scene.json"
    if (Test-Path $sceneFile) {
        $SceneJson = $sceneFile
    }
}

$outputDir = Split-Path -Parent $OutputGlb
if (-not (Test-Path $outputDir)) {
    New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
}

$logDir = Join-Path $tools.outputs3dDir "..\logs\3d"
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

Write-Host "Blender: $blenderExe"
Write-Host "Python:  $pythonScript"
Write-Host "Scene:   $SceneJson"
Write-Host "Output:  $OutputGlb"

# Build Blender arguments
$blenderArgs = @(
    "--background",
    "--python", $pythonScript,
    "--"
)

if ($SceneJson -and (Test-Path $SceneJson)) {
    $blenderArgs += "--scene", $SceneJson
}
$blenderArgs += "--output", $OutputGlb

Write-Host "Running: $blenderExe $($blenderArgs -join ' ')"

$proc = Start-Process -FilePath $blenderExe -ArgumentList $blenderArgs `
    -NoNewWindow -Wait -PassThru `
    -RedirectStandardOutput (Join-Path $logDir "blender-stdout.log") `
    -RedirectStandardError (Join-Path $logDir "blender-stderr.log")

$stdout = Get-Content (Join-Path $logDir "blender-stdout.log") -Raw -ErrorAction SilentlyContinue
$stderr = Get-Content (Join-Path $logDir "blender-stderr.log") -Raw -ErrorAction SilentlyContinue

if ($proc.ExitCode -ne 0 -or -not (Test-Path $OutputGlb)) {
    $errorMsg = if ($stderr) { $stderr } else { "Blender exited with code $($proc.ExitCode)" }
    Write-Error "GLB export failed: $errorMsg"
    @{
        success = $false
        error = "Blender export failed (exit code $($proc.ExitCode))"
        stderr = ($stderr -split "`n" | Select-Object -First 20) -join "`n"
    } | ConvertTo-Json -Compress
    exit 1
}

$fileSize = (Get-Item $OutputGlb).Length
$sizeKb = [math]::Round($fileSize / 1024.0, 1)

Write-Host "GLB exported: $OutputGlb ($sizeKb KB)"

@{
    success = $true
    file = $OutputGlb
    sizeBytes = $fileSize
    sizeKb = $sizeKb
} | ConvertTo-Json -Compress
