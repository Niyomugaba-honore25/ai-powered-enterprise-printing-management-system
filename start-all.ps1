# Start script for AI-Powered Enterprise Print Tracking & Auditing System
$env:JAVA_HOME = "C:\Program Files\Java\jdk-27.0.1.0.3"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

Write-Host "1. Starting Python AI Service on http://localhost:8001 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\FINAL YEAR PROJECT\ai-service'; python -m uvicorn main:app --host 0.0.0.0 --port 8001"

Write-Host "2. Starting Spring Boot Backend on http://localhost:8080 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:JAVA_HOME='C:\Program Files\Java\jdk-27.0.1.0.3'; cd 'c:\FINAL YEAR PROJECT\backend'; .\mvnw.cmd spring-boot:run"

Write-Host "3. Starting React Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\FINAL YEAR PROJECT\frontend'; npm run dev"
