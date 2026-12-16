package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.PrinterRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
public class QueueSchedulerService {

    private final PrintJobRepository printJobRepository;
    private final PrinterRepository printerRepository;
    private final PrintJobService printJobService;
    private final CostOptimizationService costService;
    private final AiAuditService aiAuditService;
    private final PrinterMonitoringService monitoringService;
    private final EncryptionService encryptionService;
    private final NotificationService notificationService;

    public QueueSchedulerService(
            PrintJobRepository printJobRepository,
            PrinterRepository printerRepository,
            PrintJobService printJobService,
            CostOptimizationService costService,
            AiAuditService aiAuditService,
            PrinterMonitoringService monitoringService,
            EncryptionService encryptionService,
            NotificationService notificationService) {
        this.printJobRepository = printJobRepository;
        this.printerRepository = printerRepository;
        this.printJobService = printJobService;
        this.costService = costService;
        this.aiAuditService = aiAuditService;
        this.monitoringService = monitoringService;
        this.encryptionService = encryptionService;
        this.notificationService = notificationService;
    }

    @Scheduled(fixedDelay = 4000)
    @Transactional
    public void processQueueTick() {
        // 1. Complete any currently PRINTING jobs whose printer is still healthy
        List<PrintJob> printingJobs = printJobRepository.findByStatusInOrderByQueuePositionAscSubmittedAtAsc(List.of(JobStatus.PRINTING));
        for (PrintJob job : printingJobs) {
            Printer printer = job.getPrinter();
            if (printer.getStatus() == PrinterStatus.OFFLINE || printer.getStatus() == PrinterStatus.ERROR) {
                job.setStatus(JobStatus.FAILED);
                job.setCompletedAt(LocalDateTime.now());
                printJobRepository.save(job);
                printJobService.recordHistory(job, JobStatus.PRINTING, JobStatus.FAILED, "QUEUE_SCHEDULER",
                        "Printer failed mid-job (" + printer.getStatus() + ")");
                notificationService.notifyUser(job.getUser().getId(), "PRINT_JOB", "CRITICAL",
                        "Print Job Failed: " + job.getDocumentName(),
                        "Printer " + printer.getName() + " reported " + printer.getStatus() + ".",
                        "queue");
                continue;
            }

            if (job.getStartedAt() != null && job.getStartedAt().plusSeconds(4).isBefore(LocalDateTime.now())) {
                // If targeting the Virtual Printer (127.0.0.1), transmit raw print stream to TCP port 9100
                if ("127.0.0.1".equals(printer.getIpAddress())) {
                    transmitToVirtualPrinterPort9100(job);
                }

                job.setStatus(JobStatus.COMPLETED);
                job.setCompletedAt(LocalDateTime.now());
                printJobRepository.save(job);
                printJobService.recordHistory(job, JobStatus.PRINTING, JobStatus.COMPLETED, "QUEUE_SCHEDULER",
                        "Completed on " + printer.getName());

                // Deplete supplies & increment page counter
                int sheets = costService.calculatePaperSheets(job.getPages(), job.getCopies(), Boolean.TRUE.equals(job.getDuplex()));
                int impressions = job.getPages() * job.getCopies();
                printer.setTotalPageCounter(printer.getTotalPageCounter() + impressions);
                int tonerDrop = Math.max(1, impressions / 40);
                int paperDrop = Math.max(1, sheets / 25);
                printer.setTonerLevelPct(Math.max(0, printer.getTonerLevelPct() - tonerDrop));
                printer.setPaperLevelPct(Math.max(0, printer.getPaperLevelPct() - paperDrop));
                printerRepository.save(printer);
                monitoringService.evaluatePrinterHealth(printer);

                // Module 4: Cost calculation
                costService.recordJobCost(job);
                // Module 3: AI Audit analysis
                aiAuditService.analyzeJob(job);

                notificationService.notifyUser(job.getUser().getId(), "PRINT_JOB", "SUCCESS",
                        "Print Completed: " + job.getDocumentName(),
                        (job.getPages() * job.getCopies()) + " page(s) printed on " + printer.getName() + " (" + job.getEstimatedCost() + " RWF).",
                        "127.0.0.1".equals(printer.getIpAddress()) ? "virtual-printer" : "queue");
            }
        }

        // 2. Start next highest-priority QUEUED job per idle printer
        List<PrintJob> queuedJobs = printJobRepository.findByStatusInOrderByQueuePositionAscSubmittedAtAsc(List.of(JobStatus.QUEUED));
        queuedJobs.sort(Comparator
                .comparing((PrintJob j) -> j.getPriority().getWeight()).reversed()
                .thenComparing(PrintJob::getQueuePosition)
                .thenComparing(PrintJob::getSubmittedAt));

        for (PrintJob job : queuedJobs) {
            Printer printer = job.getPrinter();
            if (printer.getStatus() == PrinterStatus.OFFLINE || printer.getStatus() == PrinterStatus.ERROR) {
                continue;
            }
            boolean printerBusy = !printJobRepository.findByPrinterIdAndStatusInOrderByQueuePositionAsc(
                    printer.getId(), List.of(JobStatus.PRINTING)).isEmpty();
            if (!printerBusy) {
                job.setStatus(JobStatus.PRINTING);
                job.setStartedAt(LocalDateTime.now());
                printJobRepository.save(job);
                printJobService.recordHistory(job, JobStatus.QUEUED, JobStatus.PRINTING, "QUEUE_SCHEDULER",
                        "Sent to printer " + printer.getName());
            }
        }
    }

    private void transmitToVirtualPrinterPort9100(PrintJob job) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", 9100), 400);
            String preview = job.getEncryptedContent() != null
                    ? encryptionService.decrypt(job.getEncryptedContent())
                    : job.getDocumentName();
            String payload = String.format(
                    "Job ID: #%d%nUser: %s (%s)%nDocument: %s%nPages: %d x %d copies | Mode: %s | Duplex: %s | Paper: %s%nEstimated Cost: %s RWF%nSubmitted: %s%n--- CONTENT PREVIEW ---%n%s%n",
                    job.getId(),
                    job.getUser().getFullName(),
                    job.getDepartment() != null ? job.getDepartment().getName() : "-",
                    job.getDocumentName(),
                    job.getPages(),
                    job.getCopies(),
                    job.getColorMode(),
                    job.getDuplex(),
                    job.getPaperSize(),
                    job.getEstimatedCost(),
                    job.getSubmittedAt(),
                    preview
            );
            OutputStream out = socket.getOutputStream();
            out.write(payload.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (Exception ignored) {
            // Virtual printer UI spooler still captures completion even if port 9100 daemon is offline
        }
    }
}
