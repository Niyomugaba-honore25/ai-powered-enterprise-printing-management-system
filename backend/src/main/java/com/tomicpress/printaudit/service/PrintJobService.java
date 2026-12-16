package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.dto.PrintJobRequest;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.JobStatusHistoryRepository;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.repository.PrinterRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class PrintJobService {

    private final PrintJobRepository printJobRepository;
    private final PrinterRepository printerRepository;
    private final JobStatusHistoryRepository historyRepository;
    private final CostOptimizationService costService;
    private final EncryptionService encryptionService;
    private final SecurityLogService securityLogService;

    public PrintJobService(
            PrintJobRepository printJobRepository,
            PrinterRepository printerRepository,
            JobStatusHistoryRepository historyRepository,
            CostOptimizationService costService,
            EncryptionService encryptionService,
            SecurityLogService securityLogService) {
        this.printJobRepository = printJobRepository;
        this.printerRepository = printerRepository;
        this.historyRepository = historyRepository;
        this.costService = costService;
        this.encryptionService = encryptionService;
        this.securityLogService = securityLogService;
    }

    @Transactional
    public PrintJob submitJob(PrintJobRequest req, MultipartFile file, User user, String ipAddress) {
        Printer printer = printerRepository.findById(req.getPrinterId())
                .orElseThrow(() -> new IllegalArgumentException("Selected printer not found"));

        if (printer.getStatus() == PrinterStatus.OFFLINE || printer.getStatus() == PrinterStatus.ERROR) {
            throw new IllegalStateException("Selected printer '" + printer.getName() + "' is currently " + printer.getStatus()
                    + ". Please choose an ONLINE printer or wait for IT Admin resolution.");
        }

        ColorMode mode = req.getColorMode() != null ? req.getColorMode() : ColorMode.BW;
        if (mode == ColorMode.COLOR && !Boolean.TRUE.equals(printer.getSupportsColor())) {
            throw new IllegalArgumentException("Printer '" + printer.getName() + "' only supports Black & White printing.");
        }

        boolean duplex = Boolean.TRUE.equals(req.getDuplex()) && Boolean.TRUE.equals(printer.getSupportsDuplex());
        int copies = req.getCopies() != null ? req.getCopies() : 1;
        int totalPages = req.getPages() * copies;

        String rawContent = req.getPreviewText();
        String fileHash;
        if (file != null && !file.isEmpty()) {
            try {
                byte[] bytes = file.getBytes();
                fileHash = encryptionService.sha256Hex(bytes);
                if (rawContent == null || rawContent.isBlank()) {
                    String snippet = new String(bytes, 0, Math.min(bytes.length, 1500), StandardCharsets.UTF_8);
                    rawContent = "Uploaded file: " + file.getOriginalFilename() + " (" + file.getSize() + " bytes)\n\n" + snippet;
                }
            } catch (Exception e) {
                throw new IllegalArgumentException("Unable to read uploaded document");
            }
        } else {
            String fallback = (rawContent != null && !rawContent.isBlank())
                    ? rawContent
                    : "Document: " + req.getDocumentName() + " | Pages: " + req.getPages() + " | Submitted by: " + user.getFullName();
            rawContent = fallback;
            fileHash = encryptionService.sha256Hex(fallback.getBytes(StandardCharsets.UTF_8));
        }

        int queuePosition = (int) printJobRepository.findByPrinterIdAndStatusInOrderByQueuePositionAsc(
                printer.getId(), List.of(JobStatus.QUEUED, JobStatus.PAUSED, JobStatus.PRINTING)).size() + 1;

        BigDecimal estimatedCost = costService.estimateJobCost(printer, req.getPages(), copies, mode, duplex);
        int estimatedSeconds = Math.max(4, (int) Math.ceil(totalPages * 0.4));

        PrintJob job = new PrintJob();
        job.setUser(user);
        job.setDepartment(user.getDepartment());
        job.setPrinter(printer);
        job.setDocumentName(req.getDocumentName().trim());
        job.setDocumentType(req.getDocumentType() != null ? req.getDocumentType() : "PDF");
        job.setEncryptedContent(encryptionService.encrypt(rawContent));
        job.setFileHash(fileHash);
        job.setPages(req.getPages());
        job.setCopies(copies);
        job.setColorMode(mode);
        job.setDuplex(duplex);
        job.setPaperSize(req.getPaperSize() != null ? req.getPaperSize() : "A4");
        job.setPriority(req.getPriority() != null ? req.getPriority() : JobPriority.NORMAL);
        job.setQueuePosition(queuePosition);
        job.setStatus(JobStatus.QUEUED);
        job.setEstimatedSeconds(estimatedSeconds);
        job.setEstimatedCost(estimatedCost);
        job.setSubmittedAt(LocalDateTime.now());

        PrintJob saved = printJobRepository.save(job);
        recordHistory(saved, null, JobStatus.QUEUED, user.getUsername(),
                "Submitted to " + printer.getName() + " (" + totalPages + " total pages, priority " + saved.getPriority() + ")");

        securityLogService.log(user.getId(), user.getUsername(), "PRINT_JOB_SUBMITTED",
                "/api/jobs", "SUCCESS", ipAddress,
                "Job #" + saved.getId() + " '" + saved.getDocumentName() + "' (" + totalPages + " pages)");
        return saved;
    }

    @Transactional
    public PrintJob pauseJob(Long jobId, User actor) {
        PrintJob job = getAuthorizedJob(jobId, actor, false);
        if (job.getStatus() != JobStatus.QUEUED) {
            throw new IllegalStateException("Only QUEUED jobs can be paused.");
        }
        job.setStatus(JobStatus.PAUSED);
        recordHistory(job, JobStatus.QUEUED, JobStatus.PAUSED, actor.getUsername(), "Job paused by " + actor.getUsername());
        return printJobRepository.save(job);
    }

    @Transactional
    public PrintJob resumeJob(Long jobId, User actor) {
        PrintJob job = getAuthorizedJob(jobId, actor, false);
        if (job.getStatus() != JobStatus.PAUSED) {
            throw new IllegalStateException("Only PAUSED jobs can be resumed.");
        }
        job.setStatus(JobStatus.QUEUED);
        recordHistory(job, JobStatus.PAUSED, JobStatus.QUEUED, actor.getUsername(), "Job resumed by " + actor.getUsername());
        return printJobRepository.save(job);
    }

    @Transactional
    public PrintJob cancelJob(Long jobId, User actor) {
        PrintJob job = getAuthorizedJob(jobId, actor, false);
        if (job.getStatus() == JobStatus.COMPLETED || job.getStatus() == JobStatus.CANCELLED) {
            throw new IllegalStateException("Job is already " + job.getStatus());
        }
        JobStatus old = job.getStatus();
        job.setStatus(JobStatus.CANCELLED);
        job.setCompletedAt(LocalDateTime.now());
        recordHistory(job, old, JobStatus.CANCELLED, actor.getUsername(), "Cancelled by " + actor.getUsername());
        return printJobRepository.save(job);
    }

    @Transactional
    public PrintJob updatePriority(Long jobId, JobPriority priority, User actor) {
        PrintJob job = getAuthorizedJob(jobId, actor, false);
        if (job.getStatus() != JobStatus.QUEUED && job.getStatus() != JobStatus.PAUSED) {
            throw new IllegalStateException("Cannot change priority after printing has started.");
        }
        JobPriority old = job.getPriority();
        job.setPriority(priority);
        recordHistory(job, job.getStatus(), job.getStatus(), actor.getUsername(),
                "Priority changed from " + old + " to " + priority);
        return printJobRepository.save(job);
    }

    @Transactional
    public void reorderQueue(List<Long> orderedJobIds, User actor) {
        if (actor.getRole() != Role.IT_ADMIN && actor.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only IT Admin or Admin can reorder the global print queue.");
        }
        int pos = 1;
        for (Long jobId : orderedJobIds) {
            PrintJob job = printJobRepository.findById(jobId).orElse(null);
            if (job != null && (job.getStatus() == JobStatus.QUEUED || job.getStatus() == JobStatus.PAUSED)) {
                job.setQueuePosition(pos++);
                printJobRepository.save(job);
            }
        }
    }

    public String getDecryptedPreview(Long jobId, User actor) {
        PrintJob job = getAuthorizedJob(jobId, actor, true);
        if (job.getEncryptedContent() == null) {
            return "No preview stored for this job.";
        }
        return encryptionService.decrypt(job.getEncryptedContent());
    }

    public List<JobStatusHistory> getJobHistory(Long jobId, User actor) {
        getAuthorizedJob(jobId, actor, true);
        return historyRepository.findByPrintJobIdOrderByChangedAtAsc(jobId);
    }

    private PrintJob getAuthorizedJob(Long jobId, User actor, boolean allowAuditorAndManagementRead) {
        PrintJob job = printJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("Print job not found"));
        boolean isOwner = job.getUser().getId().equals(actor.getId());
        boolean isOps = actor.getRole() == Role.IT_ADMIN || actor.getRole() == Role.ADMIN;
        boolean isReadAllowed = allowAuditorAndManagementRead && (actor.getRole() == Role.AUDITOR || actor.getRole() == Role.MANAGEMENT);
        if (!isOwner && !isOps && !isReadAllowed) {
            throw new AccessDeniedException("You do not have permission to access this print job.");
        }
        return job;
    }

    public void recordHistory(PrintJob job, JobStatus oldStatus, JobStatus newStatus, String username, String note) {
        JobStatusHistory history = new JobStatusHistory();
        history.setPrintJob(job);
        history.setOldStatus(oldStatus != null ? oldStatus.name() : null);
        history.setNewStatus(newStatus.name());
        history.setChangedByUsername(username);
        history.setNote(note);
        historyRepository.save(history);
    }
}
