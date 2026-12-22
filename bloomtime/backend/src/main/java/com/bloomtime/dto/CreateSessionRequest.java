package com.bloomtime.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record CreateSessionRequest(
        @NotNull(message = "flowerId is required")
        Long flowerId,

        @NotNull(message = "durationMinutes is required")
        @Positive(message = "durationMinutes must be positive")
        Integer durationMinutes
) {
}
