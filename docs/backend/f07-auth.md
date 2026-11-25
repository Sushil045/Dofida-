# F07 Supabase Auth and server sessions

## Server configuration

| Runtime | Setting | Purpose |
| --- | --- | --- |
| NestJS API | `SUPABASE_URL` | Exact HTTPS project origin. Nest derives the issuer by appending `/auth/v1`. |
| NestJS API | `SUPABASE_PUBLISHABLE_KEY` | Project `sb_publishable_` key. Provider admin and service-role keys are unnecessary. |
| NestJS API | `ENVELOPE_KEY`, `TOKEN_SECRET` | Existing server-only encryption and HMAC configuration. |
| NestJS API and Next.js | `DOFIDA_SESSION_BRIDGE_SECRET` | The same independent random 32-byte hex secret in each server runtime. |
| NestJS API | `PUBLIC_ORIGIN` | Canonical browser-facing HTTPS origin. |
| Next.js | `DOFIDA_SITE_ORIGIN` | Same canonical HTTPS origin as the API's `PUBLIC_ORIGIN`. |
| Next.js | `DOFIDA_PRIVATE_API_URL` | Fixed NestJS HTTPS base URL ending in `/api/v1`. |

Run the reviewed `013_supabase_sessions.sql` migration through the existing runtime SQL migration pipeline with the separate migration role before enabling the feature. The Prisma foundation schema is separate from the reused `studio` runtime. Keep that schema and pipeline distinct until the planned alignment is approved.

Set up Supabase asymmetric JWT signing (ES256 or RS256), email confirmation, email/password Auth and TOTP enrollment/verification. Set the Site URL and allowed redirects for the canonical origin and `/api/session/callback` including its per-request `state` query. Use the standard PKCE-compatible confirmation and recovery links. Test actual delivery from the intended mail provider and test the allowed redirect with a real disposable project/account before enabling the feature for users.

Existing accounts must be mapped by independently verifying the project-issued Supabase UUID and the confirmed email, then explicitly linking that UUID to the existing `studio.users` record under reviewed migration/operations access. Provider metadata or an email collision never grants a local role. New verified identities start as customers. The existing staff invitation acceptance endpoint requires MFA, a matching verified address and a valid staff invitation. Customer MFA enrollment is available before acceptance. Review client/organization invitations under F08. Loss of a previously enrolled factor requires an authorized identity recovery process.

Keep internal Auth routes and the bridge secret on the private server channel. Configure ingress rate limits by client IP before proxying. The existing Nest IP bucket sees the proxy address, with additional account-keyed limits for sign-in and email actions. The web app exposes only enumerated session actions and a JSON business proxy that Nest limits to registered user/staff routes. File byte streams and WebSocket tickets have their own capability contracts.

## Boundaries

- The browser receives an opaque host-only session cookie and a separate CSRF cookie. Both are stored as HMAC digests, and the session cookie is HttpOnly. HTTPS uses Secure `__Host-` cookies.
- NestJS stores an AES-256-GCM envelope containing the provider access and refresh tokens. The database row lock serializes refresh and MFA token rotation. Next.js forwards the access token on the private business request. Nest verifies the signed JWT and independently checks current local and Supabase account/session state.
- Staff access requires AAL2 with a current verified TOTP factor. Existing recent-MFA checks use the signed TOTP event timestamp. The Live page supports repeating TOTP for recent-auth operations.
- Email callbacks require the matching browser state cookie and an unexpired, single-use server PKCE verifier. Recovery-only sessions cannot access business endpoints or enroll a replacement authenticator. Password reset revokes local sessions immediately and attempts provider global sign-out.
- Supabase mode disables legacy login and tracking OTP escalation. The existing narrow tracking-summary capability remains separate. Download tickets are checked against the current provider and local session before the existing media and release checks.
- Without configuration, Next.js shows the existing Live preview availability message. The old auth test paths run only when the API is in a nonproduction environment without Supabase configuration. A role selector cannot issue an API session.

## Local verification

Run `npm.cmd run build` at the application root, followed by `node --test dist/tests/supabase-session.test.js`. The regression starts a disposable PostgreSQL cluster and a loopback GoTrue contract fixture that issues signed ES256 JWTs. The fixture is test code.

For the Next.js integration test, first build `apps/web` with `npm.cmd run build:next`, then set `DOFIDA_TEST_NEXT=1` for the root test command. The test runner starts the Next build with an explicit loopback-only HTTP override. Leave that override unset in deployed environments. Hosted signing-key configuration, Auth mail, and end-to-end authenticator verification against the hosted project require separate evidence.

[Supabase JWT verification](https://supabase.com/docs/guides/auth/jwts) · [Sessions](https://supabase.com/docs/guides/auth/sessions) · [TOTP MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp) · [Official Auth REST contract](https://github.com/supabase/auth/blob/master/openapi.yaml)

