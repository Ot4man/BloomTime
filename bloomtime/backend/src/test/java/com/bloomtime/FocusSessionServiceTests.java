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
                new ResourceDatabasePopulator(new ClassPathResource("db/migration/V3__economy.sql"),
                        new ByteArrayResource(gardenSchema.getBytes(StandardCharsets.UTF_8)),
                        new ClassPathResource("db/migration/V6__shared_gardens.sql"))
                        .execute(dataSource);
            }
        }
    }

    @BeforeEach
    void setUp() {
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
        mvc.perform(get("/api/profile")).andExpect(status().isUnauthorized());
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
        mvc.perform(get("/api/admin/overview").header("Authorization", bob)).andExpect(status().isForbidden());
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
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(0, 0));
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
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 5));

        var key = UUID.randomUUID();
        var bought = economy.purchase(aliceId, "daisy", key);
        assertThat(economy.purchase(aliceId, "daisy", key)).isEqualTo(bought);
        assertThatThrownBy(() -> economy.purchase(aliceId, "rose", key)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> economy.purchase(aliceId, "daisy", UUID.randomUUID()))
                .isInstanceOf(ConflictException.class);
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 0));
        assertThat(economy.snapshot(aliceId).inventory())
                .containsExactly(new EconomyService.InventoryEntry("daisy", 1));
        assertThat(economy.snapshot(bobId).inventory()).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM wallet_transactions", Long.class)).isEqualTo(2);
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
        assertThat(economy.snapshot(aliceId).wallet()).isEqualTo(new EconomyService.Wallet(5, 0));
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
        assertThat(gardens.readShared(aliceId, garden.id()).terrain().get(13).charAt(13)).isEqualTo('B');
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
        var placed = gardens.placeShared(aliceId, garden.id(), 0, "daisy", 23, 4);
        var object = placed.objects().getFirst();
        assertThat(gardens.readShared(bobId, garden.id()).objects()).containsExactly(object);
        assertThatThrownBy(() -> gardens.moveShared(bobId, garden.id(), placed.revision(), object.id(), 23, 5))
                .isInstanceOf(GardenPermissionException.class);
        assertThatThrownBy(() -> gardens.removeShared(bobId, garden.id(), placed.revision(), object.id()))
                .isInstanceOf(GardenPermissionException.class);

        shared.changeRole(garden.id(), aliceId, bobId, Role.ADMIN);
        var moved = gardens.moveShared(bobId, garden.id(), placed.revision(), object.id(), 23, 5);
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
