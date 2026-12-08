-- name: ReadSentinel :one
SELECT COALESCE(annotation, '')::text AS annotation
FROM rehearsal.sentinel WHERE id = $1;
