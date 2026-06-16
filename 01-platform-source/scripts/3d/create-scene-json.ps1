<#
.SYNOPSIS
    Generate an example 3D scene JSON from template.
.DESCRIPTION
    Reads scene-template.json (UTF-8), injects timestamp, writes to outputs/3d/.
    Uses a template file to avoid PowerShell .ps1 encoding corruption of Chinese chars.
#>
param(
    [string]$OutputDir = $null
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$templatePath = Join-Path $scriptDir "scene-template.json"

$tools = Get-Content $configPath -Raw | ConvertFrom-Json

if (-not $OutputDir) {
    $OutputDir = $tools.outputs3dDir
}
if (-not (Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

# Read template preserving raw bytes (no PowerShell string encoding)
$rawBytes = [System.IO.File]::ReadAllBytes($templatePath)
$rawText = [System.Text.Encoding]::UTF8.GetString($rawBytes)

# Inject timestamp
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
$json = $rawText.Replace('__TIMESTAMP__', $timestamp)

$outputFile = Join-Path $OutputDir "scene.json"
[System.IO.File]::WriteAllText($outputFile, $json, [System.Text.UTF8Encoding]::new($false))

Write-Host "Scene JSON created: $outputFile"
Write-Host "Devices: 3"
Write-Host "Labels: security-camera, training-bench, cable-tray"

@{
    success = $true
    file = $outputFile
    deviceCount = 3
} | ConvertTo-Json -Compress
