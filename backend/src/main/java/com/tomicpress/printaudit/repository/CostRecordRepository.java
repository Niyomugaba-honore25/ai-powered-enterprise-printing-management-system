package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.CostRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CostRecordRepository extends JpaRepository<CostRecord, Long> {
    Optional<CostRecord> findByPrintJobId(Long printJobId);
    List<CostRecord> findByRecordedAtBetweenOrderByRecordedAtDesc(LocalDateTime start, LocalDateTime end);
    List<CostRecord> findByDepartmentIdAndRecordedAtBetween(Long departmentId, LocalDateTime start, LocalDateTime end);
    List<CostRecord> findByUserIdOrderByRecordedAtDesc(Long userId);
}
