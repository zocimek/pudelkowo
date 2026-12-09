-- +goose Up
ALTER TABLE rehearsal.sentinel ADD COLUMN annotation text;

-- +goose Down
ALTER TABLE rehearsal.sentinel DROP COLUMN annotation;
