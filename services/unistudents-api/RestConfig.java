package com.unistudents.api.components;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.Arrays;

@Configuration
public class RestConfig {
    @Bean
    public CorsFilter corsFilter() {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowCredentials(false);
        config.setAllowedOrigins(Arrays.asList(
            "https://nepsis-focus.github.io",
            "https://nepsis-site.nepsis-corp.workers.dev"
        ));
        config.setAllowedHeaders(Arrays.asList("Content-Type", "Accept", "X-Nepsis-Proxy-Secret"));
        config.setAllowedMethods(Arrays.asList("POST", "OPTIONS"));
        config.setMaxAge(600L);
        source.registerCorsConfiguration("/api/student/**", config);
        return new CorsFilter(source);
    }
}
