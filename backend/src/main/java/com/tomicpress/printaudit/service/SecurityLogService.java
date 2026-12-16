package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.entity.SecurityLog;
import com.tomicpress.printaudit.repository.SecurityLogRepository;
import org.springframework.stereotype.Service;

@Service
public class SecurityLogService {

    private final SecurityLogRepository securityLogRepository;

    public SecurityLogService(SecurityLogRepository securityLogRepository) {
        this.securityLogRepository = securityLogRepository;
    }

    public void log(Long userId, String username, String action, String resource, String status, String ipAddress, String details) {
        SecurityLog entry = new SecurityLog();
        entry.setUserId(userId);
        entry.setUsername(username);
        entry.setAction(action);
        entry.setResource(resource);
        entry.setStatus(status);
        entry.setIpAddress(ipAddress != null ? ipAddress : "127.0.0.1");
        entry.setDetails(details);
        securityLogRepository.save(entry);
    }
}
