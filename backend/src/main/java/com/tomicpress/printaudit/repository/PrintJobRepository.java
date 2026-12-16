package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.JobStatus;
import com.tomicpress.printaudit.entity.PrintJob;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface PrintJobRepository extends JpaRepository<PrintJob, Long> {
    List<PrintJob> findAllByOrderBySubmittedAtDesc();
    List<PrintJob> findByUserIdOrderBySubmittedAtDesc(Long userId);
    List<PrintJob> findByStatusOrderByPriorityDescSubmittedAtAsc(JobStatus status);
    List<PrintJob> findByStatusInOrderByQueuePositionAscSubmittedAtAsc(List<JobStatus> statuses);
    List<PrintJob> findByPrinterIdAndStatusInOrderByQueuePositionAsc(Long printerId, List<JobStatus> statuses);
    List<PrintJob> findBySubmittedAtBetweenOrderBySubmittedAtDesc(LocalDateTime start, LocalDateTime end);
    List<PrintJob> findByDepartmentIdAndSubmittedAtBetweenOrderBySubmittedAtDesc(Long departmentId, LocalDateTime start, LocalDateTime end);
    long countByUserIdAndStatus(Long userId, JobStatus status);
    long countByUserId(Long userId);
    long countByUserIdAndDocumentNameAndSubmittedAtAfter(Long userId, String documentName, LocalDateTime after);
    long countByStatus(JobStatus status);
}
