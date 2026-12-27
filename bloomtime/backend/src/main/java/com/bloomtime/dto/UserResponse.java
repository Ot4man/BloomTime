package com.bloomtime.dto;

import com.bloomtime.entity.User;

import java.time.Instant;

public record UserResponse(
        Long id,
        String displayName,
        String email,
        Instant createdAt,
        User.Role role
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getDisplayName(),
                user.getEmail(),
                user.getCreatedAt(),
                user.getRole()
        );
    }
}
