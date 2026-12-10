package de.gruppe8.maschinenverleih.api;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.gruppe8.maschinenverleih.data.AccountRepository.AdminAccountRecord;
import de.gruppe8.maschinenverleih.security.DatabaseUserDetailsService;
import de.gruppe8.maschinenverleih.security.SecurityConfiguration;
import de.gruppe8.maschinenverleih.service.AdminAccountService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AdminAccountController.class)
@Import({ApiExceptionHandler.class, SecurityConfiguration.class})
class AdminAccountAuthorizationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminAccountService accounts;

    @MockitoBean
    private DatabaseUserDetailsService userDetailsService;

    @Test
    void anonymousCannotListAccounts() throws Exception {
        mockMvc.perform(get("/api/admin/accounts"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(accounts);
    }

    @Test
    void customerCannotListAccounts() throws Exception {
        mockMvc.perform(get("/api/admin/accounts").with(user("customer").roles("CUSTOMER")))
                .andExpect(status().isForbidden());

        verifyNoInteractions(accounts);
    }

    @Test
    void administratorCanListAccounts() throws Exception {
        when(accounts.listAccounts()).thenReturn(List.of(
                new AdminAccountRecord(1, "admin@example.test", null, List.of("ADMIN"), true, false,
                        "2026-12-01T10:00:00Z")
        ));

        mockMvc.perform(get("/api/admin/accounts").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk());

        verify(accounts).listAccounts();
    }
}
