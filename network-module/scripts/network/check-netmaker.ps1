<# Check Netmaker API status #>
[Console]::OutputEncoding=[Text.Encoding]::UTF8;$OutputEncoding=[Text.Encoding]::UTF8
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$cfg=Get-Content (Join-Path $pd "config\network-demo.json") -Raw|ConvertFrom-Json
$nm=$cfg.netmaker
$outDir=Join-Path $pd "..\02-demo-data\outputs\network"
$logDir=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $logDir)){New-Item -ItemType Directory -Path $logDir -Force|Out-Null}
$logFile=Join-Path $logDir "netmaker-check.log"
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
if(-not $nm -or -not $nm.enabled){
  $result=@{status="disabled";message="Netmaker API not enabled";enabled=$false;timestamp=$ts}
  "$ts Netmaker: disabled"|Out-File -FilePath $logFile -Append -Encoding UTF8
  $result|ConvertTo-Json -Compress;exit
}
$missing=@()
if(-not $nm.baseUrl){$missing+="baseUrl"}
if(-not $nm.apiToken){$missing+="apiToken"}
if(-not $nm.networkId){$missing+="networkId"}
if($missing.Count -gt 0){
  $result=@{status="misconfigured";message="Missing: "+($missing -join ", ");enabled=$true;timestamp=$ts}
  "$ts Netmaker: misconfigured - $($missing -join ', ')"|Out-File -FilePath $logFile -Append -Encoding UTF8
  $result|ConvertTo-Json -Compress;exit
}
try{
  $headers=@{Authorization="Bearer $($nm.apiToken)";Accept="application/json"}
  $url="$($nm.baseUrl.TrimEnd('/'))/api/networks/$($nm.networkId)"
  $res=Invoke-RestMethod -Uri $url -Headers $headers -TimeoutSec 10 -ErrorAction Stop
  $result=@{status="connected";enabled=$true;networkFound=$true;timestamp=$ts}
  "$ts Netmaker: connected, network found"|Out-File -FilePath $logFile -Append -Encoding UTF8
}catch{
  $err=$_.Exception.Message -replace '[^\x00-\x7F]','?'
  $result=@{status="failed";enabled=$true;error=$err;timestamp=$ts}
  "$ts Netmaker: FAILED - $err"|Out-File -FilePath $logFile -Append -Encoding UTF8
}
$statusFile=Join-Path $outDir "netmaker-status.json"
$result|ConvertTo-Json|Out-File -FilePath $statusFile -Encoding UTF8
$result|ConvertTo-Json -Compress
