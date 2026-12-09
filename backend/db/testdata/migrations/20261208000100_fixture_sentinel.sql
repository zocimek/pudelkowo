-- +goose Up
CREATE TABLE rehearsal.sentinel (
    id integer PRIMARY KEY,
    value text NOT NULL
);
GRANT SELECT ON rehearsal.sentinel TO pudelkowo_runtime;

-- +goose Down
DROP TABLE rehearsal.sentinel;
