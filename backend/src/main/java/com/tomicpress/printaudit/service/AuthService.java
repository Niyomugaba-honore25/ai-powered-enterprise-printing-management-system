package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.config.JwtUtil;
import com.tomicpress.printaudit.dto.LoginRequest;
import com.tomicpress.printaudit.dto.LoginResponse;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.RolePermissionRepository;
import com.tomicpress.printaudit.repository.SecurityPolicyRepository;
import com.tomicpress.printaudit.repository.UserRepository;
import com.tomicpress.printaudit.repository.UserSessionRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserSessionRepository sessionRepository;
    private final RolePermissionRepository permissionRepository;
    private final SecurityPolicyRepository policyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final SecurityLogService securityLogService;
    private final NotificationService notificationService;
    private final EmailService emailService;

    private final Map<String, OtpChallenge> otpStore = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    private record OtpChallenge(String code, LocalDateTime expiresAt) {}

    public AuthService(
            UserRepository userRepository,
            UserSessionRepository sessionRepository,
            RolePermissionRepository permissionRepository,
            SecurityPolicyRepository policyRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            SecurityLogService securityLogService,
            NotificationService notificationService,
            EmailService emailService) {
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.permissionRepository = permissionRepository;
        this.policyRepository = policyRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.securityLogService = securityLogService;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    @Transactional
    public LoginResponse login(LoginRequest request, String ipAddress, String userAgent) {
        String username = request.getUsername() == null ? "" : request.getUsername().trim();
        String password = request.getPassword() == null ? "" : request.getPassword();

        if (username.isEmpty() || password.isEmpty()) {
            throw new IllegalArgumentException("Username and password are required");
        }

        User user = userRepository.findByUsername(username).orElse(null);

        if (user == null) {
            securityLogService.log(null, username, "LOGIN_FAILED", "/api/auth/login", "FAILURE", ipAddress, "Unknown username");
            throw new IllegalArgumentException("Invalid username or password");
        }

        if (user.getStatus() == UserStatus.SUSPENDED) {
            securityLogService.log(user.getId(), user.getUsername(), "LOGIN_BLOCKED", "/api/auth/login", "DENIED", ipAddress, "Account is suspended");
            throw new IllegalStateException("Your account is suspended. Contact the System Administrator.");
        }

        int maxFailures = getPolicyInt("MAX_FAILED_LOGINS", 5);
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            int attempts = user.getFailedAttempts() + 1;
            user.setFailedAttempts(attempts);
            if (attempts >= maxFailures) {
                user.setStatus(UserStatus.SUSPENDED);
                notificationService.notifyRole(Role.ADMIN, "SECURITY", "CRITICAL",
                        "Account Auto-Suspended: " + user.getUsername(),
                        "Suspended after " + attempts + " consecutive failed login attempts from " + ipAddress,
                        "security");
            }
            userRepository.save(user);
            securityLogService.log(user.getId(), user.getUsername(), "LOGIN_FAILED", "/api/auth/login", "FAILURE",
                    ipAddress, "Invalid password (attempt " + attempts + "/" + maxFailures + ")");
            throw new IllegalArgumentException("Invalid username or password");
        }

        boolean require2fa = Boolean.TRUE.equals(user.getTwoFactorEnabled());
        if (require2fa) {
            String providedOtp = request.getOtpCode();
            if (providedOtp == null || providedOtp.isBlank()) {
                String code = String.format("%06d", random.nextInt(1_000_000));
                otpStore.put(user.getUsername(), new OtpChallenge(code, LocalDateTime.now().plusMinutes(5)));

                boolean emailed = false;
                if (emailService.isMailEnabled()) {
                    try {
                        emailService.sendLoginOtp(user.getEmail(), user.getFullName(), code);
                        emailed = true;
                    } catch (Exception ex) {
                        // Keep the OTP valid so the admin can still authenticate using the server log fallback.
                        // This prevents lockout when SMTP is not configured in a local/dev environment.
                        securityLogService.log(user.getId(), user.getUsername(), "OTP_EMAIL_FAILED", "/api/auth/login", "FAILURE", ipAddress,
                                "OTP generated but email delivery failed: " + ex.getMessage());
                    }
                }

                LoginResponse challenge = new LoginResponse();
                challenge.setOtpRequired(true);
                // Expose OTP in response only when email delivery is disabled or unavailable (dev/fallback).
                if (!emailService.isMailEnabled() || !emailed) {
                    challenge.setTempOtpHint(code);
                }
                challenge.setUsername(user.getUsername());
                securityLogService.log(user.getId(), user.getUsername(), "OTP_ISSUED", "/api/auth/login", "SUCCESS", ipAddress,
                        emailed
                                ? "2FA verification requested; OTP emailed to " + maskEmail(user.getEmail())
                                : "2FA verification requested; email delivery unavailable, fallback OTP exposed for recovery");
                return challenge;
            }
            OtpChallenge expected = otpStore.get(user.getUsername());
            if (expected == null || expected.expiresAt().isBefore(LocalDateTime.now()) || !expected.code().equals(providedOtp.trim())) {
                securityLogService.log(user.getId(), user.getUsername(), "OTP_FAILED", "/api/auth/login", "FAILURE", ipAddress, "Invalid or expired OTP code");
                throw new IllegalArgumentException("Invalid or expired 2FA OTP code");
            }
            otpStore.remove(user.getUsername());
        }

        user.setFailedAttempts(0);
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        long ttlMinutes = getPolicyInt("SESSION_TIMEOUT_MINUTES", 60);
        String sessionId = UUID.randomUUID().toString();
        UserSession session = new UserSession();
        session.setId(sessionId);
        session.setUser(user);
        session.setIpAddress(ipAddress);
        session.setUserAgent(userAgent != null ? userAgent.substring(0, Math.min(250, userAgent.length())) : "Unknown");
        session.setExpiresAt(LocalDateTime.now().plusMinutes(ttlMinutes));
        session.setRevoked(false);
        sessionRepository.save(session);

        String token = jwtUtil.generateToken(sessionId, user.getId(), user.getUsername(), user.getRole().name(), ttlMinutes);

        List<String> permissions = permissionRepository.findByRole(user.getRole()).stream()
                .filter(p -> Boolean.TRUE.equals(p.getAllowed()))
                .map(RolePermission::getPermissionKey)
                .toList();

        securityLogService.log(user.getId(), user.getUsername(), "LOGIN_SUCCESS", "/api/auth/login", "SUCCESS", ipAddress,
                "Role: " + user.getRole() + ", Session: " + sessionId);

        LoginResponse response = new LoginResponse();
        response.setOtpRequired(false);
        response.setToken(token);
        response.setSessionId(sessionId);
        response.setUserId(user.getId());
        response.setUsername(user.getUsername());
        response.setFullName(user.getFullName());
        response.setEmail(user.getEmail());
        response.setRole(user.getRole());
        if (user.getDepartment() != null) {
            response.setDepartmentId(user.getDepartment().getId());
            response.setDepartmentName(user.getDepartment().getName());
        }
        response.setPermissions(permissions);
        return response;
    }

    @Transactional
    public void logout(String sessionId, String username, String ipAddress) {
        if (sessionId != null) {
            sessionRepository.findById(sessionId).ifPresent(s -> {
                s.setRevoked(true);
                s.setRevokedBy(username);
                sessionRepository.save(s);
            });
        }
        securityLogService.log(null, username, "LOGOUT", "/api/auth/logout", "SUCCESS", ipAddress, "User logged out");
    }

    @Transactional
    public void revokeSession(String sessionId, String adminUsername, String ipAddress) {
        UserSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Session not found"));
        session.setRevoked(true);
        session.setRevokedBy(adminUsername);
        sessionRepository.save(session);
        securityLogService.log(session.getUser().getId(), adminUsername, "SESSION_TERMINATED",
                "/api/security/sessions/" + sessionId, "SUCCESS", ipAddress,
                "Terminated session for user " + session.getUser().getUsername());
    }

    private int getPolicyInt(String key, int defaultValue) {
        return policyRepository.findByPolicyKey(key)
                .map(p -> {
                    try {
                        return Integer.parseInt(p.getPolicyValue().trim());
                    } catch (NumberFormatException e) {
                        return defaultValue;
                    }
                })
                .orElse(defaultValue);
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String maskedLocal = local.length() <= 2 ? local.charAt(0) + "*" : local.substring(0, 2) + "***";
        return maskedLocal + "@" + parts[1];
    }
}
