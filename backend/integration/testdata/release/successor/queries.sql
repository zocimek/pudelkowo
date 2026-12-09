-- name: ReadSentinel :one
SELECT retained_value FROM rehearsal.sentinel WHERE id = $1;
