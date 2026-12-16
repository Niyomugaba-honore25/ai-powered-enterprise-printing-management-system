package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.config.CustomUserDetails;
import com.tomicpress.printaudit.dto.PrintJobRequest;
import com.tomicpress.printaudit.entity.*;
import com.tomicpress.printaudit.repository.PrintJobRepository;
import com.tomicpress.printaudit.service.PrintJobService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/jobs")
public class PrintJobController {

    private final PrintJobService printJobService;
    private final PrintJobRepository printJobRepository;

    public PrintJobController(PrintJobService printJobService, PrintJobRepository printJobRepository) {
        this.printJobService = printJobService;
        this.printJobRepository = printJobRepository;
    }

    @GetMapping
    public List<PrintJob> listJobs(Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        if (actor.getRole() == Role.USER) {
            return printJobRepository.findByUserIdOrderBySubmittedAtDesc(actor.getId());
        }
        return printJobRepository.findAllByOrderBySubmittedAtDesc();
    }

    @GetMapping("/queue")
    public List<PrintJob> activeQueue(Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        List<PrintJob> queue = printJobRepository.findByStatusInOrderByQueuePositionAscSubmittedAtAsc(
                List.of(JobStatus.PRINTING, JobStatus.QUEUED, JobStatus.PAUSED));
        if (actor.getRole() == Role.USER) {
            return queue.stream().filter(j -> j.getUser().getId().equals(actor.getId())).toList();
        }
        return queue;
    }

    @PostMapping(consumes = {"application/json"})
    public PrintJob submitJson(@Valid @RequestBody PrintJobRequest req, Authentication auth, HttpServletRequest httpReq) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.submitJob(req, null, actor, httpReq.getRemoteAddr());
    }

    @PostMapping(value = "/upload", consumes = {"multipart/form-data"})
    public PrintJob submitMultipart(
            @RequestPart("job") @Valid PrintJobRequest req,
            @RequestPart(value = "file", required = false) MultipartFile file,
            Authentication auth,
            HttpServletRequest httpReq) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.submitJob(req, file, actor, httpReq.getRemoteAddr());
    }

    @PostMapping("/{id}/pause")
    public PrintJob pause(@PathVariable Long id, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.pauseJob(id, actor);
    }

    @PostMapping("/{id}/resume")
    public PrintJob resume(@PathVariable Long id, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.resumeJob(id, actor);
    }

    @PostMapping("/{id}/cancel")
    public PrintJob cancel(@PathVariable Long id, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.cancelJob(id, actor);
    }

    @PatchMapping("/{id}/priority")
    public PrintJob updatePriority(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        String rawPriority = body == null ? null : body.get("priority");
        if (rawPriority == null || rawPriority.isBlank()) {
            throw new IllegalArgumentException("priority is required");
        }
        try {
            JobPriority priority = JobPriority.valueOf(rawPriority.trim().toUpperCase());
            return printJobService.updatePriority(id, priority, actor);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid priority value: " + rawPriority.trim());
        }
    }

    @PostMapping("/reorder")
    @PreAuthorize("hasAnyRole('IT_ADMIN','ADMIN')")
    public Map<String, String> reorder(@RequestBody List<Long> orderedJobIds, Authentication auth) {
        if (orderedJobIds == null || orderedJobIds.isEmpty()) {
            throw new IllegalArgumentException("orderedJobIds is required");
        }
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        printJobService.reorderQueue(orderedJobIds, actor);
        return Map.of("message", "Queue order updated");
    }

    @GetMapping("/{id}/preview")
    public Map<String, String> preview(@PathVariable Long id, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return Map.of("content", printJobService.getDecryptedPreview(id, actor));
    }

    @GetMapping("/{id}/history")
    public List<JobStatusHistory> history(@PathVariable Long id, Authentication auth) {
        User actor = ((CustomUserDetails) auth.getPrincipal()).getUser();
        return printJobService.getJobHistory(id, actor);
    }
}
