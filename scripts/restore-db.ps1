<#
.SYNOPSIS
    SentinelX Database Restore Utility (PowerShell)
.DESCRIPTION
    Restores a previously created MongoDB backup archive into SentinelX.
#>

param (
    [Parameter(Mandatory=$true)]
    [string]$BackupFile,
    [string]$ContainerName = "sentinelx-mongodb",
    [string]$DbName = "sentinelx",
    [string]$SourceDbName = "sentinelx",
    [string]$MongoUser = "sentinelx_admin",
    [string]$MongoPassword = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Host "[Restore Error] Specified backup file does not exist: $BackupFile" -ForegroundColor Red
    exit 1
}

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Database Restore" -ForegroundColor Cyan
Write-Host " Source: $BackupFile" -ForegroundColor Yellow
Write-Host " Target Database: $DbName" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan

# Check if Docker container is available
$IsDocker = $false
try {
    $containerStatus = docker inspect -f '{{.State.Running}}' $ContainerName 2>$null
    if ($containerStatus -eq "true") {
        $IsDocker = $true
    }
} catch {}

if ($IsDocker) {
    Write-Host "[Restore] Restoring into container: $ContainerName..." -ForegroundColor Green
    $inContainerRestore = "/tmp/restore_temp_$((Get-Date).Ticks).archive.gz"
    docker cp $BackupFile "${ContainerName}:${inContainerRestore}"

    $restoreArgs = @("exec", $ContainerName, "mongorestore")
    if ($DbName -ne $SourceDbName) {
        $restoreArgs += @("--nsFrom", "$SourceDbName.*", "--nsTo", "$DbName.*")
    } else {
        $restoreArgs += @("--nsInclude", "$DbName.*")
    }
    $restoreArgs += @("--archive=$inContainerRestore", "--gzip", "--drop")
    
    if ($MongoPassword -ne "") {
        $restoreArgs += @("--username", $MongoUser, "--password", $MongoPassword, "--authenticationDatabase", "admin")
    }

    docker @restoreArgs
    docker exec $ContainerName rm -f $inContainerRestore
    Write-Host "[Restore] Container database restore completed successfully." -ForegroundColor Green
} else {
    Write-Host "[Restore] Attempting restore via host mongorestore..." -ForegroundColor Yellow
    $mongorestoreCmd = Get-Command "mongorestore" -ErrorAction SilentlyContinue

    if (-not $mongorestoreCmd) {
        Write-Host "[Restore Error] Neither running container '$ContainerName' nor 'mongorestore' CLI was found." -ForegroundColor Red
        exit 1
    }

    $nativeArgs = @("--host", "127.0.0.1:27017")
    if ($DbName -ne $SourceDbName) {
        $nativeArgs += @("--nsFrom", "$SourceDbName.*", "--nsTo", "$DbName.*")
    } else {
        $nativeArgs += @("--nsInclude", "$DbName.*")
    }
    $nativeArgs += @("--archive=$BackupFile", "--gzip", "--drop")
    if ($MongoPassword -ne "") {
        $nativeArgs += @("--username", $MongoUser, "--password", $MongoPassword, "--authenticationDatabase", "admin")
    }

    & mongorestore @nativeArgs
    Write-Host "[Restore] Standalone database restore completed successfully." -ForegroundColor Green
}

Write-Host "================================================================================" -ForegroundColor Cyan
