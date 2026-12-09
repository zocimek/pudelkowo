-- Apply this schema and any environment login grants in one transaction.
CREATE ROLE pudelkowo_owner NOLOGIN;
CREATE ROLE pudelkowo_runtime NOLOGIN;

DO $$
BEGIN
    EXECUTE format('REVOKE CREATE ON DATABASE %I FROM PUBLIC, pudelkowo_runtime', current_database());
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO pudelkowo_owner, pudelkowo_runtime', current_database());
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC, pudelkowo_runtime;
CREATE SCHEMA pudelkowo AUTHORIZATION pudelkowo_owner;
GRANT USAGE ON SCHEMA pudelkowo TO pudelkowo_runtime;
