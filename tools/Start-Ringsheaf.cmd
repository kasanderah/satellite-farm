@echo off
setlocal
cd /d "%~dp0"
title Ringsheaf - local preview
if not exist "index.html" (
  echo Extract the entire ZIP before starting Ringsheaf.
  pause
  exit /b 1
)
set "RINGSHEAF_TEST="
if "%~1"=="--test" set "RINGSHEAF_TEST=1"
powershell.exe -NoLogo -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; $port=18637; $url='http://127.0.0.1:18637/index.html';" ^
 "$server=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port); $server.ExclusiveAddressUse=$true;" ^
 "try { $server.Start() } catch { Write-Host 'Port 18637 is busy. Close the previous Ringsheaf window or open index.html directly.'; exit 1 };" ^
 "Write-Host $url; Write-Host 'Keep this window open while playing. Close it to stop the local server.';" ^
 "if (!$env:RINGSHEAF_TEST) { Start-Process $url };" ^
 "try { while ($true) {" ^
 " $c=$server.AcceptTcpClient(); try {" ^
 "  $c.ReceiveTimeout=1500; $c.SendTimeout=5000; $s=$c.GetStream(); $reader=[IO.StreamReader]::new($s);" ^
 "  $line=$reader.ReadLine(); if (!$line) { continue }; $target=($line.Split(' ')[1] -split '\?')[0];" ^
 "  while ($reader.ReadLine()) {}; if ($target -eq '/') { $target='/index.html' };" ^
 "  $ok=$target -cin @('/index.html','/asset-lab.html','/flow.html','/market.html','/favicon.ico');" ^
 "  $type=if ($target -eq '/favicon.ico') {'image/x-icon'} else {'text/html; charset=utf-8'};" ^
 "  $status='404 Not Found'; $data=[byte[]]::new(0); if ($ok) { $data=[IO.File]::ReadAllBytes((Join-Path $pwd $target.Substring(1))); $status='200 OK' };" ^
 "  $nl=[Environment]::NewLine; $header='HTTP/1.1 '+$status+$nl+'Content-Type: '+$type+$nl+'Cache-Control: no-store'+$nl+'Connection: close'+$nl+'Content-Length: '+$data.Length+$nl+$nl;" ^
 "  $b=[Text.Encoding]::ASCII.GetBytes($header); $s.Write($b,0,$b.Length); $s.Write($data,0,$data.Length)" ^
 " } catch { Write-Verbose $_ } finally { $c.Close() };" ^
 " if ($env:RINGSHEAF_TEST -and $target -eq '/stop-test') { break }" ^
 "} } finally { $server.Stop() }"
if errorlevel 1 pause
