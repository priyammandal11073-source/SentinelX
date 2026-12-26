<#
.SYNOPSIS
    SentinelX Database Restore Utility (PowerShell)
.DESCRIPTION
    Restores a previously created MongoDB backup archive into SentinelX.
    Requires explicit confirmation before executing --drop unless -Force is passed.
    Reads credentials from $env:MONGO_PASSWORD or -MongoPasswordSecure.
#>

param (
    [Parameter(Mandatory=$true)]
    [string]$BackupFile,
    [string]$ContainerName = "sentinelx-mongodb",
    [string]$DbName = "sentinelx",
    [string]$SourceDbName = "sentinelx",
    [string]$MongoUser = "sentinelx_admin",
    [SecureString]$MongoPasswordSecure,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Host "[Restore Error] Specified backup file does not exist: $BackupFile" -ForegroundColor Red
    exit 1
}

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

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " SentinelX Database Restore (DESTRUCTIVE --drop)" -ForegroundColor Cyan
Write-Host " Source: $BackupFile" -ForegroundColor Yellow
Write-Host " Target Database: $DbName" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan

if (-not $Force -and $env:CONFIRM_RESTORE -ne "yes") {
    Write-Host "[WARNING] This will DROP existing collections in '$DbName' before restoring." -ForegroundColor Red
    $confirmation = Read-Host "Type the target database name '$DbName' to confirm"
    if ($confirmation -ne $DbName) {
        Write-Host "[Restore] Aborted by user." -ForegroundColor Yellow
        exit 1
    }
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
        Write-Host "[Restore] Restoring into container: $ContainerName..." -ForegroundColor Green
        $ticks = (Get-Date).Ticks
        $inContainerRestore = "/tmp/restore_temp_$ticks.archive.gz"
        $inContainerCfg = "/tmp/sx_mongorestore_$ticks.yaml"

        try {
            docker cp $BackupFile "${ContainerName}:${inContainerRestore}"
            if ($LASTEXITCODE -ne 0) { throw "Failed to copy backup archive into container." }

            $restoreArgs = @("exec", $ContainerName, "mongorestore")
            if ($DbName -ne $SourceDbName) {
                $restoreArgs += @("--nsFrom", "$SourceDbName.*", "--nsTo", "$DbName.*")
            } else {
                $restoreArgs += @("--nsInclude", "$DbName.*")
            }
            $restoreArgs += @("--archive=$inContainerRestore", "--gzip", "--drop")

            if ($MongoPassword -ne "") {
                $TempCfgHost = [System.IO.Path]::GetTempFileName()
                $escaped = $MongoPassword.Replace('\', '\\').Replace('"', '\"')
                [System.IO.File]::WriteAllText($TempCfgHost, "password: `"$escaped`"`n", [System.Text.UTF8Encoding]::new($false))
                Get-Content -Path $TempCfgHost -Raw | docker exec -i $ContainerName sh -c "umask 077 && cat > '$inContainerCfg'"
                if ($LASTEXITCODE -ne 0) { throw "Failed to stage MongoDB auth config inside container." }
                $restoreArgs += @("--username", $MongoUser, "--authenticationDatabase", "admin", "--config", $inContainerCfg)
            }

            docker @restoreArgs
            if ($LASTEXITCODE -ne 0) { throw "mongorestore inside container failed with exit code $LASTEXITCODE." }
        } finally {
            docker exec $ContainerName rm -f $inContainerRestore $inContainerCfg 2>$null | Out-Null
        }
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
            $TempCfgHost = [System.IO.Path]::GetTempFileName()
            $escaped = $MongoPassword.Replace('\', '\\').Replace('"', '\"')
            [System.IO.File]::WriteAllText($TempCfgHost, "password: `"$escaped`"`n", [System.Text.UTF8Encoding]::new($false))
            $nativeArgs += @("--username", $MongoUser, "--authenticationDatabase", "admin", "--config", $TempCfgHost)
        }

        & mongorestore @nativeArgs
        if ($LASTEXITCODE -ne 0) { throw "Host mongorestore failed with exit code $LASTEXITCODE." }
        Write-Host "[Restore] Standalone database restore completed successfully." -ForegroundColor Green
    }
} finally {
    if ($TempCfgHost -and (Test-Path $TempCfgHost)) {
        Remove-Item -Path $TempCfgHost -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "================================================================================" -ForegroundColor Cyan
