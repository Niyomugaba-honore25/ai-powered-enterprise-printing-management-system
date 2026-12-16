package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.Department;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    Optional<Department> findByCode(String code);
    Optional<Department> findByNameIgnoreCase(String name);
}
