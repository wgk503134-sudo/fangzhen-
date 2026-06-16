<#
.SYNOPSIS
    Save CAD drawing data to JSON file.
#>
param(
    [string]$InputFile = "",
    [string]$OutputFile = ""
)
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$tools = Get-Content $configPath -Raw | ConvertFrom-Json
if (-not $OutputFile) { $OutputFile = Join-Path $tools.outputsCadDir "cad-demo.json" }
$outputDir = Split-Path -Parent $OutputFile
if (-not (Test-Path $outputDir)) { New-Item -ItemType Directory -Path $outputDir -Force | Out-Null }
$jsonContent = ""
if ($InputFile -and (Test-Path $InputFile)) {
    $bytes = [System.IO.File]::ReadAllBytes($InputFile)
    $jsonContent = [System.Text.Encoding]::UTF8.GetString($bytes)
} else {
    $jsonContent = $input | Out-String
}
try { $null = $jsonContent | ConvertFrom-Json } catch {
    Write-Error "Invalid JSON input"
    @{ success = $false; error = "Invalid JSON: $_" } | ConvertTo-Json -Compress
    exit 1
}
[System.IO.File]::WriteAllText($OutputFile, $jsonContent, [System.Text.UTF8Encoding]::new($false))
$size = (Get-Item $OutputFile).Length
Write-Host "CAD JSON saved: $OutputFile ($([math]::Round($size/1024.0,1)) KB)"
@{ success = $true; file = $OutputFile; sizeBytes = $size; sizeKb = [math]::Round($size/1024.0,1) } | ConvertTo-Json -Compress
