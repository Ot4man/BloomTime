package com.bloomtime.dto;

import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * Standard JSON error structure returned by GlobalExceptionHandler.
 */
public record ApiErrorResponse(
        int status,
        String error,
        String message,
        Map<String, String> fieldErrors,
        Instant timestamp,
        String code,
        String path
) {
    public static ApiErrorResponse of(HttpStatus status, String code, String message,
                                      Map<String, String> fieldErrors, String path) {
        return new ApiErrorResponse(status.value(), status.getReasonPhrase(), message,
                fieldErrors, Instant.now(), code, path);
    }
}
