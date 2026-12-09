-- name: ReadSentinel :one
SELECT value FROM rehearsal.sentinel WHERE id = $1;
