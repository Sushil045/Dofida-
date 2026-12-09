# Dofida Better Auth migration

Better Auth is the selected replacement for the portal’s Supabase authentication provider. The first milestone uses a disposable in-memory database and synthetic credentials. Run `npm run test:better-auth` to check schema creation, valid and invalid email/password sign-in, cookie-backed sessions and sign-out revocation.

## Connect staging

1. Set up a restricted PostgreSQL role and isolated Better Auth schema. Generate and review the schema against the pinned dependency and enabled plugins. Configure the studio origin, an independent secret and the approved transactional email provider.
2. Map provider user IDs to existing studio user IDs through verified account provisioning. Keep studio memberships, roles, project access and tracking-ID ownership in the studio database. Confirm account migration and recovery with representative existing accounts before accepting a new provider session for an existing studio identity.
3. Adapt the existing session bridge for email and tracking-ID sign-in, session status, recovery and logout. Reapply the existing tracking lookup, rate limits and generic error handling. Validate sessions server-side before resolving a studio actor.
4. Verify staff TOTP and fresh-auth requirements before enabling privileged actions. Verify disabled users, cross-project isolation, recovery-only scope, session revocation and payment-gated downloads with authorized staging accounts.
5. Exercise the portal from sign-in through release in staging. Record rollback ownership and session behavior before switching the production provider.

The smoke check exercises Better Auth in isolation. The portal still uses its existing provider integration until the bridge and staging checks are completed.

The staging identity resolver is in `apps/api/src/platform/better-auth-stage.ts`. It validates a fresh Better Auth session, requires verified email and resolves an explicitly provisioned customer identity. Migration 036 defines the link and lookup. The smoke check uses a real Better Auth session and a fixture for the studio lookup. Migration 036 was applied to local PostgreSQL. Run `node --env-file=.env scripts/check-better-auth-link.mjs` to verify the restricted API role with a rolled-back synthetic account.
