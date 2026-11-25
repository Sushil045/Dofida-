param([int]$Port = 4173)
$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path -Parent $PSScriptRoot
$webRoot = Join-Path $workspaceRoot 'apps\web'
$url = "http://127.0.0.1:$Port/"
try {
  $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 5
  if ($response.StatusCode -eq 200 -and $response.Content -match 'DOFIDA') {
    Write-Output "DOFIDA preview is running: $url"
    exit 0
  }
  throw "Port $Port is occupied by another website."
} catch {
  if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $Port is already occupied. Stop that listener or choose another port."
  }
}
if (-not (Test-Path -LiteralPath (Join-Path $webRoot 'dist\index.html'))) {
  throw 'Build the frontend first: cd apps/web; npm run build'
}
$logRoot = Join-Path $workspaceRoot '.local'
New-Item -ItemType Directory -Force -Path $logRoot | Out-Null
$vitePath = Join-Path $webRoot 'node_modules\vite\bin\vite.js'
Start-Process -FilePath 'node' -ArgumentList @("`"$vitePath`"",'preview','--host','127.0.0.1','--port',"$Port",'--strictPort') -WorkingDirectory $webRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'dofida-web-preview.out.log') -RedirectStandardError (Join-Path $logRoot 'dofida-web-preview.err.log')
Start-Sleep -Milliseconds 1000
$response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 5
if ($response.StatusCode -ne 200) { throw 'Preview did not become ready.' }
Write-Output "DOFIDA preview is running: $url"
