package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.UserSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface UserSessionRepository extends JpaRepository<UserSession, String> {
    List<UserSession> findAllByOrderByCreatedAtDesc();
    List<UserSession> findByUserIdAndRevokedFalse(Long userId);
}
