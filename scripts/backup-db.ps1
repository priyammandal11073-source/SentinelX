<#
.SYNOPSIS
    SentinelX Database Backup Utility (PowerShell)
.DESCRIPTION
    Performs an automated consistent backup of the SentinelX MongoDB database.
    Reads credentials from $env:MONGO_PASSWORD (or SecureString) and passes them
    via a temporary config file so passwords never appear in process arguments.
#>

param (
    [string]$BackupDir = "backups",
    [string]$ContainerName = "sentinelx-mongodb",
    [string]$DbName = "sentinelx",
    [string]$MongoUser = "sentinelx_admin",
    [SecureString]$MongoPasswordSecure
)

$ErrorActionPreference = "Stop"

$MongoPassword = ""
if ($null -ne $MongoPasswordSecure) {
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($MongoPasswordSecure)
    try {
        $MongoPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
} elseif (-not [string]::IsNullOrEmpty($env:MONGO_PASSWORD)) {
    $MongoPassword = $env:MONGO_PASSWORD
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$TargetDir = Join-Path $BackupDir "backup_$Timestamp"

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Database Backup ($Timestamp)" -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$IsDocker = $false
try {
    $containerStatus = docker inspect -f '{{.State.Running}}' $ContainerName 2>$null
    if ($containerStatus -eq "true") {
        $IsDocker = $true
    }
} catch {}

$TempCfgHost = $null
try {
    if ($IsDocker) {
        Write-Host "[Backup] Detected active MongoDB container: $ContainerName" -ForegroundColor Green
        $inContainerArchive = "/tmp/backup_$Timestamp.archive.gz"
        $inContainerCfg = "/tmp/sx_mongodump_$Timestamp.yaml"
        $ArchiveFile = "$TargetDir.archive.gz"

        try {
            $dumpArgs = @("exec", $ContainerName, "mongodump", "--db", $DbName, "--archive=$inContainerArchive", "--gzip")
            if ($MongoPassword -ne "") {
                $TempCfgHost = [System.IO.Path]::GetTempFileName()
                $escaped = $MongoPassword.Replace('\', '\\').Replace('"', '\"')
                [System.IO.File]::WriteAllText($TempCfgHost, "password: `"$escaped`"`n", [System.Text.UTF8Encoding]::new($false))
                Get-Content -Path $TempCfgHost -Raw | docker exec -i $ContainerName sh -c "umask 077 && cat > '$inContainerCfg'"
                if ($LASTEXITCODE -ne 0) { throw "Failed to stage MongoDB auth config inside container." }
                $dumpArgs += @("--username", $MongoUser, "--authenticationDatabase", "admin", "--config", $inContainerCfg)
            }

            Write-Host "[Backup] Creating compressed database archive: $ArchiveFile" -ForegroundColor Yellow
            docker @dumpArgs
            if ($LASTEXITCODE -ne 0) { throw "mongodump inside container failed with exit code $LASTEXITCODE." }
            docker cp "${ContainerName}:${inContainerArchive}" $ArchiveFile
            if ($LASTEXITCODE -ne 0) { throw "Failed to copy backup archive from container." }
        } finally {
            docker exec $ContainerName rm -f $inContainerArchive $inContainerCfg 2>$null | Out-Null
        }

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
            exit 1
        }

        $nativeArgs = @("--host", "127.0.0.1:27017", "--db", $DbName, "--out", $TargetDir)
        if ($MongoPassword -ne "") {
            $TempCfgHost = [System.IO.Path]::GetTempFileName()
            $escaped = $MongoPassword.Replace('\', '\\').Replace('"', '\"')
            [System.IO.File]::WriteAllText($TempCfgHost, "password: `"$escaped`"`n", [System.Text.UTF8Encoding]::new($false))
            $nativeArgs += @("--username", $MongoUser, "--authenticationDatabase", "admin", "--config", $TempCfgHost)
        }

        & mongodump @nativeArgs
        if ($LASTEXITCODE -ne 0) { throw "Host mongodump failed with exit code $LASTEXITCODE." }
        Write-Host "[Backup] Standalone backup succeeded to $TargetDir" -ForegroundColor Green
    }
} finally {
    if ($TempCfgHost -and (Test-Path $TempCfgHost)) {
        Remove-Item -Path $TempCfgHost -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "================================================================================" -ForegroundColor Cyan
