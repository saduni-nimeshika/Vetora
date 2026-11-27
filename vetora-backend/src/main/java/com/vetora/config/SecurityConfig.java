package com.vetora.config;

import com.vetora.security.JwtAuthenticationFilter;
import com.vetora.service.UserDetailsServiceImp;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final UserDetailsServiceImp userDetailsService;

    // Comma-separated list, e.g. "http://localhost:5173,https://app.example.com" —
    // set via the CORS_ORIGINS env var / app.cors.allowed-origins property.
    @Value("${app.cors.allowed-origins:http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173}")
    private String allowedOrigins;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthFilter, UserDetailsServiceImp userDetailsService) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.userDetailsService = userDetailsService;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .authorizeHttpRequests(auth -> auth
                        // ✅ PUBLIC
                        .requestMatchers(
                                "/api/v1/users/register",
                                "/api/v1/users/login",
                                "/api/v1/users/verify-email",
                                "/api/v1/auth/verify",
                                "/api/v1/auth/resend-verification",
                                "/api/v1/auth/verification-status",
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password"
                        ).permitAll()

                        // ✅ SEARCH - හැම Authenticated User එකටම
                        .requestMatchers("/api/v1/search/**").authenticated()

                        // ✅ ADMIN
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/owner/pets/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/admin/appointments/**").hasRole("ADMIN")

                        // ✅ DOCTOR AVAILABILITY
                        .requestMatchers("/api/v1/doctor/availability/**").authenticated()
                        .requestMatchers("/api/v1/appointments/**").authenticated()

                        // ✅ DOCTOR ONLY
                        .requestMatchers("/api/v1/doctor/**").hasRole("DOCTOR")
                        .requestMatchers("/api/v1/doctor/prescriptions/**").hasRole("DOCTOR")

                        // ✅ PET OWNER
                        .requestMatchers("/api/v1/owner/pets/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/medical-records/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/vaccinations/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/appointments/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/prescriptions/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/doctors/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/reports/**").hasRole("PET_OWNER")
                        .requestMatchers("/api/v1/owner/record-history/**").hasRole("PET_OWNER")



                        .anyRequest().authenticated()
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                // Not logged in / token expired / account suspended -> 401 with a clear message,
                // so the front end can send the user back to the login page (403 stays "not allowed").
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, authException) -> {
                    Object detail = request.getAttribute("auth.error");
                    String message = detail != null ? detail.toString() : "Please log in to continue.";
                    response.setStatus(401);
                    response.setContentType("application/json;charset=UTF-8");
                    response.getWriter().write("{\"error\":\"" + message + "\",\"sessionInvalid\":true}");
                }))
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(Arrays.asList(allowedOrigins.split(",")));
        configuration.setAllowedMethods(Arrays.asList(
                "GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"
        ));
        configuration.setAllowedHeaders(Arrays.asList(
                "Authorization",
                "Content-Type",
                "Accept",
                "Origin",
                "X-Requested-With"
        ));
        configuration.setAllowCredentials(true);
        configuration.setExposedHeaders(Arrays.asList("Authorization"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}