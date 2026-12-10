package de.gruppe8.maschinenverleih.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.HashSet;
import java.util.Objects;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.filter.OncePerRequestFilter;

public class AccountSessionValidationFilter extends OncePerRequestFilter {

    private final UserDetailsService userDetailsService;
    private final SecurityContextRepository securityContextRepository;

    public AccountSessionValidationFilter(
            UserDetailsService userDetailsService,
            SecurityContextRepository securityContextRepository
    ) {
        this.userDetailsService = userDetailsService;
        this.securityContextRepository = securityContextRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return ("POST".equals(request.getMethod()) && "/api/auth/login".equals(request.getRequestURI()))
                || ("GET".equals(request.getMethod()) && "/api/auth/csrf".equals(request.getRequestURI()));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken
                || !(authentication.getPrincipal() instanceof AppUserDetails sessionUser)) {
            filterChain.doFilter(request, response);
            return;
        }

        AppUserDetails currentUser;
        try {
            currentUser = (AppUserDetails) userDetailsService.loadUserByUsername(sessionUser.getUsername());
        } catch (UsernameNotFoundException exception) {
            rejectSession(request, response);
            return;
        }

        if (!sameAccountState(sessionUser, currentUser)) {
            rejectSession(request, response);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private static boolean sameAccountState(AppUserDetails sessionUser, AppUserDetails currentUser) {
        return currentUser.isEnabled()
                && sessionUser.securityVersion() == currentUser.securityVersion()
                && Objects.equals(sessionUser.getUsername(), currentUser.getUsername())
                && Objects.equals(sessionUser.getPassword(), currentUser.getPassword())
                && Objects.equals(sessionUser.customerId(), currentUser.customerId())
                && sessionUser.passwordChangeRequired() == currentUser.passwordChangeRequired()
                && new HashSet<>(sessionUser.getAuthorities()).equals(new HashSet<>(currentUser.getAuthorities()));
    }

    private void rejectSession(HttpServletRequest request, HttpServletResponse response) throws IOException {
        var emptyContext = SecurityContextHolder.createEmptyContext();
        SecurityContextHolder.setContext(emptyContext);
        securityContextRepository.saveContext(emptyContext, request, response);
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"error\":\"Deine Sitzung ist nicht mehr gültig. Bitte melde dich erneut an.\"}");
    }
}
