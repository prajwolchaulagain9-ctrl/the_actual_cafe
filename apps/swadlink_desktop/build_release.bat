@echo off
setlocal enabledelayedexpansion

echo ============================================================
echo  SwadSync Desktop - Windows Release Build
echo ============================================================

set FLUTTER=C:\Users\User\develop\flutter\bin\flutter.bat
set APP_DIR=d:\actual_product\cafepro-nepal\apps\swadlink_desktop
set BUILD_DIR=%APP_DIR%\build\windows\x64
set VS_DIR=D:\desktop app
set CMAKE="%VS_DIR%\Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe"
set NINJA="%VS_DIR%\Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja\ninja.exe"
set CL="%VS_DIR%\VC\Tools\MSVC\14.51.36231\bin\Hostx64\x64\cl.exe"
set VCVARS="%VS_DIR%\VC\Auxiliary\Build\vcvars64.bat"
set SDK_VERSION=10.0.26100.0
set SDK_DIR=C:\Program Files (x86)\Windows Kits\10

echo.
echo [Step 1] Setting up MSVC environment...
call %VCVARS%
if %errorlevel% neq 0 (
    echo ERROR: Failed to set up MSVC environment from %VCVARS%
    exit /b 1
)
echo  Done.

echo.
echo [Step 2] Creating build directories...
if not exist "%BUILD_DIR%\runner\Release" mkdir "%BUILD_DIR%\runner\Release"
echo  Done.

echo.
echo [Step 3] Building Flutter Dart assets (flutter assemble)...
cd /d "%APP_DIR%"
%FLUTTER% assemble ^
    -dTargetPlatform=windows-x64 ^
    -dBuildMode=release ^
    --output="%BUILD_DIR%" ^
    release_bundle_windows-x64_assets
if %errorlevel% neq 0 (
    echo ERROR: flutter assemble failed!
    exit /b 1
)
echo  Done.

echo.
echo [Step 4] Configuring CMake with Ninja and MSVC...
%CMAKE% -S "%APP_DIR%\windows" ^
        -B "%BUILD_DIR%" ^
        -G "Ninja" ^
        -DCMAKE_BUILD_TYPE=Release ^
        -DCMAKE_C_COMPILER=%CL% ^
        -DCMAKE_CXX_COMPILER=%CL% ^
        -DCMAKE_MAKE_PROGRAM=%NINJA% ^
        -DFLUTTER_TARGET_PLATFORM=windows-x64
if %errorlevel% neq 0 (
    echo ERROR: CMake configuration failed!
    exit /b 1
)
echo  Done.

echo.
echo [Step 5] Building with Ninja...
%NINJA% -C "%BUILD_DIR%"
if %errorlevel% neq 0 (
    echo ERROR: Ninja build failed!
    exit /b 1
)
echo  Done.

echo.
echo ============================================================
echo  BUILD SUCCESSFUL!
echo  Executable: %BUILD_DIR%\runner\Release\swadlink_desktop.exe
echo ============================================================
