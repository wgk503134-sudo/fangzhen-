<# Check 9 device sim ports (fast) #>
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$OutputEncoding=[Text.Encoding]::UTF8
$ports=@{18081="g1-cam";18082="g1-sen";18083="g1-ctrl";19081="g2-cam";19082="g2-sen";19083="g2-ctrl";20081="g3-cam";20082="g3-sen";20083="g3-ctrl"}
$r=@();$ok=0
foreach($kv in $ports.GetEnumerator()){
  $x=@{port=$kv.Key;name=$kv.Value;online=$false;code=0}
  try{$res=Invoke-WebRequest -Uri "http://127.0.0.1:$($kv.Key)/status" -TimeoutSec 1 -UseBasicParsing
    $x.online=($res.StatusCode -eq 200);$x.code=$res.StatusCode;if($x.online){$ok++}}catch{$x.error="timeout"}
  $r+=$x
}
@{success=($ok -ge 9);online=$ok;total=9;results=$r;ts=(Get-Date -Format "yyyy-MM-dd HH:mm:ss")}|ConvertTo-Json -Compress
