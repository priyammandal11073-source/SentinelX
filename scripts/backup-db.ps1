<#
.SYNOPSIS
    SentinelX Database Backup Utility (PowerShell)
.DESCRIPTION
    Performs an automated consistent backup of the SentinelX MongoDB database.
    Supports containerized (Docker) and local standalone MongoDB instances.
#>

param (
    [string]$BackupDir = "backups",
    [string]$ContainerName = "sentinelx-mongodb",
    [string]$DbName = "sentinelx",
    [string]$MongoUser = "sentinelx_admin",
    [string]$MongoPassword = ""
)

$ErrorActionPreference = "Stop"

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$TargetDir = Join-Path $BackupDir "backup_$Timestamp"

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Database Backup ($Timestamp)" -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

# Determine if Docker container is available
$IsDocker = $false
try {
    $containerStatus = docker inspect -f '{{.State.Running}}' $ContainerName 2>$null
    if ($containerStatus -eq "true") {
        $IsDocker = $true
    }
} catch {}

if ($IsDocker) {
    Write-Host "[Backup] Detected active MongoDB container: $ContainerName" -ForegroundColor Green
    $inContainerArchive = "/tmp/backup_$Timestamp.archive.gz"
    $dumpArgs = @("exec", $ContainerName, "mongodump", "--db", $DbName, "--archive=$inContainerArchive", "--gzip")
    
    if ($MongoPassword -ne "") {
        $dumpArgs += @("--username", $MongoUser, "--password", $MongoPassword, "--authenticationDatabase", "admin")
    }

    $ArchiveFile = "$TargetDir.archive.gz"
    Write-Host "[Backup] Creating compressed database archive: $ArchiveFile" -ForegroundColor Yellow
    docker @dumpArgs
    docker cp "${ContainerName}:${inContainerArchive}" $ArchiveFile
    docker exec $ContainerName rm -f $inContainerArchive

    if (Test-Path $ArchiveFile) {
        $size = (Get-Item $ArchiveFile).Length / 1MB
        Write-Host "[Backup] Backup succeeded: $ArchiveFile ($([math]::Round($size, 2)) MB)" -ForegroundColor Green
    } else {
        Write-Host "[Backup] Backup failed to generate archive." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[Backup] Docker container not detected. Attempting native mongodump on localhost:27017..." -ForegroundColor Yellow
    $mongodumpCmd = Get-Command "mongodump" -ErrorAction SilentlyContinue

    if (-not $mongodumpCmd) {
        Write-Host "[Backup Error] 'mongodump' CLI not found on PATH and Docker container '$ContainerName' is not running." -ForegroundColor Red
        Write-Host "Please start the MongoDB container with: docker compose up -d sentinelx-mongo" -ForegroundColor Yellow
        exit 1
    }

    $nativeArgs = @("--host", "127.0.0.1:27017", "--db", $DbName, "--out", $TargetDir)
    if ($MongoPassword -ne "") {
        $nativeArgs += @("--username", $MongoUser, "--password", $MongoPassword, "--authenticationDatabase", "admin")
    }

    & mongodump @nativeArgs
    Write-Host "[Backup] Standalone backup succeeded to $TargetDir" -ForegroundColor Green
}

Write-Host "================================================================================" -ForegroundColor Cyan
