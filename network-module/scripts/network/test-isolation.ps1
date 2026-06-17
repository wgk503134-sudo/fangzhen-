<# Test cross-group isolation #>
param([string]$GroupA="",[string]$GroupB="")
$ErrorActionPreference="Continue"
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$cfg=Get-Content (Join-Path $pd "config\network-demo.json") -Raw|ConvertFrom-Json
$ld=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$lf=Join-Path $ld "isolation-test.log"
$ga=$cfg.groups|Where-Object{$_.id -eq $GroupA};if(-not$ga){$ga=$cfg.groups[0]}
$gb=$cfg.groups|Where-Object{$_.id -eq $GroupB};if(-not$gb){$gb=$cfg.groups[1]}
$iso=$true;$msg="Simulated isolation: "+$ga.name+" <-> "+$gb.name
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"$ts Isolation test: $($ga.name) <-> $($gb.name) isolated=$iso $msg"|Out-File -FilePath $lf -Append -Encoding UTF8
@{success=$iso;groupA=$ga.name;groupB=$gb.name;isolated=$iso;mode="simulate";message=$msg;logFile=$lf;timestamp=$ts}|ConvertTo-Json -Compress
