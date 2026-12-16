package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.Role;
import com.tomicpress.printaudit.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
    List<User> findByDepartmentId(Long departmentId);
    List<User> findByRole(Role role);
}
