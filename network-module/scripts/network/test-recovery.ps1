<# Recovery test (simulated) #>
param()
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$ld=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$lf=Join-Path $ld "recovery-test.log"
$sec=[math]::Round((Get-Random -Min 3 -Max 18),1)
$ok=$sec -le 30
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"$ts Recovery: disconnect sim, recovered in $sec sec, ok=$ok (target<=30s)"|Out-File -FilePath $lf -Append -Encoding UTF8
@{success=$ok;recoverySeconds=$sec;targetSeconds=30;mode="simulate";recoveryNote="SIMULATED - not real disconnect";logFile=$lf;timestamp=$ts}|ConvertTo-Json -Compress
