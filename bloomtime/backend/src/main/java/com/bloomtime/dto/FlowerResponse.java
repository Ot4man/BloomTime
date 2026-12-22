package com.bloomtime.dto;

import com.bloomtime.entity.Flower;

public record FlowerResponse(
        Long id,
        String slug,
        String name,
        String description,
        String imageUrl,
        String accentColor,
        int unlockSessions
) {
    public static FlowerResponse from(Flower flower) {
        return new FlowerResponse(
                flower.getId(),
                flower.getSlug(),
                flower.getName(),
                flower.getDescription(),
                flower.getImageUrl(),
                flower.getAccentColor(),
                flower.getUnlockSessions()
        );
    }
}
