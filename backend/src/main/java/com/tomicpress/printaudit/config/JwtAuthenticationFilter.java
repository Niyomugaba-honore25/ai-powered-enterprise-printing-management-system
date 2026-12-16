package com.tomicpress.printaudit.config;

import com.tomicpress.printaudit.entity.UserSession;
import com.tomicpress.printaudit.entity.UserStatus;
import com.tomicpress.printaudit.repository.UserSessionRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Optional;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final CustomUserDetailsService userDetailsService;
    private final UserSessionRepository sessionRepository;

    public JwtAuthenticationFilter(
            JwtUtil jwtUtil,
            CustomUserDetailsService userDetailsService,
            UserSessionRepository sessionRepository) {
        this.jwtUtil = jwtUtil;
        this.userDetailsService = userDetailsService;
        this.sessionRepository = sessionRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        String token = null;
        if (header != null && header.startsWith("Bearer ")) {
            token = header.substring(7).trim();
        } else if ("GET".equalsIgnoreCase(request.getMethod())) {
            // Supports authenticated PDF/Excel download links when passed as ?token=...
            // Restricted to GET to reduce token exposure surface.
            String queryToken = request.getParameter("token");
            if (queryToken != null && !queryToken.isBlank()) {
                token = queryToken.trim();
            }
        }

        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims claims = jwtUtil.parseToken(token);
                String username = claims.getSubject();
                String sessionId = claims.getId();

                Optional<UserSession> sessionOpt = sessionRepository.findById(sessionId);
                if (sessionOpt.isPresent()) {
                    UserSession session = sessionOpt.get();
                    boolean activeSession = !Boolean.TRUE.equals(session.getRevoked())
                            && session.getExpiresAt().isAfter(LocalDateTime.now())
                            && session.getUser().getStatus() == UserStatus.ACTIVE;

                    if (activeSession) {
                        UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                                userDetails, sessionId, userDetails.getAuthorities());
                        auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                }
            } catch (Exception ignored) {
                // Invalid/expired JWT leaves SecurityContext empty; Spring Security handles 401
            }
        }

        filterChain.doFilter(request, response);
    }
}
