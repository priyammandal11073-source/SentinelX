<#
.SYNOPSIS
    SentinelX Platform Health Inspection Script (PowerShell)
.DESCRIPTION
    Checks reachability, readiness, and component statuses across all SentinelX tiers.
#>

param (
    [string]$ApiUrl = "http://localhost:3000",
    [string]$DetectionUrl = "http://localhost:8000",
    [string]$WebUrl = "",
    [string]$DevWebUrl = "http://localhost:5173"
)

# Auto-detect WebUrl from .env if not explicitly specified
if (-not $WebUrl) {
    if (Test-Path ".env") {
        $portMatch = Get-Content ".env" | Select-String "^WEB_PORT=(\d+)"
        if ($portMatch) {
            $configuredPort = $portMatch.Matches[0].Groups[1].Value
            $WebUrl = "http://localhost:$configuredPort"
        }
    }
    if (-not $WebUrl) {
        $WebUrl = "http://localhost"
    }
}

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Platform Health & Diagnostics" -ForegroundColor Cyan
Write-Host " Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor Gray
Write-Host "================================================================================" -ForegroundColor Cyan

$allHealthy = $true

# 1. API Health Check
Write-Host "[1/4] Inspecting SentinelX Core API ($ApiUrl)..." -NoNewline
try {
    $apiResp = Invoke-RestMethod -Uri "$ApiUrl/api/v1/health" -Method Get -TimeoutSec 3 -ErrorAction Stop
    if ($apiResp.success -and $apiResp.data.status -eq "HEALTHY") {
        Write-Host " [ONLINE - HEALTHY]" -ForegroundColor Green
        Write-Host "      Version: $($apiResp.data.version) | Uptime: $($apiResp.data.uptime_seconds)s | DB: $($apiResp.data.components.database.status)" -ForegroundColor Gray
    } else {
        Write-Host " [DEGRADED]" -ForegroundColor Yellow
        Write-Host "      Response: $($apiResp | ConvertTo-Json -Compress)" -ForegroundColor Yellow
        $allHealthy = $false
    }
} catch {
    Write-Host " [OFFLINE]" -ForegroundColor Red
    Write-Host "      Error: $($_.Exception.Message)" -ForegroundColor Red
    $allHealthy = $false
}

# 2. Detection Service Health Check
Write-Host "[2/4] Inspecting Detection Service ($DetectionUrl)..." -NoNewline
try {
    $detResp = Invoke-RestMethod -Uri "$DetectionUrl/health" -Method Get -TimeoutSec 3 -ErrorAction Stop
    if ($detResp.status -eq "ok") {
        Write-Host " [ONLINE - HEALTHY]" -ForegroundColor Green
        Write-Host "      Version: $($detResp.version) | Rules Loaded: $($detResp.active_rules_loaded) | DB: $($detResp.database_connected)" -ForegroundColor Gray
    } else {
        Write-Host " [DEGRADED]" -ForegroundColor Yellow
        $allHealthy = $false
    }
} catch {
    Write-Host " [OFFLINE]" -ForegroundColor Red
    Write-Host "      Error: $($_.Exception.Message)" -ForegroundColor Red
    $allHealthy = $false
}

# 3. Web UI Health Check (Production Port 80 / Configured Port)
Write-Host "[3/4] Inspecting Web Presentation Gateway ($WebUrl)..." -NoNewline
$webOnline = $false
try {
    $webResp = Invoke-WebRequest -Uri "$WebUrl/healthz" -Method Get -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
    if ($webResp.StatusCode -eq 200) {
        Write-Host " [ONLINE - NGINX PRODUCTION]" -ForegroundColor Green
        $webOnline = $true
    }
} catch {
    # Check fallback Vite dev port 5173
    try {
        $devResp = Invoke-WebRequest -Uri $DevWebUrl -Method Get -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
        if ($devResp.StatusCode -eq 200) {
            Write-Host " [ONLINE - VITE DEVELOPMENT on 5173]" -ForegroundColor Green
            $webOnline = $true
        }
    } catch {}
}

if (-not $webOnline) {
    Write-Host " [OFFLINE]" -ForegroundColor Yellow
    Write-Host "      (Neither $WebUrl [Nginx] nor $DevWebUrl [Vite] is actively responding)" -ForegroundColor Gray
    $allHealthy = $false
}

# 4. Docker Container Inventory
Write-Host "[4/4] Checking Container Orchestration Status..."
try {
    $containers = docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>$null
    if ($LASTEXITCODE -eq 0 -and $containers) {
        Write-Host $containers -ForegroundColor Gray
    } else {
        Write-Host "      Docker daemon not active or no containers running (native process mode)." -ForegroundColor Gray
    }
} catch {
    Write-Host "      Docker CLI not available." -ForegroundColor Gray
}

Write-Host "================================================================================" -ForegroundColor Cyan
if ($allHealthy) {
    Write-Host " Overall Platform Health: HEALTHY" -ForegroundColor Green
    Write-Host "================================================================================" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host " Overall Platform Health: ATTENTION REQUIRED (some services offline)" -ForegroundColor Yellow
    Write-Host "================================================================================" -ForegroundColor Cyan
    exit 1
}
