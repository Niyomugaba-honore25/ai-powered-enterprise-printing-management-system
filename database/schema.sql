-- ============================================================================
-- AI-Powered Enterprise Print Tracking and Auditing System
-- Collaboration: AUCA & TOMIC PRESS RWANDA Ltd (Kigali)
-- Database: PostgreSQL (print_audit_db)
-- ============================================================================

-- 1. Departments (Module 7)
CREATE TABLE IF NOT EXISTS departments (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    code VARCHAR(30) NOT NULL UNIQUE,
    monthly_budget NUMERIC(12, 2) NOT NULL DEFAULT 500000.00,
    alert_threshold_pct INTEGER NOT NULL DEFAULT 80,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users (Module 5 & Module 7)
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    username VARCHAR(80) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('USER', 'IT_ADMIN', 'AUDITOR', 'MANAGEMENT', 'ADMIN')),
    department_id BIGINT REFERENCES departments(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    monthly_page_quota INTEGER NOT NULL DEFAULT 1000,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. RBAC Permission Matrix (Module 5)
CREATE TABLE IF NOT EXISTS role_permissions (
    id BIGSERIAL PRIMARY KEY,
    role VARCHAR(30) NOT NULL,
    permission_key VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    allowed BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (role, permission_key)
);

-- 4. Active Sessions (Module 5 - Session Management)
CREATE TABLE IF NOT EXISTS user_sessions (
    id VARCHAR(64) PRIMARY KEY, -- JWT ID (jti)
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address VARCHAR(64),
    user_agent VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_by VARCHAR(80)
);

-- 5. Security Audit Trail & Access Logs (Module 5)
CREATE TABLE IF NOT EXISTS security_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(80),
    action VARCHAR(100) NOT NULL,
    resource VARCHAR(150),
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS', 'FAILURE', 'DENIED')),
    ip_address VARCHAR(64),
    details TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Security Policies & Encryption Config (Module 5)
CREATE TABLE IF NOT EXISTS security_policies (
    id BIGSERIAL PRIMARY KEY,
    policy_key VARCHAR(100) NOT NULL UNIQUE,
    policy_value VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    updated_by VARCHAR(80),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Network Printers (Module 2)
CREATE TABLE IF NOT EXISTS printers (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    model VARCHAR(120) NOT NULL,
    ip_address VARCHAR(64) NOT NULL UNIQUE,
    location VARCHAR(150) NOT NULL,
    department_id BIGINT REFERENCES departments(id) ON DELETE SET NULL,
    supports_color BOOLEAN NOT NULL DEFAULT TRUE,
    supports_duplex BOOLEAN NOT NULL DEFAULT TRUE,
    snmp_community VARCHAR(64) DEFAULT 'public',
    status VARCHAR(30) NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE', 'OFFLINE', 'ERROR', 'LOW_SUPPLIES')),
    toner_level_pct INTEGER NOT NULL DEFAULT 100,
    paper_level_pct INTEGER NOT NULL DEFAULT 100,
    total_page_counter BIGINT NOT NULL DEFAULT 0,
    cost_per_bw_page NUMERIC(10, 2) NOT NULL DEFAULT 25.00,
    cost_per_color_page NUMERIC(10, 2) NOT NULL DEFAULT 100.00,
    last_error_code VARCHAR(100),
    last_polled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Printer Fault & Supply Alerts (Module 2)
CREATE TABLE IF NOT EXISTS printer_alerts (
    id BIGSERIAL PRIMARY KEY,
    printer_id BIGINT NOT NULL REFERENCES printers(id) ON DELETE CASCADE,
    alert_type VARCHAR(40) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
    message VARCHAR(255) NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by VARCHAR(80),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

-- 9. Print Jobs & Queue (Module 1)
CREATE TABLE IF NOT EXISTS print_jobs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    department_id BIGINT REFERENCES departments(id) ON DELETE SET NULL,
    printer_id BIGINT NOT NULL REFERENCES printers(id) ON DELETE RESTRICT,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(50) NOT NULL DEFAULT 'PDF',
    encrypted_content TEXT,
    file_hash VARCHAR(128),
    pages INTEGER NOT NULL CHECK (pages > 0),
    copies INTEGER NOT NULL DEFAULT 1 CHECK (copies > 0),
    color_mode VARCHAR(10) NOT NULL CHECK (color_mode IN ('BW', 'COLOR')),
    duplex BOOLEAN NOT NULL DEFAULT TRUE,
    paper_size VARCHAR(20) NOT NULL DEFAULT 'A4',
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
    queue_position INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'PRINTING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED')),
    estimated_seconds INTEGER NOT NULL DEFAULT 10,
    estimated_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- 10. Job Status History Log (Module 1)
CREATE TABLE IF NOT EXISTS job_status_history (
    id BIGSERIAL PRIMARY KEY,
    print_job_id BIGINT NOT NULL REFERENCES print_jobs(id) ON DELETE CASCADE,
    old_status VARCHAR(20),
    new_status VARCHAR(20) NOT NULL,
    changed_by_username VARCHAR(80),
    note VARCHAR(255),
    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. Resource & Cost Records (Module 4)
CREATE TABLE IF NOT EXISTS cost_records (
    id BIGSERIAL PRIMARY KEY,
    print_job_id BIGINT NOT NULL UNIQUE REFERENCES print_jobs(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    department_id BIGINT REFERENCES departments(id) ON DELETE SET NULL,
    paper_sheets_used INTEGER NOT NULL,
    estimated_toner_ml NUMERIC(10, 3) NOT NULL,
    total_cost NUMERIC(12, 2) NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 12. AI Audit & Fraud Alerts (Module 3)
CREATE TABLE IF NOT EXISTS audit_alerts (
    id BIGSERIAL PRIMARY KEY,
    print_job_id BIGINT NOT NULL UNIQUE REFERENCES print_jobs(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    department_id BIGINT REFERENCES departments(id) ON DELETE SET NULL,
    risk_score INTEGER NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
    risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH')),
    model_source VARCHAR(80) NOT NULL,
    triggered_rules TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'INVESTIGATING', 'CONFIRMED_MISUSE', 'DISMISSED', 'ESCALATED')),
    assigned_auditor_username VARCHAR(80),
    resolution_note TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 13. Audit Investigation Timeline (Module 3)
CREATE TABLE IF NOT EXISTS audit_case_timeline (
    id BIGSERIAL PRIMARY KEY,
    audit_alert_id BIGINT NOT NULL REFERENCES audit_alerts(id) ON DELETE CASCADE,
    actor_username VARCHAR(80) NOT NULL,
    action VARCHAR(60) NOT NULL,
    note TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_print_jobs_user ON print_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_print_jobs_status ON print_jobs(status);
CREATE INDEX IF NOT EXISTS idx_print_jobs_submitted ON print_jobs(submitted_at);
CREATE INDEX IF NOT EXISTS idx_audit_alerts_status ON audit_alerts(status);
CREATE INDEX IF NOT EXISTS idx_security_logs_created ON security_logs(created_at);

-- 14. Real-Time User & Role Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    target_role VARCHAR(30),
    category VARCHAR(40) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'INFO',
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    link_tab VARCHAR(40) NOT NULL DEFAULT 'dashboard',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_role ON notifications(recipient_user_id, target_role, is_read);
