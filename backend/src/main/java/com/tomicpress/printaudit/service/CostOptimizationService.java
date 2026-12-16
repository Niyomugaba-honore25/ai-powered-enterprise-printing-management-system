package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.CostRecordRepository;
import com.tomicpress.printaudit.repository.DepartmentRepository;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class CostOptimizationService {

    private final CostRecordRepository costRecordRepository;
    private final DepartmentRepository departmentRepository;
    private final PrintJobRepository printJobRepository;
    private final UserRepository userRepository;

    public CostOptimizationService(
            CostRecordRepository costRecordRepository,
            DepartmentRepository departmentRepository,
            PrintJobRepository printJobRepository,
            UserRepository userRepository) {
        this.costRecordRepository = costRecordRepository;
        this.departmentRepository = departmentRepository;
        this.printJobRepository = printJobRepository;
        this.userRepository = userRepository;
    }

    public BigDecimal estimateJobCost(Printer printer, int pages, int copies, ColorMode colorMode, boolean duplex) {
        int totalImpressions = pages * copies;
        BigDecimal rate = (colorMode == ColorMode.COLOR)
                ? printer.getCostPerColorPage()
                : printer.getCostPerBwPage();
        BigDecimal baseCost = rate.multiply(BigDecimal.valueOf(totalImpressions));
        if (duplex) {
            // Duplex saves paper sheets (~10% effective paper/impression cost reduction)
            baseCost = baseCost.multiply(new BigDecimal("0.90"));
        }
        return baseCost.setScale(2, RoundingMode.HALF_UP);
    }

    public int calculatePaperSheets(int pages, int copies, boolean duplex) {
        int sheetsPerCopy = duplex ? (int) Math.ceil(pages / 2.0) : pages;
        return sheetsPerCopy * copies;
    }

    @Transactional
    public CostRecord recordJobCost(PrintJob job) {
        Optional<CostRecord> existing = costRecordRepository.findByPrintJobId(job.getId());
        if (existing.isPresent()) {
            return existing.get();
        }
        int sheets = calculatePaperSheets(job.getPages(), job.getCopies(), Boolean.TRUE.equals(job.getDuplex()));
        int impressions = job.getPages() * job.getCopies();
        double tonerPerPageMl = job.getColorMode() == ColorMode.COLOR ? 0.085 : 0.032;
        BigDecimal tonerMl = BigDecimal.valueOf(impressions * tonerPerPageMl).setScale(3, RoundingMode.HALF_UP);
        BigDecimal totalCost = estimateJobCost(job.getPrinter(), job.getPages(), job.getCopies(), job.getColorMode(), Boolean.TRUE.equals(job.getDuplex()));

        CostRecord record = new CostRecord();
        record.setPrintJob(job);
        record.setUser(job.getUser());
        record.setDepartment(job.getDepartment());
        record.setPaperSheetsUsed(sheets);
        record.setEstimatedTonerMl(tonerMl);
        record.setTotalCost(totalCost);
        record.setRecordedAt(job.getCompletedAt() != null ? job.getCompletedAt() : LocalDateTime.now());
        return costRecordRepository.save(record);
    }

    public List<Map<String, Object>> getDepartmentCostSummaries(LocalDateTime start, LocalDateTime end) {
        List<Department> departments = departmentRepository.findAll();
        List<CostRecord> records = costRecordRepository.findByRecordedAtBetweenOrderByRecordedAtDesc(start, end);

        List<Map<String, Object>> result = new ArrayList<>();
        for (Department dept : departments) {
            List<CostRecord> deptRecords = records.stream()
                    .filter(r -> r.getDepartment() != null && r.getDepartment().getId().equals(dept.getId()))
                    .toList();

            BigDecimal actualSpent = deptRecords.stream()
                    .map(CostRecord::getTotalCost)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            int sheets = deptRecords.stream().mapToInt(CostRecord::getPaperSheetsUsed).sum();
            BigDecimal tonerMl = deptRecords.stream()
                    .map(CostRecord::getEstimatedTonerMl)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            double utilizationPct = dept.getMonthlyBudget().compareTo(BigDecimal.ZERO) > 0
                    ? actualSpent.multiply(BigDecimal.valueOf(100))
                        .divide(dept.getMonthlyBudget(), 1, RoundingMode.HALF_UP).doubleValue()
                    : 0.0;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("departmentId", dept.getId());
            item.put("departmentName", dept.getName());
            item.put("departmentCode", dept.getCode());
            item.put("monthlyBudget", dept.getMonthlyBudget());
            item.put("actualSpent", actualSpent);
            item.put("remainingBudget", dept.getMonthlyBudget().subtract(actualSpent));
            item.put("utilizationPct", utilizationPct);
            item.put("alertThresholdPct", dept.getAlertThresholdPct());
            item.put("overThreshold", utilizationPct >= dept.getAlertThresholdPct());
            item.put("paperSheetsUsed", sheets);
            item.put("tonerMlUsed", tonerMl);
            item.put("jobCount", deptRecords.size());
            result.add(item);
        }
        return result;
    }

    public List<Map<String, Object>> getSmartRecommendations() {
        List<PrintJob> completed = printJobRepository.findAllByOrderBySubmittedAtDesc().stream()
                .filter(j -> j.getStatus() == JobStatus.COMPLETED)
                .toList();

        List<Map<String, Object>> recs = new ArrayList<>();

        long simplexJobs = completed.stream().filter(j -> !Boolean.TRUE.equals(j.getDuplex()) && j.getPages() >= 4).count();
        if (simplexJobs > 0) {
            int potentialSheetsSaved = completed.stream()
                    .filter(j -> !Boolean.TRUE.equals(j.getDuplex()) && j.getPages() >= 4)
                    .mapToInt(j -> (j.getPages() / 2) * j.getCopies())
                    .sum();
            recs.add(Map.of(
                    "id", "REC_DUPLEX",
                    "category", "PAPER_SAVINGS",
                    "priority", "HIGH",
                    "title", "Enforce Default Duplex Printing",
                    "description", simplexJobs + " multi-page jobs were printed single-sided. Switching default to double-sided saves ~" + potentialSheetsSaved + " paper sheets.",
                    "estimatedMonthlySavingsRwf", potentialSheetsSaved * 15
            ));
        }

        long colorJobs = completed.stream().filter(j -> j.getColorMode() == ColorMode.COLOR).count();
        if (!completed.isEmpty() && (colorJobs * 100.0 / completed.size()) > 30.0) {
            BigDecimal colorSpend = completed.stream()
                    .filter(j -> j.getColorMode() == ColorMode.COLOR)
                    .map(PrintJob::getEstimatedCost)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            recs.add(Map.of(
                    "id", "REC_BW_DRAFTS",
                    "category", "TONER_SAVINGS",
                    "priority", "HIGH",
                    "title", "Restrict Color Printing for Internal Drafts",
                    "description", String.format("%.0f%% of completed jobs used Color mode. Requiring B&W for internal reports/drafts cuts toner expenses by up to 60%%.", (colorJobs * 100.0 / completed.size())),
                    "estimatedMonthlySavingsRwf", colorSpend.multiply(new BigDecimal("0.45")).intValue()
            ));
        }

        // Heavy user quota alerts
        for (User u : userRepository.findAll()) {
            int usedPages = completed.stream()
                    .filter(j -> j.getUser().getId().equals(u.getId()))
                    .mapToInt(j -> j.getPages() * j.getCopies())
                    .sum();
            if (u.getMonthlyPageQuota() > 0 && usedPages >= u.getMonthlyPageQuota() * 0.75) {
                recs.add(Map.of(
                        "id", "REC_QUOTA_" + u.getId(),
                        "category", "USER_QUOTA",
                        "priority", usedPages >= u.getMonthlyPageQuota() ? "HIGH" : "MEDIUM",
                        "title", "Quota Review Needed: " + u.getFullName(),
                        "description", u.getFullName() + " has used " + usedPages + " / " + u.getMonthlyPageQuota() + " monthly quota pages. Consider tightening quota or reviewing batch jobs.",
                        "estimatedMonthlySavingsRwf", Math.max(5000, (usedPages - u.getMonthlyPageQuota() / 2) * 25)
                ));
            }
        }

        recs.add(Map.of(
                "id", "REC_ROUTING",
                "category", "DEVICE_ROUTING",
                "priority", "MEDIUM",
                "title", "Route High-Volume B&W Jobs to Workhorse Laser Printers",
                "description", "Jobs over 50 pages routed to high-capacity B&W printers reduce cost per page from 35 RWF to 18 RWF.",
                "estimatedMonthlySavingsRwf", 42000
        ));

        return recs;
    }
}
