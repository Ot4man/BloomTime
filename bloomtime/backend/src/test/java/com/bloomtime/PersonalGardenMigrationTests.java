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
    void upgradesV8ToV12InOrderAndPreservesExistingEconomyAndGardenData() {
        flyway("8").migrate();
        var gardens = jdbc.queryForList("SELECT * FROM gardens ORDER BY id");
        var objects = jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id");
        var ledger = jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id");
        var inventory = jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id");
        var release = flyway("12");
        assertThat(release.migrate().migrationsExecuted).isEqualTo(4);
        release.validate();
        assertThat(jdbc.queryForList("""
                SELECT version FROM flyway_schema_history WHERE success AND version IS NOT NULL
                ORDER BY installed_rank
                """, String.class)).containsExactly("1","2","3","4","5","6","7","8","9","10","11","12");
        assertThat(release.migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("SELECT * FROM gardens ORDER BY id")).isEqualTo(gardens);
        assertThat(jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id")).isEqualTo(objects);
        assertThat(jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id")).isEqualTo(ledger);
        assertThat(jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id")).isEqualTo(inventory);
        assertThat(jdbc.queryForObject("SELECT xp-xp_spent FROM wallets WHERE user_id=1", Long.class)).isEqualTo(25L);
        assertThat(jdbc.queryForObject("SELECT coins FROM wallets WHERE user_id=1", Long.class)).isEqualTo(20L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM marketplace_items WHERE category='ANIMAL'", Integer.class))
                .isEqualTo(6);
    }

    @Test
    void upgradesSharedGardensWithoutLosingObjectsOrChangingCommunityOrPersonalGardens() {
        flyway("8").migrate();
        jdbc.update("""
                INSERT INTO gardens (owner_id,map_key,visibility,name) VALUES
                (1,'youcode-v1','PUBLIC','Meadow'),(2,'youcode-v1','PRIVATE','Orchard')
                """);
        long id = jdbc.queryForObject("SELECT id FROM gardens WHERE name='Meadow'", Long.class);
        jdbc.update("INSERT INTO garden_members (garden_id,user_id,role) VALUES (?,1,'OWNER')", id);
        jdbc.update("INSERT INTO garden_invitations (code,garden_id,expires_at) VALUES (gen_random_uuid(),?,now())", id);
        jdbc.update("""
                INSERT INTO placed_objects (garden_id,item_id,contributor_id,grid_row,grid_col,footprint)
                VALUES (?,'cherry',1,23,4,2),(?,'daisy',1,4,10,1)
                """, id, id);
        jdbc.update("""
                INSERT INTO garden_occupied_tiles
                SELECT garden_id,grid_row+r,grid_col+c,id FROM placed_objects
                CROSS JOIN LATERAL generate_series(0,footprint-1) r
                CROSS JOIN LATERAL generate_series(0,footprint-1) c WHERE garden_id=?
                """, id);
        String stable = "SELECT * FROM gardens WHERE owner_id IS NULL OR visibility='PERSONAL' ORDER BY id";
        String objects = "SELECT id,garden_id,contributor_id,item_id,footprint,placed_at,modified_at FROM placed_objects ORDER BY id";
        var original = jdbc.queryForList(stable);
        var plants = jdbc.queryForList(objects);
        var inventory = jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id");
        var members = jdbc.queryForList("SELECT * FROM garden_members ORDER BY garden_id,user_id");
        var invitations = jdbc.queryForList("SELECT * FROM garden_invitations");
        assertThat(flyway("9").migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway("9").migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList(stable)).isEqualTo(original);
        assertThat(jdbc.queryForList(objects)).isEqualTo(plants);
        assertThat(jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id")).isEqualTo(inventory);
        assertThat(jdbc.queryForList("SELECT * FROM garden_members ORDER BY garden_id,user_id")).isEqualTo(members);
        assertThat(jdbc.queryForList("SELECT * FROM garden_invitations")).isEqualTo(invitations);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM gardens WHERE map_key='shared-nature-v1'", Integer.class)).isEqualTo(2);
        var lawn = com.bloomtime.service.PersonalGardenService.natureTerrain();
        var tiles = jdbc.queryForList("""
                SELECT (t.grid_row+13)%44 AS r, (t.grid_col+13)%44 AS c,
                       (o.grid_row+13)%44 AS anchor_r, (o.grid_col+13)%44 AS anchor_c, o.footprint
                FROM garden_occupied_tiles t JOIN placed_objects o ON t.object_id=o.id WHERE t.garden_id=?
                """, id);
        assertThat(tiles).hasSize(5);
        for (var tile : tiles) {
            int r = (int) tile.get("r"), c = (int) tile.get("c"), size = (int) tile.get("footprint");
            assertThat(lawn.get(r).charAt(c)).isEqualTo('G');
            assertThat(r - (int) tile.get("anchor_r")).isBetween(0, size - 1);
            assertThat(c - (int) tile.get("anchor_c")).isBetween(0, size - 1);
        }
        assertThat(jdbc.queryForObject("SELECT grid_row FROM placed_objects WHERE garden_id=? AND item_id='daisy'", Integer.class, id)).isEqualTo(4);
    }

    @Test
    void rollsBackTheEntireUpgradeIfAStoredFootprintIsIncomplete() {
        flyway("8").migrate();
        jdbc.update("""
                INSERT INTO gardens (owner_id,map_key,visibility,name) VALUES
                (1,'youcode-v1','PUBLIC','Meadow'),(2,'youcode-v1','PRIVATE','Orchard')
                """);
        jdbc.update("""
                INSERT INTO placed_objects (garden_id,item_id,contributor_id,grid_row,grid_col,footprint)
                SELECT id,'cherry',2,23,4,2 FROM gardens WHERE name='Orchard'
                """);
        var gardens = jdbc.queryForList("SELECT * FROM gardens ORDER BY id");
        var objects = jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id");
        assertThatThrownBy(() -> flyway("9").migrate()).isInstanceOf(FlywayException.class)
                .hasRootCauseInstanceOf(IllegalStateException.class)
                .hasStackTraceContaining("Invalid occupied tile");
        assertThat(jdbc.queryForList("SELECT * FROM gardens ORDER BY id")).isEqualTo(gardens);
        assertThat(jdbc.queryForList("SELECT * FROM placed_objects ORDER BY id")).isEqualTo(objects);
    }

    @Test
    void preservesEarnedXpAndExistingLedgerWhenUpgradingToV10() {
        flyway("9").migrate();
        var ledger = jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id");
        assertThat(flyway("10").migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway("10").migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id")).isEqualTo(ledger);
        assertThat(jdbc.queryForObject("SELECT xp-xp_spent FROM wallets WHERE user_id=1", Long.class)).isEqualTo(25);
        assertThat(jdbc.queryForObject("SELECT coins FROM wallets WHERE user_id=1", Long.class)).isEqualTo(20);
        assertThat(jdbc.queryForList("SELECT * FROM xp_exchanges")).isEmpty();
        assertThatThrownBy(() -> jdbc.update("UPDATE wallets SET xp_spent=100 WHERE user_id=1"))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }

    @Test
    void upgradesExistingAnimalsWithoutChangingOwnershipOrInventory() {
        flyway("11").migrate();
        jdbc.update("""
                INSERT INTO wallet_transactions (user_id,item_id,purchase_key,xp_delta,coin_delta)
                VALUES (1,'duck','00000000-0000-0000-0000-000000000012',0,-100)
                """);
        jdbc.update("INSERT INTO inventory_items VALUES (1,'duck',1)");
        jdbc.update("INSERT INTO animal_instances (purchase_id,custom_name) SELECT id,'Pip' FROM wallet_transactions WHERE item_id='duck'");
        var before = jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id");
        assertThat(flyway("12").migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway("12").migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id,item_id")).isEqualTo(before);
        assertThat(jdbc.queryForList("""
                SELECT custom_name FROM animal_instances WHERE garden_id IS NULL AND grid_row IS NULL AND grid_col IS NULL
                """, String.class)).containsExactly("Pip");
        assertThatThrownBy(() -> jdbc.update("UPDATE animal_instances SET grid_row=1"))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    }

    @Test
    void addsAnimalCatalogOnceWithoutChangingExistingEconomy() {
        flyway("10").migrate();
        var wallets = jdbc.queryForList("SELECT * FROM wallets ORDER BY user_id");
        var inventory = jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id, item_id");
        var ledger = jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id");
        assertThat(flyway("11").migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway("11").migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("""
                SELECT id || ':' || coin_price FROM marketplace_items JOIN animal_species ON id = item_id
                WHERE category = 'ANIMAL' AND roaming_radius > 0 ORDER BY coin_price
                """, String.class)).containsExactly("duck:100", "rabbit:150", "cat:250", "dog:300", "fox:500", "deer:750");
        assertThat(jdbc.queryForList("SELECT * FROM wallets ORDER BY user_id")).isEqualTo(wallets);
        assertThat(jdbc.queryForList("SELECT * FROM inventory_items ORDER BY user_id, item_id")).isEqualTo(inventory);
        assertThat(jdbc.queryForList("SELECT * FROM wallet_transactions ORDER BY id")).isEqualTo(ledger);
        assertThat(jdbc.queryForList("SELECT * FROM animal_instances")).isEmpty();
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
