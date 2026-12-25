ALTER TABLE focus_sessions ADD COLUMN task_name varchar(120);
ALTER TABLE focus_sessions DROP CONSTRAINT IF EXISTS focus_sessions_status_check;
ALTER TABLE focus_sessions ADD CONSTRAINT focus_sessions_status_check
    CHECK (status IN ('RUNNING', 'PAUSED', 'COMPLETED', 'CANCELLED'));

-- Keep the newest active session per account. Retain older ones in history.
WITH ranked_sessions AS (
    SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS position
    FROM focus_sessions
    WHERE status IN ('RUNNING', 'PAUSED')
)
UPDATE focus_sessions
SET status = 'CANCELLED',
    started_at = NULL
FROM ranked_sessions
WHERE focus_sessions.id = ranked_sessions.id AND ranked_sessions.position > 1;

CREATE UNIQUE INDEX focus_sessions_one_active_per_user
    ON focus_sessions (user_id)
    WHERE status IN ('RUNNING', 'PAUSED');
