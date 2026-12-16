package com.tomicpress.printaudit.dto;

import com.tomicpress.printaudit.entity.Role;
import com.tomicpress.printaudit.entity.UserStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class UserRequest {
    @NotBlank
    private String fullName;
    @NotBlank
    private String username;
    @NotBlank @Email
    private String email;
    private String password;
    @NotNull
    private Role role;
    private Long departmentId;
    private UserStatus status = UserStatus.ACTIVE;
    private Integer monthlyPageQuota = 1000;
    private Boolean twoFactorEnabled = false;

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public Long getDepartmentId() { return departmentId; }
    public void setDepartmentId(Long departmentId) { this.departmentId = departmentId; }
    public UserStatus getStatus() { return status; }
    public void setStatus(UserStatus status) { this.status = status; }
    public Integer getMonthlyPageQuota() { return monthlyPageQuota; }
    public void setMonthlyPageQuota(Integer monthlyPageQuota) { this.monthlyPageQuota = monthlyPageQuota; }
    public Boolean getTwoFactorEnabled() { return twoFactorEnabled; }
    public void setTwoFactorEnabled(Boolean twoFactorEnabled) { this.twoFactorEnabled = twoFactorEnabled; }
}
