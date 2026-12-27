-- Flyway runs this migration in one PostgreSQL transaction.
LOCK TABLE users, gardens, placed_objects, garden_occupied_tiles,
    garden_members, garden_invitations, inventory_items IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE legacy_campuses ON COMMIT DROP AS
SELECT id, owner_id FROM gardens
WHERE visibility = 'PERSONAL'
  AND owner_id IS NOT NULL
  AND personal_slot = 'youcode-v1'
  AND map_key = 'youcode-v1';

-- Count objects, not occupied tiles. A 2x2 tree is one inventory item.
CREATE TEMP TABLE campus_returns ON COMMIT DROP AS
SELECT o.contributor_id AS user_id, o.item_id, count(*)::integer AS copies,
       coalesce(i.quantity, 0) AS previous_quantity
FROM placed_objects o
JOIN legacy_campuses c ON c.id = o.garden_id
LEFT JOIN inventory_items i ON i.user_id = o.contributor_id AND i.item_id = o.item_id
GROUP BY o.contributor_id, o.item_id, i.quantity;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM garden_members m JOIN legacy_campuses c ON c.id = m.garden_id)
       OR EXISTS (SELECT 1 FROM garden_invitations i JOIN legacy_campuses c ON c.id = i.garden_id) THEN
        RAISE EXCEPTION 'Unexpected membership or invitation on a personal campus';
    END IF;
    IF EXISTS (
        SELECT 1 FROM placed_objects o JOIN legacy_campuses c ON c.id = o.garden_id
        WHERE o.contributor_id <> c.owner_id
    ) THEN
        RAISE EXCEPTION 'Unexpected contributor on a personal campus';
    END IF;
END $$;

-- Same increment-or-insert semantics as marketplace purchases and object returns.
INSERT INTO inventory_items (user_id, item_id, quantity)
SELECT user_id, item_id, copies FROM campus_returns
ON CONFLICT (user_id, item_id) DO UPDATE
SET quantity = inventory_items.quantity + EXCLUDED.quantity;

DO $$
DECLARE
    removed bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM campus_returns r
        LEFT JOIN inventory_items i ON i.user_id = r.user_id AND i.item_id = r.item_id
        WHERE i.quantity IS DISTINCT FROM r.previous_quantity + r.copies
    ) THEN
        RAISE EXCEPTION 'Campus inventory reconciliation failed';
    END IF;

    DELETE FROM gardens g USING legacy_campuses c
    WHERE g.id = c.id AND g.owner_id = c.owner_id
      AND g.visibility = 'PERSONAL' AND g.owner_id IS NOT NULL
      AND g.personal_slot = 'youcode-v1' AND g.map_key = 'youcode-v1';
    GET DIAGNOSTICS removed = ROW_COUNT;
    IF removed <> (SELECT count(*) FROM legacy_campuses)
       OR EXISTS (SELECT 1 FROM placed_objects o JOIN legacy_campuses c ON c.id = o.garden_id)
       OR EXISTS (SELECT 1 FROM garden_occupied_tiles t JOIN legacy_campuses c ON c.id = t.garden_id) THEN
        RAISE EXCEPTION 'Campus removal reconciliation failed';
    END IF;
END $$;

INSERT INTO gardens (owner_id, map_key, personal_slot)
SELECT u.id, 'personal-v1', 'personal-v1' FROM users u
WHERE NOT EXISTS (
    SELECT 1 FROM gardens g WHERE g.owner_id = u.id AND g.personal_slot = 'personal-v1'
);

ALTER TABLE gardens ADD CONSTRAINT gardens_personal_nature_only
    CHECK (visibility <> 'PERSONAL' OR (personal_slot = 'personal-v1' AND map_key = 'personal-v1'));
