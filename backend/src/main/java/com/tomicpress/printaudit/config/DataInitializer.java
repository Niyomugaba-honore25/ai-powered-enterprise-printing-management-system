package com.tomicpress.printaudit.config;

import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.*;
import com.tomicpress.printaudit.service.CostOptimizationService;
import com.tomicpress.printaudit.service.EncryptionService;
import com.tomicpress.printaudit.service.NotificationService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final RolePermissionRepository permissionRepository;
    private final SecurityPolicyRepository policyRepository;
    private final PrinterRepository printerRepository;
    private final PrinterAlertRepository printerAlertRepository;
    private final PrintJobRepository printJobRepository;
    private final JobStatusHistoryRepository historyRepository;
    private final AuditAlertRepository auditAlertRepository;
    private final AuditCaseTimelineRepository timelineRepository;
    private final SecurityLogRepository securityLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final EncryptionService encryptionService;
    private final CostOptimizationService costService;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    public DataInitializer(
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            RolePermissionRepository permissionRepository,
            SecurityPolicyRepository policyRepository,
            PrinterRepository printerRepository,
            PrinterAlertRepository printerAlertRepository,
            PrintJobRepository printJobRepository,
            JobStatusHistoryRepository historyRepository,
            AuditAlertRepository auditAlertRepository,
            AuditCaseTimelineRepository timelineRepository,
            SecurityLogRepository securityLogRepository,
            PasswordEncoder passwordEncoder,
            EncryptionService encryptionService,
            CostOptimizationService costService,
            NotificationRepository notificationRepository,
            NotificationService notificationService) {
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.permissionRepository = permissionRepository;
        this.policyRepository = policyRepository;
        this.printerRepository = printerRepository;
        this.printerAlertRepository = printerAlertRepository;
        this.printJobRepository = printJobRepository;
        this.historyRepository = historyRepository;
        this.auditAlertRepository = auditAlertRepository;
        this.timelineRepository = timelineRepository;
        this.securityLogRepository = securityLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.encryptionService = encryptionService;
        this.costService = costService;
        this.notificationRepository = notificationRepository;
        this.notificationService = notificationService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        ensureVirtualPrinterExists();
        ensureInitialNotificationsExist();
        if (departmentRepository.count() > 0) {
            return;
        }

        // 1. Departments
        Department fin = createDept("Finance & Accounting", "FIN", "350000.00", 80);
        Department ops = createDept("Operations & Production", "OPS", "850000.00", 85);
        Department client = createDept("Client Services", "CLIENT", "450000.00", 80);
        Department hr = createDept("Human Resources", "HR", "200000.00", 75);
        Department it = createDept("IT & Security", "IT", "250000.00", 80);

        // 2. Admin-only initial credentials (other users are created by Admin)
        User admin = createUser("System Administrator", "admin", "admin@printaudit.local", "Admin@2026", Role.ADMIN, it, 2000);
        admin.setTwoFactorEnabled(false);
        userRepository.save(admin);

        // 3. RBAC Permission Matrix
        seedPermissions();

        // 4. Security Policies
        seedPolicy("SESSION_TIMEOUT_MINUTES", "60", "JWT & database session expiration timeout in minutes");
        seedPolicy("MAX_FAILED_LOGINS", "5", "Suspend user account after consecutive failed password attempts");
        seedPolicy("AES_DOCUMENT_ENCRYPTION", "ENABLED", "Encrypt uploaded document previews with AES-256-GCM");
        seedPolicy("DEFAULT_DUPLEX_POLICY", "RECOMMENDED", "Encourage double-sided printing to save 40% paper");

        // 5. Networked Printers
        createPrinter("Canon imageRUNNER Fin-01", "Canon iR-ADV C5560i", "10.20.1.11", "Floor 1 - Finance Wing", fin, true, true, PrinterStatus.ONLINE, 84, 78, 14250L, "25.00", "95.00");
        createPrinter("Ricoh Pro Ops-02", "Ricoh Pro C5300s", "10.20.2.20", "Ground Floor - Main Hall", ops, true, true, PrinterStatus.ONLINE, 72, 65, 58920L, "18.00", "75.00");
        Printer p3 = createPrinter("HP LaserJet Client-03", "HP LaserJet Enterprise M611", "10.20.1.34", "Floor 1 - Client Desk", client, false, true, PrinterStatus.LOW_SUPPLIES, 12, 48, 22410L, "20.00", "85.00");
        createPrinter("Kyocera ECOSYS HR-04", "Kyocera P3155dn", "10.20.3.15", "Floor 2 - HR Office", hr, false, true, PrinterStatus.ONLINE, 91, 88, 7640L, "22.00", "90.00");
        createPrinter("Epson WorkForce Color-05", "Epson WF-C878R", "10.20.2.45", "Ground Floor - Design Lab", ops, true, true, PrinterStatus.ONLINE, 67, 82, 19300L, "30.00", "110.00");

        PrinterAlert lowTonerAlert = new PrinterAlert();
        lowTonerAlert.setPrinter(p3);
        lowTonerAlert.setAlertType("LOW_TONER");
        lowTonerAlert.setSeverity("WARNING");
        lowTonerAlert.setMessage("HP LaserJet Client-03 toner critically low (12%). Replace cartridge soon.");
        printerAlertRepository.save(lowTonerAlert);

        // 6. Initial Security Log
        logSecurity(admin, "SYSTEM_BOOTSTRAP", "/system/init", "SUCCESS", "127.0.0.1", "Initialized Enterprise Print Tracking & Auditing Platform");
    }

    private void ensureVirtualPrinterExists() {
        if (printerRepository.findByIpAddress("127.0.0.1").isEmpty()) {
            Department dept = departmentRepository.findByCode("IT").orElse(null);
            createPrinter(
                    "Virtual Test Printer (9100)",
                    "Virtual JetDirect RAW-9100",
                    "127.0.0.1",
                    "Virtual Test Lab - Localhost:9100",
                    dept,
                    true,
                    true,
                    PrinterStatus.ONLINE,
                    98,
                    95,
                    0L,
                    "20.00",
                    "80.00"
            );
        }
    }

    private void ensureInitialNotificationsExist() {
        if (notificationRepository.count() == 0) {
            notificationService.notifyRole(Role.IT_ADMIN, "PRINTER_ALERT", "WARNING",
                    "Low Toner on HP LaserJet Client-03",
                    "Toner level dropped to 12%. Schedule replacement.", "printers");
            notificationService.notifyRole(Role.ADMIN, "SECURITY", "INFO",
                    "SNMPv2c & AES-256 Monitoring Active",
                    "All modules and real-time notifications are operational.", "security");
            notificationService.notifyRole(Role.MANAGEMENT, "BUDGET_ALERT", "INFO",
                    "Cost Optimization Tips Ready",
                    "Review duplex & B&W savings recommendations in Cost Optimization.", "costs");
        }
    }

    private Department createDept(String name, String code, String budget, int threshold) {
        Department d = new Department();
        d.setName(name);
        d.setCode(code);
        d.setMonthlyBudget(new BigDecimal(budget));
        d.setAlertThresholdPct(threshold);
        return departmentRepository.save(d);
    }

    private User createUser(String fullName, String username, String email, String rawPass, Role role, Department dept, int quota) {
        User u = new User();
        u.setFullName(fullName);
        u.setUsername(username);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPass));
        u.setRole(role);
        u.setDepartment(dept);
        u.setStatus(UserStatus.ACTIVE);
        u.setMonthlyPageQuota(quota);
        return userRepository.save(u);
    }

    private Printer createPrinter(String name, String model, String ip, String loc, Department dept,
                                  boolean color, boolean duplex, PrinterStatus status, int toner, int paper,
                                  long counter, String bwCost, String colorCost) {
        Printer p = new Printer();
        p.setName(name);
        p.setModel(model);
        p.setIpAddress(ip);
        p.setLocation(loc);
        p.setDepartment(dept);
        p.setSupportsColor(color);
        p.setSupportsDuplex(duplex);
        p.setStatus(status);
        p.setTonerLevelPct(toner);
        p.setPaperLevelPct(paper);
        p.setTotalPageCounter(counter);
        p.setCostPerBwPage(new BigDecimal(bwCost));
        p.setCostPerColorPage(new BigDecimal(colorCost));
        return printerRepository.save(p);
    }

    private PrintJob createCompletedJob(User user, Department dept, Printer printer, String docName,
                                        int pages, int copies, ColorMode color, boolean duplex, LocalDateTime time) {
        String preview = "PrintAudit Enterprise\nDocument: " + docName + "\nAuthor: " + user.getFullName() + "\nDepartment: " + dept.getName();
        PrintJob job = new PrintJob();
        job.setUser(user);
        job.setDepartment(dept);
        job.setPrinter(printer);
        job.setDocumentName(docName);
        job.setDocumentType("PDF");
        job.setEncryptedContent(encryptionService.encrypt(preview));
        job.setFileHash(encryptionService.sha256Hex(preview.getBytes(StandardCharsets.UTF_8)));
        job.setPages(pages);
        job.setCopies(copies);
        job.setColorMode(color);
        job.setDuplex(duplex);
        job.setPaperSize("A4");
        job.setPriority(JobPriority.NORMAL);
        job.setQueuePosition(1);
        job.setStatus(JobStatus.COMPLETED);
        job.setEstimatedSeconds(Math.max(5, pages / 2));
        job.setEstimatedCost(costService.estimateJobCost(printer, pages, copies, color, duplex));
        job.setSubmittedAt(time);
        job.setStartedAt(time.plusSeconds(3));
        job.setCompletedAt(time.plusSeconds(12));
        PrintJob saved = printJobRepository.save(job);

        JobStatusHistory h = new JobStatusHistory();
        h.setPrintJob(saved);
        h.setOldStatus("QUEUED");
        h.setNewStatus("COMPLETED");
        h.setChangedByUsername(user.getUsername());
        h.setNote("Historical print record");
        h.setChangedAt(time.plusSeconds(12));
        historyRepository.save(h);

        costService.recordJobCost(saved);
        return saved;
    }

    private void createSeededAuditAlert(PrintJob job, int score, RiskLevel level, String source, String rules,
                                        AuditCaseStatus status, String auditorUsername, String note) {
        AuditAlert alert = new AuditAlert();
        alert.setPrintJob(job);
        alert.setUser(job.getUser());
        alert.setDepartment(job.getDepartment());
        alert.setRiskScore(score);
        alert.setRiskLevel(level);
        alert.setModelSource(source);
        alert.setTriggeredRules(rules);
        alert.setStatus(status);
        alert.setAssignedAuditorUsername(auditorUsername);
        alert.setResolutionNote(note);
        alert.setCreatedAt(job.getSubmittedAt().plusSeconds(15));
        alert.setUpdatedAt(job.getSubmittedAt().plusHours(1));
        AuditAlert saved = auditAlertRepository.save(alert);

        AuditCaseTimeline t1 = new AuditCaseTimeline();
        t1.setAuditAlert(saved);
        t1.setActorUsername("AI_AUDIT_ENGINE");
        t1.setAction("ALERT_GENERATED");
        t1.setNote("Risk score " + score + "/100 (" + level + "). " + rules);
        t1.setCreatedAt(saved.getCreatedAt());
        timelineRepository.save(t1);

        if (auditorUsername != null) {
            AuditCaseTimeline t2 = new AuditCaseTimeline();
            t2.setAuditAlert(saved);
            t2.setActorUsername(auditorUsername);
            t2.setAction("STATUS_" + status.name());
            t2.setNote(note);
            t2.setCreatedAt(saved.getUpdatedAt());
            timelineRepository.save(t2);
        }
    }

    private void seedPermissions() {
        List<Object[]> matrix = List.of(
                new Object[]{Role.USER, "SUBMIT_PRINT_JOB", "Submit documents & manage own print queue", true},
                new Object[]{Role.IT_ADMIN, "MANAGE_PRINTERS", "Add/edit printers, monitor health & resolve faults", true},
                new Object[]{Role.IT_ADMIN, "REORDER_GLOBAL_QUEUE", "Reorder and manage organization print queue", true},
                new Object[]{Role.AUDITOR, "INVESTIGATE_AI_ALERTS", "Review AI risk scores, add notes & resolve cases", true},
                new Object[]{Role.MANAGEMENT, "VIEW_COST_AND_BI", "View department budgets, savings & BI dashboards", true},
                new Object[]{Role.MANAGEMENT, "EXPORT_REPORTS", "Generate and export PDF/Excel reports", true},
                new Object[]{Role.ADMIN, "MANAGE_USERS_DEPTS", "Create/suspend users, CSV import & manage departments", true},
                new Object[]{Role.ADMIN, "MANAGE_SECURITY_POLICIES", "Configure RBAC matrix, policies & revoke sessions", true}
        );
        for (Object[] row : matrix) {
            RolePermission rp = new RolePermission();
            rp.setRole((Role) row[0]);
            rp.setPermissionKey((String) row[1]);
            rp.setDescription((String) row[2]);
            rp.setAllowed((Boolean) row[3]);
            permissionRepository.save(rp);
        }
    }

    private void seedPolicy(String key, String value, String desc) {
        SecurityPolicy p = new SecurityPolicy();
        p.setPolicyKey(key);
        p.setPolicyValue(value);
        p.setDescription(desc);
        p.setUpdatedBy("SYSTEM");
        policyRepository.save(p);
    }

    private void logSecurity(User user, String action, String resource, String status, String ip, String details) {
        SecurityLog log = new SecurityLog();
        log.setUserId(user != null ? user.getId() : null);
        log.setUsername(user != null ? user.getUsername() : "unknown");
        log.setAction(action);
        log.setResource(resource);
        log.setStatus(status);
        log.setIpAddress(ip);
        log.setDetails(details);
        securityLogRepository.save(log);
    }
}
