package de.gruppe8.maschinenverleih.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.context.SecurityContextRepository;

@ExtendWith(MockitoExtension.class)
class AccountSessionValidationFilterTest {

    @Mock
    private UserDetailsService userDetailsService;

    @Mock
    private SecurityContextRepository securityContextRepository;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void matchingCurrentAccountStateKeepsSession() throws Exception {
        AppUserDetails account = user(4, "user@example.test", "hash", 0, true, false, "ROLE_CUSTOMER");
        authenticate(account);
        when(userDetailsService.loadUserByUsername(account.getUsername())).thenReturn(account);
        AtomicBoolean continued = new AtomicBoolean();

        filter().doFilter(
                new MockHttpServletRequest("GET", "/api/customers/me"),
                new MockHttpServletResponse(),
                (request, response) -> continued.set(true)
        );

        assertTrue(continued.get());
    }

    @Test
    void passwordChangeInvalidatesExistingSession() throws Exception {
        AppUserDetails sessionAccount = user(4, "user@example.test", "old-hash", 0, true, false, "ROLE_CUSTOMER");
        AppUserDetails currentAccount = user(4, "user@example.test", "new-hash", 1, true, true, "ROLE_CUSTOMER");
        authenticate(sessionAccount);
        when(userDetailsService.loadUserByUsername(sessionAccount.getUsername())).thenReturn(currentAccount);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/customers/me");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean continued = new AtomicBoolean();

        filter().doFilter(request, response, (ignoredRequest, ignoredResponse) -> continued.set(true));

        assertFalse(continued.get());
        org.junit.jupiter.api.Assertions.assertEquals(401, response.getStatus());
        verify(securityContextRepository).saveContext(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.eq(request),
                org.mockito.ArgumentMatchers.eq(response)
        );
    }

    @Test
    void accountChangeInvalidatesSessionEvenIfOriginalSettingsAreRestored() throws Exception {
        AppUserDetails sessionAccount = user(4, "user@example.test", "same-hash", 0, true, false, "ROLE_CUSTOMER");
        AppUserDetails currentAccount = user(4, "user@example.test", "same-hash", 2, true, false, "ROLE_CUSTOMER");
        authenticate(sessionAccount);
        when(userDetailsService.loadUserByUsername(sessionAccount.getUsername())).thenReturn(currentAccount);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean continued = new AtomicBoolean();

        filter().doFilter(
                new MockHttpServletRequest("GET", "/api/customers/me"),
                response,
                (request, servletResponse) -> continued.set(true)
        );

        assertFalse(continued.get());
        org.junit.jupiter.api.Assertions.assertEquals(401, response.getStatus());
    }

    private AccountSessionValidationFilter filter() {
        return new AccountSessionValidationFilter(userDetailsService, securityContextRepository);
    }

    private static void authenticate(AppUserDetails user) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities())
        );
    }

    private static AppUserDetails user(
            long id,
            String email,
            String password,
            long securityVersion,
            boolean enabled,
            boolean passwordChangeRequired,
            String role
    ) {
        return new AppUserDetails(
                id,
                null,
                securityVersion,
                email,
                password,
                enabled,
                passwordChangeRequired,
                List.of(new SimpleGrantedAuthority(role))
        );
    }
}
