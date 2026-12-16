package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.config.CustomUserDetails;
import com.tomicpress.printaudit.dto.LoginRequest;
import com.tomicpress.printaudit.dto.LoginResponse;
import com.tomicpress.printaudit.entity.User;
import com.tomicpress.printaudit.repository.RolePermissionRepository;
import com.tomicpress.printaudit.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService authService;
    private final RolePermissionRepository permissionRepository;

    public AuthController(AuthService authService, RolePermissionRepository permissionRepository) {
        this.authService = authService;
        this.permissionRepository = permissionRepository;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP", "system", "Enterprise Print Tracking & Auditing API");
    }

    @PostMapping("/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpReq) {
        return authService.login(request, httpReq.getRemoteAddr(), httpReq.getHeader("User-Agent"));
    }

    @PostMapping("/auth/logout")
    public Map<String, String> logout(Authentication auth, HttpServletRequest httpReq) {
        if (auth != null) {
            String sessionId = auth.getCredentials() != null ? auth.getCredentials().toString() : null;
            authService.logout(sessionId, auth.getName(), httpReq.getRemoteAddr());
        }
        return Map.of("message", "Logged out successfully");
    }

    @GetMapping("/auth/me")
    public LoginResponse me(Authentication auth) {
        CustomUserDetails details = (CustomUserDetails) auth.getPrincipal();
        User u = details.getUser();
        LoginResponse res = new LoginResponse();
        res.setUserId(u.getId());
        res.setUsername(u.getUsername());
        res.setFullName(u.getFullName());
        res.setEmail(u.getEmail());
        res.setRole(u.getRole());
        if (u.getDepartment() != null) {
            res.setDepartmentId(u.getDepartment().getId());
            res.setDepartmentName(u.getDepartment().getName());
        }
        res.setPermissions(permissionRepository.findByRole(u.getRole()).stream()
                .filter(p -> Boolean.TRUE.equals(p.getAllowed()))
                .map(p -> p.getPermissionKey())
                .toList());
        return res;
    }
}
