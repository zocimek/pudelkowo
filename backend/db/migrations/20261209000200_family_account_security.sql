-- +goose Up
ALTER TABLE pudelkowo.sessions
    DROP CONSTRAINT sessions_management_scope_check,
    ADD CONSTRAINT sessions_management_scope_check CHECK (
        management_scope IS NULL
        OR (management_scope = 'account-security' AND account_kind = 'individual')
        OR (management_scope IN ('account-security', 'profile-picker')
            AND account_kind = 'family' AND profile_id IS NULL)
    );

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    RAISE EXCEPTION 'family account security migration is irreversible; disable family access and retain generation 1'
        USING ERRCODE = 'P0001';
END
$$;
-- +goose StatementEnd
