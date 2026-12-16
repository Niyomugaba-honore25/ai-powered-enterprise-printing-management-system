package com.tomicpress.printaudit.repository;

import com.tomicpress.printaudit.entity.Role;
import com.tomicpress.printaudit.entity.RolePermission;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RolePermissionRepository extends JpaRepository<RolePermission, Long> {
    List<RolePermission> findByRole(Role role);
    Optional<RolePermission> findByRoleAndPermissionKey(Role role, String permissionKey);
}
