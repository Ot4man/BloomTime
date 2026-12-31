package com.bloomtime;

import com.bloomtime.exception.GlobalExceptionHandler;
import com.bloomtime.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTests {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void preservesTheStructuredNotFoundContract() {
        var response = handler.handleNotFound(new ResourceNotFoundException("Garden not found"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().message()).isEqualTo("Garden not found");
        assertThat(response.getBody().status()).isEqualTo(404);
    }

    @Test
    void hidesDatabaseAndUnexpectedErrorDetails() {
        var conflict = handler.handleDataConflict(new DataIntegrityViolationException("SQL password=secret"));
        var unexpected = handler.handleGeneric(new IllegalStateException("JWT secret=secret"));

        assertThat(conflict.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(conflict.getBody().message()).doesNotContain("SQL", "secret");
        assertThat(unexpected.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(unexpected.getBody().message()).doesNotContain("JWT", "secret");
    }
}
