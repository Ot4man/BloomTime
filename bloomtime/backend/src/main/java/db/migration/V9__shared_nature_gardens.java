package db.migration;

import com.bloomtime.service.PersonalGardenService;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import static com.bloomtime.service.PersonalGardenService.PERSONAL_BORDER;
import static com.bloomtime.service.PersonalGardenService.PERSONAL_SIZE;

/** Reuse the runtime lawn mask. Old shared gardens stored unshifted 28x28 coordinates. */
public class V9__shared_nature_gardens extends BaseJavaMigration {
    private record Plant(long id, int row, int col, int size) {}
    private record Tile(int row, int col) {}

    @Override
    public void migrate(Context context) {
        var jdbc = new JdbcTemplate(new SingleConnectionDataSource(context.getConnection(), true));
        jdbc.execute("LOCK TABLE gardens, placed_objects, garden_occupied_tiles IN SHARE ROW EXCLUSIVE MODE");
        var terrain = PersonalGardenService.natureTerrain();
        var gardens = jdbc.queryForList("""
                SELECT id FROM gardens WHERE visibility IN ('PUBLIC','PRIVATE')
                AND owner_id IS NOT NULL AND map_key = 'youcode-v1' ORDER BY id
                """, Long.class);
        for (long garden : gardens) {
            var plants = jdbc.query("""
                    SELECT id, grid_row, grid_col, footprint FROM placed_objects
                    WHERE garden_id = ? ORDER BY footprint DESC, id
                    """, (rs, i) -> new Plant(rs.getLong(1), rs.getInt(2), rs.getInt(3), rs.getInt(4)), garden);
            var positions = arrange(terrain, plants, false);
            if (positions.size() != plants.size()) positions = arrange(terrain, plants, true);
            if (positions.size() != plants.size()) {
                throw new IllegalStateException("Insufficient Nature Garden space for garden " + garden);
            }
            relocate(jdbc, garden, positions);
            jdbc.update("UPDATE gardens SET map_key = ?, revision = revision + 1 WHERE id = ?",
                    PersonalGardenService.SHARED_NATURE, garden);
        }
    }

    private Map<Plant, Tile> arrange(List<String> terrain, List<Plant> plants, boolean compact) {
        var positions = new HashMap<Plant, Tile>();
        var free = new boolean[PERSONAL_SIZE][PERSONAL_SIZE];
        for (int r = 0; r < PERSONAL_SIZE; r++) {
            for (int c = 0; c < PERSONAL_SIZE; c++) free[r][c] = terrain.get(r).charAt(c) == 'G';
        }
        // Reserve every compatible original footprint before relocating displaced plants.
        if (!compact) {
            for (var plant : plants) {
                var tile = new Tile(plant.row + PERSONAL_BORDER, plant.col + PERSONAL_BORDER);
                if (fits(free, tile, plant.size)) reserve(positions, free, plant, tile);
            }
        }
        for (var plant : plants) {
            if (positions.containsKey(plant)) continue;
            var choices = new ArrayList<Tile>();
            for (int r = 0; r <= PERSONAL_SIZE - plant.size; r++) {
                for (int c = 0; c <= PERSONAL_SIZE - plant.size; c++) {
                    var tile = new Tile(r, c);
                    if (fits(free, tile, plant.size)) choices.add(tile);
                }
            }
            if (choices.isEmpty()) break;
            // Dense layouts retry with non-overlapping 2x2 blocks first.
            if (compact && plant.size == 2) {
                choices.removeIf(t -> t.row % 2 != 0 || t.col % 2 != 0);
                if (choices.isEmpty()) break;
            }
            var closest = choices.stream().min(Comparator.comparingInt(t ->
                    Math.abs(t.row - PERSONAL_BORDER - plant.row) + Math.abs(t.col - PERSONAL_BORDER - plant.col)))
                    .orElseThrow();
            reserve(positions, free, plant, closest);
        }
        return positions;
    }

    private boolean fits(boolean[][] free, Tile tile, int size) {
        if (tile.row < 0 || tile.col < 0 || tile.row + size > PERSONAL_SIZE || tile.col + size > PERSONAL_SIZE) return false;
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) if (!free[tile.row + r][tile.col + c]) return false;
        }
        return true;
    }

    private void reserve(Map<Plant, Tile> positions, boolean[][] free, Plant plant, Tile tile) {
        positions.put(plant, tile);
        for (int r = 0; r < plant.size; r++) {
            for (int c = 0; c < plant.size; c++) free[tile.row + r][tile.col + c] = false;
        }
    }

    private void relocate(JdbcTemplate jdbc, long garden, Map<Plant, Tile> positions) {
        // Move the occupancy index out of the way so swaps never collide with its primary key.
        int count = jdbc.update("""
                UPDATE garden_occupied_tiles SET grid_row = grid_row + 100, grid_col = grid_col + 100
                WHERE garden_id = ?
                """, garden);
        for (var entry : positions.entrySet()) {
            var plant = entry.getKey();
            var tile = entry.getValue();
            int row = Math.floorMod(tile.row - PERSONAL_BORDER, PERSONAL_SIZE);
            int col = Math.floorMod(tile.col - PERSONAL_BORDER, PERSONAL_SIZE);
            jdbc.update("UPDATE placed_objects SET grid_row=?, grid_col=? WHERE garden_id=? AND id=?",
                    row, col, garden, plant.id);
            for (int r = 0; r < plant.size; r++) {
                for (int c = 0; c < plant.size; c++) {
                    int changed = jdbc.update("""
                            UPDATE garden_occupied_tiles SET grid_row=?, grid_col=?
                            WHERE garden_id=? AND object_id=? AND grid_row=? AND grid_col=?
                            """, (row + r) % PERSONAL_SIZE, (col + c) % PERSONAL_SIZE,
                            garden, plant.id, 100 + plant.row + r, 100 + plant.col + c);
                    if (changed != 1) throw new IllegalStateException("Invalid occupied tile for object " + plant.id);
                    count--;
                }
            }
        }
        if (count != 0) throw new IllegalStateException("Unexpected occupied tiles in garden " + garden);
    }
}
