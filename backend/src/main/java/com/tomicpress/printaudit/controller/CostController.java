package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.service.CostOptimizationService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/costs")
public class CostController {

    private final CostOptimizationService costService;

    public CostController(CostOptimizationService costService) {
        this.costService = costService;
    }

    @GetMapping("/departments")
    @PreAuthorize("hasAnyRole('MANAGEMENT','ADMIN','AUDITOR')")
    public List<Map<String, Object>> departmentCosts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        LocalDateTime start = startDate != null ? startDate.atStartOfDay() : LocalDate.now().minusDays(30).atStartOfDay();
        LocalDateTime end = endDate != null ? endDate.atTime(23, 59, 59) : LocalDateTime.now().plusDays(1);
        return costService.getDepartmentCostSummaries(start, end);
    }

    @GetMapping("/recommendations")
    @PreAuthorize("hasAnyRole('MANAGEMENT','ADMIN','AUDITOR')")
    public List<Map<String, Object>> recommendations() {
        return costService.getSmartRecommendations();
    }
}
