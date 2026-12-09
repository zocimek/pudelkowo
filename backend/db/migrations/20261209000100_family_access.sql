-- +goose Up
-- Fixture authorization is provisioned by the operator after enrollment creates a
-- pending account. The application role can inspect grants but cannot mint them.
CREATE TABLE pudelkowo.synthetic_family_authorizations (
    account_id uuid PRIMARY KEY REFERENCES pudelkowo.accounts (id),
    revoked_at timestamptz
);

ALTER TABLE pudelkowo.accounts
    DROP CONSTRAINT accounts_kind_check,
    ADD CONSTRAINT accounts_kind_check CHECK (
        kind = 'individual' OR
        (kind = 'family' AND verified_at IS NOT NULL AND right(normalized_email, 5) = '.test')
    ),
    ADD CONSTRAINT accounts_id_kind_key UNIQUE (id, kind),
    ADD COLUMN family_authorization_id uuid GENERATED ALWAYS AS
        (CASE WHEN kind = 'family' THEN id END) STORED
        REFERENCES pudelkowo.synthetic_family_authorizations (account_id);

-- +goose StatementBegin
CREATE FUNCTION pudelkowo.guard_account_kind() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.kind IS DISTINCT FROM OLD.kind
        AND (OLD.verified_at IS NOT NULL OR NEW.verified_at IS NULL) THEN
        RAISE EXCEPTION 'account kind can only change at first activation' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END
$$;
-- +goose StatementEnd

CREATE TRIGGER guard_account_kind BEFORE UPDATE OF kind ON pudelkowo.accounts
    FOR EACH ROW EXECUTE FUNCTION pudelkowo.guard_account_kind();

ALTER TABLE pudelkowo.profiles
    DROP CONSTRAINT profiles_account_id_key,
    ADD COLUMN account_kind text NOT NULL DEFAULT 'individual',
    ADD COLUMN alias text,
    ADD COLUMN creation_key uuid,
    ADD CONSTRAINT profiles_account_kind_fk FOREIGN KEY (account_id, account_kind)
        REFERENCES pudelkowo.accounts (id, kind),
    ADD CONSTRAINT profiles_kind_fields CHECK (
        (account_kind = 'individual' AND alias IS NULL AND creation_key IS NULL)
        OR
        (account_kind = 'family' AND creation_key IS NOT NULL AND alias IS NOT NULL
            AND char_length(alias) BETWEEN 1 AND 40 AND alias = btrim(alias, ' ')
            AND alias !~ '[[:cntrl:]]')
    ),
    ADD CONSTRAINT profiles_account_creation_key UNIQUE (account_id, creation_key);

CREATE UNIQUE INDEX profiles_one_individual
    ON pudelkowo.profiles (account_id) WHERE account_kind = 'individual';

ALTER TABLE pudelkowo.sessions
    ALTER COLUMN profile_id DROP NOT NULL,
    ADD COLUMN account_kind text NOT NULL DEFAULT 'individual',
    ADD CONSTRAINT sessions_account_kind_fk FOREIGN KEY (account_id, account_kind)
        REFERENCES pudelkowo.accounts (id, kind),
    ADD CONSTRAINT sessions_individual_profile_required CHECK (
        account_kind = 'family' OR profile_id IS NOT NULL
    ),
    DROP CONSTRAINT sessions_management_scope_check,
    ADD CONSTRAINT sessions_management_scope_check CHECK (
        management_scope IS NULL
        OR (management_scope = 'account-security' AND account_kind = 'individual')
        OR (management_scope = 'profile-picker' AND account_kind = 'family' AND profile_id IS NULL)
    );

GRANT SELECT ON pudelkowo.synthetic_family_authorizations TO pudelkowo_runtime;
GRANT UPDATE (kind) ON pudelkowo.accounts TO pudelkowo_runtime;
GRANT UPDATE (profile_id) ON pudelkowo.sessions TO pudelkowo_runtime;

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    RAISE EXCEPTION 'family access migration is irreversible; disable family access and retain generation 1'
        USING ERRCODE = 'P0001';
END
$$;
-- +goose StatementEnd
