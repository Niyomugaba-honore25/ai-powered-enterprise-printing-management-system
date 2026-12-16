# Enterprise Print Tracking & Auditing System — Test Cases

This document records the functional, security, integration, and UI test cases for **PrintAudit Enterprise**. Automated integration tests matching TC-01 through TC-07 are implemented in `backend/src/test/java/com/tomicpress/printaudit/PrintAuditApplicationTests.java` and executed via Maven (`.\mvnw.cmd test`).

---

## Automated Integration & Security Test Cases (`PrintAuditApplicationTests`)

| Test ID | Module | Scenario & Steps | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Core API & Auth Gate | 1. Send `GET /api/health` without token.<br>2. Send `GET /api/printers` without token. | `/api/health` returns `200 OK` (`status: UP`); protected `/api/printers` returns `401 Unauthorized`. | Automated (JUnit) |
| **TC-02** | Initial Provisioning | 1. Authenticate as seeded `admin` (`Admin@2026`).<br>2. Query `GET /api/org/users`. | 1-step JWT authentication succeeds without OTP block; only `admin` (`ROLE_ADMIN`) exists initially. | Automated (JUnit) |
| **TC-03** | Admin User Creation & RBAC | 1. `admin` creates `USER`, `IT_ADMIN`, and `AUDITOR` accounts via `POST /api/org/users`.<br>2. Log in with each created account.<br>3. Verify `USER` attempts to read `/api/security/logs` and create users. | All newly created staff accounts authenticate cleanly. `USER` receives `403 Forbidden` on Admin endpoints; `IT_ADMIN` accesses `/api/printers/alerts`; `AUDITOR` accesses `/api/audits`. | Automated (JUnit) |
| **TC-04** | Print Jobs & Queue Control | 1. Authenticated `USER` submits `POST /api/jobs` (`10` pages, `2` copies, `BW`, `duplex=true`, `priority=HIGH`).<br>2. Pause job via `POST /api/jobs/{id}/pause`.<br>3. Resume job via `POST /api/jobs/{id}/resume`. | Job created with `status=QUEUED` and positive RWF `estimatedCost`. Pause sets `PAUSED`; resume returns status to `QUEUED`. | Automated (JUnit) |
| **TC-05** | Virtual Printer & Fault Control | 1. Read `GET /api/virtual-printer/state`.<br>2. Trigger `POST /api/virtual-printer/test-print`.<br>3. Trigger `PAPER_JAM` then `REFILL_AND_RESTORE` via `POST /api/virtual-printer/control`. | Returns `127.0.0.1` Virtual Printer (`Virtual Test Printer (9100)`), queues test sheet, transitions status to `ERROR` (`ERR_PAPER_JAM_TRAY_2`), and restores `ONLINE`. | Automated (JUnit) |
| **TC-06** | BI Analytics & Exports | 1. Query `GET /api/reports/bi-summary`.<br>2. Download `GET /api/reports/export/pdf?type=OPERATIONAL`.<br>3. Download `GET /api/reports/export/excel?type=FINANCIAL`. | Returns department cost array, valid PDF binary (`print-audit-*.pdf`), and valid Excel `.xlsx` binary (`> 500` bytes each). | Automated (JUnit) |
| **TC-07** | Security & Notifications | 1. Attempt login with invalid password.<br>2. Query `GET /api/security/encryption-status` as Admin.<br>3. Query `GET /api/notifications` and call `POST /api/notifications/read-all`. | Invalid credentials rejected (`401 Unauthorized`); encryption reports `AES-256-GCM (Active)`; notifications list returns array and marks read. | Automated (JUnit) |

---

## Live End-to-End UI & Hardware Protocol Test Cases

| Test ID | Area | Procedure | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-08** | Homepage Showcase & Auth UI | Open `http://localhost:5173`. Observe image slider, CMYK transitions, language switcher (`EN`/`FR`/`RW`), theme toggle (`Light`/`Dark`), and Backend API Connection badge. | Sliding printer/analytics images cycle automatically; manual slide arrows/thumbnails switch slides; API status shows `Connected`; no hardcoded demo user passwords appear. |
| **TC-09** | Dashboard Visuals & Localization | Sign in as `admin` (`Admin@2026`). Verify hero image (`dashboard-hero.jpg`), KPI drill-down cards, empty-state handling, and switch languages `EN` -> `FR` -> `RW` and `Light` -> `Dark`. | Dashboard renders cleanly with the latest showcase image, balanced KPI cards, crisp Light & Dark themes, and all labels translated across English, French, and Kinyarwanda. |
| **TC-10** | Live SNMPv2c Telemetry | Start `virtual_printer.py` (`TCP 9100` + `UDP 1161`). Open **Virtual Printer (Test)** or call `POST /api/printers/{id}/poll-snmp`. | Returns `snmpReachable: true`, `mode: LIVE_SNMPv2c`, live toner/paper levels, page counter, and latency in milliseconds. |
| **TC-11** | Live Notification Delivery | Submit a test print job via Virtual Printer; inspect top-right notification bell badge and dropdown. | Unread badge increments automatically, toast alert appears, and clicking a notification navigates directly to the linked tab. |
| **TC-12** | PostgreSQL Persistence | Inspect `print_audit_db` tables (`users`, `departments`, `printers`, `print_jobs`, `notifications`) after restarts. | Database persists Admin credentials, departments, printers, print jobs, cost records, and security logs across backend restarts. |
