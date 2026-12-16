package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.dto.PrinterRequest;
import com.tomicpress.printaudit.entity.Printer;
import com.tomicpress.printaudit.entity.PrinterAlert;
import com.tomicpress.printaudit.repository.PrinterAlertRepository;
import com.tomicpress.printaudit.service.PrinterMonitoringService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/printers")
public class PrinterController {

    private final PrinterMonitoringService monitoringService;
    private final PrinterAlertRepository alertRepository;

    public PrinterController(PrinterMonitoringService monitoringService, PrinterAlertRepository alertRepository) {
        this.monitoringService = monitoringService;
        this.alertRepository = alertRepository;
    }

    @GetMapping
    public List<Printer> listPrinters() {
        return monitoringService.getAllPrinters();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public Printer addPrinter(@Valid @RequestBody PrinterRequest req, Authentication auth, HttpServletRequest httpReq) {
        return monitoringService.createOrUpdatePrinter(null, req, auth.getName(), httpReq.getRemoteAddr());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public Printer updatePrinter(@PathVariable Long id, @Valid @RequestBody PrinterRequest req, Authentication auth, HttpServletRequest httpReq) {
        return monitoringService.createOrUpdatePrinter(id, req, auth.getName(), httpReq.getRemoteAddr());
    }

    @PostMapping("/{id}/simulate")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public Printer simulate(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth, HttpServletRequest httpReq) {
        return monitoringService.simulateFaultOrRestore(id, body.get("action"), auth.getName(), httpReq.getRemoteAddr());
    }

    @PostMapping("/{id}/poll-snmp")
    public Map<String, Object> pollSnmp(@PathVariable Long id, Authentication auth, HttpServletRequest httpReq) {
        return monitoringService.pollPrinterSnmpNow(id, auth.getName(), httpReq.getRemoteAddr());
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN','MANAGEMENT','AUDITOR')")
    public List<PrinterAlert> alerts() {
        return alertRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/alerts/{alertId}/resolve")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public PrinterAlert resolveAlert(@PathVariable Long alertId, Authentication auth, HttpServletRequest httpReq) {
        return monitoringService.resolveAlert(alertId, auth.getName(), httpReq.getRemoteAddr());
    }
}
