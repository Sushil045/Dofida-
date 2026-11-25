# Backend architecture

Date: 2026-10-31 · Status: architecture prepared; backend implementation partially complete.

For current code, verified tests, known gaps and the next implementation steps, read [handoff.md](handoff.md), root progress.md and plan.md. The latest full build/test run passed 16 tests. Production integrations/readiness are unverified. PostgreSQL durable jobs/rate counters are the initial implementation instead of Redis/BullMQ; see [execution.md](execution.md).

This architecture covers the creative-services business: standard packages and custom quotes, project tracking, individual design previews, reviews, and delivery. It replaces the earlier physical-product-store assumptions. The animation samples are preserved and work on them is paused.

These files define the system; they are not a running backend, applied migrations, a penetration test, or measured production performance.

| Document | Contents |
| --- | --- |
| [architecture.md](architecture.md) | System boundaries, technology proposal, workflows, module structure and decisions |
| [database.md](database.md) | Entities, relationships, integrity constraints, indexes and migration sequence |
| [security.md](security.md) | Identity, permissions, tracking access, file protection, database controls and abuse cases |
| [api.md](api.md) | API conventions, endpoints, commands, errors and frontend contracts |
| [operations.md](operations.md) | Performance targets, deployment, jobs, observability, backups and recovery |
| [requirements.json](requirements.json) | Requirement-to-phase traceability and acceptance criteria |
| [implementation-plan.md](implementation-plan.md) | Planned files, contracts, task order and behavior checks |
| [verification.md](verification.md) | Architecture review evidence and explicit unperformed runtime checks |
| [../../plan.md](../../plan.md) | Living implementation sequence and open decisions |

## Architecture at a glance

```mermaid
flowchart TB
  Browser[Storefront / customer portal / staff console] --> Edge[HTTPS edge / WAF / request limits]
  Edge --> Web[Future server-rendered frontend]
  Web --> API[Versioned backend API]
  Edge --> API
  API --> Identity[Identity provider adapter]
  API --> DB[(Private PostgreSQL)]
  API --> Redis[(Private Redis: cache / rate limits / queue)]
  API --> Upload[Short-lived upload authorization]
  Upload --> Quarantine[Private quarantine storage]
  DB --> Outbox[Transactional outbox dispatcher]
  Outbox --> Redis
  Redis --> Worker[Background worker]
  Worker --> Quarantine
  Worker --> Private[Private clean assets / previews / deliveries]
  Worker --> DB
  Worker --> Email[Transactional email adapter]
  API --> Pay[Payment provider adapter]
  Pay --> Hooks[Signature-verified webhook inbox]
  Hooks --> DB
  API --> Public[Published portfolio storage / CDN]
```

Public portfolio files and private client files use separate publication paths and permissions. Neither PostgreSQL nor Redis is browser-accessible.

## Recommended approach

A **modular monolith**, deployed as an API process and an independent worker process, with one transactional database. Module boundaries allow later extraction if measured load warrants it.

| Approach considered | Benefit | Cost / decision |
| --- | --- | --- |
| Modular backend + relational database | Clear transactional workflows, one authorization model, straightforward local development | Recommended for this business; proposed by the assistant, not yet user-approved |
| Backend-as-a-service as the main platform | Faster identity/storage setup | Still needs trusted billing, project and media workflows; could supply individual managed services later |
| Independent microservices | Separate scaling/deployments | More operational and consistency work than the current scope justifies; defer |

Technology proposal: TypeScript, NestJS, PostgreSQL, Drizzle/SQL migrations, Redis/BullMQ, private S3-compatible storage, provider-based OIDC authentication, OpenAPI, and containerized deployments. Use supported stable runtime/library versions, pin exact versions and lockfiles at implementation, then verify compatibility and advisories. PostgreSQL 18 is the candidate stable database line reviewed for this design. No dependencies are installed by this document.

## Decisions that remain open

| ID | Proposed default | What must be settled before launch |
| --- | --- | --- |
| D01 | Guest purchase with verified email; optional customer account; invited staff | Identity provider and staff MFA capability |
| D02 | Tracking code gives limited status; verified email/account unlocks previews and review | Whether code-only access may expose more than the minimal status summary |
| D03 | Provider adapter; Razorpay is an India-oriented candidate | Merchant eligibility, selling markets, currencies, provider and payment schedule |
| D04 | One project per initial purchase item; change orders extend the same project; accepted quote revisions are immutable | Packages, milestones, weights, revisions, turnaround and cancellation rules |
| D05 | Private managed database/storage, region chosen together | Hosting budget, region, data retention, backup tier and operational ownership |
| D06 | Contact form + transactional email; poll active tracking every 30 seconds | Actual business contact data; optional WhatsApp/SMS integrations |
| D07 | No tax formula assumed; snapshots carry explicit tax lines and currency | Business-approved invoice/tax policy and any accounting integration |

Unknown business values remain configuration/launch blockers. They must never silently become prices, promises or policy on the public website.

Pricing timing confirmed on 2026-10-31: final rates are deferred until the frontend is complete. Build package configuration, validation and money-calculation support during backend development, with clearly synthetic development/sandbox fixtures. Missing final rates do not block nonfinancial backend/frontend work. Public services may offer an enquiry path; unpriced packages cannot be purchased and no missing rate may default to zero. Enter approved rates and verify checkout before live purchase activation.
