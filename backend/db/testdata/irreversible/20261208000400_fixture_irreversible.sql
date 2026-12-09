-- +goose Up
ALTER TABLE rehearsal.sentinel RENAME COLUMN retained_value TO archived_value;
UPDATE pudelkowo.schema_compatibility SET generation = 3;

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    RAISE EXCEPTION 'irreversible rehearsal migration';
END
$$;
-- +goose StatementEnd
