package com.bloomtime;

import com.bloomtime.exception.GlobalExceptionHandler;
import com.bloomtime.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTests {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/gardens/7");

    @Test
    void preservesTheStructuredNotFoundContract() {
        var response = handler.handleNotFound(new ResourceNotFoundException("Garden not found"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().message()).isEqualTo("Garden not found");
        assertThat(response.getBody().status()).isEqualTo(404);
        assertThat(response.getBody().code()).isEqualTo("RESOURCE_NOT_FOUND");
        assertThat(response.getBody().path()).isEqualTo("/api/gardens/7");
        assertThat(response.getBody().timestamp()).isNotNull();
    }

    @Test
    void hidesDatabaseAndUnexpectedErrorDetails() {
        var conflict = handler.handleDataConflict(new DataIntegrityViolationException("SQL password=secret"), request);
        var unavailable = handler.handleDatabaseUnavailable(
                new DataAccessResourceFailureException("jdbc:password=secret"), request);
        var unexpected = handler.handleGeneric(new IllegalStateException("JWT secret=secret"), request);

        assertThat(conflict.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(conflict.getBody().message()).doesNotContain("SQL", "secret");
        assertThat(unavailable.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(unavailable.getBody().code()).isEqualTo("SERVICE_UNAVAILABLE");
        assertThat(unavailable.getBody().message()).doesNotContain("jdbc", "secret");
        assertThat(unexpected.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(unexpected.getBody().message()).doesNotContain("JWT", "secret");
    }

    @Test
    void validationExceptionsReturnSafeBadRequests() {
        var response = handler.handleValidationException(
                new jakarta.validation.ValidationException("internal validator details"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().code()).isEqualTo("VALIDATION_ERROR");
        assertThat(response.getBody().message()).doesNotContain("internal");
    }
}
