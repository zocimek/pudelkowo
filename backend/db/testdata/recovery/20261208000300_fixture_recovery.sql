-- +goose Up
ALTER TABLE rehearsal.sentinel ADD COLUMN annotation text;
UPDATE pudelkowo.schema_compatibility SET generation = 2;
-- +goose StatementBegin
DO $$
BEGIN
    IF (current_setting('idle_in_transaction_session_timeout'),
        current_setting('client_connection_check_interval'),
        current_setting('tcp_keepalives_idle'),
        current_setting('tcp_keepalives_interval'),
        current_setting('tcp_keepalives_count')) <> ('10s', '1s', '5', '2', '3') THEN
        RAISE EXCEPTION 'migration session did not apply the expected settings';
    END IF;
    PERFORM pg_advisory_xact_lock(41475);
END
$$;
-- +goose StatementEnd

-- +goose Down
ALTER TABLE rehearsal.sentinel DROP COLUMN annotation;
UPDATE pudelkowo.schema_compatibility SET generation = 1;
