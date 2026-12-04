package com.unistudents.api.common;

import gr.unistudents.services.student.components.Options;

/**
 * Nepsis deployment override.
 * The upstream implementation transmitted usernames, user agents and exception
 * details to a third-party logging endpoint. This override intentionally logs
 * none of those fields and never sends student credentials or identifiers out.
 */
public class Logger {
    public enum Type {
        STUDENT("student-api"),
        PARSER("student-api"),
        ELEARNING("elearning-api");

        public String name;

        Type(String name) {
            this.name = name;
        }
    }

    public static void log(Type type, Options opts, Exception exception, Throwable th, long timestamp) {
        // Intentionally disabled for the Nepsis-hosted deployment.
    }
}
