package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.SecurityPolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface SecurityPolicyRepository extends JpaRepository<SecurityPolicy, Long> {
    Optional<SecurityPolicy> findByPolicyKey(String policyKey);
}
