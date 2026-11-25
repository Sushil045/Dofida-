$ErrorActionPreference = 'Stop'
$previewRoot = Split-Path -Parent $PSScriptRoot
$previewUrl = 'http://127.0.0.1:8770/dofida-home/'

function Test-DofidaPreview {
    try {
        $response = Invoke-WebRequest -Uri $previewUrl -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200 -and $response.Content -match '<title>Dofida'
    } catch {
        return $false
    }
}

if (-not (Test-DofidaPreview)) {
    if (Get-NetTCPConnection -LocalPort 8770 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 8770 is occupied by another service. No process was stopped.'
    }
    $pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue
    $previewPython = if (Test-Path -LiteralPath 'C:\Python315\python.exe') { 'C:\Python315\python.exe' } elseif ($pythonCommand) { $pythonCommand.Source } else { throw 'Python is required to serve this preview.' }
    $previewLogs = Join-Path $previewRoot '.taste-skill'
    New-Item -ItemType Directory -Path $previewLogs -Force | Out-Null
    $previewSamples = Join-Path $previewRoot 'samples'
    Start-Process -FilePath $previewPython -ArgumentList @('-u', '-m', 'http.server', '8770', '--bind', '127.0.0.1', '--directory', ('"' + $previewSamples + '"')) -WindowStyle Hidden -RedirectStandardOutput (Join-Path $previewLogs 'dofida-preview.stdout.log') -RedirectStandardError (Join-Path $previewLogs 'dofida-preview.stderr.log')
    for ($attempt = 0; $attempt -lt 10; $attempt++) {
        if (Test-DofidaPreview) { break }
        Start-Sleep -Milliseconds 300
    }
    if (-not (Test-DofidaPreview)) { throw 'The preview did not start. See .taste-skill/dofida-preview.stderr.log.' }
}

Write-Output "Dofida preview ready: $previewUrl"
