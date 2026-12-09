-- Invoked by the checkout-owned operator, inside the verified QA container.
SET LOCAL ROLE pudelkowo_owner;
SET LOCAL lock_timeout = '4s';
SET LOCAL statement_timeout = '5s';

\if :grant
SELECT id AS account_id FROM pudelkowo.accounts
WHERE normalized_email = :'email' AND kind = 'individual' AND verified_at IS NULL
FOR UPDATE
\gset
INSERT INTO pudelkowo.synthetic_family_authorizations (account_id)
VALUES (:'account_id') ON CONFLICT (account_id) DO UPDATE SET revoked_at = NULL;
\else
SELECT id AS account_id FROM pudelkowo.accounts
WHERE normalized_email = :'email'
FOR UPDATE
\gset
UPDATE pudelkowo.synthetic_family_authorizations
SET revoked_at = COALESCE(revoked_at, statement_timestamp())
WHERE account_id = :'account_id'
RETURNING account_id AS revoked_account_id
\gset
UPDATE pudelkowo.sessions
SET revoked_at = GREATEST(last_activity_at, statement_timestamp()),
    management_proof_digest = NULL, management_scope = NULL,
    management_context_version = NULL, management_expires_at = NULL
WHERE account_id = :'revoked_account_id' AND account_kind = 'family' AND revoked_at IS NULL;
\endif
