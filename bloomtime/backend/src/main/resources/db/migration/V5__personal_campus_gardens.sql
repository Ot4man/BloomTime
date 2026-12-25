ALTER TABLE gardens DROP CONSTRAINT gardens_owner_id_key;
ALTER TABLE gardens ADD CONSTRAINT gardens_owner_map_key UNIQUE (owner_id, map_key);
INSERT INTO gardens (owner_id, map_key) SELECT id, 'youcode-v1' FROM users;
