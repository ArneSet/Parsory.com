$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PortableNodeDir = 'C:\Users\arnes\AppData\Local\Programs\node-portable\node-v24.18.0-win-x64'

if (-not (Get-Command node -ErrorAction SilentlyContinue) -and (Test-Path $PortableNodeDir)) {
  $env:PATH = "$PortableNodeDir;" + $env:PATH
}

Write-Host '[Parsory] Starting local PostgreSQL (:5442) + Redis (:6389) via Docker Compose...' -ForegroundColor Cyan
docker compose -f (Join-Path $RepoRoot 'docker-compose.dev.yml') up -d

$rootEnv = Join-Path $RepoRoot '.env'
$rootEnvExample = Join-Path $RepoRoot '.env.example'
if (-not (Test-Path $rootEnv) -and (Test-Path $rootEnvExample)) {
  Copy-Item $rootEnvExample $rootEnv
  Write-Host '[Parsory] Created local .env from .env.example' -ForegroundColor Yellow
}

Write-Host '[Parsory] Applying Drizzle migrations...' -ForegroundColor Cyan
& npm.cmd run db:migrate

Write-Host '[Parsory] Run web + worker in two terminals:' -ForegroundColor Green
Write-Host '  Terminal 1: npm.cmd run dev' -ForegroundColor White
Write-Host '  Terminal 2: npm.cmd run dev:worker' -ForegroundColor White
Write-Host '  URL       : http://127.0.0.1:3010' -ForegroundColor Cyan
