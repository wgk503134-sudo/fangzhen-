<#
.SYNOPSIS Attempt to export DXF to PDF using QCAD command line.
.DESCRIPTION Reads qcadExe from config/tools.json. Returns real error if PDF not created.
#>
param([string]$DxfFile = "", [string]$PdfFile = "")
$ErrorActionPreference = "Continue"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$tools = Get-Content $configPath -Raw | ConvertFrom-Json
$qcadExe = $tools.qcadExe
if (-not $DxfFile)  { $DxfFile  = Join-Path $tools.outputsCadDir "..\dxf\cad-demo.dxf" }
if (-not $PdfFile)  { $PdfFile  = Join-Path $tools.outputsCadDir "..\pdf\cad-demo.pdf" }
$pdfDir = Split-Path -Parent $PdfFile
if (-not (Test-Path $pdfDir)) { New-Item -ItemType Directory -Path $pdfDir -Force | Out-Null }
$logDir = Join-Path $tools.outputsCadDir "..\logs\cad"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
if (-not $qcadExe -or -not (Test-Path $qcadExe)) {
    @{ success = $false; error = "QCAD executable not found at configured path"; pdfExists = $false } | ConvertTo-Json -Compress
    exit 0
}
if (-not (Test-Path $DxfFile)) {
    @{ success = $false; error = "DXF file not found"; pdfExists = $false } | ConvertTo-Json -Compress
    exit 0
}
Write-Host "QCAD: $qcadExe"
Write-Host "DXF:  $DxfFile"
Write-Host "PDF:  $PdfFile"
$tmpOut = [System.IO.Path]::GetTempFileName()
$tmpErr = [System.IO.Path]::GetTempFileName()
try {
    $proc = Start-Process -FilePath $qcadExe -ArgumentList "-no-gui", "-allow-multiple-instances", "-quit" `
        -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tmpOut -RedirectStandardError $tmpErr
    $stdout = [System.IO.File]::ReadAllText($tmpOut, [System.Text.Encoding]::UTF8)
    $stderr = [System.IO.File]::ReadAllText($tmpErr, [System.Text.Encoding]::UTF8)
    Remove-Item $tmpOut, $tmpErr -ErrorAction SilentlyContinue
    $logFile = Join-Path $logDir "qcad-pdf-export.log"
    "STDOUT:`n$stdout`n`nSTDERR:`n$stderr" | Out-File -FilePath $logFile -Encoding UTF8
    $pdfExists = Test-Path $PdfFile
    if ($pdfExists) {
        $size = (Get-Item $PdfFile).Length
        @{ success = $true; file = $PdfFile; sizeBytes = $size; sizeKb = [math]::Round($size/1024.0,1); pdfExists = $true } | ConvertTo-Json -Compress
    } else {
        Write-Host "PDF was NOT created - QCAD trial may not support headless PDF export"
        @{ success = $false; error = "QCAD did not produce PDF (headless export may require Pro license)"; pdfExists = $false; logFile = $logFile } | ConvertTo-Json -Compress
    }
} catch {
    @{ success = $false; error = "QCAD execution failed: $_"; pdfExists = $false } | ConvertTo-Json -Compress
}
