# Print only the canonical checkpoints; do not load the full project history.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot

function Show-Checkpoint {
    param([string]$RelativePath, [string]$Heading)
    $path = Join-Path $projectRoot $RelativePath
    $lines = [System.IO.File]::ReadAllLines($path)
    $start = [Array]::IndexOf($lines, $Heading)
    if ($start -lt 0) {
        throw "Missing checkpoint '$Heading' in $RelativePath. Read and repair that file before resuming."
    }
    Write-Output "File: $RelativePath"
    for ($index = $start; $index -lt $lines.Length; $index++) {
        if ($index -gt $start -and $lines[$index] -match '^## ') { break }
        Write-Output $lines[$index]
    }
}

Show-Checkpoint -RelativePath 'progress.md' -Heading '## Quick resume'
Show-Checkpoint -RelativePath 'plan.md' -Heading '## Active roadmap summary'
