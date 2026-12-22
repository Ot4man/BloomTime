package com.bloomtime.dto;

import java.time.Instant;
import java.util.Map;

/**
 * Standard JSON error structure returned by GlobalExceptionHandler.
 */
public record ApiErrorResponse(
        int status,
        String error,
        String message,
        Map<String, String> fieldErrors,
        Instant timestamp
) {
}
