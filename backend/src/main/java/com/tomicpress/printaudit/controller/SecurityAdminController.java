package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.RolePermissionRepository;
import com.tomicpress.printaudit.repository.SecurityLogRepository;
import com.tomicpress.printaudit.repository.SecurityPolicyRepository;
import com.tomicpress.printaudit.repository.UserSessionRepository;
import com.tomicpress.printaudit.service.AuthService;
import com.tomicpress.printaudit.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/security")
@PreAuthorize("hasRole('ADMIN')")
public class SecurityAdminController {

    private final RolePermissionRepository permissionRepository;
    private final UserSessionRepository sessionRepository;
    private final SecurityLogRepository securityLogRepository;
    private final SecurityPolicyRepository policyRepository;
    private final AuthService authService;
    private final SecurityLogService securityLogService;

    public SecurityAdminController(
            RolePermissionRepository permissionRepository,
            UserSessionRepository sessionRepository,
            SecurityLogRepository securityLogRepository,
            SecurityPolicyRepository policyRepository,
            AuthService authService,
            SecurityLogService securityLogService) {
        this.permissionRepository = permissionRepository;
        this.sessionRepository = sessionRepository;
        this.securityLogRepository = securityLogRepository;
        this.policyRepository = policyRepository;
        this.authService = authService;
        this.securityLogService = securityLogService;
    }

    @GetMapping("/permissions")
    public List<RolePermission> permissions() {
        return permissionRepository.findAll();
    }

    @PutMapping("/permissions/{id}")
    public RolePermission togglePermission(@PathVariable Long id, @RequestBody Map<String, Boolean> body, Authentication auth, HttpServletRequest httpReq) {
        RolePermission perm = permissionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Permission not found"));
        perm.setAllowed(Boolean.TRUE.equals(body.get("allowed")));
        RolePermission saved = permissionRepository.save(perm);
        securityLogService.log(null, auth.getName(), "RBAC_PERMISSION_UPDATED",
                "/api/security/permissions/" + id, "SUCCESS", httpReq.getRemoteAddr(),
                perm.getRole() + ":" + perm.getPermissionKey() + " -> " + perm.getAllowed());
        return saved;
    }

    @GetMapping("/sessions")
    public List<UserSession> sessions() {
        return sessionRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/sessions/{sessionId}/revoke")
    public Map<String, String> revokeSession(@PathVariable String sessionId, Authentication auth, HttpServletRequest httpReq) {
        authService.revokeSession(sessionId, auth.getName(), httpReq.getRemoteAddr());
        return Map.of("message", "Session terminated");
    }

    @GetMapping("/logs")
    public List<SecurityLog> logs() {
        return securityLogRepository.findTop200ByOrderByCreatedAtDesc();
    }

    @GetMapping("/policies")
    public List<SecurityPolicy> policies() {
        return policyRepository.findAll();
    }

    @PutMapping("/policies/{id}")
    public SecurityPolicy updatePolicy(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth, HttpServletRequest httpReq) {
        SecurityPolicy policy = policyRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Policy not found"));
        policy.setPolicyValue(body.get("policyValue"));
        policy.setUpdatedBy(auth.getName());
        policy.setUpdatedAt(LocalDateTime.now());
        SecurityPolicy saved = policyRepository.save(policy);
        securityLogService.log(null, auth.getName(), "SECURITY_POLICY_UPDATED",
                "/api/security/policies/" + id, "SUCCESS", httpReq.getRemoteAddr(),
                policy.getPolicyKey() + " = " + policy.getPolicyValue());
        return saved;
    }

    @GetMapping("/encryption-status")
    public Map<String, Object> encryptionStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("documentContentEncryption", "AES-256-GCM (Active)");
        status.put("passwordHashing", "BCrypt (Strength 10)");
        status.put("transportToken", "JWT HMAC-SHA256 + DB Session Tracking");
        status.put("fileIntegrity", "SHA-256 Digest Verification");
        status.put("activeSessionsCount", sessionRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(s -> !Boolean.TRUE.equals(s.getRevoked()) && s.getExpiresAt().isAfter(LocalDateTime.now()))
                .count());
        return status;
    }
}
