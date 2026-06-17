﻿<# .SYNOPSIS Check WireGuard status via wg.exe with full peer parsing. #>
param()
$ErrorActionPreference="Continue"
$scriptDir=Split-Path -Parent $MyInvocation.MyCommand.Path
$platformDir=Resolve-Path (Join-Path $scriptDir "..\..")
$configPath=Join-Path $platformDir "config\tools.json"
$tools=Get-Content $configPath -Raw|ConvertFrom-Json
$wgExe=$tools.wgExe
$wireguardExe=$tools.wireguardExe
$result=@{success=$true;wgExists=$false;wgVersion="";wgInterfaces=@();peers=@();rawOutput="";warning="";guiInstalled=$false;error=""}
if($wireguardExe -and (Test-Path $wireguardExe)){$result.guiInstalled=$true}
if($wgExe -and (Test-Path $wgExe)){
  $result.wgExists=$true
  try{
    $tmp=[System.IO.Path]::GetTempFileName()
    $p=Start-Process -FilePath $wgExe -ArgumentList "--version" -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tmp
    $ver=Get-Content $tmp -Raw -ErrorAction SilentlyContinue
    Remove-Item $tmp -ErrorAction SilentlyContinue
    if($ver){$result.wgVersion=($ver -split "`n")[0].Trim()}
    $tmp2=[System.IO.Path]::GetTempFileName()
    $tmp2err=[System.IO.Path]::GetTempFileName()
    $p2=Start-Process -FilePath $wgExe -ArgumentList "show" -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tmp2 -RedirectStandardError $tmp2err
    $showOut=Get-Content $tmp2 -Raw -ErrorAction SilentlyContinue
    $showErr=Get-Content $tmp2err -Raw -ErrorAction SilentlyContinue
    Remove-Item $tmp2,$tmp2err -ErrorAction SilentlyContinue
    # Combine stdout+stderr; stderr "Permission denied" means wg.exe ran but needs admin
    $show="$showOut`n$showErr"
    $result.rawOutput=$show
    if($showErr -match 'Permission denied'){$result.warning="wg.exe requires Administrator privileges to read WireGuard interfaces"}

    # Parse interfaces
    if($show -and $show.Trim().Length -gt 0){
      $interfaces=[regex]::Matches($show,'interface:\s*(\S+)')|ForEach-Object{$_.Groups[1].Value}
      $result.wgInterfaces=@($interfaces)
    }
    if($result.wgInterfaces.Count -eq 0){$result.warning="WireGuard CLI available, no active tunnels or insufficient permissions"}

    # Parse peers (only if we have output)
    $peers=@(); $currentIface=""; $currentPeer=$null
    if($show -and $show.Trim().Length -gt 0){
      foreach($line in ($show -split "`r`n")){
        $t=$line.Trim()
        if($t -match '^interface:\s*(\S+)'){$currentIface=$matches[1]; continue}
        if($t -match '^\s*peer:\s*(\S+)'){
          if($currentPeer){$peers+=$currentPeer}
          $currentPeer=@{interface=$currentIface;publicKey=$matches[1];endpoint="";latestHandshake="";transferRx="";transferTx="";allowedIps=""}
          continue
        }
        if($currentPeer){
          if($t -match '^\s*endpoint:\s*(\S+)'){$currentPeer.endpoint=$matches[1]}
          if($t -match '^\s*latest handshake:\s*(.+)'){$currentPeer.latestHandshake=$matches[1].Trim()}
          if($t -match '^\s*transfer:\s*([\d.]+\s*\S+)\s*received,\s*([\d.]+\s*\S+)\s*sent'){
            $currentPeer.transferRx=$matches[1]; $currentPeer.transferTx=$matches[2]
          }
          if($t -match '^\s*allowed ips:\s*(.+)'){$currentPeer.allowedIps=$matches[1]}
        }
      }
      if($currentPeer){$peers+=$currentPeer}
    }
    $result.peers=@($peers)

    if($result.wgInterfaces.Count -eq 0){$result.warning="WireGuard CLI available, no active tunnels"}
  }catch{$result.error="wg execution failed: $_"}
}else{$result.wgExists=$false;$result.warning="wg.exe (wireguard-tools) not found"}
$result|ConvertTo-Json -Compress
