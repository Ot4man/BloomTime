package com.bloomtime.service;

import com.bloomtime.dto.CreateSessionRequest;
import com.bloomtime.dto.FocusSessionResponse;
import com.bloomtime.entity.Flower;
import com.bloomtime.entity.FocusSession;
import com.bloomtime.entity.SessionStatus;
import com.bloomtime.entity.User;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.FlowerRepository;
import com.bloomtime.repository.FocusSessionRepository;
import com.bloomtime.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class FocusSessionService {

    private static final Set<Integer> ALLOWED_DURATIONS = Set.of(5, 15, 25);
    private static final Set<SessionStatus> ACTIVE_STATUSES = Set.of(SessionStatus.RUNNING, SessionStatus.PAUSED);

    private final FocusSessionRepository sessionRepository;
    private final FlowerRepository flowerRepository;
    private final UserRepository userRepository;

    public FocusSessionService(
            FocusSessionRepository sessionRepository,
            FlowerRepository flowerRepository,
            UserRepository userRepository
    ) {
        this.sessionRepository = sessionRepository;
        this.flowerRepository = flowerRepository;
        this.userRepository = userRepository;
    }

    public List<FocusSessionResponse> findAllForUser(Long userId) {
        Instant now = Instant.now();
        return sessionRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(session -> FocusSessionResponse.from(session, computeElapsedSeconds(session, now)))
                .toList();
    }

    public FocusSessionResponse findByIdForUser(Long id, Long userId) {
        FocusSession session = getOwnedOrThrow(id, userId);
        return FocusSessionResponse.from(session, computeElapsedSeconds(session, Instant.now()));
    }

    @Transactional
    public FocusSessionResponse createForUser(Long userId, CreateSessionRequest request) {
        if (!ALLOWED_DURATIONS.contains(request.durationMinutes())) {
            throw new IllegalArgumentException("Duration must be 5, 15, or 25 minutes.");
        }

        sessionRepository.findFirstByUserIdAndStatusInOrderByCreatedAtDesc(userId, ACTIVE_STATUSES)
                .ifPresent(active -> {
                    throw new ConflictException(
                            "A focus session is already active (id=" + active.getId() + "). Finish or reset it first."
                    );
                });

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        Flower flower = flowerRepository.findById(request.flowerId())
                .orElseThrow(() -> new ResourceNotFoundException("Flower not found with id: " + request.flowerId()));

        FocusSession session = new FocusSession(user, flower, request.durationMinutes(), Instant.now());
        FocusSession saved = sessionRepository.save(session);
        return FocusSessionResponse.from(saved, 0L);
    }

    @Transactional
    public FocusSessionResponse pause(Long id, Long userId) {
        FocusSession session = getOwnedOrThrow(id, userId);
        if (session.getStatus() != SessionStatus.RUNNING) {
            throw new ConflictException("Only a running session can be paused.");
        }

        session.setElapsedSeconds(computeElapsedSeconds(session, Instant.now()));
        session.setStartedAt(null);
        session.setStatus(SessionStatus.PAUSED);

        FocusSession saved = sessionRepository.save(session);
        return FocusSessionResponse.from(saved, saved.getElapsedSeconds());
    }

    @Transactional
    public FocusSessionResponse resume(Long id, Long userId) {
        FocusSession session = getOwnedOrThrow(id, userId);
        if (session.getStatus() != SessionStatus.PAUSED) {
            throw new ConflictException("Only a paused session can be resumed.");
        }

        session.setStartedAt(Instant.now());
        session.setStatus(SessionStatus.RUNNING);

        FocusSession saved = sessionRepository.save(session);
        return FocusSessionResponse.from(saved, saved.getElapsedSeconds());
    }

    @Transactional
    public FocusSessionResponse reset(Long id, Long userId) {
        FocusSession session = getOwnedOrThrow(id, userId);
        if (session.getStatus() == SessionStatus.COMPLETED) {
            throw new ConflictException("Completed sessions cannot be reset.");
        }

        session.setElapsedSeconds(0L);
        session.setStartedAt(null);
        session.setStatus(SessionStatus.PAUSED);

        FocusSession saved = sessionRepository.save(session);
        return FocusSessionResponse.from(saved, 0L);
    }

    @Transactional
    public FocusSessionResponse complete(Long id, Long userId) {
        FocusSession session = getOwnedOrThrow(id, userId);
        if (session.getStatus() == SessionStatus.COMPLETED) {
            return FocusSessionResponse.from(session, session.getElapsedSeconds());
        }

        Instant now = Instant.now();
        long elapsed = computeElapsedSeconds(session, now);
        long totalSeconds = session.getDurationMinutes() * 60L;

        session.setElapsedSeconds(totalSeconds);
        session.setStartedAt(null);
        session.setCompletedAt(now);
        session.setStatus(SessionStatus.COMPLETED);

        FocusSession saved = sessionRepository.save(session);
        return FocusSessionResponse.from(saved, Math.max(elapsed, totalSeconds));
    }

    private long computeElapsedSeconds(FocusSession session, Instant now) {
        long base = session.getElapsedSeconds();
        if (session.getStatus() == SessionStatus.RUNNING && session.getStartedAt() != null) {
            long delta = Math.max(0L, Duration.between(session.getStartedAt(), now).getSeconds());
            long total = session.getDurationMinutes() * 60L;
            return Math.min(total, base + delta);
        }
        return base;
    }

    private FocusSession getOwnedOrThrow(Long id, Long userId) {
        return sessionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Focus session not found with id: " + id));
    }
}
