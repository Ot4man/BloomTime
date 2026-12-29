ALTER TABLE animal_instances ADD COLUMN garden_id bigint REFERENCES gardens(id);
ALTER TABLE animal_instances ADD COLUMN grid_row integer;
ALTER TABLE animal_instances ADD COLUMN grid_col integer;

-- A null garden means inventory. Coordinates use the visible terrain grid.
ALTER TABLE animal_instances ADD CONSTRAINT animal_placement_complete CHECK (
    (garden_id IS NULL AND grid_row IS NULL AND grid_col IS NULL)
    OR (garden_id IS NOT NULL AND grid_row IS NOT NULL AND grid_col IS NOT NULL
        AND grid_row BETWEEN 0 AND 79 AND grid_col BETWEEN 0 AND 79)
);
ALTER TABLE animal_instances ADD CONSTRAINT animal_anchor_unique UNIQUE (garden_id, grid_row, grid_col);
