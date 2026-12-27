package com.bloomtime;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

// Explicit opt-in. Each test owns a fresh schema on the isolated local test server.
@EnabledIfSystemProperty(named = "bloomtime.localPostgres", matches = "true")
class PersonalGardenMigrationTests {
    private final String schema = "garden_test_" + UUID.randomUUID().toString().replace("-", "");
    private final DriverManagerDataSource source = new DriverManagerDataSource(
            "jdbc:postgresql://127.0.0.1:55432/postgres?currentSchema=" + schema, "bloomlocal", "");
    private final JdbcTemplate jdbc = new JdbcTemplate(source);

    private Flyway flyway(String target) {
        return Flyway.configure().dataSource(source).schemas(schema).defaultSchema(schema)
                .target(target).load();
    }

    @BeforeEach
    void seedLegacyData() {
        flyway("6").migrate();
        jdbc.update("""
                INSERT INTO users (display_name,email,password_hash,created_at) VALUES
                ('Alice','a@example.test','test',now()),('Bob','b@example.test','test',now()),
                ('Carol','c@example.test','test',now())
                """);
        jdbc.update("""
                INSERT INTO gardens (owner_id,map_key,personal_slot) VALUES
                (1,'personal-v1','personal-v1'),(1,'youcode-v1','youcode-v1'),(2,'youcode-v1','youcode-v1')
                """);
        jdbc.update("INSERT INTO inventory_items VALUES (1,'daisy',3),(2,'rose',2)");
        jdbc.update("""
                INSERT INTO placed_objects (garden_id,item_id,contributor_id,grid_row,grid_col,footprint) VALUES
                (3,'cherry',1,23,4,2),(3,'daisy',1,25,4,1),(3,'daisy',1,25,5,1),
                (2,'daisy',1,1,1,1),(1,'daisy',1,23,4,1)
                """);
        jdbc.update("""
                INSERT INTO garden_occupied_tiles VALUES
                (3,23,4,1),(3,23,5,1),(3,24,4,1),(3,24,5,1),(3,25,4,2),(3,25,5,3),
                (2,1,1,4),(1,23,4,5)
                """);
        jdbc.update("INSERT INTO garden_members (garden_id,user_id,role) VALUES (1,1,'MEMBER')");
        jdbc.update("INSERT INTO wallets VALUES (1,25,20)");
        jdbc.update("INSERT INTO flowers VALUES (1,'Rose','Test','test','rose','green',0)");
        jdbc.update("""
                INSERT INTO focus_sessions (user_id,flower_id,duration_minutes,elapsed_seconds,status,created_at)
                VALUES (1,1,25,1500,'COMPLETED',now())
                """);
        jdbc.update("""
                INSERT INTO wallet_transactions (user_id,focus_session_id,xp_delta,coin_delta)
                VALUES (1,1,25,25)
                """);
        jdbc.update("""
                INSERT INTO wallet_transactions (user_id,item_id,purchase_key,xp_delta,coin_delta)
                VALUES (1,'daisy',gen_random_uuid(),0,-5)
                """);
    }

    @AfterEach
    void removeDisposableSchema() {
        jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    }

    @Test
    void upgradesExistingAccountsAndGardensWithoutLosingData() {
        flyway("7").migrate();
        String users = "SELECT id, display_name, email, password_hash, created_at FROM users ORDER BY id";
        String gardens = "SELECT id, owner_id, map_key, revision, visibility, name, description, personal_slot FROM gardens ORDER BY id";
        String objects = "SELECT * FROM placed_objects ORDER BY id";
        var originalUsers = jdbc.queryForList(users);
        var originalGardens = jdbc.queryForList(gardens);
        var originalObjects = jdbc.queryForList(objects);
        flyway("8").migrate();
        assertThat(jdbc.queryForList(users)).isEqualTo(originalUsers);
        assertThat(jdbc.queryForList(gardens)).isEqualTo(originalGardens);
        assertThat(jdbc.queryForList(objects)).isEqualTo(originalObjects);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE account_role='USER' AND account_status='ACTIVE'", Integer.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM gardens WHERE garden_status='ACTIVE'", Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM placed_objects", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT username FROM users WHERE id=1", String.class)).isEqualTo("bloom_1");
        for (String status : java.util.List.of("ARCHIVED", "REMOVED")) {
            assertThatThrownBy(() -> jdbc.update("UPDATE gardens SET garden_status=? WHERE id=1", status))
                    .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class)
                    .hasMessageContaining("protect_community_garden");
        }
        assertThatThrownBy(() -> jdbc.update("UPDATE users SET username='bloom_1' WHERE id=2"))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }

    @Test
    void normalizesAccountsAndReturnsEachObjectOnce() {
        var ledger = jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id");
        var users = jdbc.queryForList("SELECT * FROM users ORDER BY id");
        var retained = jdbc.queryForList("SELECT * FROM placed_objects WHERE garden_id IN (1,2) ORDER BY id");
        var members = jdbc.queryForList("SELECT * FROM garden_members");
        var wallets = jdbc.queryForList("SELECT * FROM wallets");
        var migration = flyway("7");
        assertThat(migration.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(migration.migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("SELECT owner_id FROM gardens WHERE visibility='PERSONAL' ORDER BY owner_id",
                Long.class)).containsExactly(1L, 2L, 3L);
        assertThat(jdbc.queryForList("SELECT id FROM gardens ORDER BY id", Long.class))
                .containsExactly(1L, 2L, 5L, 6L);
        assertThat(jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id")).isEqualTo(retained);
        assertThat(jdbc.queryForList("SELECT garden_id FROM garden_occupied_tiles ORDER BY garden_id", Long.class))
                .containsExactly(1L, 2L);
        assertThat(jdbc.queryForList("SELECT * FROM garden_members")).isEqualTo(members);
        assertThat(jdbc.queryForList("SELECT * FROM wallets")).isEqualTo(wallets);
        assertThat(jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id")).isEqualTo(ledger);
        assertThat(jdbc.queryForList("SELECT * FROM users ORDER BY id")).isEqualTo(users);
        assertThat(jdbc.queryForList("""
                SELECT user_id || ':' || item_id || ':' || quantity FROM inventory_items ORDER BY user_id,item_id
                """, String.class)).containsExactly("1:cherry:1", "1:daisy:5", "2:rose:2");
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO gardens (owner_id,map_key,personal_slot) VALUES (1,'youcode-v1','youcode-v1')
                """)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }

    @Test
    void rollsBackRefundsAndCascadesWhenAnUnexpectedPersonalSlotRemains() {
        jdbc.update("UPDATE gardens SET map_key='unexpected' WHERE id=4");
        var before = jdbc.queryForList("SELECT * FROM gardens ORDER BY id");
        var inventory = jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id");
        var objects = jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id");
        assertThatThrownBy(() -> flyway("7").migrate()).isInstanceOf(FlywayException.class)
                .hasMessageContaining("gardens_personal_nature_only");
        assertThat(jdbc.queryForList("SELECT * FROM gardens ORDER BY id")).isEqualTo(before);
        assertThat(jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id")).isEqualTo(inventory);
        assertThat(jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id")).isEqualTo(objects);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM garden_occupied_tiles", Integer.class)).isEqualTo(8);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM flyway_schema_history WHERE version='7'", Integer.class))
                .isZero();
    }
}
