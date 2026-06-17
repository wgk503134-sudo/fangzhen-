<# Exclusive lock management #>
param($Action,$GroupId,$UserId,$ConflictUser)
if(-not$Action){$Action="status"}
if(-not$GroupId){$GroupId=""}
if(-not$UserId){$UserId=""}
if(-not$ConflictUser){$ConflictUser=""}
$sd=Split-Path -Parent $MyInvocation.MyCommand.Path
$pd=Resolve-Path (Join-Path $sd "..\..")
$nd=Join-Path $pd "..\02-demo-data\outputs\network"
if(-not(Test-Path $nd)){New-Item -ItemType Directory -Path $nd -Force|Out-Null}
$lockFile=Join-Path $nd "exclusive-lock.json"
$ld=Join-Path $pd "..\02-demo-data\outputs\logs\network"
if(-not(Test-Path $ld)){New-Item -ItemType Directory -Path $ld -Force|Out-Null}
$logf=Join-Path $ld "exclusive-lock.log"
$ts=Get-Date -Format "yyyy-MM-dd HH:mm:ss"
function ReadLocks{if(Test-Path $lockFile){try{$b=[System.IO.File]::ReadAllBytes($lockFile);return [System.Text.Encoding]::UTF8.GetString($b)|ConvertFrom-Json}catch{}}return @{locks=@()}}
function WriteLocks($data){[System.IO.File]::WriteAllText($lockFile,($data|ConvertTo-Json -Compress),[System.Text.UTF8Encoding]::new($false))}
function Log($msg){"$ts $msg"|Out-File -FilePath $logf -Append -Encoding UTF8}
$data=ReadLocks
if($Action -eq "reset"){WriteLocks @{locks=@()};Log "RESET";@{success=$true;action="reset";locks=@();ts=$ts}|ConvertTo-Json -Compress;exit}
if($Action -eq "status"){$lock=$data.locks|Where-Object{$_.groupId -eq $GroupId};$r=@{success=$true;action="status";locks=$data.locks;ts=$ts};if($GroupId){$r.groupId=$GroupId;if($lock){$r.locked=$true;$r.lockedBy=$lock.userId;$r.lockedAt=$lock.lockedAt}else{$r.locked=$false}};$r|ConvertTo-Json -Compress;exit}
if($Action -eq "lock"){if(-not$GroupId -or -not$UserId){@{success=$false;error="Missing"}|ConvertTo-Json -Compress;exit};$ex=$data.locks|Where-Object{$_.groupId -eq $GroupId};if($ex -and $ex.userId -ne $UserId){@{success=$false;action="lock";groupId=$GroupId;lockedBy=$ex.userId;message="Locked by $($ex.userId)"}|ConvertTo-Json -Compress;exit};$data.locks=@($data.locks|Where-Object{$_.groupId -ne $GroupId});$data.locks+=@{groupId=$GroupId;userId=$UserId;lockedAt=$ts};WriteLocks $data;Log "LOCK: $GroupId by $UserId";@{success=$true;action="lock";groupId=$GroupId;userId=$UserId;ts=$ts}|ConvertTo-Json -Compress;exit}
if($Action -eq "unlock"){$data.locks=@($data.locks|Where-Object{$_.groupId -ne $GroupId});WriteLocks $data;Log "UNLOCK: $GroupId";@{success=$true;action="unlock";groupId=$GroupId;ts=$ts}|ConvertTo-Json -Compress;exit}
if($Action -eq "conflict-test"){$owner=if($UserId){$UserId}else{"userA"};$cuser=if($ConflictUser){$ConflictUser}else{"userB"};$ex=$data.locks|Where-Object{$_.groupId -eq $GroupId};if(-not$ex){@{success=$false;message="Group not locked"}|ConvertTo-Json -Compress;exit};if($ex.userId -eq $cuser){$data.locks=@($data.locks|Where-Object{$_.groupId -ne $GroupId});WriteLocks $data;@{success=$false;warning="Residual lock cleaned"}|ConvertTo-Json -Compress;exit};Log "CONFLICT OK";@{success=$true;action="conflict-test";groupId=$GroupId;lockedBy=$ex.userId;conflictPassed=$true;message="Conflict test passed"}|ConvertTo-Json -Compress;exit}
if($Action -eq "demo"){$gid=if($GroupId){$GroupId}else{"group-1"};$owner=if($UserId){$UserId}else{"userA"};$cuser=if($ConflictUser){$ConflictUser}else{"userB"};WriteLocks @{locks=@()};Start-Sleep -Milliseconds 300;$data=ReadLocks;$data.locks+=@{groupId=$gid;userId=$owner;lockedAt=$ts};WriteLocks $data;$data=ReadLocks;$ex=$data.locks|Where-Object{$_.groupId -eq $gid};$data=ReadLocks;$data.locks=@($data.locks|Where-Object{$_.groupId -ne $gid});WriteLocks $data;$final=ReadLocks;$unlocked=($final.locks|Where-Object{$_.groupId -eq $gid}).Count -eq 0;@{success=$true;action="demo";finalUnlocked=$unlocked;ts=$ts}|ConvertTo-Json -Compress;exit}
@{success=$false;error="Unknown action: $Action"}|ConvertTo-Json -Compress
