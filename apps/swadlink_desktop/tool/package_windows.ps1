# SwadLink Desktop — build and package a Windows release.
#
#   powershell -ExecutionPolicy Bypass -File tool\package_windows.ps1 -Host http://192.168.1.71:3000
#
# Produces build\swadlink-desktop-<version>.zip containing the .exe and every
# DLL it needs. Flutter's release output is already self-contained — copying
# only the .exe produces a binary that dies on launch with no error dialog.

param(
    # Backend origin baked into the build. NOT the /api/v1 base: the app appends
    # that itself, and Socket.io attaches at the root.
    [Parameter(Mandatory = $true)]
    [Alias('Host')]
    [string]$BackendHost,

    [switch]$SkipTests
)

$ErrorActionPreference = 'Stop'

$appDir = Split-Path -Parent $PSScriptRoot
Push-Location $appDir

try {
    if ($BackendHost -match '/api/v1') {
        throw "SWADLINK_HOST must be an ORIGIN (http://host:3000), not the /api/v1 base. The app appends /api/v1 for REST and uses the bare origin for Socket.io."
    }
    if ($BackendHost -match '^http://' -and $BackendHost -notmatch '^http://(localhost|127\.|192\.168\.|10\.)') {
        Write-Warning "Building against plaintext HTTP on a non-private address: $BackendHost"
        Write-Warning "Staff tokens and customer data will cross the network unencrypted."
    }

    $flutter = 'flutter'
    if (-not (Get-Command $flutter -ErrorAction SilentlyContinue)) {
        # Flutter is not on PATH on the current dev machine.
        $flutter = "$env:USERPROFILE\develop\flutter\bin\flutter.bat"
        if (-not (Test-Path $flutter)) {
            throw "Flutter not found on PATH or at $flutter"
        }
    }

    Write-Host "==> Dependencies" -ForegroundColor Cyan
    & $flutter pub get
    if ($LASTEXITCODE -ne 0) { throw 'pub get failed' }

    if (-not $SkipTests) {
        # A release that has not been analysed and tested is not a release.
        Write-Host "==> Analyze" -ForegroundColor Cyan
        & $flutter analyze
        if ($LASTEXITCODE -ne 0) { throw 'analyze failed — not packaging' }

        Write-Host "==> Test" -ForegroundColor Cyan
        & $flutter test
        if ($LASTEXITCODE -ne 0) { throw 'tests failed — not packaging' }
    }

    Write-Host "==> Build (host: $BackendHost)" -ForegroundColor Cyan
    & $flutter build windows --release --dart-define="SWADLINK_HOST=$BackendHost"
    if ($LASTEXITCODE -ne 0) { throw 'build failed' }

    $release = Join-Path $appDir 'build\windows\x64\runner\Release'
    if (-not (Test-Path (Join-Path $release 'swadlink_desktop.exe'))) {
        throw "Build reported success but $release\swadlink_desktop.exe is missing."
    }

    # Version from pubspec, so the zip name matches what the app reports.
    $version = (Select-String -Path (Join-Path $appDir 'pubspec.yaml') `
                              -Pattern '^version:\s*(.+)$').Matches[0].Groups[1].Value.Trim()
    $zip = Join-Path $appDir "build\swadlink-desktop-$version.zip"

    if (Test-Path $zip) { Remove-Item $zip -Force }
    # The WHOLE Release directory: flutter_windows.dll and the plugin DLLs are
    # not optional.
    Compress-Archive -Path (Join-Path $release '*') -DestinationPath $zip

    $sizeMb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
    Write-Host ""
    Write-Host "Packaged: $zip ($sizeMb MB)" -ForegroundColor Green
    Write-Host ""
    Write-Host "On the till:" -ForegroundColor Yellow
    Write-Host "  1. Unzip the whole folder — the .exe alone will not run."
    Write-Host "  2. Run swadlink_desktop.exe."
    Write-Host "  3. Printer tab: set the printer, then Test print."
    Write-Host "  4. This build talks to $BackendHost — rebuild to change it."
}
finally {
    Pop-Location
}
