package com.bloomtime;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

/**
 * Entry point of the BloomTime Spring Boot backend.
 *
 * @SpringBootApplication enables:
 * 1. Component scanning inside com.bloomtime.*
 * 2. Spring Boot auto-configuration (Tomcat, JPA, Jackson, etc.)
 * 3. Configuration class registration
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class BloomTimeApplication {

    public static void main(String[] args) {
        SpringApplication.run(BloomTimeApplication.class, args);
    }
}
