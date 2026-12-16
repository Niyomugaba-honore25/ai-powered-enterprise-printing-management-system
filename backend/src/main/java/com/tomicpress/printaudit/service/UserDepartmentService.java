package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.dto.UserRequest;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.CostRecordRepository;
import com.tomicpress.printaudit.repository.DepartmentRepository;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class UserDepartmentService {

    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final PrintJobRepository printJobRepository;
    private final CostRecordRepository costRecordRepository;
    private final PasswordEncoder passwordEncoder;
    private final SecurityLogService securityLogService;

    public UserDepartmentService(
            UserRepository userRepository,
            DepartmentRepository departmentRepository,
            PrintJobRepository printJobRepository,
            CostRecordRepository costRecordRepository,
            PasswordEncoder passwordEncoder,
            SecurityLogService securityLogService) {
        this.userRepository = userRepository;
        this.departmentRepository = departmentRepository;
        this.printJobRepository = printJobRepository;
        this.costRecordRepository = costRecordRepository;
        this.passwordEncoder = passwordEncoder;
        this.securityLogService = securityLogService;
    }

    public List<Department> getAllDepartments() {
        return departmentRepository.findAll();
    }

    @Transactional
    public Department saveDepartment(Long id, Department input, String actor, String ipAddress) {
        Department dept = (id != null)
                ? departmentRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Department not found"))
                : new Department();
        dept.setName(input.getName().trim());
        dept.setCode(input.getCode().trim().toUpperCase());
        if (input.getMonthlyBudget() != null) dept.setMonthlyBudget(input.getMonthlyBudget());
        if (input.getAlertThresholdPct() != null) dept.setAlertThresholdPct(input.getAlertThresholdPct());
        Department saved = departmentRepository.save(dept);
        securityLogService.log(null, actor, id == null ? "DEPARTMENT_CREATED" : "DEPARTMENT_UPDATED",
                "/api/org/departments", "SUCCESS", ipAddress, "Department: " + saved.getName());
        return saved;
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    @Transactional
    public User createOrUpdateUser(Long id, UserRequest req, String actor, String ipAddress) {
        User user;
        if (id != null) {
            user = userRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("User not found"));
        } else {
            if (userRepository.existsByUsername(req.getUsername().trim())) {
                throw new IllegalArgumentException("Username already exists: " + req.getUsername());
            }
            if (userRepository.existsByEmail(req.getEmail().trim())) {
                throw new IllegalArgumentException("Email already exists: " + req.getEmail());
            }
            user = new User();
            String rawPass = (req.getPassword() != null && !req.getPassword().isBlank()) ? req.getPassword() : "Print@2026";
            user.setPasswordHash(passwordEncoder.encode(rawPass));
        }

        user.setFullName(req.getFullName().trim());
        user.setUsername(req.getUsername().trim());
        user.setEmail(req.getEmail().trim());
        user.setRole(req.getRole());
        if (req.getDepartmentId() != null) {
            Department dept = departmentRepository.findById(req.getDepartmentId())
                    .orElseThrow(() -> new IllegalArgumentException("Department not found"));
            user.setDepartment(dept);
        } else {
            user.setDepartment(null);
        }
        if (req.getStatus() != null) {
            user.setStatus(req.getStatus());
            if (req.getStatus() == UserStatus.ACTIVE) {
                user.setFailedAttempts(0);
            }
        }
        if (req.getMonthlyPageQuota() != null) user.setMonthlyPageQuota(req.getMonthlyPageQuota());
        if (req.getTwoFactorEnabled() != null) user.setTwoFactorEnabled(req.getTwoFactorEnabled());
        if (id != null && req.getPassword() != null && !req.getPassword().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        }

        User saved = userRepository.save(user);
        securityLogService.log(saved.getId(), actor, id == null ? "USER_CREATED" : "USER_UPDATED",
                "/api/org/users", "SUCCESS", ipAddress,
                "User " + saved.getUsername() + " role=" + saved.getRole() + " status=" + saved.getStatus());
        return saved;
    }

    @Transactional
    public User toggleStatus(Long userId, UserStatus status, String actor, String ipAddress) {
        User user = userRepository.findById(userId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        user.setStatus(status);
        if (status == UserStatus.ACTIVE) {
            user.setFailedAttempts(0);
        }
        User saved = userRepository.save(user);
        securityLogService.log(user.getId(), actor, "USER_STATUS_CHANGED",
                "/api/org/users/" + userId, "SUCCESS", ipAddress,
                user.getUsername() + " -> " + status);
        return saved;
    }

    @Transactional
    public Map<String, Object> bulkImportCsv(String csvContent, String actor, String ipAddress) {
        String[] lines = csvContent.split("\\r?\\n");
        int imported = 0;
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();
            if (line.isEmpty() || (i == 0 && line.toLowerCase().contains("username"))) continue;
            String[] cols = line.split(",");
            if (cols.length < 4) {
                errors.add("Line " + (i + 1) + ": expected fullName,username,email,role[,departmentCode]");
                continue;
            }
            try {
                UserRequest req = new UserRequest();
                req.setFullName(cols[0].trim());
                req.setUsername(cols[1].trim());
                req.setEmail(cols[2].trim());
                req.setRole(Role.valueOf(cols[3].trim().toUpperCase()));
                if (cols.length >= 5 && !cols[4].trim().isEmpty()) {
                    departmentRepository.findByCode(cols[4].trim().toUpperCase())
                            .ifPresent(d -> req.setDepartmentId(d.getId()));
                }
                req.setPassword("Print@2026");
                createOrUpdateUser(null, req, actor, ipAddress);
                imported++;
            } catch (Exception e) {
                errors.add("Line " + (i + 1) + ": " + e.getMessage());
            }
        }
        return Map.of("imported", imported, "errors", errors);
    }

    public List<Map<String, Object>> getUserActivitySummary() {
        List<User> users = userRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (User u : users) {
            List<PrintJob> jobs = printJobRepository.findByUserIdOrderBySubmittedAtDesc(u.getId());
            List<CostRecord> costs = costRecordRepository.findByUserIdOrderByRecordedAtDesc(u.getId());
            int totalPages = jobs.stream()
                    .filter(j -> j.getStatus() == JobStatus.COMPLETED)
                    .mapToInt(j -> j.getPages() * j.getCopies()).sum();
            BigDecimal totalCost = costs.stream().map(CostRecord::getTotalCost).reduce(BigDecimal.ZERO, BigDecimal::add);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("userId", u.getId());
            item.put("fullName", u.getFullName());
            item.put("username", u.getUsername());
            item.put("role", u.getRole());
            item.put("departmentName", u.getDepartment() != null ? u.getDepartment().getName() : "-");
            item.put("status", u.getStatus());
            item.put("jobCount", jobs.size());
            item.put("totalPages", totalPages);
            item.put("monthlyPageQuota", u.getMonthlyPageQuota());
            item.put("totalCost", totalCost);
            result.add(item);
        }
        return result;
    }
}
