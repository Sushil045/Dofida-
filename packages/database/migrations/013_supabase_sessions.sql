ALTER TABLE studio.users ADD COLUMN supabase_subject uuid UNIQUE;

ALTER TABLE studio.sessions
  ADD COLUMN provider_session_id uuid,
  ADD COLUMN provider_envelope text,
  ADD COLUMN provider_expires_at timestamptz,
  ADD COLUMN session_purpose text,
  ADD COLUMN provider_mfa_at timestamptz,
  ADD COLUMN pending_totp_id uuid,
  ADD CONSTRAINT supabase_session_shape CHECK (
    (num_nonnulls(provider_session_id, provider_envelope, provider_expires_at, session_purpose, provider_mfa_at, pending_totp_id) = 0)
    OR (num_nonnulls(provider_session_id, provider_envelope, provider_expires_at, session_purpose) = 4
        AND session_purpose IN ('business', 'recovery')
        AND project_id IS NULL AND grant_id IS NULL
        AND mfa = (provider_mfa_at IS NOT NULL))
  );

CREATE UNIQUE INDEX supabase_session_provider_unique ON studio.sessions(provider_session_id)
  WHERE provider_session_id IS NOT NULL;

CREATE TABLE studio.auth_callbacks (
  state_digest text PRIMARY KEY,
  verifier_envelope text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('business', 'recovery')),
  expires_at timestamptz NOT NULL
);
GRANT SELECT, INSERT, DELETE ON studio.auth_callbacks TO studio_api;

-- Once an account uses TOTP, losing or removing the factor cannot reopen initial enrollment.
CREATE TABLE studio.auth_totp_history (
  subject uuid PRIMARY KEY REFERENCES studio.users(supabase_subject)
);
GRANT SELECT, INSERT ON studio.auth_totp_history TO studio_api;