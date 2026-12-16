package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.Printer;
import com.tomicpress.printaudit.entity.PrinterStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PrinterRepository extends JpaRepository<Printer, Long> {
    Optional<Printer> findByIpAddress(String ipAddress);
    List<Printer> findByStatus(PrinterStatus status);
}
