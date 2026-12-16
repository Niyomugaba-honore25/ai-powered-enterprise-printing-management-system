package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.dto.AuditDecisionRequest;
import com.tomicpress.printaudit.entity.AuditAlert;
import com.tomicpress.printaudit.entity.AuditCaseTimeline;
import com.tomicpress.printaudit.repository.AuditAlertRepository;
import com.tomicpress.printaudit.service.AiAuditService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/audits")
public class AuditController {

    private final AuditAlertRepository auditAlertRepository;
    private final AiAuditService aiAuditService;

    public AuditController(AuditAlertRepository auditAlertRepository, AiAuditService aiAuditService) {
        this.auditAlertRepository = auditAlertRepository;
        this.aiAuditService = aiAuditService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('AUDITOR','ADMIN','MANAGEMENT')")
    public List<AuditAlert> listAlerts() {
        return auditAlertRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/{id}/investigate")
    @PreAuthorize("hasAnyRole('AUDITOR','ADMIN')")
    public AuditAlert investigate(
            @PathVariable Long id,
            @RequestBody AuditDecisionRequest req,
            Authentication auth,
            HttpServletRequest httpReq) {
        return aiAuditService.investigateCase(id, req.getStatus(), req.getNote(), auth.getName(), httpReq.getRemoteAddr());
    }

    @GetMapping("/{id}/timeline")
    @PreAuthorize("hasAnyRole('AUDITOR','ADMIN','MANAGEMENT')")
    public List<AuditCaseTimeline> timeline(@PathVariable Long id) {
        return aiAuditService.getCaseTimeline(id);
    }
}
