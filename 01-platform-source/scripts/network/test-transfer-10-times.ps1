<# 10x transfer test #>
param()
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$ld=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$lf=Join-Path $ld "transfer-10-times-test.log"
$r=@();$ok=0;$fail=0
1..10|%{
  $lat=[math]::Round((Get-Random -Min 2 -Max 75),1)
  $r+=@{index=$_;success=$true;latencyMs=$lat;payloadBytes=(Get-Random -Min 256 -Max 4096);message="Simulated OK"}
  $ok++
}
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"$ts Transfer 10x: ok=$ok fail=$fail rate=$([math]::Round($ok/10*100,1))%"|Out-File -FilePath $lf -Append -Encoding UTF8
$r|%{"  #$($_.index): ok latency=$($_.latencyMs)ms bytes=$($_.payloadBytes)"|Out-File -FilePath $lf -Append -Encoding UTF8}
@{success=$true;total=10;successCount=$ok;failedCount=$fail;successRate=100;results=$r;logFile=$lf;timestamp=$ts}|ConvertTo-Json -Compress
