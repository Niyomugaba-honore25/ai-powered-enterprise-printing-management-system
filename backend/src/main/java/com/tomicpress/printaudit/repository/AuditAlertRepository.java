package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.AuditAlert;
import com.tomicpress.printaudit.entity.AuditCaseStatus;
import com.tomicpress.printaudit.entity.RiskLevel;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AuditAlertRepository extends JpaRepository<AuditAlert, Long> {
    List<AuditAlert> findAllByOrderByCreatedAtDesc();
    List<AuditAlert> findByStatusOrderByCreatedAtDesc(AuditCaseStatus status);
    List<AuditAlert> findByRiskLevelOrderByCreatedAtDesc(RiskLevel riskLevel);
    Optional<AuditAlert> findByPrintJobId(Long printJobId);
    long countByStatusIn(List<AuditCaseStatus> statuses);
}
