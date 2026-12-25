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
    private static final String CAMPUS = "youcode-v1";
    private final List<String> campusTerrain;

    private final JdbcClient jdbc;
    private final UserRepository users;
    private final SharedGardenService shared;

    public PersonalGardenService(JdbcClient jdbc, UserRepository users, SharedGardenService shared) {
        this.jdbc = jdbc;
        this.users = users;
        this.shared = shared;
        try {
            campusTerrain = new ClassPathResource("gardens/youcode-v1.terrain")
                    .getContentAsString(StandardCharsets.UTF_8).lines().map(String::trim).toList();
        } catch (IOException ex) {
            throw new IllegalStateException("Could not read the YouCode campus terrain.", ex);
        }
        if (campusTerrain.size() != 28 || campusTerrain.stream().anyMatch(row -> !row.matches("[GBPR]{28}"))) {
            throw new IllegalStateException("Invalid YouCode campus terrain dimensions or tile type.");
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void provision(long userId) {
        jdbc.sql("INSERT INTO gardens (owner_id, map_key, personal_slot) VALUES (?, ?, ?), (?, ?, ?)")
                .params(userId, LAWN, LAWN, userId, CAMPUS, CAMPUS).update();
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
        var role = shared.requireMember(gardenId, userId);
        return snapshot(sharedGarden(gardenId), role);
    }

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
        shared.lockSharedGarden(gardenId);
        var role = shared.requireMember(gardenId, userId);
        return remove(requireRevision(sharedGarden(gardenId), revision), role, userId, objectId);
    }

    private GardenSnapshot place(Garden garden, Role role, long userId, String itemId, int row, int col) {
        int footprint = jdbc.sql("SELECT footprint FROM marketplace_items WHERE id = ?")
                .param(itemId).query(Integer.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Garden item not found."));
        validatePlacement(garden, row, col, footprint, null);

        int consumed = jdbc.sql("""
                UPDATE inventory_items SET quantity = quantity - 1
                WHERE user_id = ? AND item_id = ? AND quantity > 0
                """).params(userId, itemId).update();
        if (consumed == 0) {
            throw new ConflictException("You do not own an available copy of this item.");
        }

        var key = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO placed_objects (garden_id, item_id, contributor_id, grid_row, grid_col, footprint)
                VALUES (?, ?, ?, ?, ?, ?)
                """).params(garden.id(), itemId, userId, row, col, footprint).update(key, "id");
        long objectId = Objects.requireNonNull(key.getKey()).longValue();
        occupy(garden.id(), objectId, row, col, footprint);
        return advance(garden, role);
    }

    @Transactional
    public GardenSnapshot move(long userId, String map, long revision, long objectId, int row, int col) {
        return move(lockGarden(userId, map, revision), Role.OWNER, userId, objectId, row, col);
    }

    private GardenSnapshot move(Garden garden, Role role, long userId, long objectId, int row, int col) {
        ObjectLocation item = object(garden.id(), objectId);
        requireObjectPermission(role, userId, item);
        validatePlacement(garden, row, col, item.footprint(), objectId);

        jdbc.sql("DELETE FROM garden_occupied_tiles WHERE garden_id = ? AND object_id = ?")
                .params(garden.id(), objectId).update();
        jdbc.sql("""
                UPDATE placed_objects SET grid_row = ?, grid_col = ?, modified_at = CURRENT_TIMESTAMP
                WHERE id = ? AND garden_id = ?
                """).params(row, col, objectId, garden.id()).update();
        occupy(garden.id(), objectId, row, col, item.footprint());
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
        int returned = jdbc.sql("""
                UPDATE inventory_items SET quantity = quantity + 1 WHERE user_id = ? AND item_id = ?
                """).params(item.contributorId(), item.itemId()).update();
        if (returned != 1) {
            throw new IllegalStateException("The placed item has no inventory record.");
        }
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
        return jdbc.sql("SELECT id, map_key, revision, name FROM gardens WHERE owner_id = ? AND personal_slot = ?")
                .params(userId, map).query(Garden.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Personal garden not found."));
    }

    private Garden sharedGarden(long gardenId) {
        return jdbc.sql("SELECT id, map_key, revision, name FROM gardens WHERE id = ? AND visibility <> 'PERSONAL'")
                .param(gardenId).query(Garden.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Shared garden not found."));
    }

    private ObjectLocation object(long gardenId, long objectId) {
        return jdbc.sql("""
                SELECT item_id, contributor_id, footprint FROM placed_objects WHERE garden_id = ? AND id = ?
                """).params(gardenId, objectId).query(ObjectLocation.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Garden object not found."));
    }

    private void validatePlacement(Garden garden, int row, int col, int size, Long movingId) {
        int gridSize = gridSize(garden);
        if (row < 0 || col < 0 || row > gridSize - size || col > gridSize - size) {
            throw new ConflictException("The full item footprint must fit on the lawn.");
        }
        if (CAMPUS.equals(garden.mapKey())) {
            for (int r = row; r < row + size; r++) {
                for (int c = col; c < col + size; c++) {
                    if (campusTerrain.get(r).charAt(c) != 'G') {
                        throw new ConflictException("The full item footprint must be on campus grass.");
                    }
                }
            }
        }
        var occupants = jdbc.sql("""
                SELECT object_id FROM garden_occupied_tiles
                WHERE garden_id = ? AND grid_row BETWEEN ? AND ? AND grid_col BETWEEN ? AND ?
                """).params(garden.id(), row, row + size - 1, col, col + size - 1).query(Long.class).list();
        if (occupants.stream().anyMatch(id -> !id.equals(movingId))) {
            throw new ConflictException("One or more tiles are occupied.");
        }
    }

    private void occupy(long gardenId, long objectId, int row, int col, int size) {
        for (int r = row; r < row + size; r++) {
            for (int c = col; c < col + size; c++) {
                jdbc.sql("""
                        INSERT INTO garden_occupied_tiles (garden_id, object_id, grid_row, grid_col)
                        VALUES (?, ?, ?, ?)
                        """).params(gardenId, objectId, r, c).update();
            }
        }
    }

    private GardenSnapshot advance(Garden garden, Role role) {
        jdbc.sql("UPDATE gardens SET revision = revision + 1 WHERE id = ?").param(garden.id()).update();
        return snapshot(new Garden(garden.id(), garden.mapKey(), garden.revision() + 1, garden.name()), role);
    }

    private GardenSnapshot snapshot(Garden garden, Role role) {
        var objects = jdbc.sql("""
                SELECT o.id, o.item_id, o.contributor_id, u.display_name AS contributor_name,
                       o.grid_row, o.grid_col, o.footprint, o.placed_at, o.modified_at,
                       i.name, i.asset_id, i.width, i.height, i.anchor_x, i.anchor_y
                FROM placed_objects o JOIN marketplace_items i ON i.id = o.item_id
                JOIN users u ON u.id = o.contributor_id
                WHERE o.garden_id = ? ORDER BY o.id
                """).param(garden.id()).query(PlacedObject.class).list();
        int size = gridSize(garden);
        return new GardenSnapshot(garden.id(), garden.mapKey(), size, size, garden.revision(), objects,
                CAMPUS.equals(garden.mapKey()) ? campusTerrain : List.of(), garden.name(), role);
    }

    private int gridSize(Garden garden) {
        return CAMPUS.equals(garden.mapKey()) ? campusTerrain.size() : 18;
    }

    public record Garden(long id, String mapKey, long revision, String name) {
    }

    public record ObjectLocation(String itemId, long contributorId, int footprint) {
    }

    public record PlacedObject(long id, String itemId, long contributorId, String contributorName,
            int gridRow, int gridCol, int footprint, OffsetDateTime placedAt,
            OffsetDateTime modifiedAt, String name, String assetId, int width, int height,
            double anchorX, double anchorY) {
    }

    public record GardenSnapshot(long id, String mapKey, int rows, int cols, long revision,
            List<PlacedObject> objects, List<String> terrain, String name, Role role) {
    }
}
