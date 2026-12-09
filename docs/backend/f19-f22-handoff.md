# F19–F22 local backend handoff

Verified 2026-11-21. Backend typecheck passed. Foundation, integration, review, Supabase session and tenant authorization suites passed 60/60 against disposable PostgreSQL. No external AI call, recurring charge, Redis deployment or hosted migration occurred.

## F19 Worker recovery and activity

PostgreSQL remains the authority. Media, mail and payment jobs have separate bounded worker lanes. Expired leases can be recovered without taking jobs from another lane, and repeatedly abandoned jobs stop after the retry budget. The project activity endpoint provides authorized, cursor-paginated history for REST resynchronization. Lease expiry, lane isolation and cross-project denial passed. The three formal F19 checks remain open for Redis/BullMQ rebuild, socket tickets and revocation under load, and provider-level effect reconciliation after a crash.

## F20 Staff administration

F20-01 and F20-02 passed locally. Project assignment and revocation require recent MFA, an authorized manager or owner, a scope check and a recorded reason. The actor cannot grant their own project role. Tests covered designer and support denial, cross-tenant denial, the existing organization support grant controls, audit evidence and immediate loss of project access on revocation.

Migration 038 and the staff API add independent review for all new Razorpay refund requests. The request reserves the amount and records a reason. A different authorized owner or finance user can read the request and approve or decline it with a recorded reason. Decline releases the reserve. Approval claims one provider request, and ambiguous responses use the existing reconciliation path. The current policy requires review at every amount. Legacy refund rows and provider webhook reconciliation remain supported. The verification uses a simulated Razorpay response and a disposable database.

## F21 Manual recurring plans

F21-02 and F21-03 passed for the manual path. Immutable plan versions explicitly use UTC month-end cancellation and a separately accepted order for each cycle. Duplicate links reuse one cycle and a paid-capacity projection uses matching net captured allocations. An unpaid failed attempt produces zero capacity and does not affect unrelated purchases. Cancellation retains already accepted obligations and paid capacity, and blocks future cycles. No mandate is supported yet. F21-01 remains open for provider recurring mandate and real renewal event verification. Capacity consumption, automated renewal, suspension, rollover and proration remain open.

## F22 Brief assistant

F22-01 and F22-02 passed for the local draft endpoint. It is off by default, checks project edit permission and consent, omits reference text, redacts common contact and credential patterns, and returns editable suggestions without changing the stored brief or enqueuing actions. Missing client inputs become questions. Tenant request-budget exhaustion was tested. No external models or tools are connected. F22-03 remains open for evaluating a real model against grounding, privacy, claims and spend limits.
