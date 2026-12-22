package com.bloomtime.dto;

import com.bloomtime.entity.FocusSession;
import com.bloomtime.entity.SessionStatus;

import java.time.Instant;

public record FocusSessionResponse(
        Long id,
        Long flowerId,
        FlowerResponse flower,
        int durationMinutes,
        long totalDurationSeconds,
        long elapsedSeconds,
        double growthPercentage,
        SessionStatus status,
        Instant startedAt,
        Instant completedAt,
        Instant createdAt
) {
    public static FocusSessionResponse from(FocusSession session, long effectiveElapsedSeconds) {
        long totalSeconds = session.getDurationMinutes() * 60L;
        long clamped = Math.min(totalSeconds, Math.max(0L, effectiveElapsedSeconds));
        double growth = totalSeconds == 0 ? 0.0 : (clamped * 100.0) / totalSeconds;

        return new FocusSessionResponse(
                session.getId(),
                session.getFlower().getId(),
                FlowerResponse.from(session.getFlower()),
                session.getDurationMinutes(),
                totalSeconds,
                clamped,
                Math.round(growth * 10.0) / 10.0,
                session.getStatus(),
                session.getStartedAt(),
                session.getCompletedAt(),
                session.getCreatedAt()
        );
    }
}
