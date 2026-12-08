-- +goose Up
ALTER TABLE rehearsal.sentinel RENAME COLUMN value TO retained_value;
UPDATE pudelkowo.schema_compatibility SET generation = 2;

-- +goose Down
ALTER TABLE rehearsal.sentinel RENAME COLUMN retained_value TO value;
UPDATE pudelkowo.schema_compatibility SET generation = 1;
