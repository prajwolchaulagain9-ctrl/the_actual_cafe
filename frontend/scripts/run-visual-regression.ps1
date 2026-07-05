$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$baseUrl = if ($env:VISUAL_BASE_URL) { $env:VISUAL_BASE_URL } else { 'http://127.0.0.1:3000' }
$update = $args -contains '--update'
$baselinePath = Join-Path $PSScriptRoot 'visual-baselines.json'
$screenshotDir = Join-Path $root '.visual-regression'
$runId = "{0}-{1}" -f ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()), $PID

$scenarios = @(
  @{ name = 'home-mobile'; route = '/'; width = 390; height = 844; extraArgs = @() },
  @{ name = 'home-tablet'; route = '/'; width = 768; height = 1024; extraArgs = @() },
  @{ name = 'home-desktop'; route = '/'; width = 1440; height = 1200; extraArgs = @() },
  @{ name = 'home-dark'; route = '/'; width = 1440; height = 1200; extraArgs = @('--force-dark-mode') }
)

function Get-BrowserPath {
  $candidates = @(
    $env:VISUAL_BROWSER,
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe'
  ) | Where-Object { $_ }

  foreach ($candidate in $candidates) {
    if (Test-Path -LiteralPath $candidate) {
      return (Resolve-Path -LiteralPath $candidate).Path
    }
  }

  throw 'No Chromium-compatible browser found for visual regression screenshots.'
}

function Wait-ForFile {
  param(
    [Parameter(Mandatory=$true)] [string] $Path,
    [int] $TimeoutSeconds = 15
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-Path -LiteralPath $Path) {
      $item = Get-Item -LiteralPath $Path
      if ($item.Length -gt 0) { return $true }
    }
    Start-Sleep -Milliseconds 250
  }

  return $false
}

function Wait-ForServer {
  param([int] $TimeoutSeconds = 60)

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri $baseUrl -UseBasicParsing -Method Get -TimeoutSec 5
      if ($response.StatusCode -lt 500) { return $true }
    } catch {
      Start-Sleep -Seconds 1
    }
  }

  throw "Timed out waiting for $baseUrl"
}

function Start-Server {
  $nextArgs = @('run', 'start', '--', '--hostname', '127.0.0.1', '--port', '3000')
  return Start-Process -FilePath 'npm.cmd' -ArgumentList $nextArgs -WorkingDirectory $root -WindowStyle Hidden -PassThru
}

function Stop-Tree {
  param([System.Diagnostics.Process] $Process)

  if (-not $Process) { return }
  try {
    & $env:SystemRoot\System32\taskkill.exe /pid $Process.Id /t /f | Out-Null
  } catch {
    Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-Screenshot {
  param(
    [Parameter(Mandatory=$true)] [string] $Browser,
    [Parameter(Mandatory=$true)] $Scenario
  )

  New-Item -ItemType Directory -Force -Path $screenshotDir | Out-Null
  $profileDir = Join-Path $screenshotDir (Join-Path '.browser-profile' (Join-Path $runId $Scenario.name))
  New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
  $profileTarget = $profileDir -replace '\\', '/'
  $filePath = Join-Path $screenshotDir ("{0}-{1}.png" -f $Scenario.name, $runId)
  $screenshotTarget = $filePath -replace '\\', '/'

  $browserArgs = @(
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--disable-extensions',
    '--disable-crash-reporter',
    '--no-default-browser-check',
    '--no-first-run',
    '--run-all-compositor-stages-before-draw',
    '--force-device-scale-factor=1',
    ("--window-size={0},{1}" -f $Scenario.width, $Scenario.height),
    '--virtual-time-budget=5000',
    ("--user-data-dir={0}" -f $profileTarget),
    ("--screenshot={0}" -f $screenshotTarget)
  ) + $Scenario.extraArgs + @(('{0}{1}' -f $baseUrl, $Scenario.route))

  $cmdLine = '"' + $Browser + '" ' + ($browserArgs -join ' ')
  $previousPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & $env:ComSpec /c $cmdLine
  } finally {
    $ErrorActionPreference = $previousPreference
  }
  if (-not (Wait-ForFile -Path $filePath -TimeoutSeconds 15)) {
    throw "Browser screenshot failed for $($Scenario.name) with exit code $LASTEXITCODE"
  }

  return $filePath
}

function Get-Hash {
  param([Parameter(Mandatory=$true)] [string] $Path)
  return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

$browser = Get-BrowserPath
$server = $null
if (-not (Wait-ForServer -TimeoutSeconds 2)) {
  $server = Start-Server
  Wait-ForServer -TimeoutSeconds 60
  Start-Sleep -Seconds 1
}

try {
  $hashes = [ordered]@{}
  foreach ($scenario in $scenarios) {
    $imagePath = Invoke-Screenshot -Browser $browser -Scenario $scenario
    $hashes[$scenario.name] = Get-Hash -Path $imagePath
  }

  if ($update) {
    $payload = [ordered]@{
      baseUrl = $baseUrl
      scenarios = $hashes
    }
    $json = $payload | ConvertTo-Json -Depth 4
    Set-Content -Path $baselinePath -Value $json -Encoding utf8
    Write-Host "Updated $(Split-Path -Leaf $baselinePath)"
  } else {
    $baseline = Get-Content -Raw -Path $baselinePath | ConvertFrom-Json
    $failures = @()
    foreach ($name in $hashes.Keys) {
      $expected = $baseline.scenarios.$name
      $actual = $hashes[$name]
      if ($expected -ne $actual) {
        $failures += [ordered]@{ name = $name; expected = $expected; actual = $actual }
        Write-Host "FAIL $name"
      } else {
        Write-Host "PASS $name"
      }
    }
    if ($failures.Count -gt 0) {
      throw ("Visual regression mismatch: {0}" -f ($failures | ConvertTo-Json -Depth 4 -Compress))
    }
  }
} finally {
  if ($server) { Stop-Tree -Process $server }
}
