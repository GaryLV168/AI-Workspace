param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$base = (New-Object -ComObject Scripting.FileSystemObject).GetFolder($PSScriptRoot).ShortPath
$node = "$base\tools\node_modules\node-win-x64\bin\node.exe"
if(!(Test-Path $node) -or !(Test-Path 'pgdata/PG_VERSION')){throw 'Run install.ps1 first.'}
$pg = (& $node "$base\pg-bin.cjs").TrimEnd('\')
$env:Path = "$base\tools\node_modules\node-win-x64\bin;$base\tools\node_modules\.bin;$pg;$env:Path"
$env:NODE_OPTIONS = '--preserve-symlinks --preserve-symlinks-main'
function Test-LocalWeb([string]$url,[string]$pattern) {
  try {
    $res = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 4 -ErrorAction Stop
    $content = $res.Content
    if($content -is [byte[]]){$content = [System.Text.Encoding]::UTF8.GetString($content)}
    return ($content -match $pattern)
  } catch {return $false}
}
function Start-DeskProcess([string]$name,[string[]]$paramsList,[string]$url,[string]$pattern) {
  if(Test-LocalWeb $url $pattern){return}
  $quoted = $paramsList | ForEach-Object { '"'+$_+'"' }
  $p = Start-Process -FilePath $node -ArgumentList $quoted -WorkingDirectory $base -PassThru -WindowStyle Hidden -RedirectStandardOutput "$base\logs\$name.log" -RedirectStandardError "$base\logs\$name.err.log"
  Set-Content -LiteralPath "logs/$name.pid" -Value $p.Id -Encoding ascii
  for($i=0;$i -lt 120;$i++){
    Start-Sleep -Milliseconds 800
    if($p.HasExited){throw "$name exited. Check logs/$name.err.log"}
    if(Test-LocalWeb $url $pattern){return}
  }
  throw "$name timed out"
}
& "$pg\pg_ctl.exe" status -D "$PSScriptRoot\pgdata" *> $null
if($LASTEXITCODE -ne 0){
  & "$pg\pg_ctl.exe" start -w -D "$PSScriptRoot\pgdata" -l "$PSScriptRoot\logs\postgres.log"
  if($LASTEXITCODE -ne 0){throw 'Database failed to start'}
}
Start-DeskProcess 'nocobase' @("$base\runtime.cjs",'start') 'http://127.0.0.1:13081/api/app:getLang' 'data'
Start-DeskProcess 'portal' @("$base\portal.cjs") 'http://127.0.0.1:13080/health' 'workstation-2'
Write-Output 'Ready: http://127.0.0.1:13080/'
if(-not $NoOpen){Start-Process -FilePath 'http://127.0.0.1:13080/'}
