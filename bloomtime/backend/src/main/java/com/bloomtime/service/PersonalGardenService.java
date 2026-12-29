package com.bloomtime.service;

import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.GardenPermissionException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.UserRepository;
import com.bloomtime.service.SharedGardenService.Role;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;

@Service
public class PersonalGardenService {
    private static final String LAWN = "personal-v1";
    public static final String SHARED_NATURE = "shared-nature-v1";
    private static final String CAMPUS = "youcode-v1";
    // The original 40x40 campus sits inside a 20-tile border on each side.
    private static final int COMMUNITY_BORDER = 20;
    private static final int COMMUNITY_SIZE = 80;
    public static final int PERSONAL_BORDER = 13;
    public static final int PERSONAL_SIZE = 44;
    private static final String PERSONAL_QUERY = """
            SELECT g.id, g.map_key, g.revision, u.display_name AS name, g.owner_id
            FROM gardens g JOIN users u ON u.id = g.owner_id
            WHERE g.visibility = 'PERSONAL' AND g.personal_slot = ? AND g.map_key = ?
              AND g.garden_status = 'ACTIVE' AND u.account_status = 'ACTIVE'
            """;
    private final List<String> communityTerrain;
    private final List<String> personalTerrain;

    private final JdbcClient jdbc;
    private final UserRepository users;
    private final SharedGardenService shared;
    private final EconomyService economy;

    public PersonalGardenService(JdbcClient jdbc, UserRepository users, SharedGardenService shared,
                                 EconomyService economy) {
        this.economy = economy;
        this.jdbc = jdbc;
        this.users = users;
        this.shared = shared;
        communityTerrain = loadTerrain("youcode-lawn", COMMUNITY_SIZE);
        personalTerrain = natureTerrain();
    }

    public static List<String> natureTerrain() {
        return loadTerrain("personal-cottage", PERSONAL_SIZE);
    }

