$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:JAVA_HOME = "C:\Program Files\Java\jdk-27.0.1.0.3"
$JavaExe = "$env:JAVA_HOME\bin\java.exe"
$BackendJar = Join-Path $Root "backend\target\print-audit-backend-1.0.0.jar"
$AiPython = Join-Path $Root "ai-service\.venv\Scripts\python.exe"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " PrintAudit Enterprise - Print Tracking & Auditing System" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (-not (Test-Path $BackendJar)) {
    Write-Host "[Setup] Building Spring Boot backend JAR first..." -ForegroundColor Yellow
    Push-Location (Join-Path $Root "backend")
    & .\mvnw.cmd package -DskipTests
    Pop-Location
}

Write-Host "[1/4] Starting Virtual Network Printer on tcp://127.0.0.1:9100 ..." -ForegroundColor Green
$vpProc = Start-Process -FilePath $AiPython -ArgumentList "virtual_printer.py" -WorkingDirectory (Join-Path $Root "virtual-printer") -PassThru -NoNewWindow

Write-Host "[2/4] Starting Anomaly Scoring Service on http://127.0.0.1:8001 ..." -ForegroundColor Green
$aiProc = Start-Process -FilePath $AiPython -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8001" -WorkingDirectory (Join-Path $Root "ai-service") -PassThru -NoNewWindow

Write-Host "[3/4] Starting Spring Boot Backend on http://localhost:8080 ..." -ForegroundColor Green
$beProc = Start-Process -FilePath $JavaExe -ArgumentList "-jar", "`"$BackendJar`"" -WorkingDirectory (Join-Path $Root "backend") -PassThru -NoNewWindow

Write-Host "[4/4] Starting React Frontend on http://localhost:5173 ..." -ForegroundColor Green
Write-Host "      Open http://localhost:5173 in your browser. Press Ctrl+C to stop all services." -ForegroundColor Yellow

try {
    Push-Location (Join-Path $Root "frontend")
    npm run dev
} finally {
    Pop-Location
    Write-Host "`nStopping Virtual Printer, Backend, and Anomaly Service..." -ForegroundColor Yellow
    if ($beProc -and -not $beProc.HasExited) { Stop-Process -Id $beProc.Id -Force -ErrorAction SilentlyContinue }
    if ($aiProc -and -not $aiProc.HasExited) { Stop-Process -Id $aiProc.Id -Force -ErrorAction SilentlyContinue }
    if ($vpProc -and -not $vpProc.HasExited) { Stop-Process -Id $vpProc.Id -Force -ErrorAction SilentlyContinue }
}
