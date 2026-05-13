#Requires -Version 5.1
<#
.SYNOPSIS
  Installs portable Ollama (Windows amd64), starts the local server, pulls llama3.2 for TraceAI ($0).

.DESCRIPTION
  Run from repo root (or anywhere):  powershell -ExecutionPolicy Bypass -File .\scripts\setup-ollama.ps1
  First run downloads ~500MB+ from GitHub; then pulls the model (several GB). Needs disk space and time.

  If Ollama is already installed (winget / installer), this script will use `ollama` on PATH instead.
#>
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$PortableDir = Join-Path $RepoRoot "tools\ollama"
$PortableExe = Join-Path $PortableDir "ollama.exe"

function Test-OllamaUp {
    try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/tags" -UseBasicParsing -TimeoutSec 2
        return $r.StatusCode -eq 200
    } catch {
        return $false
    }
}

function Wait-OllamaUp {
    param([int]$TimeoutSec = 90)
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        if (Test-OllamaUp) { return $true }
        Start-Sleep -Seconds 2
    }
    return $false
}

Write-Host "TraceAI: Ollama setup (free, local)" -ForegroundColor Cyan

$cmd = Get-Command ollama -ErrorAction SilentlyContinue
if ($cmd) {
    Write-Host "Found Ollama on PATH: $($cmd.Source)" -ForegroundColor Green
    $OllamaExe = $cmd.Source
} elseif (Test-Path $PortableExe) {
    Write-Host "Using portable Ollama: $PortableExe" -ForegroundColor Green
    $OllamaExe = $PortableExe
} else {
    Write-Host "Downloading portable Ollama (GitHub release)..." -ForegroundColor Yellow
    New-Item -ItemType Directory -Force -Path $PortableDir | Out-Null
    $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/ollama/ollama/releases/latest" -Headers @{ "User-Agent" = "TraceAI-setup" }
    $zipAsset = $rel.assets | Where-Object { $_.name -eq "ollama-windows-amd64.zip" } | Select-Object -First 1
    if (-not $zipAsset) {
        throw "Release asset ollama-windows-amd64.zip not found. Check https://github.com/ollama/ollama/releases"
    }
    $zipPath = Join-Path $env:TEMP ("ollama-windows-amd64-" + [Guid]::NewGuid().ToString("n") + ".zip")
    Invoke-WebRequest -Uri $zipAsset.browser_download_url -OutFile $zipPath -UseBasicParsing
    Write-Host "Extracting to $PortableDir ..." -ForegroundColor Yellow
    Expand-Archive -Path $zipPath -DestinationPath $PortableDir -Force
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    if (-not (Test-Path $PortableExe)) {
        throw "Extract failed: $PortableExe missing"
    }
    $OllamaExe = $PortableExe
}

if (-not (Test-OllamaUp)) {
    Write-Host "Starting Ollama server (background)..." -ForegroundColor Yellow
    Start-Process -FilePath $OllamaExe -ArgumentList "serve" -WindowStyle Minimized
    if (-not (Wait-OllamaUp -TimeoutSec 90)) {
        throw "Ollama did not become ready on http://127.0.0.1:11434 . Check GPU drivers / firewall."
    }
    Write-Host "Ollama API is up." -ForegroundColor Green
} else {
    Write-Host "Ollama API already running." -ForegroundColor Green
}

Write-Host "Pulling model llama3.2 (this can take a while the first time)..." -ForegroundColor Yellow
& $OllamaExe pull llama3.2
if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
    throw "ollama pull failed with exit $LASTEXITCODE"
}

Write-Host ""
Write-Host "Done. Keep Ollama running while you use TraceAI." -ForegroundColor Green
Write-Host "Backend uses OLLAMA_HOST=http://127.0.0.1:11434 and OLLAMA_MODEL=llama3.2 by default (see backend/.env.example)." -ForegroundColor DarkGray
