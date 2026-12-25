ALTER TABLE gardens ADD COLUMN visibility varchar(12) NOT NULL DEFAULT 'PERSONAL'
    CHECK (visibility IN ('PERSONAL', 'PUBLIC', 'PRIVATE'));
ALTER TABLE gardens ADD COLUMN name varchar(80);
ALTER TABLE gardens ADD COLUMN description varchar(300) NOT NULL DEFAULT '';
ALTER TABLE gardens ADD COLUMN personal_slot varchar(40);
UPDATE gardens SET personal_slot = map_key WHERE visibility = 'PERSONAL';
ALTER TABLE gardens ADD CONSTRAINT gardens_owner_personal_slot_key UNIQUE (owner_id, personal_slot);
ALTER TABLE gardens DROP CONSTRAINT IF EXISTS gardens_owner_map_key;
ALTER TABLE gardens ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE gardens ADD CONSTRAINT garden_visibility_details CHECK (
    (visibility = 'PERSONAL' AND owner_id IS NOT NULL AND personal_slot IS NOT NULL)
    OR (visibility <> 'PERSONAL' AND personal_slot IS NULL AND name IS NOT NULL)
);

CREATE TABLE garden_members (
    garden_id bigint NOT NULL REFERENCES gardens (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role varchar(12) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    joined_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (garden_id, user_id)
);
CREATE INDEX garden_members_user_index ON garden_members (user_id);

CREATE TABLE garden_invitations (
    code uuid PRIMARY KEY,
    garden_id bigint NOT NULL REFERENCES gardens (id) ON DELETE CASCADE,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    redeemed_at timestamp with time zone
);
CREATE INDEX garden_invitations_garden_index ON garden_invitations (garden_id);

INSERT INTO gardens (map_key, visibility, name, description)
VALUES ('youcode-v1', 'PUBLIC', 'YouCode Community Garden',
        'Grow the Youssoufia campus together, one contribution at a time.');
