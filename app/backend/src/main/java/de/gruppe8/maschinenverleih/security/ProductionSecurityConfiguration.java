package de.gruppe8.maschinenverleih.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("prod")
public class ProductionSecurityConfiguration {

    @Bean
    ApplicationRunner requireSecureSessionCookies(
            @Value("${app.cookie-secure:false}") boolean secureCookies
    ) {
        return args -> {
            if (!secureCookies) {
                throw new IllegalStateException(
                        "Im prod-Profil muss COOKIE_SECURE=true gesetzt sein, damit Sitzungscookies "
                                + "nur über HTTPS übertragen werden."
                );
            }
        };
    }
}
