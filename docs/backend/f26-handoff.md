# F26 Security, privacy, and compliance

Local execution on 2026-11-21. The three launch acceptance gates remain open.

## Verified controls

- The public API proxy requires HTTPS for remote upstreams, rejects redirects and keeps requests inside the configured API prefix. Explicit loopback development uses `DOFIDA_LOCAL_PUBLIC_API_TEST=1` with a loopback URL. Local fixtures verified both paths without sending real customer data.
- The web app serves a baseline Content Security Policy that blocks embedding and plug-in objects and restricts the base URL. The live local preview returned the policy and `nosniff`. A nonce-based script policy needs separate production testing with the actual frontend runtime.
- Authenticated customers can submit or list their own access, correction or erasure request receipts. Duplicate open requests coalesce under concurrency. Row-level security limits visibility to the requesting customer. Migration 029 ran only on disposable PostgreSQL. The API records receipt and does not execute erasure or claim that a reviewer has processed it.
- The backend audit initially flagged six dependency entries. The unused Archiver dependency and types were removed. A scoped Effect 3.22.5 override remediated the Prisma CLI chain while retaining Prisma 7.10.1. Backend and web production-dependency audits now report zero known findings. Prisma schema validation and TypeScript passed. A limited filename-only tracked-source pattern scan found no common private-key markers. This is not an exhaustive secret-history scan.
- Disposable integration and regression suites passed 65/65 for the runtime changes before the dependency patch. Foundation/transport checks, typecheck and Prisma validation passed after the patch.

## Launch review record

| Gate | Evidence still needed | Proposed reviewer |
|---|---|---|
| F26-01 | Verify hosted roles, headers and authorization, fix the shared enquiry IP quota with the deployed trusted-edge identity, and complete and sign a launch security review. | Engineering and a designated security reviewer |
| F26-02 | Approve the retention schedule and legal-hold model, assign privacy responders, implement verified deletion across data and files, and rehearse restore-time suppression. | Privacy lead, accountant and operations |
| F26-03 | Obtain signed, dated decisions on India privacy commencement, incident reporting, tax/export records, processor contracts and transfer terms, and hosted checkout eligibility. | India counsel/CA, payments provider and privacy lead |

Review inputs checked 2026-11-21. No reviewer sign-off has been supplied. Record reviewer name, decision date, applicable scope and supporting evidence before marking a gate accepted.

- Confirm applicable dates and request handling against the [MeitY DPDP Rules notification](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf).
- Confirm applicability, reporting responsibilities and operational evidence against the [CERT-In directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf).
- Confirm the deployed payment flow and applicable validation through the [PCI SSC hosted-payment guidance](https://www.pcisecuritystandards.org/faqs/1438/).

Before approving automation, inventory the deployed hosting, storage, identity, payment and email processors by legal entity, region, data classes and retention. Record the actual providers and contracts separately from local and proposed integrations. Finance retention and cross-border terms remain decisions for the responsible specialists.
