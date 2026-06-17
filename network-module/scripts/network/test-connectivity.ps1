<# .SYNOPSIS Test connectivity within a group. Real mode: actual HTTP. Simulate: mock. #>
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
param([string]$GroupId="")
$ErrorActionPreference="Continue"
$scriptDir=Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir=Resolve-Path (Join-Path $scriptDir "..\..")
$cfg=Get-Content (Join-Path $platformDir "config\network-demo.json") -Raw|ConvertFrom-Json
$logDir=Join-Path $platformDir "..\02-demo-data\outputs\logs\network"
if(-not (Test-Path $logDir)){New-Item -ItemType Directory -Path $logDir -Force|Out-Null}
$logFile=Join-Path $logDir "connectivity-test.log"
$results=@()
$group=$cfg.groups|Where-Object{$_.id -eq $GroupId}
if(-not $group){$group=$cfg.groups[0]}
$real=$group.mode -eq "real" -or $group.mode -eq "real-http"
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
foreach($dev in $group.devices){
  $r=@{deviceId=$dev.id;deviceName=$dev.name;mode=if($real){"real"}else{"simulate"};success=$false;latencyMs=0;message=""}
  if($real -and $dev.statusUrl){
    try{
      $sw=[System.Diagnostics.Stopwatch]::StartNew()
      $res=Invoke-WebRequest -Uri $dev.statusUrl -TimeoutSec 3 -ErrorAction Stop -UseBasicParsing
      $sw.Stop()
      $r.latencyMs=$sw.ElapsedMilliseconds
      $r.success=$true
      $r.message="HTTP "+$res.StatusCode
    }catch{
      $errMsg=$_.Exception.Message -replace '[^\x00-\x7F]','?'
      if($errMsg.Length -gt 80){$errMsg=$errMsg.Substring(0,80)+"..."}
      $r.message="Connect failed: "+$errMsg
    }
  }else{
    $r.success=$true
    $r.latencyMs=[math]::Round((Get-Random -Min 5 -Max 45),1)
    $r.message="Simulated OK"
  }
  $results+=$r
}
$allOk=($results|Where-Object{-not $_.success}).Count -eq 0
$output=@{success=$allOk;groupName=$group.name;mode=if($real){"real"}else{"simulate"};results=$results;logFile=$logFile;timestamp=$ts}
"$ts Connectivity: group=$($group.name) mode=$($output.mode) allOk=$allOk"|Out-File -FilePath $logFile -Append -Encoding UTF8
foreach($r in $results){"  $($r.deviceId): ok=$($r.success) lat=$($r.latencyMs)ms $($r.message)"|Out-File -FilePath $logFile -Append -Encoding UTF8}
$output|ConvertTo-Json -Compress
