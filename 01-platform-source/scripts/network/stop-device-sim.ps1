<# Stop device simulators #>
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pidFile=Join-Path $sd "..\..\..\02-demo-data\outputs\network\device-sim-pids.json"
$stopped=0
if(Test-Path $pidFile){
  try{
    $data=Get-Content $pidFile -Raw|ConvertFrom-Json
    foreach($p in $data.pids){try{Stop-Process -Id $p.pid -Force -ErrorAction SilentlyContinue;"Stopped $($p.name) pid=$($p.pid)"|Out-File -FilePath (Join-Path $sd "..\..\..\02-demo-data\outputs\logs\network\device-sim.log") -Append -Encoding UTF8;$stopped++}catch{}}
  }catch{}
  Remove-Item $pidFile -ErrorAction SilentlyContinue
}
# Kill any remaining processes on sim ports
18081,18082,18083|%{
  try{$c=Get-NetTCPConnection -LocalPort $_ -ErrorAction SilentlyContinue;if($c){Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue;$stopped++}}catch{}
}
@{success=$true;stopped=$stopped;timestamp=(Get-Date -Format "yyyy-MM-dd HH:mm:ss")}|ConvertTo-Json -Compress
