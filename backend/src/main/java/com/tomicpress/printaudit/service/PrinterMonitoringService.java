package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.dto.PrinterRequest;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.DepartmentRepository;
import com.tomicpress.printaudit.repository.PrinterAlertRepository;
import com.tomicpress.printaudit.repository.PrinterRepository;
import org.snmp4j.CommunityTarget;
import org.snmp4j.PDU;
import org.snmp4j.Snmp;
import org.snmp4j.event.ResponseEvent;
import org.snmp4j.mp.SnmpConstants;
import org.snmp4j.smi.*;
import org.snmp4j.transport.DefaultUdpTransportMapping;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PrinterMonitoringService {

    private final PrinterRepository printerRepository;
    private final PrinterAlertRepository alertRepository;
    private final DepartmentRepository departmentRepository;
    private final SecurityLogService securityLogService;
    private final NotificationService notificationService;

    public PrinterMonitoringService(
            PrinterRepository printerRepository,
            PrinterAlertRepository alertRepository,
            DepartmentRepository departmentRepository,
            SecurityLogService securityLogService,
            NotificationService notificationService) {
        this.printerRepository = printerRepository;
        this.alertRepository = alertRepository;
        this.departmentRepository = departmentRepository;
        this.securityLogService = securityLogService;
        this.notificationService = notificationService;
    }

    public List<Printer> getAllPrinters() {
        return printerRepository.findAll();
    }

    @Transactional
    public Printer createOrUpdatePrinter(Long id, PrinterRequest req, String actor, String ipAddress) {
        Printer printer = (id != null)
                ? printerRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Printer not found"))
                : new Printer();

        printer.setName(req.getName());
        printer.setModel(req.getModel());
        printer.setIpAddress(req.getIpAddress());
        printer.setLocation(req.getLocation());
        if (req.getDepartmentId() != null) {
            Department dept = departmentRepository.findById(req.getDepartmentId())
                    .orElseThrow(() -> new IllegalArgumentException("Department not found"));
            printer.setDepartment(dept);
        } else {
            printer.setDepartment(null);
        }
        printer.setSupportsColor(Boolean.TRUE.equals(req.getSupportsColor()));
        printer.setSupportsDuplex(Boolean.TRUE.equals(req.getSupportsDuplex()));
        printer.setSnmpCommunity(req.getSnmpCommunity() != null ? req.getSnmpCommunity() : "public");
        if (req.getStatus() != null) printer.setStatus(req.getStatus());
        if (req.getTonerLevelPct() != null) printer.setTonerLevelPct(req.getTonerLevelPct());
        if (req.getPaperLevelPct() != null) printer.setPaperLevelPct(req.getPaperLevelPct());
        if (req.getCostPerBwPage() != null) printer.setCostPerBwPage(req.getCostPerBwPage());
        if (req.getCostPerColorPage() != null) printer.setCostPerColorPage(req.getCostPerColorPage());
        printer.setLastPolledAt(LocalDateTime.now());

        Printer saved = printerRepository.save(printer);
        evaluatePrinterHealth(saved);

        securityLogService.log(null, actor, id == null ? "PRINTER_ADDED" : "PRINTER_UPDATED",
                "/api/printers/" + saved.getId(), "SUCCESS", ipAddress,
                "Printer: " + saved.getName() + " (" + saved.getIpAddress() + ")");
        return saved;
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void pollNetworkPrinters() {
        List<Printer> printers = printerRepository.findAll();
        for (Printer printer : printers) {
            // Query real SNMPv2c on virtual/local printers or reachable LAN printers
            if ("127.0.0.1".equals(printer.getIpAddress())) {
                try {
                    Map<String, Object> snmpRes = querySnmpOids(printer);
                    if (Boolean.TRUE.equals(snmpRes.get("snmpReachable"))) {
                        if (snmpRes.get("pageCounter") instanceof Number n) {
                            printer.setTotalPageCounter(Math.max(printer.getTotalPageCounter(), n.longValue()));
                        }
                    }
                } catch (Exception ignored) {
                    // keep existing telemetry
                }
            }
            printer.setLastPolledAt(LocalDateTime.now());
            evaluatePrinterHealth(printer);
            printerRepository.save(printer);
        }
    }

    @Transactional
    public Map<String, Object> pollPrinterSnmpNow(Long printerId, String actor, String ipAddress) {
        Printer printer = printerRepository.findById(printerId)
                .orElseThrow(() -> new IllegalArgumentException("Printer not found"));

        Map<String, Object> result = querySnmpOids(printer);
        printer.setLastPolledAt(LocalDateTime.now());
        if (Boolean.TRUE.equals(result.get("snmpReachable"))) {
            if (result.get("pageCounter") instanceof Number n) {
                printer.setTotalPageCounter(Math.max(printer.getTotalPageCounter(), n.longValue()));
            }
            if (printer.getStatus() == PrinterStatus.OFFLINE) {
                printer.setStatus(PrinterStatus.ONLINE);
            }
        }
        evaluatePrinterHealth(printer);
        printerRepository.save(printer);

        securityLogService.log(null, actor, "SNMP_POLL_EXECUTED",
                "/api/printers/" + printerId + "/poll-snmp", "SUCCESS", ipAddress,
                "SNMPv2c poll on " + printer.getIpAddress() + " reachable=" + result.get("snmpReachable"));
        return result;
    }

    public Map<String, Object> querySnmpOids(Printer printer) {
        int port = "127.0.0.1".equals(printer.getIpAddress()) ? 1161 : 161;
        String community = printer.getSnmpCommunity() != null ? printer.getSnmpCommunity() : "public";
        long start = System.currentTimeMillis();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("printerId", printer.getId());
        out.put("printerName", printer.getName());
        out.put("ipAddress", printer.getIpAddress());
        out.put("port", port);
        out.put("protocol", "SNMPv2c");
        out.put("community", community);

        try (DefaultUdpTransportMapping transport = new DefaultUdpTransportMapping();
             Snmp snmp = new Snmp(transport)) {
            transport.listen();

            CommunityTarget<UdpAddress> target = new CommunityTarget<>();
            target.setCommunity(new OctetString(community));
            target.setAddress(new UdpAddress(printer.getIpAddress() + "/" + port));
            target.setRetries(1);
            target.setTimeout(800);
            target.setVersion(SnmpConstants.version2c);

            PDU pdu = new PDU();
            pdu.setType(PDU.GET);
            pdu.add(new VariableBinding(new OID("1.3.6.1.2.1.1.1.0")));
            pdu.add(new VariableBinding(new OID("1.3.6.1.2.1.25.3.5.1.1.1")));
            pdu.add(new VariableBinding(new OID("1.3.6.1.2.1.43.10.2.1.4.1.1")));
            pdu.add(new VariableBinding(new OID("1.3.6.1.2.1.43.11.1.1.9.1.1")));
            pdu.add(new VariableBinding(new OID("1.3.6.1.2.1.43.8.2.1.10.1.1")));

            ResponseEvent<UdpAddress> response = snmp.get(pdu, target);
            long latency = System.currentTimeMillis() - start;
            out.put("latencyMs", latency);

            if (response != null && response.getResponse() != null) {
                Map<String, Object> oids = new LinkedHashMap<>();
                for (VariableBinding vb : response.getResponse().getVariableBindings()) {
                    oids.put(vb.getOid().toString(), vb.getVariable().toString());
                }
                out.put("snmpReachable", true);
                out.put("mode", "LIVE_SNMPv2c");
                out.put("sysDescr", oids.get("1.3.6.1.2.1.1.1.0"));
                out.put("hrPrinterStatus", parseIntSafe(oids.get("1.3.6.1.2.1.25.3.5.1.1.1"), 3));
                out.put("pageCounter", parseIntSafe(oids.get("1.3.6.1.2.1.43.10.2.1.4.1.1"), printer.getTotalPageCounter().intValue()));
                out.put("tonerLevelPct", parseIntSafe(oids.get("1.3.6.1.2.1.43.11.1.1.9.1.1"), printer.getTonerLevelPct()));
                out.put("paperLevelPct", parseIntSafe(oids.get("1.3.6.1.2.1.43.8.2.1.10.1.1"), printer.getPaperLevelPct()));
                out.put("oids", oids);
                return out;
            }
        } catch (Exception ignored) {
            // Fallback below for virtual/simulated LAN printers
        }

        out.put("latencyMs", System.currentTimeMillis() - start);
        out.put("snmpReachable", false);
        out.put("mode", "SIMULATED_TELEMETRY (No UDP/" + port + " agent at " + printer.getIpAddress() + ")");
        out.put("pageCounter", printer.getTotalPageCounter());
        out.put("tonerLevelPct", printer.getTonerLevelPct());
        out.put("paperLevelPct", printer.getPaperLevelPct());
        out.put("oids", Map.of(
                "1.3.6.1.2.1.43.10.2.1.4.1.1", String.valueOf(printer.getTotalPageCounter()),
                "1.3.6.1.2.1.43.11.1.1.9.1.1", String.valueOf(printer.getTonerLevelPct()),
                "1.3.6.1.2.1.43.8.2.1.10.1.1", String.valueOf(printer.getPaperLevelPct())
        ));
        return out;
    }

    private int parseIntSafe(Object val, int fallback) {
        if (val == null) return fallback;
        try {
            return Integer.parseInt(val.toString().trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    @Transactional
    public void evaluatePrinterHealth(Printer printer) {
        if (printer.getStatus() == PrinterStatus.OFFLINE) {
            raiseAlertIfMissing(printer, "OFFLINE", "CRITICAL",
                    printer.getName() + " (" + printer.getIpAddress() + ") is unreachable over network.");
            return;
        }
        if (printer.getStatus() == PrinterStatus.ERROR) {
            String err = printer.getLastErrorCode() != null ? printer.getLastErrorCode() : "PAPER_JAM_OR_FUSER_FAULT";
            raiseAlertIfMissing(printer, "DEVICE_ERROR", "CRITICAL",
                    printer.getName() + " reported hardware fault: " + err);
            return;
        }

        boolean lowToner = printer.getTonerLevelPct() <= 15;
        boolean lowPaper = printer.getPaperLevelPct() <= 15;

        if (lowToner) {
            raiseAlertIfMissing(printer, "LOW_TONER", "WARNING",
                    printer.getName() + " toner critically low (" + printer.getTonerLevelPct() + "%).");
        }
        if (lowPaper) {
            raiseAlertIfMissing(printer, "LOW_PAPER", "WARNING",
                    printer.getName() + " paper tray low (" + printer.getPaperLevelPct() + "%).");
        }

        if ((lowToner || lowPaper) && printer.getStatus() == PrinterStatus.ONLINE) {
            printer.setStatus(PrinterStatus.LOW_SUPPLIES);
        } else if (!lowToner && !lowPaper && printer.getStatus() == PrinterStatus.LOW_SUPPLIES) {
            printer.setStatus(PrinterStatus.ONLINE);
        }
    }

    private void raiseAlertIfMissing(Printer printer, String alertType, String severity, String message) {
        if (!alertRepository.existsByPrinterIdAndAlertTypeAndResolvedFalse(printer.getId(), alertType)) {
            PrinterAlert alert = new PrinterAlert();
            alert.setPrinter(printer);
            alert.setAlertType(alertType);
            alert.setSeverity(severity);
            alert.setMessage(message);
            alert.setResolved(false);
            alertRepository.save(alert);
            notificationService.notifyRole(Role.IT_ADMIN, "PRINTER_ALERT", severity,
                    "Printer Alert: " + printer.getName(), message, "printers");
            notificationService.notifyRole(Role.ADMIN, "PRINTER_ALERT", severity,
                    "Printer Alert: " + printer.getName(), message, "printers");
        }
    }

    @Transactional
    public Printer simulateFaultOrRestore(Long printerId, String action, String actor, String ipAddress) {
        Printer printer = printerRepository.findById(printerId)
                .orElseThrow(() -> new IllegalArgumentException("Printer not found"));

        switch (action.toUpperCase()) {
            case "PAPER_JAM" -> {
                printer.setStatus(PrinterStatus.ERROR);
                printer.setLastErrorCode("ERR_PAPER_JAM_TRAY_2");
            }
            case "OFFLINE" -> {
                printer.setStatus(PrinterStatus.OFFLINE);
                printer.setLastErrorCode("SNMP_TIMEOUT");
            }
            case "LOW_TONER" -> {
                printer.setTonerLevelPct(8);
                printer.setStatus(PrinterStatus.LOW_SUPPLIES);
                printer.setLastErrorCode("WARN_TONER_8_PCT");
            }
            case "EMPTY_PAPER" -> {
                printer.setPaperLevelPct(4);
                printer.setStatus(PrinterStatus.LOW_SUPPLIES);
                printer.setLastErrorCode("WARN_PAPER_TRAY_4_PCT");
            }
            case "REFILL_AND_RESTORE" -> {
                printer.setStatus(PrinterStatus.ONLINE);
                printer.setTonerLevelPct(100);
                printer.setPaperLevelPct(100);
                printer.setLastErrorCode(null);
                // Resolve open alerts on this printer
                alertRepository.findByResolvedFalseOrderByCreatedAtDesc().stream()
                        .filter(a -> a.getPrinter().getId().equals(printerId))
                        .forEach(a -> {
                            a.setResolved(true);
                            a.setResolvedBy(actor);
                            a.setResolvedAt(LocalDateTime.now());
                            alertRepository.save(a);
                        });
            }
            default -> throw new IllegalArgumentException("Unsupported simulation action: " + action);
        }

        printer.setLastPolledAt(LocalDateTime.now());
        Printer saved = printerRepository.save(printer);
        evaluatePrinterHealth(saved);

        securityLogService.log(null, actor, "PRINTER_ACTION_" + action.toUpperCase(),
                "/api/printers/" + printerId + "/simulate", "SUCCESS", ipAddress,
                "Printer " + saved.getName() + " state -> " + saved.getStatus());
        return saved;
    }

    @Transactional
    public PrinterAlert resolveAlert(Long alertId, String actor, String ipAddress) {
        PrinterAlert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new IllegalArgumentException("Alert not found"));
        alert.setResolved(true);
        alert.setResolvedBy(actor);
        alert.setResolvedAt(LocalDateTime.now());
        PrinterAlert saved = alertRepository.save(alert);

        Printer p = alert.getPrinter();
        if (p.getStatus() == PrinterStatus.ERROR || p.getStatus() == PrinterStatus.OFFLINE) {
            p.setStatus(PrinterStatus.ONLINE);
            p.setLastErrorCode(null);
            printerRepository.save(p);
        }

        securityLogService.log(null, actor, "PRINTER_ALERT_RESOLVED",
                "/api/printers/alerts/" + alertId, "SUCCESS", ipAddress,
                "Resolved " + alert.getAlertType() + " for " + p.getName());
        return saved;
    }
}
