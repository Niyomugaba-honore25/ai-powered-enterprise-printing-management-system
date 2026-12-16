package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.config.CustomUserDetails;
import com.tomicpress.printaudit.dto.PrintJobRequest;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.PrinterAlertRepository;
import com.tomicpress.printaudit.repository.PrinterRepository;
import com.tomicpress.printaudit.service.EncryptionService;
import com.tomicpress.printaudit.service.PrintJobService;
import com.tomicpress.printaudit.service.PrinterMonitoringService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/virtual-printer")
public class VirtualPrinterController {

    private final PrinterRepository printerRepository;
    private final PrintJobRepository printJobRepository;
    private final PrinterAlertRepository alertRepository;
    private final PrintJobService printJobService;
    private final PrinterMonitoringService monitoringService;
    private final EncryptionService encryptionService;

    public VirtualPrinterController(
            PrinterRepository printerRepository,
            PrintJobRepository printJobRepository,
            PrinterAlertRepository alertRepository,
            PrintJobService printJobService,
            PrinterMonitoringService monitoringService,
            EncryptionService encryptionService) {
        this.printerRepository = printerRepository;
        this.printJobRepository = printJobRepository;
        this.alertRepository = alertRepository;
        this.printJobService = printJobService;
        this.monitoringService = monitoringService;
        this.encryptionService = encryptionService;
    }

    private Printer getVirtualPrinter() {
        return printerRepository.findByIpAddress("127.0.0.1")
                .orElseThrow(() -> new IllegalStateException("Virtual printer not initialized"));
    }

    @GetMapping("/state")
    public Map<String, Object> state() {
        Printer vp = getVirtualPrinter();
        List<PrintJob> vpJobs = printJobRepository.findAllByOrderBySubmittedAtDesc().stream()
                .filter(j -> j.getPrinter().getId().equals(vp.getId()))
                .limit(15)
                .toList();

        List<Map<String, Object>> outputTray = new ArrayList<>();
        for (PrintJob j : vpJobs) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", j.getId());
            item.put("documentName", j.getDocumentName());
            item.put("userName", j.getUser().getFullName());
            item.put("departmentName", j.getDepartment() != null ? j.getDepartment().getName() : "-");
            item.put("pages", j.getPages());
            item.put("copies", j.getCopies());
            item.put("colorMode", j.getColorMode());
            item.put("duplex", j.getDuplex());
            item.put("paperSize", j.getPaperSize());
            item.put("priority", j.getPriority());
            item.put("status", j.getStatus());
            item.put("estimatedCost", j.getEstimatedCost());
            item.put("submittedAt", j.getSubmittedAt());
            item.put("completedAt", j.getCompletedAt());
            item.put("renderedText", j.getEncryptedContent() != null ? encryptionService.decrypt(j.getEncryptedContent()) : "");
            outputTray.add(item);
        }

        List<PrinterAlert> openAlerts = alertRepository.findByResolvedFalseOrderByCreatedAtDesc().stream()
                .filter(a -> a.getPrinter().getId().equals(vp.getId()))
                .toList();

        return Map.of(
                "printer", vp,
                "outputTray", outputTray,
                "openAlerts", openAlerts
        );
    }

    @PostMapping("/test-print")
    public PrintJob sendTestPrint(@RequestBody(required = false) Map<String, Object> body, Authentication auth, HttpServletRequest httpReq) {
        Printer vp = getVirtualPrinter();
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();

        String docName = body != null && body.get("documentName") != null
                ? String.valueOf(body.get("documentName"))
                : "Virtual_Test_Page.pdf";
        int pages = body != null && body.get("pages") instanceof Number n ? n.intValue() : 5;
        int copies = body != null && body.get("copies") instanceof Number n ? n.intValue() : 1;
        ColorMode colorMode = body != null && "COLOR".equalsIgnoreCase(String.valueOf(body.get("colorMode")))
                ? ColorMode.COLOR : ColorMode.BW;
        boolean duplex = body == null || !Boolean.FALSE.equals(body.get("duplex"));
        String content = body != null && body.get("content") != null
                ? String.valueOf(body.get("content"))
                : "PrintAudit Enterprise - Virtual Printer Verification Sheet\nPrinted by: " + actor.getFullName() + "\nTarget: TCP 127.0.0.1:9100";

        PrintJobRequest req = new PrintJobRequest();
        req.setPrinterId(vp.getId());
        req.setDocumentName(docName);
        req.setDocumentType("PDF");
        req.setPages(pages);
        req.setCopies(copies);
        req.setColorMode(colorMode);
        req.setDuplex(duplex);
        req.setPaperSize("A4");
        req.setPriority(JobPriority.HIGH);
        req.setPreviewText(content);

        return printJobService.submitJob(req, null, actor, httpReq.getRemoteAddr());
    }

    @PostMapping("/control")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public Printer control(@RequestBody Map<String, String> body, Authentication auth, HttpServletRequest httpReq) {
        Printer vp = getVirtualPrinter();
        String action = body.getOrDefault("action", "REFILL_AND_RESTORE");
        return monitoringService.simulateFaultOrRestore(vp.getId(), action, auth.getName(), httpReq.getRemoteAddr());
    }
}
