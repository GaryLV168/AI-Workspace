$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$base=(New-Object -ComObject Scripting.FileSystemObject).GetFolder($PSScriptRoot).ShortPath
foreach($name in @('portal','nocobase')){
 $idPath = "logs/$name.pid"
 if(!(Test-Path $idPath)){continue}
 $serviceId=[int](Get-Content -LiteralPath $idPath)
 $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$serviceId"
 if(!$proc){continue}
 $entry=if($name -eq 'portal'){'portal.cjs'}else{'runtime.cjs'}
 if(($proc.Name -ne 'node.exe') -or !$proc.CommandLine.Contains("$base\$entry")){throw "Unexpected process: $name"}
 Stop-Process -Id $serviceId -ErrorAction Stop
}
& 'D:\PostgreSQL\18\bin\pg_ctl.exe' status -D "$PSScriptRoot\pgdata" *> $null
if($LASTEXITCODE -eq 0){ & 'D:\PostgreSQL\18\bin\pg_ctl.exe' stop -w -m fast -D "$PSScriptRoot\pgdata" }
