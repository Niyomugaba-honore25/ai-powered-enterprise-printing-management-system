# PrintAudit Enterprise

PrintAudit Enterprise is a print tracking and auditing application built for the AUCA and TOMIC PRESS RWANDA Ltd project. It brings print job management, printer monitoring, audit review, cost reporting, and user administration together in one web application.

> **Development project:** The default credentials and configuration values in this repository are for local development only. Do not expose this setup to a public network or use the defaults in production.

## Features

- **Print jobs:** Submit and track jobs, set print options and priorities, and pause, resume, or cancel queued jobs.
- **Printer monitoring:** View printer status, supply levels, page counters, and alerts. A local virtual printer supports raw printing over TCP and SNMPv2c polling over UDP.
- **Audit review:** Score print activity for unusual patterns and provide an investigation workflow for auditor review.
- **Cost reporting:** Review department print costs and budget summaries, with PDF and Excel exports.
- **Access control:** Manage users and departments with role-based access for `USER`, `IT_ADMIN`, `AUDITOR`, `MANAGEMENT`, and `ADMIN`.
- **Application experience:** Use the English, French, or Kinyarwanda interface, light or dark theme, and in-app notifications.

## Architecture

| Component | Technology | Local address |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS | http://localhost:5173 |
| Backend API | Java 21, Spring Boot 3.4, Spring Security, JPA | http://localhost:8080 |
| Anomaly service | Python, FastAPI, scikit-learn | http://127.0.0.1:8001 |
| Virtual printer | Python, raw TCP spooler and SNMPv2c agent | TCP `127.0.0.1:9100`, UDP `127.0.0.1:1161` |
| Database | PostgreSQL | `127.0.0.1:5432` |

The Vite development server proxies `/api` requests to the backend. The backend connects to PostgreSQL and the anomaly service.

## Requirements

- Windows PowerShell
- Java JDK 21 or newer
- Node.js and npm
- Python 3.11 or newer
- PostgreSQL 15 or newer

The backend Maven wrapper is included, so a separate Maven installation is not required.

## Local setup

### 1. Create a PostgreSQL database

Create an empty database named `print_audit_db`. For example, from a terminal with `psql` available:

```powershell
createdb -U postgres print_audit_db
```

By default, the backend connects to `jdbc:postgresql://127.0.0.1:5432/print_audit_db` with username `postgres` and password `1234`. These are development defaults; use environment variables to match your local PostgreSQL configuration:

```powershell
$env:DB_URL = "jdbc:postgresql://127.0.0.1:5432/print_audit_db"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-local-database-password"
```

The backend uses Hibernate schema updates at startup. [database/schema.sql](database/schema.sql) is also included as a database schema reference.

### 2. Install frontend and Python dependencies

From the repository root:

```powershell
Set-Location frontend
npm ci
Set-Location ..\ai-service
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

If Python 3.11 is installed under a different launcher name, create the virtual environment with that interpreter instead. The virtual printer uses the same `ai-service\.venv` environment.

### 3. Start the services

Run each service in its own PowerShell terminal, starting from the repository root unless a different directory is shown:

**Virtual printer**

```powershell
Set-Location virtual-printer
..\ai-service\.venv\Scripts\python.exe .\virtual_printer.py
```

**Anomaly service**

```powershell
Set-Location ai-service
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8001
```

**Backend API**

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in this terminal before starting the backend if your database differs from the development defaults.

**Frontend**

```powershell
Set-Location frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) after all services are running.

## Initial local login

On the first startup against an empty database, the backend seeds departments and an administrator account:

| Username | Password |
| --- | --- |
| `admin` | `Admin@2026` |

These are public development defaults, not secure production credentials. Change the password immediately when using a local installation. The bootstrap runs only when the database has no departments; an already initialized database will not be reseeded.

## Tests and builds

Run the backend tests:

```powershell
Set-Location backend
.\mvnw.cmd test
```

Build the frontend:

```powershell
npm run build:frontend
```

See [TEST_CASES.md](TEST_CASES.md) for the automated API tests and documented manual integration scenarios.

## Repository layout

```text
.
├── ai-service/       # FastAPI anomaly scoring service
├── backend/          # Spring Boot REST API and Maven wrapper
├── database/         # PostgreSQL schema reference
├── frontend/         # React and TypeScript web application
├── virtual-printer/  # Local raw TCP printer and SNMPv2c simulator
├── dev.ps1           # Windows multi-service development launcher
├── package.json      # Root convenience scripts
└── TEST_CASES.md     # Test scenarios and coverage notes
```
