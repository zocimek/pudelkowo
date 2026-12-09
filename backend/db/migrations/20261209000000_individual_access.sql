-- +goose Up
CREATE TABLE pudelkowo.accounts (
    id uuid PRIMARY KEY,
    kind text NOT NULL DEFAULT 'individual' CHECK (kind = 'individual'),
    normalized_email text NOT NULL UNIQUE CHECK (
        char_length(normalized_email) BETWEEN 1 AND 254
        AND normalized_email = lower(normalized_email)
        AND normalized_email !~ '[[:space:][:cntrl:]]'
    ),
    verified_at timestamptz
);

CREATE TABLE pudelkowo.password_credentials (
    account_id uuid PRIMARY KEY REFERENCES pudelkowo.accounts (id),
    password_digest text NOT NULL CHECK (password_digest <> '')
);

CREATE TABLE pudelkowo.profiles (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL UNIQUE REFERENCES pudelkowo.accounts (id),
    UNIQUE (account_id, id)
);

CREATE TABLE pudelkowo.email_challenges (
    token_digest bytea PRIMARY KEY CHECK (octet_length(token_digest) = 32),
    purpose text NOT NULL CHECK (purpose IN ('enrollment', 'password_reset')),
    account_id uuid NOT NULL REFERENCES pudelkowo.accounts (id),
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
    consumed_at timestamptz CHECK (consumed_at >= issued_at)
);

CREATE INDEX email_challenges_outstanding
    ON pudelkowo.email_challenges (account_id, purpose) WHERE consumed_at IS NULL;

CREATE TABLE pudelkowo.sessions (
    id uuid PRIMARY KEY,
    cookie_digest bytea NOT NULL UNIQUE CHECK (octet_length(cookie_digest) = 32),
    account_id uuid NOT NULL REFERENCES pudelkowo.accounts (id),
    profile_id uuid NOT NULL,
    FOREIGN KEY (account_id, profile_id) REFERENCES pudelkowo.profiles (account_id, id),
    context_version bigint NOT NULL DEFAULT 1 CHECK (context_version > 0),
    trusted_device boolean NOT NULL DEFAULT false,
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
    last_activity_at timestamptz NOT NULL CHECK (last_activity_at >= issued_at AND last_activity_at < expires_at),
    last_signal_at timestamptz CHECK (last_signal_at >= issued_at AND last_signal_at <= last_activity_at),
    revoked_at timestamptz CHECK (revoked_at >= issued_at),
    management_proof_digest bytea UNIQUE CHECK (octet_length(management_proof_digest) = 32),
    management_scope text CHECK (management_scope = 'account-security'),
    management_context_version bigint CHECK (management_context_version = context_version),
    management_expires_at timestamptz CHECK (management_expires_at > issued_at),
    CHECK (
        (management_proof_digest IS NULL AND management_scope IS NULL
            AND management_context_version IS NULL AND management_expires_at IS NULL)
        OR
        (management_proof_digest IS NOT NULL AND management_scope IS NOT NULL
            AND management_context_version IS NOT NULL AND management_expires_at IS NOT NULL
            AND revoked_at IS NULL)
    )
);

CREATE INDEX sessions_unrevoked ON pudelkowo.sessions (account_id) WHERE revoked_at IS NULL;

-- Enrollment and resend share a purpose. Reset mail has an independent limit.
-- The digest key represents a normalized address, client, account or session.
CREATE TABLE pudelkowo.access_attempts (
    purpose text NOT NULL CHECK (purpose IN ('enrollment', 'password_reset', 'login', 'password_confirmation')),
    dimension text NOT NULL CHECK (
        (purpose IN ('enrollment', 'password_reset') AND dimension IN ('address', 'client'))
        OR (purpose = 'login' AND dimension IN ('account', 'client'))
        OR (purpose = 'password_confirmation' AND dimension IN ('account', 'session'))
    ),
    key_digest bytea NOT NULL CHECK (octet_length(key_digest) = 32),
    window_started_at timestamptz NOT NULL,
    attempt_count integer NOT NULL CHECK (attempt_count > 0),
    blocked_until timestamptz CHECK (blocked_until > window_started_at),
    PRIMARY KEY (purpose, dimension, key_digest)
);

GRANT SELECT, INSERT ON pudelkowo.accounts, pudelkowo.password_credentials,
    pudelkowo.profiles, pudelkowo.email_challenges, pudelkowo.sessions TO pudelkowo_runtime;
GRANT UPDATE (verified_at) ON pudelkowo.accounts TO pudelkowo_runtime;
GRANT UPDATE (password_digest) ON pudelkowo.password_credentials TO pudelkowo_runtime;
GRANT UPDATE (consumed_at) ON pudelkowo.email_challenges TO pudelkowo_runtime;
GRANT UPDATE (context_version, last_activity_at, last_signal_at, revoked_at,
    management_proof_digest, management_scope, management_context_version, management_expires_at)
    ON pudelkowo.sessions TO pudelkowo_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON pudelkowo.access_attempts TO pudelkowo_runtime;

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    RAISE EXCEPTION 'individual access migration is irreversible; roll back the application while retaining generation 1'
        USING ERRCODE = 'P0001';
END
$$;
-- +goose StatementEnd
