package com.bloomtime;

import com.bloomtime.dto.CreateSessionRequest;
import com.bloomtime.dto.RegisterRequest;
import com.bloomtime.dto.LoginRequest;
import com.bloomtime.entity.Flower;
import com.bloomtime.entity.SessionStatus;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.GardenPermissionException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.FlowerRepository;
import com.bloomtime.repository.FocusSessionRepository;
import com.bloomtime.repository.UserRepository;
import com.bloomtime.service.AuthService;
import com.bloomtime.service.EconomyService;
import com.bloomtime.service.FocusSessionService;
import com.bloomtime.service.PersonalGardenService;
import com.bloomtime.service.PersonalGardenService.AnimalAction;
import com.bloomtime.service.SharedGardenService;
import com.bloomtime.service.SharedGardenService.Role;
import com.bloomtime.service.SharedGardenService.Visibility;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import javax.sql.DataSource;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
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

    @Autowired
    private MockMvc mvc;

    @Autowired
    private EconomyService economy;

    @Autowired
    private PersonalGardenService gardens;

    @Autowired
    private SharedGardenService shared;

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbc;

    private Flower rose;
    private Long aliceId;
    private Long bobId;

    @BeforeAll
    void createEconomySchemaForH2() throws Exception {
        try (var connection = dataSource.getConnection()) {
            if ("H2".equals(connection.getMetaData().getDatabaseProductName())) {
                // H2 can retain the old unique index as the foreign key's backing index.
                // Build the final garden schema directly here. PostgreSQL exercises the Flyway
                // upgrade.
                String gardenSchema = new ClassPathResource("db/migration/V4__personal_gardens.sql")
                        .getContentAsString(StandardCharsets.UTF_8)
                        .replace("owner_id bigint NOT NULL UNIQUE REFERENCES", "owner_id bigint NOT NULL REFERENCES")
                        .replace("INSERT INTO gardens (owner_id) SELECT id FROM users;", "");
                gardenSchema += """
                        ALTER TABLE gardens ADD COLUMN garden_status varchar(10) NOT NULL DEFAULT 'ACTIVE';
                        ALTER TABLE gardens ADD COLUMN created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP;
                        """;
                String economySchema = new ClassPathResource("db/migration/V3__economy.sql")
                        .getContentAsString(StandardCharsets.UTF_8)
                        .replace("category varchar(16) NOT NULL CHECK",
                                "category varchar(16) NOT NULL CONSTRAINT marketplace_items_category_check CHECK");
                new ResourceDatabasePopulator(new ByteArrayResource(economySchema.getBytes(StandardCharsets.UTF_8)),
                        new ByteArrayResource(gardenSchema.getBytes(StandardCharsets.UTF_8)),
                        new ClassPathResource("db/migration/V6__shared_gardens.sql"),
                        new ClassPathResource("db/migration/V10__xp_exchange.sql"),
                        new ClassPathResource("db/migration/V11__animal_marketplace.sql"),
                        new ClassPathResource("db/migration/V12__animal_placement.sql"))
                        .execute(dataSource);
            }
        }
    }

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM animal_instances");
        jdbc.update("DELETE FROM wallet_transactions");
        sessionRepository.deleteAll();
        userRepository.deleteAll();
        rose = flowerRepository.findBySlug("rose").orElseThrow();

        aliceId = authService.register(new RegisterRequest("Alice", "alice@example.com", "strongPass123")).user().id();
        bobId = authService.register(new RegisterRequest("Bob", "bob@example.com", "strongPass123")).user().id();
    }

    @Test
    void profileIsPrivateAndOnlyAllowsValidatedSelfUpdates() throws Exception {
        String alice = bearer("alice");
        String bob = bearer("bob");
        String update = """
                {"displayName":"Alice Rose","username":"alice_rose","biography":"Hello","avatar":"fox"}
                """;
        mvc.perform(get("/api/profile")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.path").value("/api/profile"))
                .andExpect(jsonPath("$.timestamp").exists());
        mvc.perform(put("/api/profile").header("Authorization", alice).contentType("application/json").content(update))
                .andExpect(status().isOk()).andExpect(jsonPath("$.avatar").value("fox"));
        mvc.perform(get("/api/profile").header("Authorization", alice))
                .andExpect(status().isOk()).andExpect(jsonPath("$.username").value("alice_rose"))
                .andExpect(jsonPath("$.displayName").value("Alice Rose")).andExpect(jsonPath("$.biography").value("Hello"))
                .andExpect(jsonPath("$.focusMinutes").value(0)).andExpect(jsonPath("$.planted").value(0))
                .andExpect(jsonPath("$.email").doesNotExist());
        for (String invalid : java.util.List.of(update.replace("fox", "../bad"), update.replace("alice_rose", "A"),
                update.replace("{", "{\"role\":\"ADMIN\","), update.replace("{", "{\"id\":" + aliceId + ","))) {
            mvc.perform(put("/api/profile").header("Authorization", bob).contentType("application/json").content(invalid))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(put("/api/profile").header("Authorization", bob).contentType("application/json").content(update))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/profile").header("Authorization", bob))
                .andExpect(jsonPath("$.displayName").value("Bob"));
    }

    private String bearer(String name) {
        return "Bearer " + authService.login(new LoginRequest(name + "@example.com", "strongPass123")).token();
    }

    private void moderate(String admin, String target, String state, int expected) throws Exception {
        mvc.perform(patch("/api/admin/" + target).header("Authorization", admin)
                .contentType("application/json").content("{\"status\":\"" + state + "\"}"))
                .andExpect(status().is(expected));
    }

    @Test
    void adminCanBlockAndRestoreButOldSessionsStayRevoked() throws Exception {
        String bob = bearer("bob");
        mvc.perform(get("/api/admin/overview")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/overview").header("Authorization", bob)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.path").value("/api/admin/overview"));
        for (String path : java.util.List.of("users", "gardens")) {
            mvc.perform(get("/api/admin/" + path).header("Authorization", bob)).andExpect(status().isForbidden());
        }
        moderate(bob, "users/" + aliceId, "BLOCKED", 403);
        moderate(bob, "gardens/" + gardens.read(aliceId, "personal-v1").id(), "ARCHIVED", 403);
        jdbc.update("UPDATE users SET account_role='ADMIN' WHERE id=?", aliceId);
        String admin = bearer("alice");
        mvc.perform(get("/api/admin/overview").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(2));
        mvc.perform(get("/api/admin/users?search=Bob").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].passwordHash").doesNotExist());
        moderate(admin, "users/" + aliceId, "BLOCKED", 403);
        moderate(admin, "users/" + bobId, "BLOCKED", 204);
        mvc.perform(get("/api/profile").header("Authorization", bob)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/browser-session").header("X-BloomTime-Session", "1")
                .cookie(new Cookie("bloomtime_session", bob.substring(7)))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType("application/json")
                .content("{\"email\":\"bob@example.com\",\"password\":\"strongPass123\"}"))
                .andExpect(status().isUnauthorized());
        moderate(admin, "users/" + bobId, "ACTIVE", 204);
        mvc.perform(post("/api/auth/browser-session").header("X-BloomTime-Session", "1")
                .cookie(new Cookie("bloomtime_session", bob.substring(7)))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/profile").header("Authorization", bob)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/profile").header("Authorization", bearer("bob"))).andExpect(status().isOk());
        moderate(admin, "users/" + bobId, "REMOVED", 204);
        assertThat(userRepository.existsById(bobId)).isTrue();
        moderate(admin, "users/" + bobId, "ACTIVE", 409);
    }

    @Test
    void adminCanArchiveAndRestoreGardensButCannotRemoveYouCode() throws Exception {
        jdbc.update("UPDATE users SET account_role='ADMIN' WHERE id=?", aliceId);
        String admin = bearer("alice");
        long id = gardens.read(bobId, "personal-v1").id();
        mvc.perform(get("/api/admin/gardens?search=Bob").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].id").value(id));
        moderate(admin, "gardens/" + id, "ARCHIVED", 204);
        mvc.perform(get("/api/gardens/personal").header("Authorization", bearer("bob"))).andExpect(status().isNotFound());
        moderate(admin, "gardens/" + id, "ACTIVE", 204);
        assertThat(gardens.read(bobId, "personal-v1").id()).isEqualTo(id);
        moderate(admin, "gardens/" + communityId(), "ARCHIVED", 409);
        moderate(admin, "gardens/" + communityId(), "REMOVED", 409);
        moderate(admin, "gardens/" + id, "REMOVED", 204);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM gardens WHERE id=?", Integer.class, id)).isEqualTo(1);
    }

    @Test
    void seedsFiveDefaultFlowers() {
        assertThat(flowerRepository.count()).isEqualTo(5);
    }

    @Test
    void reportsAccumulatedTimeSeparatelyFromRunningTimeWhenReloading() {
        var created = sessionService.createForUser(aliceId, new CreateSessionRequest(rose.getId(), 5));
        var session = sessionRepository.findById(created.id()).orElseThrow();
        session.setElapsedSeconds(60L);
        session.setStartedAt(Instant.now().minusSeconds(30));
        sessionRepository.save(session);

        var reloaded = sessionService.findByIdForUser(created.id(), aliceId);

        assertThat(reloaded.accumulatedElapsedSeconds()).isEqualTo(60L);
        assertThat(reloaded.elapsedSeconds()).isGreaterThan(reloaded.accumulatedElapsedSeconds());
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

        assertThatThrownBy(() -> sessionService.complete(created.id(), aliceId))
                .isInstanceOf(ConflictException.class);
        assertThat(sessionService.findByIdForUser(created.id(), aliceId).status()).isEqualTo(SessionStatus.PAUSED);

        var running = sessionService.resume(created.id(), aliceId);
        var stored = sessionRepository.findById(running.id()).orElseThrow();
        stored.setStartedAt(Instant.now().minusSeconds(901));
        sessionRepository.save(stored);

        var completed = sessionService.complete(created.id(), aliceId);
        assertThat(completed.status()).isEqualTo(SessionStatus.COMPLETED);
        assertThat(completed.growthPercentage()).isEqualTo(100.0);
        assertThat(completed.completedAt()).isNotNull();
        var persistedCompletion = sessionService.findByIdForUser(created.id(), aliceId).completedAt();
        assertThat(sessionService.complete(created.id(), aliceId).completedAt()).isEqualTo(persistedCompletion);
    }

    @Test
    void cancelsWithoutCompletionAndKeepsPrivateTaskInHistory() {
        var created = sessionService.createForUser(aliceId,
                new CreateSessionRequest(rose.getId(), 5, "  Study Java  "));
        assertThatThrownBy(() -> sessionService.complete(created.id(), aliceId))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> sessionService.cancel(created.id(), bobId))
                .isInstanceOf(ResourceNotFoundException.class);

        var cancelled = sessionService.cancel(created.id(), aliceId);
        assertThat(cancelled.status()).isEqualTo(SessionStatus.CANCELLED);
        assertThat(cancelled.taskName()).isEqualTo("Study Java");
        assertThat(cancelled.completedAt()).isNull();
        assertThat(sessionService.cancel(created.id(), aliceId).status()).isEqualTo(SessionStatus.CANCELLED);
        assertThatThrownBy(() -> sessionService.complete(created.id(), aliceId))
                .isInstanceOf(ConflictException.class);
        assertThat(sessionService.findAllForUser(bobId)).isEmpty();
        assertThat(sessionService.createForUser(aliceId, new CreateSessionRequest(rose.getId(), 5)).status())
                .isEqualTo(SessionStatus.RUNNING);
    }

    @Test
    void concurrentStartsLeaveExactlyOneActiveSession() throws Exception {
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> tryStart(start));
            var second = executor.submit(() -> tryStart(start));
            start.countDown();

            assertThat(first.get(10, TimeUnit.SECONDS)).isNotEqualTo(second.get(10, TimeUnit.SECONDS));
            assertThat(sessionService.findAllForUser(aliceId)).hasSize(1);
        }
    }

    private boolean tryStart(CountDownLatch start) throws InterruptedException {
        start.await();
        try {
            sessionService.createForUser(aliceId, new CreateSessionRequest(rose.getId(), 5));
            return true;
        } catch (ConflictException ex) {
            return false;
        }
    }

    @Test
    void oldCompletionsAndCancelledSessionsEarnNothing() {
        var historical = readySession(aliceId);
        var stored = sessionRepository.findById(historical).orElseThrow();
        stored.setStatus(SessionStatus.COMPLETED);
        stored.setCompletedAt(Instant.now());
        sessionRepository.save(stored);
        sessionService.complete(historical, aliceId);

        var cancelled = readySession(aliceId);
        sessionService.cancel(cancelled, aliceId);
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(0, 0, 0));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM wallet_transactions", Long.class)).isZero();
    }

    @Test
    void concurrentCompletionsAwardOnlyOnceAndPurchasesAreIdempotent() throws Exception {
        long id = readySession(aliceId);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> sessionService.complete(id, aliceId));
            var second = executor.submit(() -> sessionService.complete(id, aliceId));
            assertThat(first.get(10, TimeUnit.SECONDS).status()).isEqualTo(SessionStatus.COMPLETED);
            assertThat(second.get(10, TimeUnit.SECONDS).status()).isEqualTo(SessionStatus.COMPLETED);
        }
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 5, 5));

        var key = UUID.randomUUID();
        var bought = economy.purchase(aliceId, "daisy", key);
        assertThat(economy.purchase(aliceId, "daisy", key)).isEqualTo(bought);
        assertThatThrownBy(() -> economy.purchase(aliceId, "rose", key)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> economy.purchase(aliceId, "daisy", UUID.randomUUID()))
                .isInstanceOf(ConflictException.class);
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 0, 5));
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
        assertThat(economy.snapshot(bobId).inventory()).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM wallet_transactions", Long.class)).isEqualTo(2);
    }

    @Test
    void animalPlacementIsOwnedVersionedAndReversible() throws Exception {
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,0,300)", aliceId);
        var duck = economy.purchase(aliceId, "duck", UUID.randomUUID()).animal();
        var other = economy.purchase(aliceId, "duck", UUID.randomUUID()).animal();
        economy.purchase(aliceId, "daisy", UUID.randomUUID());
        var garden = gardens.read(aliceId, "personal-v1");
        String path = "/api/animals/" + duck.id();
        String position = """
                {"gardenId":%d,"revision":0,"row":17,"col":23}
                """.formatted(garden.id());
        mvc.perform(post(path + "/placement").contentType("application/json").content(position))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(path + "/placement").header("Authorization", bearer("bob"))
                .contentType("application/json").content(position)).andExpect(status().isNotFound());
        String alice = bearer("alice");
        for (int row : new int[]{-1, 44, 0}) {
            mvc.perform(post(path + "/placement").header("Authorization", alice).contentType("application/json")
                    .content(position.replace("17", String.valueOf(row)))).andExpect(status().isConflict());
        }
        mvc.perform(post(path + "/placement").header("Authorization", alice).contentType("application/json")
                .content(position)).andExpect(status().isOk()).andExpect(jsonPath("$.animals[0].gridRow").value(17));
        assertThat(economy.snapshot(aliceId).animals()).containsExactly(other);
        assertThatThrownBy(() -> gardens.place(aliceId, "personal-v1", 1, "daisy", 17, 23))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> gardens.changeAnimal(aliceId, other.id(), AnimalAction.PLACE, garden.id(), 1L, 17, 23, null))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> gardens.changeAnimal(aliceId, duck.id(), AnimalAction.PLACE, garden.id(), 1L, 18, 23, null))
                .isInstanceOf(ConflictException.class);
        mvc.perform(patch(path + "/placement").header("Authorization", alice).contentType("application/json")
                .content(position.replace("17", "18"))).andExpect(status().isConflict());
        mvc.perform(patch(path + "/placement").header("Authorization", alice).contentType("application/json")
                .content(position.replace("17", "18").replace(":0", ":1"))).andExpect(status().isOk());
        String name = """
                {"gardenId":%d,"revision":2,"customName":"  Pip  "}
                """.formatted(garden.id());
        mvc.perform(patch(path + "/name").header("Authorization", alice).contentType("application/json")
                .content(name)).andExpect(status().isOk()).andExpect(jsonPath("$.animals[0].customName").value("Pip"));
        assertThat(gardens.visit(bobId, garden.id()).animals().getFirst().gridRow()).isEqualTo(18);
        String release = path + "/placement?gardenId=" + garden.id() + "&revision=3";
        mvc.perform(delete(release).header("Authorization", bearer("bob"))).andExpect(status().isNotFound());
        mvc.perform(delete(release).header("Authorization", alice)).andExpect(status().isOk());
        mvc.perform(delete(release).header("Authorization", alice)).andExpect(status().isConflict());
        assertThat(economy.snapshot(aliceId).animals()).hasSize(2);
        assertThat(economy.snapshot(aliceId).animals().getFirst().customName()).isEqualTo("Pip");
        assertThat(economy.snapshot(aliceId).inventory()).contains(new EconomyService.InventoryEntry("duck", 2));
        mvc.perform(patch(path + "/name").header("Authorization", alice).contentType("application/json")
                .content("{\"customName\":\"Fern\"}")).andExpect(status().isNoContent());
        assertThat(economy.snapshot(aliceId).animals().getFirst().customName()).isEqualTo("Fern");
    }

    @Test
    void sharedAnimalsAreVisibleToMembersAndEditableOnlyByTheirOwner() {
        long gardenId = shared.create(aliceId, "Meadow", "", Visibility.PUBLIC).id();
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,0,200)", bobId);
        var duck = economy.purchase(bobId, "duck", UUID.randomUUID()).animal();
        assertThatThrownBy(() -> gardens.changeAnimal(bobId, duck.id(), AnimalAction.PLACE, gardenId, 0L, 17, 23, null))
                .isInstanceOf(ResourceNotFoundException.class);
        shared.joinPublic(gardenId, bobId);
        economy.purchase(bobId, "daisy", UUID.randomUUID());
        gardens.placeShared(bobId, gardenId, 0, "daisy", 17, 23);
        assertThatThrownBy(() -> gardens.changeAnimal(bobId, duck.id(), AnimalAction.PLACE, gardenId, 1L, 17, 23, null))
                .isInstanceOf(ConflictException.class);
        var placed = gardens.changeAnimal(bobId, duck.id(), AnimalAction.PLACE, gardenId, 1L, 18, 23, null);
        assertThat(gardens.readShared(aliceId, gardenId).animals()).isEqualTo(placed.animals());
        shared.removeMember(gardenId, aliceId, bobId);
        var guest = gardens.readShared(bobId, gardenId);
        assertThat(guest.canEdit()).isFalse();
        assertThat(guest.role()).isNull();
        assertThat(guest.animals()).isEqualTo(placed.animals());
        assertThatThrownBy(() -> gardens.changeAnimal(bobId, duck.id(), AnimalAction.RETURN, gardenId, 2L, null, null, null))
                .isInstanceOf(ResourceNotFoundException.class);
        for (var action : java.util.List.of(AnimalAction.MOVE, AnimalAction.RENAME, AnimalAction.RETURN)) {
            assertThatThrownBy(() -> gardens.changeAnimal(aliceId, duck.id(), action, gardenId, 2L, 19, 23, "Pip"))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
        assertThat(economy.snapshot(bobId).animals()).isEmpty();
    }

    @Test
    void animalPurchaseUsesExchangedCoinsAndCreatesOneOwnedIdentityPerPurchase() throws Exception {
        var key = UUID.randomUUID();
        String payload = "{\"itemId\":\"duck\",\"purchaseKey\":\"" + key + "\"}";
        String path = "/api/economy/purchases";
        mvc.perform(post(path).contentType("application/json").content(payload)).andExpect(status().isUnauthorized());
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,1000,0)", aliceId);
        economy.exchange(aliceId, 1000, UUID.randomUUID());
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(post(path).header("Authorization", bearer("alice")).contentType("application/json").content(payload))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.quantity").value(1))
                    .andExpect(jsonPath("$.wallet.coins").value(0))
                    .andExpect(jsonPath("$.wallet.xp").value(1000))
                    .andExpect(jsonPath("$.wallet.availableXp").value(0));
        }
        assertThatThrownBy(() -> economy.purchase(aliceId, "duck", UUID.randomUUID()))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> economy.purchase(bobId, "duck", key)).isInstanceOf(ConflictException.class);
        assertThat(economy.snapshot(bobId).inventory()).isEmpty();
        assertThat(economy.snapshot(aliceId).inventory()).containsExactly(new EconomyService.InventoryEntry("duck", 1));
        assertThat(jdbc.queryForList("""
                SELECT t.user_id FROM animal_instances a JOIN wallet_transactions t ON t.id = a.purchase_id
                WHERE t.item_id = 'duck' AND a.animation_state = 'IDLE' AND a.custom_name IS NULL
                """, Long.class)).containsExactly(aliceId);
        assertThatThrownBy(() -> gardens.place(aliceId, "personal-v1", 0, "duck", 17, 23))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void concurrentAnimalPurchasesCannotOverspend() throws Exception {
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,0,100)", aliceId);
        var executor = Executors.newFixedThreadPool(2);
        try {
            java.util.concurrent.Callable<Boolean> buy = () -> {
                try {
                    economy.purchase(aliceId, "duck", UUID.randomUUID());
                    return true;
                } catch (ConflictException rejected) {
                    return false;
                }
            };
            var first = executor.submit(buy);
            var second = executor.submit(buy);
            assertThat(java.util.List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(true, false);
        } finally {
            executor.shutdownNow();
        }
        assertThat(economy.snapshot(aliceId).wallet().coins()).isZero();
        assertThat(economy.snapshot(aliceId).inventory()).containsExactly(new EconomyService.InventoryEntry("duck", 1));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM animal_instances", Long.class)).isEqualTo(1L);
    }

    @Test
    void exchangesOnlyAvailableXpAndRetainsLifetimeRewards() throws Exception {
        String path = "/api/economy/exchanges";
        String key = UUID.randomUUID().toString();
        String payload = "{\"xp\":200,\"exchangeKey\":\"" + key + "\"}";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(post(path).contentType("application/json").content(payload)).andExpect(status().isUnauthorized());
        String alice = bearer("alice");
        for (String amount : java.util.List.of("-100", "0", "99", "150", "100.5", "1e30", "null")) {
            mvc.perform(post(path).header("Authorization", alice).contentType("application/json")
                    .content(payload.replace("\"xp\":200", "\"xp\":" + amount))).andExpect(status().isBadRequest());
        }
        mvc.perform(post(path).header("Authorization", alice).contentType("application/json").content(payload))
                .andExpect(status().isConflict());
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,250,3)", aliceId);
        for (int i = 0; i < 2; i++) {
            mvc.perform(post(path).header("Authorization", alice).contentType("application/json").content(payload))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.wallet.xp").value(250))
                    .andExpect(jsonPath("$.wallet.availableXp").value(50)).andExpect(jsonPath("$.wallet.coins").value(23))
                    .andExpect(jsonPath("$.exchange.coinsEarned").value(20));
        }
        assertThatThrownBy(() -> economy.exchange(aliceId, 100, UUID.fromString(key)))
                .isInstanceOf(ConflictException.class).hasMessageContaining("different amount");
        assertThatThrownBy(() -> economy.exchange(aliceId, 100, UUID.randomUUID())).isInstanceOf(ConflictException.class);
        mvc.perform(get(path).header("Authorization", alice)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get(path).header("Authorization", bearer("bob"))).andExpect(jsonPath("$.length()").value(0));
        sessionService.complete(readySession(aliceId), aliceId);
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(255, 28, 55));
    }

    @Test
    void concurrentExchangesSerializeAndDuplicateRequestsCreditOnlyOnce() throws Exception {
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,100,0)", aliceId);
        UUID key = UUID.randomUUID();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> economy.exchange(aliceId, 100, key));
            var second = executor.submit(() -> economy.exchange(aliceId, 100, key));
            assertThat(first.get(10, TimeUnit.SECONDS)).isEqualTo(second.get(10, TimeUnit.SECONDS));
            jdbc.update("UPDATE wallets SET xp=200 WHERE user_id=?", aliceId);
            var third = executor.submit(() -> tryExchange());
            var fourth = executor.submit(() -> tryExchange());
            assertThat(third.get(10, TimeUnit.SECONDS)).isNotEqualTo(fourth.get(10, TimeUnit.SECONDS));
        }
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(200, 20, 0));
        assertThat(economy.history(aliceId, null)).hasSize(2);
    }

    private boolean tryExchange() {
        try {
            economy.exchange(aliceId, 100, UUID.randomUUID());
            return true;
        } catch (ConflictException ex) {
            return false;
        }
    }

    @Test
    void exchangeRollsBackWhenHistoryCannotBeWritten() {
        jdbc.update("INSERT INTO wallets (user_id,xp,coins) VALUES (?,100,0)", aliceId);
        jdbc.execute("ALTER TABLE xp_exchanges ADD CONSTRAINT reject_exchange CHECK (coins_earned <> 10)");
        try {
            assertThatThrownBy(() -> economy.exchange(aliceId, 100, UUID.randomUUID()))
                    .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
            assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(100, 0, 100));
            assertThat(economy.history(aliceId, null)).isEmpty();
        } finally {
            jdbc.execute("ALTER TABLE xp_exchanges DROP CONSTRAINT reject_exchange");
        }
    }

    @Test
    void concurrentPurchasesCannotOverspendOrAddExtraItems() throws Exception {
        sessionService.complete(readySession(aliceId), aliceId);
        assertThatThrownBy(() -> economy.purchase(aliceId, "bench", UUID.randomUUID()))
                .isInstanceOf(ConflictException.class).hasMessageContaining("XP");
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(this::tryPurchaseDaisy);
            var second = executor.submit(this::tryPurchaseDaisy);
            assertThat(first.get(10, TimeUnit.SECONDS)).isNotEqualTo(second.get(10, TimeUnit.SECONDS));
        }
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 0, 5));
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
    }

    private long readySession(long userId) {
        var created = sessionService.createForUser(userId, new CreateSessionRequest(rose.getId(), 5));
        var stored = sessionRepository.findById(created.id()).orElseThrow();
        stored.setStartedAt(Instant.now().minusSeconds(301));
        sessionRepository.save(stored);
        return stored.getId();
    }

    private boolean tryPurchaseDaisy() {
        try {
            economy.purchase(aliceId, "daisy", UUID.randomUUID());
            return true;
        } catch (ConflictException ex) {
            return false;
        }
    }

    @Test
    void personalGardenPersistsPlacementMovesAndInventoryReturns() {
        var initial = gardens.read(aliceId, "personal-v1");
        assertThat(initial.objects()).isEmpty();
        assertThat(initial.terrain()).hasSize(44);
        for (int[] tile : new int[][] {{16, 9}, {10, 16}, {21, 8}, {32, 17}, {23, 33}, {18, 34}, {32, 24}}) {
            assertThat(initial.terrain().get(tile[0]).charAt(tile[1])).isEqualTo('G');
        }
        sessionService.complete(readySession(aliceId), aliceId);
        economy.purchase(aliceId, "daisy", UUID.randomUUID());

        assertThatThrownBy(() -> gardens.place(aliceId, "personal-v1", initial.revision(), "daisy", 22, 22))
                .isInstanceOf(ConflictException.class);
        var placed = gardens.place(aliceId, "personal-v1", initial.revision(), "daisy", 17, 23);
        assertThat(jdbc.queryForObject("SELECT grid_row FROM placed_objects WHERE garden_id = ?",
                Integer.class, initial.id())).isEqualTo(4);
        var object = placed.objects().getFirst();
        assertThat(object.contributorId()).isEqualTo(aliceId);
        assertThat(object.contributorName()).isEqualTo("Alice");
        assertThat(gardens.read(aliceId, "personal-v1")).isEqualTo(placed);
        assertThat(economy.snapshot(aliceId).inventory()).isEmpty();
        assertThat(gardens.read(bobId, "personal-v1").objects()).isEmpty();
        assertThatThrownBy(() -> gardens.move(bobId, "personal-v1", 0, object.id(), 7, 8))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> gardens.remove(bobId, "personal-v1", 0, object.id()))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> gardens.place(aliceId, "personal-v1", initial.revision(), "daisy", 6, 5))
                .isInstanceOf(ConflictException.class);

        var moved = gardens.move(aliceId, "personal-v1", placed.revision(), object.id(), 16, 9);
        assertThat(moved.objects()).singleElement().satisfies(item -> {
            assertThat(item.gridRow()).isEqualTo(16);
            assertThat(item.gridCol()).isEqualTo(9);
            assertThat(item.placedAt()).isEqualTo(object.placedAt());
        });
        assertThat(gardens.remove(aliceId, "personal-v1", moved.revision(), object.id()).objects()).isEmpty();
        assertThatThrownBy(() -> gardens.remove(aliceId, "personal-v1", moved.revision(), object.id()))
                .isInstanceOf(ConflictException.class);
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
    }

    @Test
    void fullFootprintMustFitAndConcurrentOverlappingPlacementsKeepInventoryConsistent() throws Exception {
        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'cherry', 2)", aliceId);
        var garden = gardens.read(aliceId, "personal-v1");
        assertThatThrownBy(
                () -> gardens.place(aliceId, "personal-v1", garden.revision(), "cherry", garden.rows() - 1, 0))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> gardens.place(aliceId, "personal-v1", garden.revision(), "daisy", 0, 0))
                .isInstanceOf(ConflictException.class);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> tryPlaceTree(garden.revision(), 20));
            var second = executor.submit(() -> tryPlaceTree(garden.revision(), 21));
            assertThat(first.get(10, TimeUnit.SECONDS)).isNotEqualTo(second.get(10, TimeUnit.SECONDS));
        }
        var placed = gardens.read(aliceId, "personal-v1");
        var tree = placed.objects().getFirst();
        assertThat(placed.objects()).hasSize(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM garden_occupied_tiles WHERE garden_id = ?",
                Long.class, placed.id())).isEqualTo(4);
        assertThatThrownBy(
                () -> gardens.place(aliceId, "personal-v1", placed.revision(), "cherry", tree.gridRow() + 1, 12))
                .isInstanceOf(ConflictException.class).hasMessageContaining("occupied");
        var moved = gardens.move(aliceId, "personal-v1", placed.revision(), tree.id(), tree.gridRow() + 1, 12);
        assertThat(moved.objects().getFirst().gridRow()).isEqualTo(tree.gridRow() + 1);
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("cherry", 1));
    }

    private boolean tryPlaceTree(long revision, int row) {
        try {
            gardens.place(aliceId, "personal-v1", revision, "cherry", row, 12);
            return true;
        } catch (ConflictException ex) {
            return false;
        }
    }

    @Test
    void registrationCreatesOneEmptyNatureGarden() {
        assertThat(jdbc.queryForList("SELECT map_key FROM gardens WHERE owner_id = ?", String.class, aliceId))
                .containsExactly("personal-v1");
        assertThat(gardens.read(aliceId, "personal-v1").objects()).isEmpty();
        assertThatThrownBy(() -> gardens.read(aliceId, "youcode-v1"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void personalVisitsRequireAuthenticationAndNeverGrantWriteAccess() throws Exception {
        String base = "/api/gardens/personal";
        String bob = "Bearer " + authService.login(new LoginRequest("bob@example.com", "strongPass123")).token();
        jdbc.update("INSERT INTO inventory_items VALUES (?, 'daisy', 1)", aliceId);
        var garden = gardens.place(aliceId, "personal-v1", 0, "daisy", 20, 10);
        long objectId = garden.objects().getFirst().id();
        String visit = base + "/" + garden.id();
        mvc.perform(get(base + "/discover")).andExpect(status().isUnauthorized());
        mvc.perform(get(visit)).andExpect(status().isUnauthorized());
        mvc.perform(get(base + "/discover").header("Authorization", bob))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].ownerName").value("Alice"))
                .andExpect(jsonPath("$[0].email").doesNotExist());
        mvc.perform(get(visit).header("Authorization", bob))
                .andExpect(status().isOk()).andExpect(jsonPath("$.canEdit").value(false))
                .andExpect(jsonPath("$.objects[0].contributorName").value("Alice"))
                .andExpect(jsonPath("$.inventory").doesNotExist());
        assertThat(gardens.visit(aliceId, garden.id()).canEdit()).isTrue();
        mvc.perform(get(base + "/" + communityId()).header("Authorization", bob))
                .andExpect(status().isNotFound());
        mvc.perform(patch(base + "/objects/" + objectId).header("Authorization", bob)
                        .contentType(MediaType.APPLICATION_JSON).content("""
                        {"row":2,"col":2,"revision":0}
                        """)).andExpect(status().isNotFound());
        mvc.perform(delete(base + "/objects/" + objectId).header("Authorization", bob)
                        .param("revision", "0")).andExpect(status().isNotFound());
        mvc.perform(post(visit + "/objects").header("Authorization", bob))
                .andExpect(status().isNotFound());
        assertThat(gardens.read(aliceId, "personal-v1")).isEqualTo(garden);
        jdbc.update("DELETE FROM inventory_items WHERE user_id = ?", aliceId);
        gardens.remove(aliceId, "personal-v1", garden.revision(), objectId);
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
    }

    private long communityId() {
        return shared.discover(aliceId).stream()
                .filter(entry -> entry.name().equals("YouCode Community Garden")).findFirst().orElseThrow().id();
    }

    @Test
    void communityCampusProtectsPermanentSceneryAndKeepsTheLawnSeparate() {
        long id = communityId();
        shared.joinPublic(id, aliceId);
        var campus = gardens.readShared(aliceId, id);
        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'cherry', 1)", aliceId);
        assertThat(campus.terrain()).hasSize(80);
        for (int[] tile : new int[][] {{48, 18}, {16, 35}, {60, 35}, {38, 60}}) {
            assertThat(campus.terrain().get(tile[0]).charAt(tile[1])).isEqualTo('G');
        }
        assertThat(campus.communityCampus()).isTrue();
        assertThatThrownBy(() -> gardens.placeShared(aliceId, id, campus.revision(), "cherry", 50, 35 + 20))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> gardens.placeShared(aliceId, id, campus.revision(), "cherry", 79, 0))
                .isInstanceOf(ConflictException.class);
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("cherry", 1));
        var placed = gardens.placeShared(aliceId, id, campus.revision(), "cherry", 30, 19);
        assertThat(placed.objects()).hasSize(1);
        assertThat(placed.objects().getFirst().gridCol()).isEqualTo(19);
        assertThat(jdbc.queryForList("SELECT DISTINCT grid_col FROM garden_occupied_tiles WHERE garden_id = ?",
                Integer.class, id)).containsExactlyInAnyOrder(79, 0);
        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'daisy', 1)", aliceId);
        assertThatThrownBy(() -> gardens.placeShared(aliceId, id, placed.revision(), "daisy", 31, 20))
                .isInstanceOf(ConflictException.class);
        assertThat(gardens.read(aliceId, "personal-v1").objects()).isEmpty();
    }

    @Test
    void privateGardenRequiresAnInvitationAndModerationReturnsTheContributorsItem() {
        var garden = shared.create(aliceId, "Study garden", "", Visibility.PRIVATE);
        assertThat(gardens.readShared(aliceId, garden.id()).communityCampus()).isFalse();
        var lawn = gardens.readShared(aliceId, garden.id());
        assertThat(lawn.mapKey()).isEqualTo("shared-nature-v1");
        assertThat(lawn.terrain()).isEqualTo(gardens.read(aliceId, "personal-v1").terrain());
        assertThat(shared.discover(bobId)).noneMatch(entry -> entry.id() == garden.id());
        assertThatThrownBy(() -> shared.joinPublic(garden.id(), bobId)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> gardens.readShared(bobId, garden.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> gardens.placeShared(bobId, garden.id(), 0, "daisy", 23, 4))
                .isInstanceOf(ResourceNotFoundException.class);

        var revoked = shared.invite(garden.id(), aliceId);
        shared.revoke(garden.id(), aliceId, revoked.code());
        assertThatThrownBy(() -> shared.redeem(bobId, revoked.code())).isInstanceOf(ResourceNotFoundException.class);
        var expired = shared.invite(garden.id(), aliceId);
        jdbc.update("UPDATE garden_invitations SET expires_at = ? WHERE code = ?",
                java.time.OffsetDateTime.now().minusHours(1), expired.code());
        assertThatThrownBy(() -> shared.redeem(bobId, expired.code())).isInstanceOf(ResourceNotFoundException.class);

        var valid = shared.invite(garden.id(), aliceId);
        assertThat(shared.redeem(bobId, valid.code()).role()).isEqualTo(Role.MEMBER);
        assertThat(shared.redeem(bobId, valid.code()).id()).isEqualTo(garden.id());
        assertThat(shared.members(garden.id(), bobId)).hasSize(2);
        assertThatThrownBy(() -> shared.invite(garden.id(), bobId)).isInstanceOf(GardenPermissionException.class);
        assertThatThrownBy(() -> shared.changeRole(garden.id(), bobId, bobId, Role.ADMIN))
                .isInstanceOf(GardenPermissionException.class);

        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'daisy', 1)", aliceId);
        var placed = gardens.placeShared(aliceId, garden.id(), 0, "daisy", 17, 23);
        var object = placed.objects().getFirst();
        assertThat(gardens.readShared(bobId, garden.id()).objects()).containsExactly(object);
        assertThatThrownBy(() -> gardens.moveShared(bobId, garden.id(), placed.revision(), object.id(), 18, 23))
                .isInstanceOf(GardenPermissionException.class);
        assertThatThrownBy(() -> gardens.removeShared(bobId, garden.id(), placed.revision(), object.id()))
                .isInstanceOf(GardenPermissionException.class);

        shared.changeRole(garden.id(), aliceId, bobId, Role.ADMIN);
        var moved = gardens.moveShared(bobId, garden.id(), placed.revision(), object.id(), 18, 23);
        assertThatThrownBy(() -> gardens.removeShared(bobId, garden.id(), moved.revision(), object.id()))
                .isInstanceOf(GardenPermissionException.class);
        assertThat(gardens.removeShared(aliceId, garden.id(), moved.revision(), object.id()).objects()).isEmpty();
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
        assertThat(economy.snapshot(bobId).inventory()).isEmpty();
        shared.removeMember(garden.id(), aliceId, bobId);
        assertThatThrownBy(() -> gardens.readShared(bobId, garden.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> shared.redeem(bobId, valid.code())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void publicSharedGardenUsesNatureProjectionAndProtectsTheWholeFootprint() {
        long id = shared.create(aliceId, "Meadow", "", Visibility.PUBLIC).id();
        shared.joinPublic(id, bobId);
        var lawn = gardens.readShared(bobId, id);
        assertThat(lawn.communityCampus()).isFalse();
        assertThat(lawn.mapKey()).isEqualTo("shared-nature-v1");
        assertThat(lawn.rows()).isEqualTo(44);
        assertThat(lawn.terrain()).isEqualTo(gardens.read(aliceId, "personal-v1").terrain());
        jdbc.update("INSERT INTO inventory_items VALUES (?, 'cherry', 1), (?, 'daisy', 1)", aliceId, bobId);
        assertThatThrownBy(() -> gardens.placeShared(aliceId, id, 0, "cherry", 22, 22))
                .isInstanceOf(ConflictException.class);
        var placed = gardens.placeShared(aliceId, id, 0, "cherry", 17, 23);
        assertThat(placed.objects().getFirst().gridRow()).isEqualTo(17);
        assertThat(placed.objects().getFirst().gridCol()).isEqualTo(23);
        assertThat(jdbc.queryForList("SELECT DISTINCT grid_row FROM garden_occupied_tiles WHERE garden_id=?", Integer.class, id))
                .containsExactlyInAnyOrder(4, 5);
        assertThatThrownBy(() -> gardens.placeShared(bobId, id, placed.revision(), "daisy", 18, 24))
                .isInstanceOf(ConflictException.class);
        assertThat(gardens.readShared(bobId, id).objects()).isEqualTo(placed.objects());
    }

    @Test
    void communityMembersCannotConcurrentlyPlaceOnOverlappingTiles() throws Exception {
        var community = shared.discover(aliceId).stream()
                .filter(entry -> entry.name().equals("YouCode Community Garden")).findFirst().orElseThrow();
        assertThat(shared.joinPublic(community.id(), aliceId).role()).isEqualTo(Role.MEMBER);
        assertThat(shared.joinPublic(community.id(), bobId).role()).isEqualTo(Role.MEMBER);
        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'cherry', 1)", aliceId);
        jdbc.update("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, 'cherry', 1)", bobId);
        long revision = gardens.readShared(aliceId, community.id()).revision();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> tryPlaceSharedTree(aliceId, community.id(), revision, 4));
            var second = executor.submit(() -> tryPlaceSharedTree(bobId, community.id(), revision, 5));
            assertThat(first.get(10, TimeUnit.SECONDS)).isNotEqualTo(second.get(10, TimeUnit.SECONDS));
        }
        assertThat(gardens.readShared(aliceId, community.id()).objects()).hasSize(1);
        assertThat(gardens.readShared(bobId, community.id()).objects()).hasSize(1);
        assertThat(economy.snapshot(aliceId).inventory().size() + economy.snapshot(bobId).inventory().size())
                .isEqualTo(1);
    }

    private boolean tryPlaceSharedTree(long userId, long id, long revision, int col) {
        try {
            gardens.placeShared(userId, id, revision, "cherry", 43, col + 20);
            return true;
        } catch (ConflictException ex) {
            return false;
        }
    }

    @Test
    void browserSessionCanBeRestoredAndCleared() throws Exception {
        var login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"alice@example.com","password":"strongPass123"}
                        """))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", containsString("HttpOnly")))
                .andExpect(header().string("Set-Cookie", containsString("SameSite=Strict")))
                .andReturn();
        Cookie cookie = login.getResponse().getCookie("bloomtime_session");
        assertThat(cookie).isNotNull();
        assertThat(cookie.getPath()).isEqualTo("/api/auth/browser-session");

        mvc.perform(post("/api/auth/browser-session").header("X-BloomTime-Session", "1"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/browser-session").header("X-BloomTime-Session", "1").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.displayName").value("Alice"));
        mvc.perform(delete("/api/auth/browser-session").header("X-BloomTime-Session", "1").cookie(cookie))
                .andExpect(status().isNoContent())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
    }
}
