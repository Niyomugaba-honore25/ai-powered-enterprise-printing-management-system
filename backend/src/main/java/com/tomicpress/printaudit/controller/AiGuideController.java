package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.config.CustomUserDetails;
import com.tomicpress.printaudit.entity.AuditCaseStatus;
import com.tomicpress.printaudit.entity.JobStatus;
import com.tomicpress.printaudit.entity.Printer;
import com.tomicpress.printaudit.repository.AuditAlertRepository;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.PrinterAlertRepository;
import com.tomicpress.printaudit.repository.PrinterRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/ai")
public class AiGuideController {

    private final PrinterRepository printerRepository;
    private final PrinterAlertRepository printerAlertRepository;
    private final AuditAlertRepository auditAlertRepository;
    private final PrintJobRepository printJobRepository;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${app.ai.service-url:http://localhost:8001}")
    private String aiServiceUrl;

    @Value("${app.ai.enabled:true}")
    private boolean aiEnabled;

    public AiGuideController(
            PrinterRepository printerRepository,
            PrinterAlertRepository printerAlertRepository,
            AuditAlertRepository auditAlertRepository,
            PrintJobRepository printJobRepository) {
        this.printerRepository = printerRepository;
        this.printerAlertRepository = printerAlertRepository;
        this.auditAlertRepository = auditAlertRepository;
        this.printJobRepository = printJobRepository;
    }

    @PostMapping("/guide")
    public Map<String, Object> guide(@RequestBody(required = false) Map<String, Object> body, Authentication auth) {
        String lang = body != null && body.get("lang") != null ? String.valueOf(body.get("lang")) : "auto";
        String question = body != null && body.get("question") != null ? String.valueOf(body.get("question")) : null;
        Object history = body != null ? body.get("history") : List.of();

        String role = "GUEST";
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails details) {
            role = details.getUser().getRole().name();
        }

        List<Printer> printers = printerRepository.findAll();
        long printersTotal = printers.size();
        long printersAlerts = printerAlertRepository.findByResolvedFalseOrderByCreatedAtDesc().size();
        long openAnomalies = auditAlertRepository.countByStatusIn(List.of(AuditCaseStatus.OPEN, AuditCaseStatus.INVESTIGATING));
        long activeQueue = printJobRepository.countByStatus(JobStatus.QUEUED) + printJobRepository.countByStatus(JobStatus.PRINTING);
        long totalJobs = printJobRepository.count();

        String liveSummary = printers.stream()
                .map(p -> p.getName() + " [" + p.getStatus() + ", Toner " + p.getTonerLevelPct() + "%]")
                .collect(Collectors.joining("; "));

        if (aiEnabled) {
            try {
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("lang", lang);
                payload.put("role", role);
                payload.put("question", question);
                payload.put("history", history != null ? history : List.of());
                payload.put("printers_total", printersTotal);
                payload.put("printers_alerts", printersAlerts);
                payload.put("open_anomalies", openAnomalies);
                payload.put("active_queue", activeQueue);
                payload.put("total_jobs", totalJobs);
                payload.put("live_summary", liveSummary);

                ResponseEntity<Map> resp = restTemplate.postForEntity(aiServiceUrl + "/guide", payload, Map.class);
                if (resp.getStatusCode().is2xxSuccessful() && resp.getBody() != null) {
                    return resp.getBody();
                }
            } catch (Exception ignored) {
                // fallback below
            }
        }

        String fallback = switch (lang.toLowerCase()) {
            case "fr" -> "Résumé PrintAudit : " + printersTotal + " imprimantes (" + printersAlerts + " alertes), " + openAnomalies + " cas d'audit ouverts, " + activeQueue + " travaux en file.";
            case "rw" -> "Incamake ya PrintAudit : Imashini " + printersTotal + " (impuruza " + printersAlerts + "), ibirego " + openAnomalies + ", imirimo " + activeQueue + " ku murongo.";
            case "sw" -> "Muhtasari wa PrintAudit : Printa " + printersTotal + ", tahadhari " + openAnomalies + ", kazi " + activeQueue + " kwenye foleni.";
            case "es" -> "Resumen PrintAudit : " + printersTotal + " impresoras, " + openAnomalies + " alertas abiertas, " + activeQueue + " trabajos en cola.";
            default -> "PrintAudit Summary: Monitoring " + printersTotal + " printers (" + liveSummary + "), " + openAnomalies + " open audit cases, and " + activeQueue + " active queue jobs.";
        };
        return Map.of("answer", fallback, "lang", lang, "role", role, "engine", "PrintAudit-Engine");
    }
}
