package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.PrinterAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PrinterAlertRepository extends JpaRepository<PrinterAlert, Long> {
    List<PrinterAlert> findAllByOrderByCreatedAtDesc();
    List<PrinterAlert> findByResolvedFalseOrderByCreatedAtDesc();
    boolean existsByPrinterIdAndAlertTypeAndResolvedFalse(Long printerId, String alertType);
}