    private static List<String> loadTerrain(String layout, int size) {
        try {
            var terrain = new ClassPathResource("gardens/" + layout + ".terrain")
                    .getContentAsString(StandardCharsets.UTF_8).lines().map(String::trim).toList();
            if (terrain.size() != size || terrain.stream().anyMatch(row -> row.length() != size || !row.matches("[GBPR]+"))) {
                throw new IllegalStateException("Invalid terrain dimensions or tile type: " + layout);
            }
            return terrain;
        } catch (IOException ex) {
            throw new IllegalStateException("Could not read terrain: " + layout, ex);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void provision(long userId) {
        jdbc.sql("INSERT INTO gardens (owner_id, map_key, personal_slot) VALUES (?, ?, ?)")
                .params(userId, LAWN, LAWN).update();
    }

    @Transactional(readOnly = true)
    public List<PersonalSummary> discover() {
        return jdbc.sql("""
                SELECT g.id, u.display_name AS owner_name
                FROM gardens g JOIN users u ON u.id = g.owner_id
                WHERE g.visibility = 'PERSONAL' AND g.personal_slot = ? AND g.map_key = ?
                  AND g.garden_status = 'ACTIVE' AND u.account_status = 'ACTIVE'
                ORDER BY u.display_name, g.id
                """).params(LAWN, LAWN).query(PersonalSummary.class).list();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public GardenSnapshot visit(long viewerId, long gardenId) {
        Garden garden = jdbc.sql(PERSONAL_QUERY + " AND g.id = ?")
                .params(LAWN, LAWN, gardenId).query(Garden.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Personal garden not found."));
        return snapshot(garden, garden.ownerId() == viewerId ? Role.OWNER : null);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public GardenSnapshot read(long userId, String map) {
        return snapshot(garden(userId, map), Role.OWNER);
    }

    @Transactional
    public GardenSnapshot place(long userId, String map, long revision, String itemId, int row, int col) {
        return place(lockGarden(userId, map, revision), Role.OWNER, userId, itemId, row, col);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public GardenSnapshot readShared(long userId, long gardenId) {
        var access = jdbc.sql("""
                SELECT m.role FROM gardens g LEFT JOIN garden_members m ON m.garden_id = g.id AND m.user_id = ?
                WHERE g.id = ? AND g.garden_status = 'ACTIVE' AND g.visibility <> 'PERSONAL'
                  AND (g.visibility = 'PUBLIC' OR m.user_id IS NOT NULL)
                """).params(userId, gardenId).query(GardenAccess.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Shared garden not found."));
        return snapshot(sharedGarden(gardenId), access.role());
    }

    private record GardenAccess(Role role) {}

    @Transactional
    public GardenSnapshot placeShared(long userId, long gardenId, long revision, String itemId, int row, int col) {
        lockUser(userId);
        shared.lockSharedGarden(gardenId);
        var role = shared.requireMember(gardenId, userId);
        return place(requireRevision(sharedGarden(gardenId), revision), role, userId, itemId, row, col);
    }

    @Transactional
    public GardenSnapshot moveShared(long userId, long gardenId, long revision, long objectId, int row, int col) {
        shared.lockSharedGarden(gardenId);
        var role = shared.requireMember(gardenId, userId);
        return move(requireRevision(sharedGarden(gardenId), revision), role, userId, objectId, row, col);
    }

    @Transactional
    public GardenSnapshot removeShared(long userId, long gardenId, long revision, long objectId) {
        lockUser(userId);
        shared.lockSharedGarden(gardenId);
        var role = shared.requireMember(gardenId, userId);
        return remove(requireRevision(sharedGarden(gardenId), revision), role, userId, objectId);
    }

    public enum AnimalAction { PLACE, MOVE, RETURN, RENAME }

    @Transactional
    public GardenSnapshot changeAnimal(long userId, long animalId, AnimalAction action, Long gardenId,
                                       Long revision, Integer row, Integer col, String customName) {
        lockUser(userId);
        var animal = economy.ownedAnimal(userId, animalId);
        if (action == AnimalAction.PLACE ? animal.gardenId() != null : !Objects.equals(gardenId, animal.gardenId())) {
            throw new ConflictException("This animal's placement has changed. Refresh and try again.");
        }
        if (action == AnimalAction.RENAME && gardenId == null) {
            renameAnimal(animalId, customName);
            return null;
        }
        if (gardenId == null || revision == null) throw new ConflictException("Choose a garden first.");

        var personal = jdbc.sql(PERSONAL_QUERY + " AND g.owner_id = ? AND g.id = ?")
                .params(LAWN, LAWN, userId, gardenId).query(Garden.class).optional();
        Garden garden;
        Role role;
        if (personal.isPresent()) {
            garden = personal.get();
            role = Role.OWNER;
        } else {
            shared.lockSharedGarden(gardenId);
            role = shared.requireMember(gardenId, userId);
            garden = sharedGarden(gardenId);
        }
        requireRevision(garden, revision);
        switch (action) {
            case RENAME -> renameAnimal(animalId, customName);
            case RETURN -> {
                jdbc.sql("""
                        UPDATE animal_instances SET garden_id = NULL, grid_row = NULL, grid_col = NULL
                        WHERE purchase_id = ?
                        """).param(animalId).update();
                economy.addInventoryItem(userId, animal.itemId());
            }
            case PLACE, MOVE -> {
                validatePlacement(garden, row, col, 1, null, animalId);
                if (action == AnimalAction.PLACE) consumeItem(userId, animal.itemId());
                jdbc.sql("""
                        UPDATE animal_instances SET garden_id = ?, grid_row = ?, grid_col = ?
                        WHERE purchase_id = ?
                        """).params(gardenId, row, col, animalId).update();
            }
        }
        return advance(garden, role);
    }

    private void renameAnimal(long animalId, String name) {
        String trimmed = name.strip();
        if (trimmed.isEmpty() || trimmed.length() > 40 || trimmed.chars().anyMatch(Character::isISOControl)) {
            throw new ConflictException("Use a name with 1–40 printable characters.");
        }
        jdbc.sql("UPDATE animal_instances SET custom_name = ? WHERE purchase_id = ?")
                .params(trimmed, animalId).update();
    }

    private GardenSnapshot place(Garden garden, Role role, long userId, String itemId, int row, int col) {
        int footprint = jdbc.sql("SELECT footprint FROM marketplace_items WHERE id = ? AND category <> 'ANIMAL'")
                .param(itemId).query(Integer.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Garden item not found."));
        validatePlacement(garden, row, col, footprint, null, null);
        consumeItem(userId, itemId);

        var key = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO placed_objects (garden_id, item_id, contributor_id, grid_row, grid_col, footprint)
                VALUES (?, ?, ?, ?, ?, ?)
                """).params(garden.id(), itemId, userId, garden.storedIndex(row), garden.storedIndex(col), footprint)
                .update(key, "id");
        long objectId = Objects.requireNonNull(key.getKey()).longValue();
        occupy(garden, objectId, row, col, footprint);
        return advance(garden, role);
    }

    @Transactional
    public GardenSnapshot move(long userId, String map, long revision, long objectId, int row, int col) {
        return move(lockGarden(userId, map, revision), Role.OWNER, userId, objectId, row, col);
    }

    private GardenSnapshot move(Garden garden, Role role, long userId, long objectId, int row, int col) {
        ObjectLocation item = object(garden.id(), objectId);
        if (LAWN.equals(garden.mapKey()) && item.contributorId() != userId) {
            throw new GardenPermissionException("Only the person who planted this item can move it.");
        }
        requireObjectPermission(role, userId, item);
        validatePlacement(garden, row, col, item.footprint(), objectId, null);

        jdbc.sql("DELETE FROM garden_occupied_tiles WHERE garden_id = ? AND object_id = ?")
                .params(garden.id(), objectId).update();
        jdbc.sql("""
                UPDATE placed_objects SET grid_row = ?, grid_col = ?, modified_at = CURRENT_TIMESTAMP
                WHERE id = ? AND garden_id = ?
                """).params(garden.storedIndex(row), garden.storedIndex(col), objectId, garden.id()).update();
        occupy(garden, objectId, row, col, item.footprint());
        return advance(garden, role);
    }

    @Transactional
    public GardenSnapshot remove(long userId, String map, long revision, long objectId) {
        return remove(lockGarden(userId, map, revision), Role.OWNER, userId, objectId);
    }

    private GardenSnapshot remove(Garden garden, Role role, long userId, long objectId) {
        ObjectLocation item = object(garden.id(), objectId);
        if (item.contributorId() != userId) {
            throw new GardenPermissionException("Only the person who planted this item can remove it.");
        }
        jdbc.sql("DELETE FROM placed_objects WHERE id = ? AND garden_id = ?")
                .params(objectId, garden.id()).update();
        economy.addInventoryItem(item.contributorId(), item.itemId());
        return advance(garden, role);
    }

    private void requireObjectPermission(Role role, long userId, ObjectLocation object) {
        if (role == Role.MEMBER && object.contributorId() != userId) {
            throw new GardenPermissionException("Members can move or remove only their own contributions.");
        }
    }

    private Garden lockGarden(long userId, String map, long revision) {
        // Purchases and placements serialize on the same account row.
        lockUser(userId);
        return requireRevision(garden(userId, map), revision);
    }

    private void lockUser(long userId) {
        users.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }

    private Garden requireRevision(Garden garden, long revision) {
        if (garden.revision() != revision) {
            throw new ConflictException("Your garden changed. Review the refreshed garden before trying again.");
        }
        return garden;
    }

    private Garden garden(long userId, String map) {
        if (!LAWN.equals(map)) throw new ResourceNotFoundException("Personal garden not found.");
        return jdbc.sql(PERSONAL_QUERY + " AND g.owner_id = ?")
                .params(LAWN, LAWN, userId).query(Garden.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Personal garden not found."));
    }

    private Garden sharedGarden(long gardenId) {
        return jdbc.sql("SELECT id, map_key, revision, name, owner_id FROM gardens WHERE id = ? AND visibility <> 'PERSONAL' AND garden_status = 'ACTIVE'")
                .param(gardenId).query(Garden.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Shared garden not found."));
    }

    private ObjectLocation object(long gardenId, long objectId) {
        return jdbc.sql("""
                SELECT item_id, contributor_id, footprint FROM placed_objects WHERE garden_id = ? AND id = ?
                """).params(gardenId, objectId).query(ObjectLocation.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Garden object not found."));
    }

    private void consumeItem(long userId, String itemId) {
        int consumed = jdbc.sql("""
                UPDATE inventory_items SET quantity = quantity - 1
                WHERE user_id = ? AND item_id = ? AND quantity > 0
                """).params(userId, itemId).update();
        if (consumed == 0) throw new ConflictException("You do not own an available copy of this item.");
    }

    private void validatePlacement(Garden garden, int row, int col, int size, Long movingId, Long movingAnimalId) {
        var terrain = terrainFor(garden);
        int gridSize = terrain.size();
        if (row < 0 || col < 0 || row > gridSize - size || col > gridSize - size) {
            throw new ConflictException("The full item footprint must fit on the lawn.");
        }
        for (int r = row; r < row + size; r++) {
            for (int c = col; c < col + size; c++) {
                if (terrain.get(r).charAt(c) != 'G') {
                    throw new ConflictException("The full item footprint must be on grass.");
                }
            }
        }
        var occupants = jdbc.sql("""
                SELECT object_id FROM garden_occupied_tiles
                WHERE garden_id = ? AND grid_row IN (?, ?) AND grid_col IN (?, ?)
                """).params(garden.id(), garden.storedIndex(row), garden.storedIndex(row + size - 1),
                garden.storedIndex(col), garden.storedIndex(col + size - 1)).query(Long.class).list();
        var animals = jdbc.sql("""
                SELECT purchase_id FROM animal_instances
                WHERE garden_id = ? AND grid_row BETWEEN ? AND ? AND grid_col BETWEEN ? AND ?
                """).params(garden.id(), row, row + size - 1, col, col + size - 1).query(Long.class).list();
        if (occupants.stream().anyMatch(id -> !id.equals(movingId))
                || animals.stream().anyMatch(id -> !id.equals(movingAnimalId))) {
            throw new ConflictException("One or more tiles are occupied.");
        }
    }

    private void occupy(Garden garden, long objectId, int row, int col, int size) {
        for (int r = row; r < row + size; r++) {
            for (int c = col; c < col + size; c++) {
                jdbc.sql("""
                        INSERT INTO garden_occupied_tiles (garden_id, object_id, grid_row, grid_col)
                        VALUES (?, ?, ?, ?)
                        """).params(garden.id(), objectId, garden.storedIndex(r), garden.storedIndex(c)).update();
            }
        }
    }

    private GardenSnapshot advance(Garden garden, Role role) {
        int changed = jdbc.sql("""
                UPDATE gardens SET revision = revision + 1
                WHERE id = ? AND garden_status = 'ACTIVE' AND revision = ?
                """).params(garden.id(), garden.revision()).update();
        if (changed != 1) throw new ConflictException("Your garden changed. Please refresh.");
        return snapshot(new Garden(garden.id(), garden.mapKey(), garden.revision() + 1, garden.name(), garden.ownerId()), role);
    }

    private GardenSnapshot snapshot(Garden garden, Role role) {
        var objects = jdbc.sql("""
                SELECT o.id, o.item_id, o.contributor_id, u.display_name AS contributor_name,
                       MOD(o.grid_row + ?, ?) AS grid_row,
                       MOD(o.grid_col + ?, ?) AS grid_col,
                       o.footprint, o.placed_at, o.modified_at,
                       i.name, i.asset_id, i.width, i.height, i.anchor_x, i.anchor_y
                FROM placed_objects o JOIN marketplace_items i ON i.id = o.item_id
                JOIN users u ON u.id = o.contributor_id
                WHERE o.garden_id = ? ORDER BY o.id
                """).params(garden.border(), garden.size(), garden.border(), garden.size(), garden.id())
                .query(PlacedObject.class).list();
        var terrain = terrainFor(garden);
        int size = terrain.size();
        return new GardenSnapshot(garden.id(), garden.mapKey(), size, size, garden.revision(), objects,
                terrain, garden.name(), role, role != null, garden.communityCampus(), economy.gardenAnimals(garden.id()));
    }

    private List<String> terrainFor(Garden garden) {
        if (garden.communityCampus()) return communityTerrain;
        if (LAWN.equals(garden.mapKey()) || SHARED_NATURE.equals(garden.mapKey())) return personalTerrain;
        throw new IllegalStateException("Unsupported garden layout: " + garden.mapKey());
    }

    public record PersonalSummary(long id, String ownerName) {}

    public record Garden(long id, String mapKey, long revision, String name, Long ownerId) {
        int border() {
            if (communityCampus()) return COMMUNITY_BORDER;
            return PERSONAL_BORDER;
        }

        int size() {
            if (communityCampus()) return COMMUNITY_SIZE;
            return PERSONAL_SIZE;
        }

        // Wrap the new leading border into unused storage indices so existing
        // objects and their occupied tiles keep their original coordinates.
        int storedIndex(int index) {
            return Math.floorMod(index - border(), size());
        }

        // The seeded community garden is the only ownerless campus.
        boolean communityCampus() {
            return ownerId == null && CAMPUS.equals(mapKey);
        }
    }

    public record ObjectLocation(String itemId, long contributorId, int footprint) {
    }

    public record PlacedObject(long id, String itemId, long contributorId, String contributorName,
            int gridRow, int gridCol, int footprint, OffsetDateTime placedAt,
            OffsetDateTime modifiedAt, String name, String assetId, int width, int height,
            double anchorX, double anchorY) {
    }

    public record GardenSnapshot(long id, String mapKey, int rows, int cols, long revision,
            List<PlacedObject> objects, List<String> terrain, String name, Role role, boolean canEdit,
            boolean communityCampus, List<EconomyService.Animal> animals) {
    }
}
