-- +goose Up
CREATE TABLE pudelkowo.profile_preferences (
    account_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    locale text NOT NULL CHECK (locale IN ('en', 'pl')),
    PRIMARY KEY (account_id, profile_id),
    FOREIGN KEY (account_id, profile_id) REFERENCES pudelkowo.profiles (account_id, id)
);

GRANT SELECT, INSERT ON pudelkowo.profile_preferences TO pudelkowo_runtime;
GRANT UPDATE (locale) ON pudelkowo.profile_preferences TO pudelkowo_runtime;

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    RAISE EXCEPTION 'profile preferences migration is irreversible; roll back the application while retaining generation 1'
        USING ERRCODE = 'P0001';
END
$$;
-- +goose StatementEnd
