<#
.SYNOPSIS Check CAD output files status.
#>
param()
$ErrorActionPreference = "Continue"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$tools = Get-Content $configPath -Raw | ConvertFrom-Json
function Get-FI { param([string]$P) if (Test-Path $P) { $s=Get-Item $P; return @{exists=$true;sizeBytes=$s.Length;sizeKb=[math]::Round($s.Length/1024.0,1);mtime=$s.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss")} } return @{exists=$false;sizeBytes=0;sizeKb=0;mtime=""} }
$cadDir = $tools.outputsCadDir
$result = @{
    success = $true
    cadJson = Get-FI (Join-Path $cadDir "cad-demo.json")
    dxf     = Get-FI (Join-Path $cadDir "..\dxf\cad-demo.dxf")
    pdf     = Get-FI (Join-Path $cadDir "..\pdf\cad-demo.pdf")
    logs    = @()
}
$logDir = Join-Path $cadDir "..\logs\cad"
if (Test-Path $logDir) {
    $result.logs = Get-ChildItem $logDir -File | Sort-Object LastWriteTime -Descending | ForEach-Object {
        @{ name = $_.Name; sizeKb = [math]::Round($_.Length/1024.0,1); modified = $_.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss") }
    }
}
$result | ConvertTo-Json -Depth 4 -Compress
