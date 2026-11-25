# Security architecture

Proposed controls, 2026-10-31. These controls must be implemented and tested; their presence in this document is not a security certification.

## Trust boundaries

Only the API and scoped workers may connect to private PostgreSQL/Redis/storage. All browser input, uploaded files, provider callbacks, queue payloads and staff-authored rich content are untrusted. Authorization is checked on each operation, including file previews, exports, archive creation, staff tools and background jobs.

Protect four data classes separately: published marketing content; private customer identity/billing; confidential briefs/artwork/comments; and operational secrets. Public portfolio copies never share private object paths or inherit private metadata.

## Identity and sessions

Proposed: an OIDC identity provider handles credentials and verification; the backend exchanges validated authorization-code callbacks with PKCE, state and nonce checks and creates its own opaque session. Validate issuer, audience, signature, expiry and provider key rotation. Never authorize by an unverified email claim. Staff are invite-only with mandatory MFA; owner/finance actions require recent authentication.

Store session token digests, not raw tokens. Cookies are Secure, HttpOnly, SameSite=Lax and host-only, using __Host- naming where applicable. Rotate sessions at login and privilege changes; revoke at logout, account disablement and staff removal. Proposed session limits: customers 7-day idle/30-day absolute, staff 30-minute idle/12-hour absolute; privileged-action reauthentication within 10 minutes. These are adjustable security defaults, not user-approved business policy.

Keep identity-provider refresh tokens server-side and encrypted only if the chosen integration requires them. Never put access/refresh tokens in browser localStorage. Provider failure cannot fall back to an unsigned or development identity. Recovery must preserve staff MFA and role approval, with audited recovery procedures.

Cookie-authenticated state changes require a CSRF token plus Origin validation. SameSite and CORS alone are not sufficient. Use an exact origin allowlist, trusted proxy settings and same-origin deployment where practical. No state-changing GET routes.

## Permission matrix

| Capability | Anonymous | Code-only tracking | Verified customer / collaborator | Assigned creative | Manager | Owner / explicit finance permission |
| --- | --- | --- | --- | --- | --- | --- |
| Published services, prices, portfolio, contacts | Read | Read | Read | Read | Manage content if granted | Manage |
| Minimal project status | No | Grant's project only | Own projects | Assigned projects | All studio projects | All |
| Briefs and client-published previews | No | No | Own project, subject to membership | Assigned project | All studio projects | All |
| Comments and approvals | No | No | Explicit comment/approve permission | Internal feedback; no customer impersonation | Manage workflow; no forged customer approval | Explicit audited override, separately labeled |
| Internal drafts/notes and assignments | No | No | No | Assigned project | Manage | Manage |
| Delivery downloads | No | No | Released files with current gates | Assigned project if required | Manage | Manage |
| Payments/refunds/invoice details | No | No | Own order; purchases by buyer permission | No | Only if finance granted | Explicit finance permission |
| Staff roles, settings and access policies | No | No | No | No | No owner-role grants | Owner only |

Customer-company membership and project collaboration are distinct. A collaborator on project A does not automatically see company billing or project B. Listing endpoints apply the same ownership rules as detail endpoints. Deny by default; staff membership revocation is effective on the next request.

## Tracking code and private previews

The feature requirement is confirmed; exact access policy is D02. Proposed secure default:

1. Generate 32 cryptographically random bytes encoded as a copyable URL-safe code. Display/send through the order confirmation channel; store a keyed digest and key version, project ID, expiry and revocation state.
2. Exchange the code using POST, never a query string. Create a short-lived opaque tracking session restricted to one project. Redact code/proof/cookie bodies and headers before logging, tracing or error reporting. Tracking pages use no third-party session replay or analytics.
3. Code-only access reveals coarse stage, percentage if available, completed/total counts, last published update time and a safe stage summary. It reveals no customer name, filenames, uploaded brief, invoice, internal note, asset link or thumbnails.
4. Account ownership or a one-use email challenge to the stored verified recipient unlocks published previews and agreed customer actions. An email supplied by the requester cannot select a new recipient. The tracking session receives explicit project/action scopes; it never becomes a staff/account session.
5. Proposed email proof: six-digit random OTP, five-minute expiry, five atomic attempts, one use, 60-second resend interval and account/IP send limits. Store a keyed proof digest; use constant-time comparison. Resending invalidates prior challenges without resetting abuse counters.
6. Minimal sessions expire after 15 minutes; verified project sessions after 30 minutes. Rotation/revocation of the grant invalidates its sessions immediately in database checks. Access codes expire after a proposed 90 days, renewable by an authorized owner/manager. One active grant per project is the initial default.

The token is a bearer capability: anyone holding it can see the limited status projection. If code-only previews are selected later, explicitly document that exposure and consent; do not silently weaken this default.

Avoid losing the raw code between commit and delivery: the confirmation uses a short-lived encrypted delivery envelope addressed only to the mail worker, with expiry and access audit; it is not a plaintext outbox payload. Delete the envelope after successful delivery/expiry. A later reissue rotates the grant instead of recovering a stored raw code. Queues carry the envelope ID only.

