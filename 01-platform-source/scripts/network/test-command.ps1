<# Remote command test #>
param([string]$DeviceId="",[string]$Command="query_status")
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$ld=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$lf=Join-Path $ld "command-test.log"
$resp=@{query_status="status:online cpu:12% mem:45%";start_camera="camera started OK";stop_camera="camera stopped OK";restart_device="device restarting"}
$m=$resp[$Command];if(-not$m){$m="unknown command"}
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"$ts CMD: $Command on $DeviceId -> $m"|Out-File -FilePath $lf -Append -Encoding UTF8
@{success=$true;deviceId=$DeviceId;command=$Command;response=$m;mode="simulate";logFile=$lf;timestamp=$ts}|ConvertTo-Json -Compress
