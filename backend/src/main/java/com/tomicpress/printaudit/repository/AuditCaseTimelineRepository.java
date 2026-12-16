package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.AuditCaseTimeline;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditCaseTimelineRepository extends JpaRepository<AuditCaseTimeline, Long> {
    List<AuditCaseTimeline> findByAuditAlertIdOrderByCreatedAtAsc(Long auditAlertId);
}
