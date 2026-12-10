package de.gruppe8.maschinenverleih.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import de.gruppe8.maschinenverleih.data.AccountRepository;
import de.gruppe8.maschinenverleih.data.AccountRepository.AdminAccountRecord;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class AdminAccountServiceTest {

    @Mock
    private AccountRepository accounts;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AdminAccountService service;

    @Test
    void administratorCannotDisableOwnAccount() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.updateAccount(7, 7, "admin@example.test", "ADMIN", false)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verifyNoInteractions(accounts);
    }

    @Test
    void lastActiveAdministratorCannotBeDemoted() {
        AdminAccountRecord existing = new AdminAccountRecord(
                7, "admin@example.test", null, List.of("ADMIN"), true, false, "2026-12-01T10:00:00Z"
        );
        when(accounts.lockAccount(7)).thenReturn(true);
        when(accounts.findAdminAccount(7)).thenReturn(existing);
        when(accounts.emailInUseByAnotherAccount("employee@example.test", 7)).thenReturn(false);
        when(accounts.countActiveAdministrators()).thenReturn(1);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.updateAccount(8, 7, "employee@example.test", "EMPLOYEE", true)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(accounts).lockAdminRole();
        verify(accounts, never()).updateAdminAccount(7, "employee@example.test", true);
    }

    @Test
    void passwordResetStoresOnlyAnEncodedTemporaryPasswordAndRequiresChange() {
        when(accounts.lockAccount(9)).thenReturn(true);
        when(passwordEncoder.encode("temporary-passphrase")).thenReturn("pbkdf2-hash");

        service.resetPassword(7, 9, "temporary-passphrase");

        verify(accounts).resetPassword(9, "pbkdf2-hash");
        verify(accounts).addAccountAuditEntry(7, 9, "PASSWORD_RESET", null, null);
    }
}
