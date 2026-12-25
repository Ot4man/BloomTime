package com.bloomtime.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateSessionRequest(
        @NotNull(message = "flowerId is required")
        Long flowerId,

        @NotNull(message = "durationMinutes is required")
        @Positive(message = "durationMinutes must be positive")
        Integer durationMinutes,

        @Size(max = 120)
        String taskName
) {
    public CreateSessionRequest(Long flowerId, Integer durationMinutes) {
        this(flowerId, durationMinutes, null);
    }
}
