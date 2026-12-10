package de.gruppe8.maschinenverleih.security;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;

class ProductionSecurityConfigurationTest {

    @Test
    void productionStartupFailsWhenSecureCookiesAreDisabled() {
        var runner = new ProductionSecurityConfiguration().requireSecureSessionCookies(false);

        assertThrows(
                IllegalStateException.class,
                () -> runner.run(new DefaultApplicationArguments(new String[0]))
        );
    }

    @Test
    void productionStartupAllowsSecureCookies() {
        var runner = new ProductionSecurityConfiguration().requireSecureSessionCookies(true);

        assertDoesNotThrow(() -> runner.run(new DefaultApplicationArguments(new String[0])));
    }
}
