package com.tomicpress.printaudit.dto;

import com.tomicpress.printaudit.entity.Role;
import java.util.List;

public class LoginResponse {
    private boolean otpRequired;
    private String tempOtpHint;
    private String token;
    private String sessionId;
    private Long userId;
    private String username;
    private String fullName;
    private String email;
    private Role role;
    private Long departmentId;
    private String departmentName;
    private List<String> permissions;

    public boolean isOtpRequired() { return otpRequired; }
    public void setOtpRequired(boolean otpRequired) { this.otpRequired = otpRequired; }
    public String getTempOtpHint() { return tempOtpHint; }
    public void setTempOtpHint(String tempOtpHint) { this.tempOtpHint = tempOtpHint; }
    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }
    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public Long getDepartmentId() { return departmentId; }
    public void setDepartmentId(Long departmentId) { this.departmentId = departmentId; }
    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }
    public List<String> getPermissions() { return permissions; }
    public void setPermissions(List<String> permissions) { this.permissions = permissions; }
}
