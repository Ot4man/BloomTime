ALTER TABLE users
    ADD COLUMN username varchar(32),
    ADD COLUMN biography varchar(280) NOT NULL DEFAULT '',
    ADD COLUMN avatar varchar(20) NOT NULL DEFAULT 'rabbit',
    ADD COLUMN account_role varchar(10) NOT NULL DEFAULT 'USER' CHECK (account_role IN ('USER','ADMIN')),
    ADD COLUMN account_status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE','BLOCKED','REMOVED')),
    ADD COLUMN token_version integer NOT NULL DEFAULT 0 CHECK (token_version >= 0),
    ADD CONSTRAINT users_avatar_check CHECK (avatar IN ('rabbit','cat','bear','bird','daisy','mushroom','fox','deer','hedgehog','owl','squirrel','frog'));

UPDATE users SET username = 'bloom_' || id;
ALTER TABLE users ALTER COLUMN username SET NOT NULL,
    ADD CONSTRAINT users_username_unique UNIQUE (username),
    ADD CONSTRAINT users_username_format CHECK (username ~ '^[a-z0-9_]{3,32}$');

-- Legacy gardens have no recorded creation time.
ALTER TABLE gardens ADD COLUMN created_at timestamp with time zone,
    ADD COLUMN garden_status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK (garden_status IN ('ACTIVE','ARCHIVED','REMOVED')),
    ADD CONSTRAINT protect_community_garden CHECK (owner_id IS NOT NULL OR garden_status = 'ACTIVE');
ALTER TABLE gardens ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX gardens_status_id ON gardens (garden_status, id);
CREATE INDEX users_status_id ON users (account_status, id);
CREATE INDEX focus_sessions_user_status ON focus_sessions (user_id, status);
