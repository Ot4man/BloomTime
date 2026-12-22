package com.bloomtime.dto;

public record AuthResponse(
        String token,
        UserResponse user
) {
}
