package com.bloomtime.exception;

/**
 * Thrown when a requested entity does not exist in PostgreSQL.
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
