package de.gruppe8.maschinenverleih.data;

import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AccountRepository {

    private final JdbcTemplate jdbcTemplate;

    public AccountRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<AdminAccountRecord> findAdminAccounts() {
        return jdbcTemplate.query(
                """
                SELECT u.user_id, u.email, u.customer_id, u.is_active,
                       u.password_change_required, u.created_at,
                       COALESCE(string_agg(r.role_code, ',' ORDER BY r.role_code), '') AS roles
                FROM app_user u
                LEFT JOIN app_user_role ur ON ur.user_id = u.user_id
                LEFT JOIN app_role r ON r.role_id = ur.role_id
                GROUP BY u.user_id
                ORDER BY u.created_at DESC, u.user_id DESC
                """,
                adminAccountMapper
        );
    }

    public AdminAccountRecord findAdminAccount(long userId) {
        List<AdminAccountRecord> accounts = jdbcTemplate.query(
                """
                SELECT u.user_id, u.email, u.customer_id, u.is_active,
                       u.password_change_required, u.created_at,
                       COALESCE(string_agg(r.role_code, ',' ORDER BY r.role_code), '') AS roles
                FROM app_user u
                LEFT JOIN app_user_role ur ON ur.user_id = u.user_id
                LEFT JOIN app_role r ON r.role_id = ur.role_id
                WHERE u.user_id = ?
                GROUP BY u.user_id
                """,
                adminAccountMapper,
                userId
        );
        return accounts.isEmpty() ? null : accounts.get(0);
    }

    public boolean lockAccount(long userId) {
        return !jdbcTemplate.query(
                "SELECT user_id FROM app_user WHERE user_id = ? FOR UPDATE",
                (resultSet, rowNumber) -> resultSet.getLong("user_id"),
                userId
        ).isEmpty();
    }

    public void lockAdminRole() {
        jdbcTemplate.queryForObject(
                "SELECT role_id FROM app_role WHERE role_code = 'ADMIN' FOR UPDATE",
                Long.class
        );
    }

    public boolean emailInUseByAnotherAccount(String email, long userId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM app_user WHERE lower(email) = lower(?) AND user_id <> ?",
                Integer.class,
                email,
                userId
        );
        return count != null && count > 0;
    }

    public int countActiveAdministrators() {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT count(DISTINCT u.user_id)
                FROM app_user u
                JOIN app_user_role ur ON ur.user_id = u.user_id
                JOIN app_role r ON r.role_id = ur.role_id
                WHERE r.role_code = 'ADMIN' AND u.is_active
                """,
                Integer.class
        );
        return count == null ? 0 : count;
    }

    public Long findRoleId(String roleCode) {
        List<Long> roleIds = jdbcTemplate.query(
                "SELECT role_id FROM app_role WHERE role_code = ?",
                (resultSet, rowNumber) -> resultSet.getLong("role_id"),
                roleCode
        );
        return roleIds.isEmpty() ? null : roleIds.get(0);
    }

    public void updateAdminAccount(long userId, String email, boolean active) {
        jdbcTemplate.update(
                """
                UPDATE app_user
                SET email = ?, is_active = ?, security_version = security_version + 1
                WHERE user_id = ?
                """,
                email,
                active,
                userId
        );
    }

    public void replaceAccountRole(long userId, long roleId) {
        jdbcTemplate.update("DELETE FROM app_user_role WHERE user_id = ?", userId);
        jdbcTemplate.update(
                "INSERT INTO app_user_role (user_id, role_id) VALUES (?, ?)",
                userId,
                roleId
        );
    }

    public void resetPassword(long userId, String passwordHash) {
        jdbcTemplate.update(
                """
                UPDATE app_user
                SET password_hash = ?, password_change_required = TRUE,
                    security_version = security_version + 1
                WHERE user_id = ?
                """,
                passwordHash,
                userId
        );
    }

    public void addAccountAuditEntry(long actorUserId, long targetUserId, String action, String role, Boolean active) {
        if ("PASSWORD_RESET".equals(action)) {
            jdbcTemplate.update(
                    """
                    INSERT INTO audit_log (actor_user_id, entity_type, entity_id, action, details)
                    VALUES (?, 'APP_USER', ?, ?, jsonb_build_object('passwordChangeRequired', TRUE))
                    """,
                    actorUserId,
                    targetUserId,
                    action
            );
            return;
        }
        jdbcTemplate.update(
                """
                INSERT INTO audit_log (actor_user_id, entity_type, entity_id, action, details)
                VALUES (?, 'APP_USER', ?, ?, jsonb_build_object('role', ?, 'active', ?))
                """,
                actorUserId,
                targetUserId,
                action,
                role,
                active
        );
    }

    @Transactional
    public long createAccount(String email, String passwordHash, Long customerId, String roleCode) {
        Long roleId = jdbcTemplate.queryForObject(
                "SELECT role_id FROM app_role WHERE role_code = ?",
                Long.class,
                roleCode
        );
        if (roleId == null) {
            throw new IllegalStateException("The role lookup did not return an ID for " + roleCode + ".");
        }
        Long userId = jdbcTemplate.queryForObject(
                """
                INSERT INTO app_user (email, password_hash, customer_id, password_change_required)
                VALUES (?, ?, ?, TRUE)
                RETURNING user_id
                """,
                Long.class,
                email,
                passwordHash,
                customerId
        );
        if (userId == null) {
            throw new IllegalStateException("The account insert did not return an ID.");
        }
        jdbcTemplate.update(
                "INSERT INTO app_user_role (user_id, role_id) VALUES (?, ?)",
                userId,
                roleId
        );
        return userId;
    }

    public void changePassword(long userId, String passwordHash) {
        jdbcTemplate.update(
                """
                UPDATE app_user
                SET password_hash = ?, password_change_required = FALSE,
                    security_version = security_version + 1
                WHERE user_id = ?
                """,
                passwordHash,
                userId
        );
    }

    private static final RowMapper<AdminAccountRecord> adminAccountMapper = (resultSet, rowNumber) -> {
        Long customerId = resultSet.getObject("customer_id", Long.class);
        String roleCodes = resultSet.getString("roles");
        List<String> roles = new ArrayList<>();
        if (roleCodes != null && !roleCodes.isBlank()) {
            roles.addAll(List.of(roleCodes.split(",")));
        }
        return new AdminAccountRecord(
                resultSet.getLong("user_id"),
                resultSet.getString("email"),
                customerId,
                roles,
                resultSet.getBoolean("is_active"),
                resultSet.getBoolean("password_change_required"),
                resultSet.getTimestamp("created_at").toInstant().toString()
        );
    };

    public record AdminAccountRecord(
            long userId,
            String email,
            Long customerId,
            List<String> roles,
            boolean active,
            boolean passwordChangeRequired,
            String createdAt
    ) {
    }
}
