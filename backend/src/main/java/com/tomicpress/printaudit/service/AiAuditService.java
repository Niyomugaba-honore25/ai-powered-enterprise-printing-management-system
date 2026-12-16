package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.AuditAlertRepository;
import com.tomicpress.printaudit.repository.AuditCaseTimelineRepository;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class AiAuditService {

    private final AuditAlertRepository auditAlertRepository;
    private final AuditCaseTimelineRepository timelineRepository;
    private final PrintJobRepository printJobRepository;
    private final SecurityLogService securityLogService;
    private final NotificationService notificationService;

    @Value("${app.ai.service-url:http://localhost:8001}")
    private String aiServiceUrl;

    @Value("${app.ai.enabled:true}")
    private boolean aiServiceEnabled;

    private final RestTemplate restTemplate = new RestTemplate();

    public AiAuditService(
            AuditAlertRepository auditAlertRepository,
            AuditCaseTimelineRepository timelineRepository,
            PrintJobRepository printJobRepository,
            SecurityLogService securityLogService,
            NotificationService notificationService) {
        this.auditAlertRepository = auditAlertRepository;
        this.timelineRepository = timelineRepository;
        this.printJobRepository = printJobRepository;
        this.securityLogService = securityLogService;
        this.notificationService = notificationService;
    }

    @Transactional
    public Optional<AuditAlert> analyzeJob(PrintJob job) {
        if (auditAlertRepository.findByPrintJobId(job.getId()).isPresent()) {
            return auditAlertRepository.findByPrintJobId(job.getId());
        }

        int totalPages = job.getPages() * job.getCopies();
        List<PrintJob> userHistory = printJobRepository.findByUserIdOrderBySubmittedAtDesc(job.getUser().getId())
                .stream()
                .filter(j -> !j.getId().equals(job.getId()))
                .toList();

        double avgUserPages = userHistory.stream()
                .mapToInt(j -> j.getPages() * j.getCopies())
                .average()
                .orElse(25.0);
        if (avgUserPages < 10.0) avgUserPages = 15.0;

        long totalUserJobs = Math.max(1, userHistory.size());
        long cancelledJobs = userHistory.stream().filter(j -> j.getStatus() == JobStatus.CANCELLED).count();
        double cancelRatio = (double) cancelledJobs / totalUserJobs;

        LocalDateTime time = job.getSubmittedAt() != null ? job.getSubmittedAt() : LocalDateTime.now();
        int hour = time.getHour();
        boolean isAfterHours = hour >= 20 || hour < 6 || time.getDayOfWeek() == DayOfWeek.SATURDAY || time.getDayOfWeek() == DayOfWeek.SUNDAY;

        long duplicateCount = printJobRepository.countByUserIdAndDocumentNameAndSubmittedAtAfter(
                job.getUser().getId(), job.getDocumentName(), time.minusHours(24));

        boolean crossDept = job.getDepartment() != null
                && job.getPrinter().getDepartment() != null
                && !job.getDepartment().getId().equals(job.getPrinter().getDepartment().getId());

        // 1. Try Python scikit-learn Isolation Forest microservice
        int riskScore = -1;
        String modelSource = "STATISTICAL_ZSCORE+RULES";
        List<String> triggeredRules = new ArrayList<>();

        if (aiServiceEnabled) {
            try {
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("total_pages", totalPages);
                payload.put("user_avg_pages", avgUserPages);
                payload.put("hour_of_day", hour);
                payload.put("is_after_hours", isAfterHours ? 1 : 0);
                payload.put("is_color", job.getColorMode() == ColorMode.COLOR ? 1 : 0);
                payload.put("duplicate_count_24h", duplicateCount);
                payload.put("cancel_ratio", cancelRatio);
                payload.put("cross_department", crossDept ? 1 : 0);
                payload.put("is_cancelled", job.getStatus() == JobStatus.CANCELLED ? 1 : 0);

                ResponseEntity<Map> resp = restTemplate.postForEntity(aiServiceUrl + "/analyze", payload, Map.class);
                if (resp.getStatusCode().is2xxSuccessful() && resp.getBody() != null) {
                    Object scoreObj = resp.getBody().get("risk_score");
                    if (scoreObj instanceof Number num) {
                        riskScore = num.intValue();
                    }
                    Object sourceObj = resp.getBody().get("model_source");
                    if (sourceObj != null) modelSource = sourceObj.toString();
                    Object rulesObj = resp.getBody().get("triggered_rules");
                    if (rulesObj instanceof List<?> list) {
                        for (Object item : list) {
                            triggeredRules.add(item.toString());
                        }
                    }
                }
            } catch (Exception ignored) {
                // Fallback gracefully to built-in Java Z-score + rule scoring engine
            }
        }

        // 2. Fallback or rule enrichment if Python service wasn't reachable
        if (riskScore < 0) {
            int score = 10;
            double ratio = totalPages / avgUserPages;
            if (ratio >= 5.0 || totalPages >= 200) {
                score += 38;
                triggeredRules.add(String.format("Volume spike: %d pages (%.1fx user average of %.0f)", totalPages, ratio, avgUserPages));
            } else if (ratio >= 3.0 || totalPages >= 100) {
                score += 22;
                triggeredRules.add(String.format("Elevated page volume: %d pages (%.1fx normal)", totalPages, ratio));
            }
            if (isAfterHours) {
                score += 28;
                triggeredRules.add("After-hours / weekend printing activity (" + String.format("%02d:%02d", hour, time.getMinute()) + ")");
            }
            if (duplicateCount >= 3) {
                score += 24;
                triggeredRules.add("Repeated identical document printed " + duplicateCount + " times within 24h");
            }
            if (crossDept) {
                score += 18;
                triggeredRules.add("Cross-department printer used (" + job.getPrinter().getName() + ")");
            }
            if (cancelRatio >= 0.35 && totalPages >= 40) {
                score += 20;
                triggeredRules.add(String.format("High user cancellation pattern (%.0f%% cancelled)", cancelRatio * 100));
            }
            if (job.getColorMode() == ColorMode.COLOR && totalPages >= 80) {
                score += 15;
                triggeredRules.add("High-volume color print (" + totalPages + " pages)");
            }
            riskScore = Math.min(100, score);
        }

        if (riskScore < 40 && triggeredRules.isEmpty()) {
            return Optional.empty();
        }

        RiskLevel level = riskScore >= 70 ? RiskLevel.HIGH : (riskScore >= 40 ? RiskLevel.MEDIUM : RiskLevel.LOW);

        AuditAlert alert = new AuditAlert();
        alert.setPrintJob(job);
        alert.setUser(job.getUser());
        alert.setDepartment(job.getDepartment());
        alert.setRiskScore(riskScore);
        alert.setRiskLevel(level);
        alert.setModelSource(modelSource);
        alert.setTriggeredRules(triggeredRules.isEmpty() ? "Statistical deviation detected by Isolation Forest" : String.join(" | ", triggeredRules));
        alert.setStatus(AuditCaseStatus.OPEN);
        AuditAlert saved = auditAlertRepository.save(alert);

        AuditCaseTimeline entry = new AuditCaseTimeline();
        entry.setAuditAlert(saved);
        entry.setActorUsername("AUDIT_ENGINE");
        entry.setAction("ALERT_GENERATED");
        entry.setNote("Risk score " + riskScore + "/100 (" + level + "). Factors: " + saved.getTriggeredRules());
        timelineRepository.save(entry);

        String sev = level == RiskLevel.HIGH ? "CRITICAL" : "WARNING";
        String msg = job.getUser().getFullName() + " printed '" + job.getDocumentName() + "' (" + totalPages + " pgs) — Risk " + riskScore + "/100.";
        notificationService.notifyRole(Role.AUDITOR, "AUDIT_ALERT", sev, "Anomaly Flagged (" + level + ")", msg, "audits");
        notificationService.notifyRole(Role.ADMIN, "AUDIT_ALERT", sev, "Anomaly Flagged (" + level + ")", msg, "audits");

        return Optional.of(saved);
    }

    @Transactional
    public AuditAlert investigateCase(Long alertId, AuditCaseStatus newStatus, String note, String auditorUsername, String ipAddress) {
        AuditAlert alert = auditAlertRepository.findById(alertId)
                .orElseThrow(() -> new IllegalArgumentException("Audit alert not found"));

        if (newStatus != null) {
            alert.setStatus(newStatus);
        }
        alert.setAssignedAuditorUsername(auditorUsername);
        if (note != null && !note.isBlank()) {
            alert.setResolutionNote(note);
        }
        alert.setUpdatedAt(LocalDateTime.now());
        AuditAlert saved = auditAlertRepository.save(alert);

        AuditCaseTimeline timeline = new AuditCaseTimeline();
        timeline.setAuditAlert(saved);
        timeline.setActorUsername(auditorUsername);
        timeline.setAction(newStatus != null ? "STATUS_" + newStatus.name() : "NOTE_ADDED");
        timeline.setNote(note != null ? note : "Updated case status to " + saved.getStatus());
        timelineRepository.save(timeline);

        securityLogService.log(null, auditorUsername, "AUDIT_CASE_UPDATED",
                "/api/audits/" + alertId, "SUCCESS", ipAddress,
                "Status: " + saved.getStatus() + " | Note: " + (note != null ? note : ""));

        return saved;
    }

    public List<AuditCaseTimeline> getCaseTimeline(Long alertId) {
        return timelineRepository.findByAuditAlertIdOrderByCreatedAtAsc(alertId);
    }
}
