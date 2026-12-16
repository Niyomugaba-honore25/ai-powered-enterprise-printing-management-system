package com.tomicpress.printaudit.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.*;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class ReportExportService {

    private final PrintJobRepository printJobRepository;
    private final CostRecordRepository costRecordRepository;
    private final AuditAlertRepository auditAlertRepository;
    private final PrinterRepository printerRepository;
    private final CostOptimizationService costService;

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    public ReportExportService(
            PrintJobRepository printJobRepository,
            CostRecordRepository costRecordRepository,
            AuditAlertRepository auditAlertRepository,
            PrinterRepository printerRepository,
            CostOptimizationService costService) {
        this.printJobRepository = printJobRepository;
        this.costRecordRepository = costRecordRepository;
        this.auditAlertRepository = auditAlertRepository;
        this.printerRepository = printerRepository;
        this.costService = costService;
    }

    public Map<String, Object> getBiSummary(LocalDateTime start, LocalDateTime end, Long departmentId) {
        List<PrintJob> jobs = (departmentId != null)
                ? printJobRepository.findByDepartmentIdAndSubmittedAtBetweenOrderBySubmittedAtDesc(departmentId, start, end)
                : printJobRepository.findBySubmittedAtBetweenOrderBySubmittedAtDesc(start, end);

        List<CostRecord> costs = (departmentId != null)
                ? costRecordRepository.findByDepartmentIdAndRecordedAtBetween(departmentId, start, end)
                : costRecordRepository.findByRecordedAtBetweenOrderByRecordedAtDesc(start, end);

        List<AuditAlert> alerts = auditAlertRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(a -> !a.getCreatedAt().isBefore(start) && !a.getCreatedAt().isAfter(end))
                .filter(a -> departmentId == null || (a.getDepartment() != null && a.getDepartment().getId().equals(departmentId)))
                .toList();

        long totalJobs = jobs.size();
        long completedJobs = jobs.stream().filter(j -> j.getStatus() == JobStatus.COMPLETED).count();
        long failedJobs = jobs.stream().filter(j -> j.getStatus() == JobStatus.FAILED).count();
        long queuedJobs = jobs.stream().filter(j -> j.getStatus() == JobStatus.QUEUED || j.getStatus() == JobStatus.PRINTING).count();
        long totalPages = jobs.stream()
                .filter(j -> j.getStatus() == JobStatus.COMPLETED)
                .mapToLong(j -> (long) j.getPages() * j.getCopies()).sum();
        BigDecimal totalCost = costs.stream().map(CostRecord::getTotalCost).reduce(BigDecimal.ZERO, BigDecimal::add);
        long colorPages = jobs.stream()
                .filter(j -> j.getStatus() == JobStatus.COMPLETED && j.getColorMode() == ColorMode.COLOR)
                .mapToLong(j -> (long) j.getPages() * j.getCopies()).sum();
        long bwPages = totalPages - colorPages;

        // Daily trend
        Map<LocalDate, Map<String, Object>> trendMap = new TreeMap<>();
        for (PrintJob job : jobs) {
            LocalDate day = job.getSubmittedAt().toLocalDate();
            Map<String, Object> dayStat = trendMap.computeIfAbsent(day, d -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("date", d.toString());
                m.put("pages", 0L);
                m.put("cost", BigDecimal.ZERO);
                m.put("jobs", 0L);
                return m;
            });
            dayStat.put("jobs", ((Long) dayStat.get("jobs")) + 1);
            if (job.getStatus() == JobStatus.COMPLETED) {
                dayStat.put("pages", ((Long) dayStat.get("pages")) + ((long) job.getPages() * job.getCopies()));
                dayStat.put("cost", ((BigDecimal) dayStat.get("cost")).add(job.getEstimatedCost()));
            }
        }

        // Top printers usage
        Map<String, Long> printerUsage = new LinkedHashMap<>();
        for (PrintJob j : jobs) {
            if (j.getStatus() == JobStatus.COMPLETED) {
                printerUsage.merge(j.getPrinter().getName(), (long) j.getPages() * j.getCopies(), Long::sum);
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalJobs", totalJobs);
        res.put("completedJobs", completedJobs);
        res.put("failedJobs", failedJobs);
        res.put("activeQueueJobs", queuedJobs);
        res.put("totalPages", totalPages);
        res.put("colorPages", colorPages);
        res.put("bwPages", bwPages);
        res.put("totalCost", totalCost);
        res.put("anomaliesDetected", alerts.size());
        res.put("openAnomalies", alerts.stream().filter(a -> a.getStatus() == AuditCaseStatus.OPEN || a.getStatus() == AuditCaseStatus.INVESTIGATING).count());
        res.put("dailyTrend", new ArrayList<>(trendMap.values()));
        res.put("departmentCosts", costService.getDepartmentCostSummaries(start, end));
        res.put("printerUsage", printerUsage.entrySet().stream()
                .map(e -> Map.of("printer", e.getKey(), "pages", e.getValue()))
                .toList());
        return res;
    }

    public List<List<String>> buildReportRows(String reportType, LocalDateTime start, LocalDateTime end, Long departmentId) {
        List<List<String>> rows = new ArrayList<>();
        switch (reportType.toUpperCase()) {
            case "FINANCIAL" -> {
                rows.add(List.of("Department", "Code", "Monthly Budget (RWF)", "Actual Spent (RWF)", "Remaining (RWF)", "Utilization %", "Sheets Used", "Toner (mL)"));
                for (Map<String, Object> d : costService.getDepartmentCostSummaries(start, end)) {
                    if (departmentId != null && !Objects.equals(d.get("departmentId"), departmentId)) continue;
                    rows.add(List.of(
                            String.valueOf(d.get("departmentName")),
                            String.valueOf(d.get("departmentCode")),
                            String.valueOf(d.get("monthlyBudget")),
                            String.valueOf(d.get("actualSpent")),
                            String.valueOf(d.get("remainingBudget")),
                            String.valueOf(d.get("utilizationPct")) + "%",
                            String.valueOf(d.get("paperSheetsUsed")),
                            String.valueOf(d.get("tonerMlUsed"))
                    ));
                }
            }
            case "AUDIT" -> {
                rows.add(List.of("Alert ID", "User", "Department", "Document", "Risk Score", "Risk Level", "Status", "Triggered Rules", "Created At"));
                for (AuditAlert a : auditAlertRepository.findAllByOrderByCreatedAtDesc()) {
                    if (a.getCreatedAt().isBefore(start) || a.getCreatedAt().isAfter(end)) continue;
                    if (departmentId != null && (a.getDepartment() == null || !a.getDepartment().getId().equals(departmentId))) continue;
                    rows.add(List.of(
                            String.valueOf(a.getId()),
                            a.getUser().getFullName(),
                            a.getDepartment() != null ? a.getDepartment().getName() : "-",
                            a.getPrintJob().getDocumentName(),
                            a.getRiskScore() + "/100",
                            a.getRiskLevel().name(),
                            a.getStatus().name(),
                            a.getTriggeredRules() != null ? a.getTriggeredRules() : "",
                            a.getCreatedAt().format(DATE_FMT)
                    ));
                }
            }
            case "DEVICES" -> {
                rows.add(List.of("Printer Name", "Model", "IP Address", "Location", "Status", "Toner %", "Paper %", "Page Counter", "B&W Rate (RWF)"));
                for (Printer p : printerRepository.findAll()) {
                    rows.add(List.of(
                            p.getName(),
                            p.getModel(),
                            p.getIpAddress(),
                            p.getLocation(),
                            p.getStatus().name(),
                            p.getTonerLevelPct() + "%",
                            p.getPaperLevelPct() + "%",
                            String.valueOf(p.getTotalPageCounter()),
                            String.valueOf(p.getCostPerBwPage())
                    ));
                }
            }
            default -> { // OPERATIONAL
                rows.add(List.of("Job ID", "User", "Department", "Document", "Printer", "Total Pages", "Mode", "Status", "Cost (RWF)", "Submitted At"));
                List<PrintJob> jobs = (departmentId != null)
                        ? printJobRepository.findByDepartmentIdAndSubmittedAtBetweenOrderBySubmittedAtDesc(departmentId, start, end)
                        : printJobRepository.findBySubmittedAtBetweenOrderBySubmittedAtDesc(start, end);
                for (PrintJob j : jobs) {
                    rows.add(List.of(
                            String.valueOf(j.getId()),
                            j.getUser().getFullName(),
                            j.getDepartment() != null ? j.getDepartment().getName() : "-",
                            j.getDocumentName(),
                            j.getPrinter().getName(),
                            String.valueOf(j.getPages() * j.getCopies()),
                            j.getColorMode().name() + (Boolean.TRUE.equals(j.getDuplex()) ? "/Duplex" : "/Simplex"),
                            j.getStatus().name(),
                            String.valueOf(j.getEstimatedCost()),
                            j.getSubmittedAt().format(DATE_FMT)
                    ));
                }
            }
        }
        return rows;
    }

    public byte[] exportPdf(String reportType, LocalDateTime start, LocalDateTime end, Long departmentId) {
        List<List<String>> rows = buildReportRows(reportType, start, end, departmentId);
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 24, 24, 28, 28);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 15, new Color(15, 23, 42));
            Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 9, new Color(71, 85, 105));

            Paragraph title = new Paragraph("Enterprise Print Tracking & Auditing (" + reportType.toUpperCase() + " Report)", titleFont);
            title.setSpacingAfter(4);
            doc.add(title);

            Paragraph meta = new Paragraph("Period: " + start.format(DATE_FMT) + " to " + end.format(DATE_FMT) + " | Generated: " + LocalDateTime.now().format(DATE_FMT), subFont);
            meta.setSpacingAfter(12);
            doc.add(meta);

            List<String> headers = rows.get(0);
            PdfPTable table = new PdfPTable(headers.size());
            table.setWidthPercentage(100);

            Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8.5f, Color.WHITE);
            Font cellFont = FontFactory.getFont(FontFactory.HELVETICA, 8, new Color(30, 41, 59));

            for (String h : headers) {
                PdfPCell cell = new PdfPCell(new Phrase(h, headerFont));
                cell.setBackgroundColor(new Color(30, 58, 138));
                cell.setPadding(6);
                cell.setHorizontalAlignment(Element.ALIGN_LEFT);
                table.addCell(cell);
            }

            for (int i = 1; i < rows.size(); i++) {
                List<String> row = rows.get(i);
                Color bg = (i % 2 == 0) ? new Color(248, 250, 252) : Color.WHITE;
                for (String val : row) {
                    PdfPCell cell = new PdfPCell(new Phrase(val != null ? val : "", cellFont));
                    cell.setBackgroundColor(bg);
                    cell.setPadding(5);
                    table.addCell(cell);
                }
            }

            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate PDF report: " + e.getMessage(), e);
        }
    }

    public byte[] exportExcel(String reportType, LocalDateTime start, LocalDateTime end, Long departmentId) {
        List<List<String>> rows = buildReportRows(reportType, start, end, departmentId);
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(reportType.toUpperCase());
            for (int r = 0; r < rows.size(); r++) {
                Row excelRow = sheet.createRow(r);
                List<String> cols = rows.get(r);
                for (int c = 0; c < cols.size(); c++) {
                    Cell cell = excelRow.createCell(c);
                    cell.setCellValue(cols.get(c));
                }
            }
            for (int c = 0; c < rows.get(0).size(); c++) {
                sheet.autoSizeColumn(c);
            }
            wb.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate Excel report: " + e.getMessage(), e);
        }
    }
}
