-- +goose Up
CREATE TABLE pudelkowo.schema_compatibility (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    generation integer NOT NULL CHECK (generation > 0)
);

INSERT INTO pudelkowo.schema_compatibility (singleton, generation)
VALUES (true, 1);

GRANT SELECT ON pudelkowo.schema_compatibility, pudelkowo.goose_db_version
TO pudelkowo_runtime;

-- +goose Down
REVOKE SELECT ON pudelkowo.goose_db_version FROM pudelkowo_runtime;
DROP TABLE pudelkowo.schema_compatibility;
