package de.gruppe8.maschinenverleih.service;

import de.gruppe8.maschinenverleih.data.AccountRepository;
import de.gruppe8.maschinenverleih.data.AccountRepository.AdminAccountRecord;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminAccountService {

    private static final List<String> ALLOWED_ROLES = List.of("CUSTOMER", "EMPLOYEE", "ADMIN");

    private final AccountRepository accounts;
    private final PasswordEncoder passwordEncoder;

    public AdminAccountService(AccountRepository accounts, PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
    }

    public List<AdminAccountRecord> listAccounts() {
        return accounts.findAdminAccounts();
    }

    @Transactional
    public AdminAccountRecord updateAccount(
            long actorUserId,
            long targetUserId,
            String requestedEmail,
            String requestedRole,
            boolean active
    ) {
        String email = requestedEmail.trim().toLowerCase(Locale.ROOT);
        String role = requestedRole.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ROLES.contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Die ausgewählte Rolle ist ungültig.");
        }
        if (actorUserId == targetUserId && (!active || !"ADMIN".equals(role))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Das eigene Administratorkonto kann hier nicht gesperrt oder herabgestuft werden."
            );
        }

        accounts.lockAdminRole();
        if (!accounts.lockAccount(targetUserId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Konto wurde nicht gefunden.");
        }

        AdminAccountRecord existing = accounts.findAdminAccount(targetUserId);
        if (accounts.emailInUseByAnotherAccount(email, targetUserId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Diese E-Mail-Adresse wird bereits verwendet.");
        }
        if ("CUSTOMER".equals(role) && existing.customerId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Die Rolle Kunde kann nur einem Konto mit verknüpftem Kundendatensatz zugewiesen werden."
            );
        }
        boolean remainsActiveAdmin = active && "ADMIN".equals(role);
        if (existing.active()
                && existing.roles().contains("ADMIN")
                && !remainsActiveAdmin
                && accounts.countActiveAdministrators() <= 1) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Das letzte aktive Administratorkonto kann nicht gesperrt oder herabgestuft werden."
            );
        }

        Long roleId = accounts.findRoleId(role);
        if (roleId == null) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Die ausgewählte Rolle ist nicht eingerichtet.");
        }

        accounts.updateAdminAccount(targetUserId, email, active);
        accounts.replaceAccountRole(targetUserId, roleId);
        accounts.addAccountAuditEntry(actorUserId, targetUserId, "ACCOUNT_UPDATED", role, active);
        return accounts.findAdminAccount(targetUserId);
    }

    @Transactional
    public void resetPassword(long actorUserId, long targetUserId, String temporaryPassword) {
        accounts.lockAdminRole();
        if (!accounts.lockAccount(targetUserId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Konto wurde nicht gefunden.");
        }
        accounts.resetPassword(targetUserId, passwordEncoder.encode(temporaryPassword));
        accounts.addAccountAuditEntry(actorUserId, targetUserId, "PASSWORD_RESET", null, null);
    }
}
