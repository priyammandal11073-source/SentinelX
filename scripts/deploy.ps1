<#
.SYNOPSIS
    SentinelX Turnkey Deployment & Orchestration Script (PowerShell)
.DESCRIPTION
    Automates the installation, build, deployment, and health verification
    of SentinelX across local Docker Compose and native process modes.
#>

param (
    [ValidateSet("docker", "native", "db-only")]
    [string]$Mode = "docker",
    [switch]$Build,
    [switch]$Seed,
    [switch]$Down,
    [switch]$Logs,
    [switch]$Status
)

$ErrorActionPreference = "Stop"

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Deployment Orchestrator — v1.0.0" -ForegroundColor Cyan
Write-Host " Operating Mode: $Mode" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan

# 0. Show Status
if ($Status) {
    & "$PSScriptRoot\healthcheck.ps1"
    exit 0
}

# 1. Environment File Check
if (-not (Test-Path ".env")) {
    Write-Host "[Deploy] No .env file found in workspace root." -ForegroundColor Yellow
    Write-Host "[Deploy] Creating .env from .env.example..." -ForegroundColor Cyan
    Copy-Item ".env.example" ".env"
    Write-Host "[Deploy Action Required] Created .env from .env.example." -ForegroundColor Yellow
    Write-Host "Please configure strong unique secrets (MONGO_INITDB_ROOT_PASSWORD, MONGO_APP_PASSWORD, JWT_ACCESS_SECRET, SETTINGS_ENCRYPTION_KEY, INTERNAL_SERVICE_KEY, ADMIN_INITIAL_PASSWORD) and re-run deploy." -ForegroundColor Yellow
    exit 1
}

# 2. Teardown if requested
if ($Down) {
    Write-Host "[Deploy] Stopping SentinelX services..." -ForegroundColor Yellow
    if ($Mode -eq "db-only") {
        docker compose -f docker-compose.db.yml down
    } else {
        docker compose down
    }
    Write-Host "[Deploy] Services stopped." -ForegroundColor Green
    exit 0
}

# 3. Stream logs if requested
if ($Logs) {
    docker compose logs -f
    exit 0
}

# 4. Mode Execution
if ($Mode -eq "docker") {
    Write-Host "[Deploy] Checking Docker daemon accessibility..." -NoNewline
    try {
        docker info 2>&1 | Out-Null
        Write-Host " [OK]" -ForegroundColor Green
    } catch {
        Write-Host " [FAILED]" -ForegroundColor Red
        Write-Host "[Deploy Error] Docker daemon is not running." -ForegroundColor Red
        Write-Host "Ensure Docker Desktop is started, or deploy natively with: .\scripts\deploy.ps1 -Mode native" -ForegroundColor Yellow
        exit 1
    }

    $composeArgs = @("up", "-d")
    if ($Build) {
        Write-Host "[Deploy] Building container images..." -ForegroundColor Cyan
        docker compose build
        if ($LASTEXITCODE -ne 0) { throw "docker compose build failed with exit code $LASTEXITCODE." }
    }

    Write-Host "[Deploy] Starting services via Docker Compose..." -ForegroundColor Cyan
    docker compose @composeArgs
    if ($LASTEXITCODE -ne 0) { throw "docker compose up failed with exit code $LASTEXITCODE." }

    Write-Host "[Deploy] Waiting for services to initialize..." -ForegroundColor Gray
    Start-Sleep -Seconds 8

    if ($Seed) {
        Write-Host "[Deploy] Seeding initial database and indexes inside container..." -ForegroundColor Cyan
        docker compose exec sentinelx-api npm run db:seed
        if ($LASTEXITCODE -ne 0) { throw "db:seed failed with exit code $LASTEXITCODE." }
        docker compose exec sentinelx-api npm run db:indexes
        if ($LASTEXITCODE -ne 0) { throw "db:indexes failed with exit code $LASTEXITCODE." }
    }

    Write-Host "`n[Deploy] Inspecting post-deployment service status..." -ForegroundColor Cyan
    docker compose ps

    Write-Host "`n================================================================================" -ForegroundColor Green
    Write-Host " SentinelX is running!" -ForegroundColor Green
    Write-Host " Web Portal:        http://localhost" -ForegroundColor White
    Write-Host " Core REST API:     http://localhost:3000/api/v1" -ForegroundColor White
    Write-Host " Detection Engine:  http://localhost:8000" -ForegroundColor White
    Write-Host " Default Admin:     admin@sentinelx.local (use ADMIN_INITIAL_PASSWORD configured in .env)" -ForegroundColor Gray
    Write-Host "================================================================================`n" -ForegroundColor Green

} elseif ($Mode -eq "db-only") {
    Write-Host "[Deploy] Starting isolated MongoDB container for local development..." -ForegroundColor Cyan
    docker compose -f docker-compose.db.yml up -d
    if ($LASTEXITCODE -ne 0) { throw "docker compose db-only up failed with exit code $LASTEXITCODE." }
    Write-Host "[Deploy] MongoDB is running on localhost:27017." -ForegroundColor Green

} elseif ($Mode -eq "native") {
    Write-Host "[Deploy] Verifying native runtime prerequisites..." -ForegroundColor Cyan

    # Check Node.js
    $nodeVer = node --version 2>$null
    if (-not $nodeVer) {
        Write-Host "[Deploy Error] Node.js is required for native execution." -ForegroundColor Red
        exit 1
    }
    Write-Host "  ✓ Node.js ($nodeVer)" -ForegroundColor Green

    # Check Python
    $pyVer = python --version 2>$null
    if (-not $pyVer) {
        Write-Host "[Deploy Error] Python 3.11+ is required for native execution." -ForegroundColor Red
        exit 1
    }
    Write-Host "  ✓ Python ($pyVer)" -ForegroundColor Green

    Write-Host "`n[Deploy] Ready for native development!" -ForegroundColor Green
    Write-Host "To launch all tiers natively:" -ForegroundColor Cyan
    Write-Host "  Terminal 1 (Database):   docker compose -f docker-compose.db.yml up -d" -ForegroundColor White
    Write-Host "  Terminal 2 (API):        npm run dev:api" -ForegroundColor White
    Write-Host "  Terminal 3 (Detection):  cd services/detection && .venv\Scripts\uvicorn app.main:app --reload --port 8000" -ForegroundColor White
    Write-Host "  Terminal 4 (Web):        npm run dev:web" -ForegroundColor White
    Write-Host "================================================================================" -ForegroundColor Cyan
}