## Database protection

- TLS connections with certificate verification; private networking and allowlisted application hosts. Encrypt managed disks/backups; secrets live in a deployment secret manager.
- Separate migration-owner, API runtime, worker and backup roles. Runtime roles are neither superusers, table owners nor BYPASSRLS and cannot CREATE/ALTER/DROP schemas, grant roles or mutate audit history.
- Parameterized queries; validated filter/sort allowlists; explicit column selection and output projections. Never compose SQL identifiers from unrestricted input.
- Apply row-level policies to private project/customer tables as defense in depth. Enable and FORCE RLS as appropriate, with tests using actual runtime roles; owners/superusers may otherwise bypass policies. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
- Establish trusted actor/project context with transaction-local settings, derived only from the authenticated backend. Reset through transaction end; never share request state across pooled connections. API object checks remain mandatory: a compromised database credential can set custom context values and RLS is not a substitute for preventing injection.
- Define separate public projection access and scoped worker policies. No unrestricted global worker bypass. Billing write permission belongs only to the trusted billing path; audit insertion uses a limited writer.
- Database tests must prove customer A cannot read/write B, missing context denies access, staff scope is enforced and connection reuse cannot leak context.

## File and media pipeline

Authorize an upload against project membership, purpose, quota, type and expected size. Write randomized unique keys to quarantine, then verify actual object size/checksum, detect type and scan before promotion. Extension/MIME claims alone are not trusted. Block executable and unsafe active-content previews. Render approved images/video to safe derivatives; sanitize any allowed rich text separately. Sandbox scanners/transcoders without outbound network, host mounts or application secrets. [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

Proposed limits: images 25 MiB, PDFs 50 MiB, approved source archives 500 MiB and videos 2 GiB; project quota 10 GiB pending package policy. Limit decoded pixels, archive entry count, expanded size and processing duration. Reject path traversal, symlinks and nested archive bombs. Large videos use resumable multipart uploads with abandoned-upload cleanup.

Use private clean storage and a separate approved public publication pipeline. New downloads require current authorization and a short-lived URL (proposed 60 seconds); uploads use a 15-minute authorization. Signed URLs can be reused before expiry, so do not describe them as single-use. They must not appear in logs/referrers, and already issued links cannot promise instant revocation. [S3 presigned URL behavior](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html).

Bind completion/scanning to the exact storage version/checksum, never merely a mutable key. A still-valid upload URL must not let an attacker replace already scanned content. Prefer bucket versioning and promote the verified version to a new immutable clean key; finalize upload sessions once and prohibit key reuse.

## API and abuse controls

Validate DTOs, reject unknown privilege fields, cap arrays and pagination (default 20/max 100), and cap JSON request bodies at 256 KiB except a separately bounded raw webhook body (1 MiB). Media bytes bypass the API through authorized storage uploads. Reject unsupported content types with 415 and oversized input with 413.

Initial distributed rate limits: public reads 120/minute/IP; authenticated reads 120/minute/session; writes 30/minute/session; tracking exchange 10/minute/IP plus keyed invalid-code counters; email challenge 3/hour/recipient and 10/hour/IP; contact enquiry 5/hour/IP. Tune with actual traffic and accommodate shared networks. Expensive endpoints also use concurrency/size quotas. Return 429 with Retry-After, not stack traces. NestJS rate limiting needs an appropriate shared store for multiple API replicas. [NestJS throttling](https://docs.nestjs.com/security/rate-limiting).

Serve a restrictive CSP, frame-ancestors, MIME sniffing protection and referrer policy. HSTS follows a verified HTTPS deployment. Sanitize rendered content, enforce outbound host allowlists and prevent SSRF from any future URL import. Public Behance import is a controlled staff process, not an arbitrary URL fetch endpoint.

## Payments and audit

Use hosted/provider checkout; never accept or store card numbers, CVV or banking credentials. Verify webhooks against the exact raw request bytes and the correct secret/account. Match provider references, amount and currency; deduplicate event IDs, tolerate retries/out-of-order delivery and reconcile provider state after ambiguity. Redirect parameters are not payment evidence. [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/).

Audit role changes, access grants/revocations, quote acceptance, price/scope changes, project transitions, approvals, release publication, refunds and privileged exports. Record actor/request/resource IDs and safe summaries, not raw secrets, customer files or session material. Runtime audit writes are append-only; restricted archival storage protects retained audit exports. Alert on repeated access denials, suspicious exports, webhook failures and owner-role changes.

## Required abuse tests before launch

Cross-customer ID substitution; leaked/revoked tracking token; OTP brute force/replay/races; reused connection context; stale approval; malicious or overwritten upload; cross-project archive inclusion; duplicate webhook/refund; privilege mass assignment; CSRF; unbounded list/body requests; expired staff sessions and logging-secret exposure. Every deny case must preserve data and avoid leaking private response fields.

Session lifecycle and cookie controls are grounded in [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html); final implementation requires provider-specific verification rather than a homegrown authentication shortcut.
