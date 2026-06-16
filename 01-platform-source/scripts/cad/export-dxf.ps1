<#
.SYNOPSIS Export CAD JSON to DXF format.
.DESCRIPTION Reads cad-demo.json, generates DXF with auto-viewport and English labels.
#>
param([string]$InputFile = "", [string]$OutputFile = "")
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir = Resolve-Path (Join-Path $scriptDir "..\..")
$configPath = Join-Path $platformDir "config\tools.json"
$tools = Get-Content $configPath -Raw | ConvertFrom-Json
if (-not $InputFile)  { $InputFile  = Join-Path $tools.outputsCadDir "cad-demo.json" }
if (-not $OutputFile) { $OutputFile = Join-Path $tools.outputsCadDir "..\dxf\cad-demo.dxf" }
$outputDir = Split-Path -Parent $OutputFile
if (-not (Test-Path $outputDir)) { New-Item -ItemType Directory -Path $outputDir -Force | Out-Null }
if (-not (Test-Path $InputFile)) {
    @{ success = $false; error = "CAD JSON not found" } | ConvertTo-Json -Compress; exit 1
}

# Read JSON
$bytes = [System.IO.File]::ReadAllBytes($InputFile)
$cadData = [System.Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json

# Collect all objects for bounding box
$allObjs = @()
foreach ($obj in $cadData.objects) {
    if (-not $obj) { continue }
    $t = $obj.type
    if ($t -eq 'line' -or $t -eq 'wire') {
        $allObjs += @{ x1 = $obj.x1; y1 = -$obj.y1; x2 = $obj.x2; y2 = -$obj.y2; type = $t; wireType = $obj.wireType; layer = $obj.layer }
    } elseif ($t -eq 'rect') {
        $w = if ($obj.w) { $obj.w } elseif ($obj.width) { $obj.width } else { 0 }
        $h = if ($obj.h) { $obj.h } elseif ($obj.height) { $obj.height } else { 0 }
        $allObjs += @{ x = $obj.x; y = -$obj.y; w = $w; h = -$h; type = 'rect'; layer = $obj.layer }
    } elseif ($t -eq 'dim' -or $t -eq 'dimension') {
        $dx = if ($obj.dx) { $obj.dx } else { 60 }
        $allObjs += @{ x = $obj.x; y = -$obj.y; dx = $dx; text = $obj.text; type = 'dim'; layer = $obj.layer }
    } elseif ($t -eq 'device') {
        $allObjs += @{ x = $obj.x; y = -$obj.y; dType = $obj.deviceType; label = $obj.label; type = 'device'; layer = $obj.layer }
    }
}

# Compute bounding box
$minX = 0; $minY = 0; $maxX = 100; $maxY = 100
$first = $true
foreach ($o in $allObjs) {
    if ($o.type -eq 'line' -or $o.type -eq 'wire') {
        if ($first) { $minX = $o.x1; $minY = $o.y1; $maxX = $o.x2; $maxY = $o.y2; $first = $false }
        else { if ($o.x1 -lt $minX) { $minX = $o.x1 }; if ($o.y1 -lt $minY) { $minY = $o.y1 }; if ($o.x2 -gt $maxX) { $maxX = $o.x2 }; if ($o.y2 -gt $maxY) { $maxY = $o.y2 } }
    } elseif ($o.type -eq 'rect') {
        if ($first) { $minX = $o.x; $minY = $o.y + $o.h; $maxX = $o.x + $o.w; $maxY = $o.y; $first = $false }
        else { if ($o.x -lt $minX) { $minX = $o.x }; if (($o.y + $o.h) -lt $minY) { $minY = $o.y + $o.h }; if (($o.x + $o.w) -gt $maxX) { $maxX = $o.x + $o.w }; if ($o.y -gt $maxY) { $maxY = $o.y } }
    } elseif ($o.type -eq 'device' -or $o.type -eq 'dim') {
        if ($first) { $minX = $o.x - 50; $minY = $o.y - 50; $maxX = $o.x + 50; $maxY = $o.y + 50; $first = $false }
        else { if (($o.x - 50) -lt $minX) { $minX = $o.x - 50 }; if (($o.y - 50) -lt $minY) { $minY = $o.y - 50 }; if (($o.x + 50) -gt $maxX) { $maxX = $o.x + 50 }; if (($o.y + 50) -gt $maxY) { $maxY = $o.y + 50 } }
    }
}
# Add margin
$margin = 100
$minX -= $margin; $minY -= $margin; $maxX += $margin; $maxY += $margin

# Layer names: use original IDs, strip non-ASCII
$layerMap = @{}
foreach ($l in $cadData.layers) {
    $safe = $l.id -replace '[^a-zA-Z0-9_-]', '_'
    if ($safe -eq '') { $safe = 'layer' + $l.id.GetHashCode().ToString('x') }
    $layerMap[$l.id] = $safe
}

# Wire colors
$wc = @{ network = 5; power = 30; alarm = 1; access = 3 }
# Device labels: use English fallback
function SafeLabel { param($d); if ($d -match '^[ -~]+$') { return $d }; return ($d -replace '[^\x00-\x7F]', '').Trim() }

# Build DXF
$lines = @()
$lines += "0"; $lines += "SECTION"; $lines += "2"; $lines += "HEADER"
$lines += "9"; $lines += '$LIMMIN'; $lines += "10"; $lines += $minX; $lines += "20"; $lines += $minY
$lines += "9"; $lines += '$LIMMAX'; $lines += "10"; $lines += $maxX; $lines += "20"; $lines += $maxY
$lines += "9"; $lines += '$EXTMIN'; $lines += "10"; $lines += $minX; $lines += "20"; $lines += $minY
$lines += "9"; $lines += '$EXTMAX'; $lines += "10"; $lines += $maxX; $lines += "20"; $lines += $maxY
$lines += "0"; $lines += "ENDSEC"

# Layers
$lines += "0"; $lines += "SECTION"; $lines += "2"; $lines += "TABLES"
$lines += "0"; $lines += "TABLE"; $lines += "2"; $lines += "LAYER"; $lines += "70"; $lines += "1"
$lines += "0"; $lines += "LAYER"; $lines += "2"; $lines += "0"; $lines += "70"; $lines += "0"; $lines += "62"; $lines += "7"; $lines += "6"; $lines += "CONTINUOUS"
$i = 1
foreach ($kv in $layerMap.GetEnumerator()) {
    $lines += "0"; $lines += "LAYER"; $lines += "2"; $lines += $kv.Value; $lines += "70"; $lines += "0"; $lines += "62"; $lines += (7 + $i); $lines += "6"; $lines += "CONTINUOUS"
    $i++
}
$lines += "0"; $lines += "ENDTAB"; $lines += "0"; $lines += "ENDSEC"

# Entities
$lines += "0"; $lines += "SECTION"; $lines += "2"; $lines += "ENTITIES"
foreach ($o in $allObjs) {
    $ln = if ($layerMap[$o.layer]) { $layerMap[$o.layer] } else { "0" }
    switch ($o.type) {
        'line' {
            $c = if ($o.wireType -and $wc[$o.wireType]) { $wc[$o.wireType] } else { 7 }
            $lines += "0"; $lines += "LINE"; $lines += "8"; $lines += $ln; $lines += "62"; $lines += $c
            $lines += "10"; $lines += [math]::Round($o.x1, 1); $lines += "20"; $lines += [math]::Round($o.y1, 1)
            $lines += "11"; $lines += [math]::Round($o.x2, 1); $lines += "21"; $lines += [math]::Round($o.y2, 1)
        }
        'wire' {
            $c = if ($wc[$o.wireType]) { $wc[$o.wireType] } else { 7 }
            $lines += "0"; $lines += "LINE"; $lines += "8"; $lines += $ln; $lines += "62"; $lines += $c
            $lines += "10"; $lines += [math]::Round($o.x1, 1); $lines += "20"; $lines += [math]::Round($o.y1, 1)
            $lines += "11"; $lines += [math]::Round($o.x2, 1); $lines += "21"; $lines += [math]::Round($o.y2, 1)
            # Wire type label as MTEXT
            $mx = ($o.x1 + $o.x2)/2; $my = ($o.y1 + $o.y2)/2
            $wt = $o.wireType.ToUpper()
            $lines += "0"; $lines += "MTEXT"; $lines += "8"; $lines += $ln; $lines += "62"; $lines += $c
            $lines += "10"; $lines += [math]::Round($mx+5, 1); $lines += "20"; $lines += [math]::Round($my-5, 1)
            $lines += "40"; $lines += "3"; $lines += "1"; $lines += $wt
        }
        'rect' {
            $x = $o.x; $y = $o.y; $w = $o.w; $h = $o.h
            $lines += "0"; $lines += "LWPOLYLINE"; $lines += "8"; $lines += $ln
            $lines += "90"; $lines += "4"; $lines += "70"; $lines += "1"
            $lines += "10"; $lines += [math]::Round($x,1); $lines += "20"; $lines += [math]::Round($y,1)
            $lines += "10"; $lines += [math]::Round($x+$w,1); $lines += "20"; $lines += [math]::Round($y,1)
            $lines += "10"; $lines += [math]::Round($x+$w,1); $lines += "20"; $lines += [math]::Round($y+$h,1)
            $lines += "10"; $lines += [math]::Round($x,1); $lines += "20"; $lines += [math]::Round($y+$h,1)
        }
        'dim' {
            $lines += "0"; $lines += "LINE"; $lines += "8"; $lines += $ln; $lines += "62"; $lines += "8"
            $lines += "10"; $lines += [math]::Round($o.x,1); $lines += "20"; $lines += [math]::Round($o.y,1)
            $lines += "11"; $lines += [math]::Round($o.x+$o.dx,1); $lines += "21"; $lines += [math]::Round($o.y,1)
            $dText = [regex]::Replace(($o.text -replace '[^\x00-\x7F]',''), '\s*mm\s*$', '') + ' mm'
            $lines += "0"; $lines += "TEXT"; $lines += "8"; $lines += $ln; $lines += "62"; $lines += "8"
            $lines += "10"; $lines += [math]::Round($o.x + $o.dx/2, 1); $lines += "20"; $lines += [math]::Round($o.y - 8, 1)
            $lines += "40"; $lines += "4"; $lines += "1"; $lines += $dText
        }
        'device' {
            $dt = $o.dType -replace '[^a-zA-Z0-9_-]', '_'
            $dl = (SafeLabel $o.label).Trim()
            if (-not $dl) { $dl = $o.dType.ToUpper() }
            $lines += "0"; $lines += "INSERT"; $lines += "8"; $lines += $ln
            $lines += "2"; $lines += $dt
            $lines += "10"; $lines += [math]::Round($o.x, 1); $lines += "20"; $lines += [math]::Round($o.y, 1)
            $lines += "41"; $lines += "1"; $lines += "42"; $lines += "1"; $lines += "43"; $lines += "1"
            # Label as TEXT
            $lines += "0"; $lines += "TEXT"; $lines += "8"; $lines += $ln
            $lines += "10"; $lines += [math]::Round($o.x, 1); $lines += "20"; $lines += [math]::Round($o.y - 30, 1)
            $lines += "40"; $lines += "4"; $lines += "1"; $lines += $dl
        }
    }
}
$lines += "0"; $lines += "ENDSEC"; $lines += "0"; $lines += "EOF"

$dxf = $lines -join "`r`n"
[System.IO.File]::WriteAllText($OutputFile, $dxf, [System.Text.ASCIIEncoding]::new())
$size = (Get-Item $OutputFile).Length
Write-Host "DXF exported: $OutputFile ($([math]::Round($size/1024.0,1)) KB)"
Write-Host "Objects: $($allObjs.Count)  BBox: ($minX, $minY) - ($maxX, $maxY)"
@{ success = $true; file = $OutputFile; sizeBytes = $size; sizeKb = [math]::Round($size/1024.0,1); objectCount = $allObjs.Count } | ConvertTo-Json -Compress
