<# Start 9 device sim ports. Non-blocking: checks existing, starts detached, returns immediately. #>
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$OutputEncoding=[Text.Encoding]::UTF8
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$sj=Join-Path $sd "device-sim\server.js"
$pd=Join-Path $sd "..\..\..\02-demo-data\outputs\network"
if(-not(Test-Path $pd)){New-Item -ItemType Directory -Path $pd -Force|Out-Null}
$pf=Join-Path $pd "device-sim-pids.json"
$ld=Join-Path $sd "..\..\..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$lf=Join-Path $ld "device-sim.log"
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
$ports=@(18081,18082,18083,19081,19082,19083,20081,20082,20083)
$up=@();$conflict=@();$need=0
foreach($p in $ports){
  $list=0
  try{$c=Get-NetTCPConnection -LocalPort $p -ErrorAction SilentlyContinue;if($c){$list=1}}catch{}
  if($list){
    try{$r=Invoke-WebRequest -Uri "http://127.0.0.1:$p/status" -TimeoutSec 2 -UseBasicParsing
      if($r.StatusCode -eq 200){$up+=$p}else{$conflict+=@{port=$p;pid=$c.OwningProcess}}}
    catch{$conflict+=@{port=$p;pid=$c.OwningProcess}}
  }else{$need=1}
}
if($up.Count -eq $ports.Count){
  "$ts already_running: $($up.Count)/$($ports.Count)"|Out-File -FilePath $lf -Append -Encoding UTF8
  @{success=$true;status="already_running";portsOnline=$up.Count;totalPorts=$ports.Count;ts=$ts}|ConvertTo-Json -Compress;exit 0
}
if($conflict.Count -gt 0 -and $need -eq 0){
  @{success=$false;status="port_conflict";conflicts=$conflict;ts=$ts}|ConvertTo-Json -Compress;exit 0
}
if(Test-Path $pf){try{$d=Get-Content $pf -Raw|ConvertFrom-Json;foreach($p in $d.pids){Stop-Process -Id $p.pid -Force -ErrorAction SilentlyContinue}}catch{};Remove-Item $pf -ErrorAction SilentlyContinue;Start-Sleep -Seconds 1}
foreach($p in $ports){try{$c=Get-NetTCPConnection -LocalPort $p -ErrorAction SilentlyContinue;if($c){Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue}}catch{}}
Start-Sleep -Seconds 1
$proc=Start-Process -FilePath "cmd" -ArgumentList "/c start /b node `"$sj`"" -WindowStyle Hidden -PassThru
"$ts Starting sim server node PID=$($proc.Id)"|Out-File -FilePath $lf -Append -Encoding UTF8
$ok=0;for($i=0;$i -lt 10;$i++){Start-Sleep -Milliseconds 500;$ok=0
  foreach($p in $ports){try{$r=Invoke-WebRequest -Uri "http://127.0.0.1:$p/status" -TimeoutSec 1 -UseBasicParsing;if($r.StatusCode -eq 200){$ok++}}catch{}}
  if($ok -ge 9){break}
}
$allOk=($ok -ge 9)
"$ts started: $ok/$($ports.Count) online status=$(if($allOk){'started'}else{'partial'})"|Out-File -FilePath $lf -Append -Encoding UTF8
@{success=$allOk;status=if($allOk){"started"}else{"partial"};portsOnline=$ok;totalPorts=$ports.Count;ts=$ts}|ConvertTo-Json -Compress
