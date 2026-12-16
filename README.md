# PrintAudit Enterprise — Print Tracking, Telemetry & Auditing System

**Enterprise Final Year Project** built with **React + TypeScript + Tailwind CSS**, **Spring Boot 3 (Java 21 target)**, **PostgreSQL 19**, and a **Python Virtual Network Printer (`TCP 9100` + `SNMPv2c UDP 1161`) & Statistical Anomaly Engine**.

---

## Key Capabilities

1. **Print Job Submission & Live Queue (Module 1)**
   - Central print portal with priority scheduling (`LOW`, `NORMAL`, `HIGH`, `URGENT`), real-time RWF cost & completion-time estimation, AES-256-GCM encrypted content previews, and pause / resume / cancel queue controls.
2. **Printer Fleet & SNMPv2c Network Telemetry (Module 2)**
   - Tracks networked printers (`ONLINE`, `LOW_SUPPLIES`, `PAPER_JAM`, `OFFLINE`), toner & paper tray levels, page counters, live `SNMPv2c` OID polling (`1.3.6.1.2.1...`), and automated fault alerts.
3. **Anomaly Scoring & Audit Investigation (Module 3)**
   - Policy rules and Python anomaly scoring evaluate print events (`0–100` risk score) to flag after-hours printing, oversized color bursts, or duplicate high-volume jobs with a structured auditor review timeline.
4. **Resource & Cost Optimization (Module 4)**
   - Calculates per-department print spend in RWF (B&W vs. Color, Duplex savings), compares monthly budget vs. actuals, and highlights actionable savings recommendations.
5. **Security, RBAC & Session Control (Module 5)**
   - Strict 5-role RBAC permission matrix (`USER`, `IT_ADMIN`, `AUDITOR`, `MANAGEMENT`, `ADMIN`), BCrypt password hashing, database-backed JWT session tracking & revocation, AES-256-GCM encryption posture, and audit logs.
6. **Reporting & Business Intelligence (Module 6)**
   - Interactive filters across date ranges and departments with live previews and 1-click **PDF** and **Excel (`.xlsx`)** report exports.
7. **Users & Departments Governance (Module 7)**
   - Admin-only initial login; **only Admin** creates staff accounts (`Create User Account` on Dashboard or **Users & Departments**), assigns RBAC roles and monthly page quotas, and supports bulk CSV import.
8. **Virtual Network Printer Simulator (Port `9100` + SNMP `1161`)**
   - Full live hardware simulator supporting TCP raw spooling, SNMPv2c MIB responses, paper jam / low-toner / offline fault simulation, and test print output inspection.
9. **Multi-Language & Theme Support + Real-Time Notifications**
   - Instant **English (`EN`)**, **French (`FR`)**, and **Kinyarwanda (`RW`)** switching, **Light / Dark** theme toggle, and a live notification bell with unread badges and toasts.

---

## Project Architecture

```text
c:\FINAL YEAR PROJECT
├── frontend/               # React + TypeScript + Vite + Tailwind + Recharts (port 5173)
├── backend/                # Spring Boot 3 REST API + JPA + JWT + iText PDF + POI Excel (port 8080)
├── virtual-printer/        # Python TCP 9100 + SNMPv2c UDP 1161 virtual printer daemon
├── ai-service/             # Python FastAPI anomaly scoring service (port 8001)
├── database/               # PostgreSQL relational schema (schema.sql)
├── TEST_CASES.md           # Functional, security, and integration test matrix
├── dev.ps1                 # Unified local launcher script
└── package.json            # Root npm scripts (`npm run dev`, builds)
```

---

## Initial Administrator Access

For security, **only the System Administrator account is pre-seeded** on first startup. All employee, IT Admin, Auditor, and Management accounts are provisioned by Admin inside the application.

| Role | Username | Default Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **System Admin** | `admin` | `Admin@2026` | Full platform control, user provisioning, RBAC policies, security logs, and all modules |

---

## Prerequisites & Setup

- **Java JDK 21+** (`JAVA_HOME` configured; Maven Wrapper `backend\mvnw.cmd` included)
- **Node.js 18+** and `npm`
- **PostgreSQL 15+** with database `print_audit_db`
  - Default datasource config in `backend/src/main/resources/application.yml`:
    - URL: `jdbc:postgresql://127.0.0.1:5432/print_audit_db`
    - Username: `postgres`
    - Password: `1234` (override via `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`)
- **Python 3.11+** (venv in `ai-service\.venv` used by both `ai-service` and `virtual-printer`)

---

## Running the Application

### Option 1: One-Command Launch from Root (VS Code Terminal)
```powershell
npm run dev
```
This runs `dev.ps1`, starting:
1. Virtual Printer (`tcp://127.0.0.1:9100`, `udp://127.0.0.1:1161`)
2. Anomaly Scoring Service (`http://127.0.0.1:8001`)
3. Spring Boot Backend (`http://127.0.0.1:8080`)
4. React Vite Frontend (`http://localhost:5173`)

### Option 2: Manual Startup per Service
```powershell
# 1. Virtual Printer
cd virtual-printer
..\ai-service\.venv\Scripts\python.exe virtual_printer.py

# 2. Anomaly Service
cd ai-service
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8001

# 3. Spring Boot Backend
cd backend
.\mvnw.cmd spring-boot:run

# 4. React Frontend
cd frontend
npm run dev
```

Open **`http://localhost:5173`** and sign in with `admin` / `Admin@2026`.

---

## Running Automated Tests

```powershell
cd backend
.\mvnw.cmd test
```

See [TEST_CASES.md](TEST_CASES.md) for the complete list of automated JUnit integration tests (`TC-01` – `TC-07`) and live system test cases (`TC-08` – `TC-12`).

---

## Screenshots

Application screenshots captured across Light/Dark themes and all modules are saved to the Desktop screenshots folder (`%USERPROFILE%\Desktop\PrintAudit_Screenshots\`) and documented alongside this README.
