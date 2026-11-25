# F08 tenant authorization

The current NestJS repositories use `studio` as the runtime schema. The existing client ID is the organization ID. Migrations 014 and 015 add active memberships, staff assignments, brands and restricted organization operations without rewriting historical orders, financial rows or audit events. The Prisma `dofida` foundation remains separate until an approved domain cutover.

## Access rules

- An active client owner (`buyer`) can purchase, administer the organization, and select organization-wide project visibility. The default is assigned visibility. A purchaser retains read access while an active non-billing member. Purchase, edit and approval still require the applicable current permissions.
- Collaborators use explicit project assignments. Project editor and approver assignments must fit the active organization role. Billing members can read commercial records and use the existing payment-initiation authorization without project access.
- Designers use active project assignments. Managers and staff owners use active organization assignments for ordinary project work. Finance uses active organization assignments for billing. Staff access requires a valid, MFA-verified session.
- Support can inspect only organization metadata through a short-lived explicit grant. The owner grant and each successful inspection require recent MFA and an audit purpose. Support receives no project or payment access.
- Clients may create another organization from their verified session and become its initial buyer. Invitations are addressed to the confirmed account, single use, expiring and restricted to client roles. Client invite tokens are separate from staff invite tokens. A revoked client membership requires reviewed reinstatement before an invitation can restore access.
- Project brands use a composite organization/brand foreign key. Brand assignment checks the authenticated owner's project and the brand's organization.

## Runtime boundary

The API connects as the restricted `studio_api` login and the worker as `studio_worker`. Startup rejects a role that owns application tables, has bypass privileges, or can become the policy function owner. The migrations enable and force RLS on the organization, project, commercial and file-grant tables. Existing legacy authorization functions are owned by the non-login `studio_policy` role, which now uses explicit lookup policies without `BYPASSRLS`.

Transactions set actor, stored session ID, MFA assurance, project scope, capability and organization settings with transaction-local lifetime. Queries derive single-resource scope from RLS-visible records. Multi-organization lists are filtered by active membership or assignment on each row. The SQL actor lookup checks the stored session, purpose, idle and absolute expiry, current account status and staff assurance. Capability routes resolve only hashed upload, tracking or download proof through purpose-built lookup functions. Parameterized SQL and server-side route checks remain part of this boundary.

Cross-tenant organization inspection and staff assignment require an existing staff owner with recent MFA and a nonempty audit purpose. These routes never establish blanket project access. For a new environment, first create a confirmed Supabase customer identity through F07 and verify TOTP. An authorized migration operator can then call `studio.bootstrap_initial_owner(verified_subject_uuid)` under reviewed change control. This one-time operation promotes only the linked, enabled account with recorded TOTP verification, revokes its previous sessions and appends an audit event. Runtime and Data API roles cannot execute it. Existing owners should use the audited access routes to create staff organization assignments before operational cutover.

## Managed rollout

1. Rehearse both migrations on an isolated restore with a designated migration operator. The existing migration history creates a legacy policy role, and migration 014 removes its cluster-wide bypass attribute. Identify every database using `studio_policy` in that cluster before rollout and coordinate their upgrades. Confirm the managed migration role can perform the role change.
2. Keep `studio` and `dofida` out of exposed Data API schemas. Disable the Data API on a dedicated Dofida project that does not use REST or GraphQL data access, and verify the dashboard and actual Data API responses in the designated environment. Migrations revoke current schema, table, sequence and routine privileges from Public and provider-facing roles. Review default grants when adding future objects. Supabase Auth remains the login provider.
3. Review and apply organization assignments for existing staff and project assignments for collaborators before cutover. Existing organizations default to assigned visibility. Owners can explicitly select broader visibility within their own organization. Apply no default bulk expansion of staff access.
4. Run the tenant suite and the existing domain suite against a disposable restore. Managed provider configuration and migrations require separate authorization.

Run `npm.cmd run build`, then `node --test dist/tests/tenant-authorization.test.js` from the application root. The suite starts local PostgreSQL and connects as `studio_api`; the administrator connection exists only for fixtures and catalog assertions. The WebSocket room and export boundaries must be checked when their entry points exist in F19 and F24.

[PostgreSQL row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) · [Supabase Data API controls](https://supabase.com/docs/guides/api/securing-your-api)

