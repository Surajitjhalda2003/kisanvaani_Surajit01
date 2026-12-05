$ErrorActionPreference = "Stop"
if (-not $env:SESSION_SECRET -or $env:SESSION_SECRET.Length -lt 32) {
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
  $env:SESSION_SECRET = [Convert]::ToHexString($bytes).ToLowerInvariant()
}
$envValue = "SESSION_SECRET=$($env:SESSION_SECRET)"
$existing = if (Test-Path .env) { Get-Content .env } else { @() }
if (-not ($existing -match '^SESSION_SECRET=')) {
  Add-Content -Path .env -Value $envValue
}
docker compose up -d --build
