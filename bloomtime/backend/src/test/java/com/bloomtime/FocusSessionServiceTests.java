package com.bloomtime;

import com.bloomtime.dto.CreateSessionRequest;
import com.bloomtime.dto.RegisterRequest;
import com.bloomtime.entity.Flower;
import com.bloomtime.entity.SessionStatus;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.FlowerRepository;
import com.bloomtime.repository.FocusSessionRepository;
import com.bloomtime.repository.UserRepository;
import com.bloomtime.service.AuthService;
import com.bloomtime.service.FocusSessionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class FocusSessionServiceTests {

    @Autowired
    private AuthService authService;

    @Autowired
    private FocusSessionService sessionService;

    @Autowired
    private FocusSessionRepository sessionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FlowerRepository flowerRepository;

    private Flower rose;
    private Long aliceId;
    private Long bobId;

    @BeforeEach
    void setUp() {
        sessionRepository.deleteAll();
        userRepository.deleteAll();
        rose = flowerRepository.findBySlug("rose").orElseThrow();

        aliceId = authService.register(new RegisterRequest("Alice", "alice@example.com", "strongPass123")).user().id();
        bobId = authService.register(new RegisterRequest("Bob", "bob@example.com", "strongPass123")).user().id();
    }

    @Test
    void seedsFiveDefaultFlowers() {
        assertThat(flowerRepository.count()).isEqualTo(5);
    }

    @Test
    void enforcesUserOwnershipAndFullSessionLifecycle() {
        var created = sessionService.createForUser(aliceId, new CreateSessionRequest(rose.getId(), 15));
        assertThat(created.status()).isEqualTo(SessionStatus.RUNNING);
        assertThat(created.totalDurationSeconds()).isEqualTo(900L);

        assertThatThrownBy(() -> sessionService.createForUser(aliceId, new CreateSessionRequest(rose.getId(), 5)))
                .isInstanceOf(ConflictException.class);

        // Bob cannot read or mutate Alice's focus session
        assertThat(sessionService.findAllForUser(bobId)).isEmpty();
        assertThatThrownBy(() -> sessionService.pause(created.id(), bobId))
                .isInstanceOf(ResourceNotFoundException.class);

        var paused = sessionService.pause(created.id(), aliceId);
        assertThat(paused.status()).isEqualTo(SessionStatus.PAUSED);

        var resumed = sessionService.resume(created.id(), aliceId);
        assertThat(resumed.status()).isEqualTo(SessionStatus.RUNNING);

        var reset = sessionService.reset(created.id(), aliceId);
        assertThat(reset.elapsedSeconds()).isEqualTo(0L);
        assertThat(reset.status()).isEqualTo(SessionStatus.PAUSED);

        var completed = sessionService.complete(created.id(), aliceId);
        assertThat(completed.status()).isEqualTo(SessionStatus.COMPLETED);
        assertThat(completed.growthPercentage()).isEqualTo(100.0);
        assertThat(completed.completedAt()).isNotNull();
    }
}
