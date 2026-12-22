package com.bloomtime.repository;

import com.bloomtime.entity.FocusSession;
import com.bloomtime.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface FocusSessionRepository extends JpaRepository<FocusSession, Long> {
    List<FocusSession> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<FocusSession> findByIdAndUserId(Long id, Long userId);
    Optional<FocusSession> findFirstByUserIdAndStatusInOrderByCreatedAtDesc(Long userId, Collection<SessionStatus> statuses);
}
