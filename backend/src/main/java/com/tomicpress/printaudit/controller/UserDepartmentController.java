package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.dto.UserRequest;
import com.tomicpress.printaudit.entity.Department;
import com.tomicpress.printaudit.entity.User;
import com.tomicpress.printaudit.entity.UserStatus;
import com.tomicpress.printaudit.service.UserDepartmentService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/org")
public class UserDepartmentController {

    private final UserDepartmentService orgService;

    public UserDepartmentController(UserDepartmentService orgService) {
        this.orgService = orgService;
    }

    @GetMapping("/departments")
    public List<Department> listDepartments() {
        return orgService.getAllDepartments();
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    public Department createDepartment(@RequestBody Department dept, Authentication auth, HttpServletRequest httpReq) {
        return orgService.saveDepartment(null, dept, auth.getName(), httpReq.getRemoteAddr());
    }

    @PutMapping("/departments/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Department updateDepartment(@PathVariable Long id, @RequestBody Department dept, Authentication auth, HttpServletRequest httpReq) {
        return orgService.saveDepartment(id, dept, auth.getName(), httpReq.getRemoteAddr());
    }

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT','AUDITOR','IT_ADMIN')")
    public List<User> listUsers() {
        return orgService.getAllUsers();
    }

    @PostMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public User createUser(@Valid @RequestBody UserRequest req, Authentication auth, HttpServletRequest httpReq) {
        return orgService.createOrUpdateUser(null, req, auth.getName(), httpReq.getRemoteAddr());
    }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public User updateUser(@PathVariable Long id, @Valid @RequestBody UserRequest req, Authentication auth, HttpServletRequest httpReq) {
        return orgService.createOrUpdateUser(id, req, auth.getName(), httpReq.getRemoteAddr());
    }

    @PatchMapping("/users/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public User toggleUserStatus(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth, HttpServletRequest httpReq) {
        UserStatus status = UserStatus.valueOf(body.get("status").toUpperCase());
        return orgService.toggleStatus(id, status, auth.getName(), httpReq.getRemoteAddr());
    }

    @PostMapping("/users/bulk-import")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> bulkImport(@RequestBody Map<String, String> body, Authentication auth, HttpServletRequest httpReq) {
        return orgService.bulkImportCsv(body.getOrDefault("csv", ""), auth.getName(), httpReq.getRemoteAddr());
    }

    @GetMapping("/users/activity-summary")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT','AUDITOR')")
    public List<Map<String, Object>> activitySummary() {
        return orgService.getUserActivitySummary();
    }
}
