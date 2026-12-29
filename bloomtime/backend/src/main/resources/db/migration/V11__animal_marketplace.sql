ALTER TABLE marketplace_items DROP CONSTRAINT marketplace_items_category_check;
ALTER TABLE marketplace_items ADD CONSTRAINT marketplace_items_category_check
    CHECK (category IN ('FLOWER', 'TREE', 'DECORATION', 'ANIMAL'));

INSERT INTO marketplace_items
    (id, name, description, category, coin_price, unlock_xp, asset_id, footprint, width, height, anchor_x, anchor_y)
VALUES
    ('duck', 'Duck', 'A soft-feathered pond companion.', 'ANIMAL', 100, 0, 'duck', 1, 50, 50, 0.5, 0.90),
    ('rabbit', 'Rabbit', 'A curious bunny with velvet ears.', 'ANIMAL', 150, 0, 'rabbit', 1, 54, 54, 0.5, 0.90),
    ('cat', 'Cat', 'A ginger kitten who loves sunny spots.', 'ANIMAL', 250, 0, 'cat', 1, 56, 56, 0.5, 0.90),
    ('dog', 'Dog', 'A friendly golden puppy.', 'ANIMAL', 300, 0, 'dog', 1, 62, 62, 0.5, 0.90),
    ('fox', 'Fox', 'A woodland fox with a snowy tail tip.', 'ANIMAL', 500, 0, 'fox', 1, 64, 64, 0.5, 0.90),
    ('deer', 'Deer', 'A gentle spotted fawn.', 'ANIMAL', 750, 0, 'deer', 1, 72, 72, 0.5, 0.90);

CREATE TABLE animal_species (
    item_id varchar(40) PRIMARY KEY REFERENCES marketplace_items(id),
    roaming_radius integer NOT NULL CHECK (roaming_radius > 0)
);
INSERT INTO animal_species (item_id, roaming_radius) VALUES
    ('duck', 2), ('rabbit', 3), ('cat', 4), ('dog', 5), ('fox', 6), ('deer', 7);

-- Each purchase has its own persistent identity. The ledger provides owner and species.
CREATE TABLE animal_instances (
    purchase_id bigint PRIMARY KEY REFERENCES wallet_transactions(id),
    custom_name varchar(40) CHECK (length(trim(custom_name)) > 0),
    animation_state varchar(10) NOT NULL DEFAULT 'IDLE'
        CHECK (animation_state IN ('IDLE', 'WALKING', 'SITTING', 'SLEEPING'))
);
