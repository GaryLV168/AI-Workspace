param([switch]$NoOpen)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$base=(New-Object -ComObject Scripting.FileSystemObject).GetFolder($PSScriptRoot).ShortPath
function Assert-Exit([string]$step) {
  if ($LASTEXITCODE -ne 0) { throw "$step failed (exit $LASTEXITCODE)." }
}
function Protect-InstanceFile([string]$file,[string]$flags) {
  $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  & icacls.exe $file /inheritance:r /grant:r ("*"+$sid+":"+$flags+"F") | Out-Null
  Assert-Exit "Protect $file"
}
if((Test-Path 'pgdata/PG_VERSION') -and !(Test-Path 'private/installing')){
  throw 'Existing installation detected. Use start.ps1 instead. Existing databases are not overwritten.'
}
if(!(Test-Path 'private/installing')){
  foreach($item in @('private','pgdata','workbench','tools')){
    if(Test-Path $item){throw "Use a clean directory. Found $item."}
  }
}
foreach($port in @(13080,13081,15432)){
  if((Test-Path 'private/installing') -and (Test-Path 'pgdata/PG_VERSION')){break}
  $probe=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
  try{$probe.Start()}catch{throw "Local port $port is busy."}finally{$probe.Stop()}
}
$null=Get-Command node.exe,npm.cmd -ErrorAction Stop
$null=& node.exe "$base\pg-bin.cjs"
Assert-Exit 'Find PostgreSQL 18'
foreach($dir in @('private','logs','tools')){
  if(!(Test-Path $dir)){New-Item -ItemType Directory -Path $dir | Out-Null}
}
Protect-InstanceFile 'private' '(OI)(CI)'
Set-Content 'private/installing' -Value '2.2.66' -Encoding ascii
$node="$base\tools\node_modules\node-win-x64\bin\node.exe"
$env:npm_config_registry='https://registry.npmjs.org'
$env:YARN_REGISTRY='https://registry.npmjs.org'
if(!(Test-Path 'private/tools-ready')){
  Write-Host '[1/5] Installing pinned Node 22, Yarn and NocoBase generator'
  Copy-Item -LiteralPath 'bootstrap/tools/package.json','bootstrap/tools/package-lock.json' -Destination 'tools'
  & npm.cmd ci --prefix tools --ignore-scripts --no-audit --no-fund
  Assert-Exit 'Install build tools'
  Set-Content 'private/tools-ready' 'ok' -Encoding ascii
}
$env:Path="$base\tools\node_modules\node-win-x64\bin;$base\tools\node_modules\.bin;$env:Path"
$env:NODE_OPTIONS='--preserve-symlinks --preserve-symlinks-main'
if(!(Test-Path 'private/packages-ready')){
  Write-Host '[2/5] Installing NocoBase 2.2.66'
  if(!(Test-Path 'workbench')){
    & $node "$base\tools\node_modules\create-nocobase-app\bin\index.js" workbench -d postgres --skip-dev-dependencies
    Assert-Exit 'Generate NocoBase application'
  }
  Protect-InstanceFile 'workbench/.env' ''
  Copy-Item -LiteralPath 'bootstrap/app/package.json','bootstrap/app/yarn.lock' -Destination workbench
  Push-Location -LiteralPath "$base\workbench"
  try{
    & $node "$base\tools\node_modules\yarn\bin\yarn.js" install --non-interactive --frozen-lockfile --ignore-engines --network-timeout 150000 --registry https://registry.npmjs.org
    Assert-Exit 'Install server packages'
    & $node "$base\runtime.cjs" postinstall
    Assert-Exit 'Prepare NocoBase'
  }finally{Pop-Location}
  Set-Content 'private/packages-ready' 'ok' -Encoding ascii
}
Write-Host '[3/5] Initializing isolated PostgreSQL'
& $node "$base\init-local.cjs"
Assert-Exit 'Initialize PostgreSQL'
if(!(Test-Path 'private/backend-ready')){
  Write-Host '[4/5] Installing NocoBase in the new database'
  & $node "$base\runtime.cjs" install -l zh-CN
  Assert-Exit 'Initialize NocoBase'
  Set-Content 'private/backend-ready' 'ok' -Encoding ascii
}
Write-Host '[5/5] Creating collections and native dashboard'
& "$base\start.ps1" -NoOpen
& $node "$base\schema.cjs"
Assert-Exit 'Configure dashboard'
Move-Item -LiteralPath 'private/installing' -Destination 'private/installed'
Write-Host 'Ready. The initial owner password is in the private directory.'
if(!$NoOpen){Start-Process -FilePath 'http://127.0.0.1:13080/'}
