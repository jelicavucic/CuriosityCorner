package com.curiositycorner.app.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration(proxyBeanMethods = false)
public class MobilniCorsConfig implements WebMvcConfigurer {
    private final String[] origins;

    public MobilniCorsConfig(@Value("${app.mobile.web-origins}") String[] origins) {
        this.origins = origins;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        for (String path : new String[]{"/api/auth/**", "/api/registracija/**", "/api/igraci/**",
                "/api/pokusaji-igre/**", "/api/pokusaji-aktivnosti/**"}) {
            registry.addMapping(path).allowedOrigins(origins)
                    .allowedMethods("GET", "POST", "PUT").allowCredentials(true);
        }
    }
}
