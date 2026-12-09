-- name: ReadGeneration :one
SELECT generation
FROM pudelkowo.schema_compatibility
WHERE singleton = true;
