package de.gruppe8.maschinenverleih.api;

import de.gruppe8.maschinenverleih.data.AccountRepository.AdminAccountRecord;
import de.gruppe8.maschinenverleih.security.AppUserDetails;
import de.gruppe8.maschinenverleih.service.AdminAccountService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/accounts")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAccountController {

    private final AdminAccountService accounts;

    public AdminAccountController(AdminAccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public List<AdminAccountRecord> list() {
        return accounts.listAccounts();
    }

    @PutMapping("/{id}")
    public AdminAccountRecord update(
            @PathVariable long id,
            @AuthenticationPrincipal AppUserDetails actor,
            @Valid @RequestBody UpdateAdminAccountRequest request
    ) {
        return accounts.updateAccount(actor.userId(), id, request.email(), request.role(), request.active());
    }

    @PostMapping("/{id}/password-reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(
            @PathVariable long id,
            @AuthenticationPrincipal AppUserDetails actor,
            @Valid @RequestBody ResetPasswordRequest request
    ) {
        accounts.resetPassword(actor.userId(), id, request.temporaryPassword());
    }

    public record UpdateAdminAccountRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Pattern(regexp = "CUSTOMER|EMPLOYEE|ADMIN") String role,
            boolean active
    ) {
    }

    public record ResetPasswordRequest(
            @NotBlank @Size(min = 12, max = 200) String temporaryPassword
    ) {
    }
}
