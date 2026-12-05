package com.unistudents.api.controllers;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collections;
import java.util.Map;

/**
 * Lightweight liveness check. It does not open a database or call a university.
 * The proxy secret filter ignores paths that do not start with /api/.
 */
@RestController
public class HealthController {
    @GetMapping(value = "/health", produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Boolean> health() {
        return Collections.singletonMap("ok", Boolean.TRUE);
    }
}
