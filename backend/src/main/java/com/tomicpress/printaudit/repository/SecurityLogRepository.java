package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.SecurityLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SecurityLogRepository extends JpaRepository<SecurityLog, Long> {
    List<SecurityLog> findTop200ByOrderByCreatedAtDesc();
    List<SecurityLog> findByUsernameOrderByCreatedAtDesc(String username);
}
