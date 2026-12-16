package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.JobStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface JobStatusHistoryRepository extends JpaRepository<JobStatusHistory, Long> {
    List<JobStatusHistory> findByPrintJobIdOrderByChangedAtAsc(Long printJobId);
}
