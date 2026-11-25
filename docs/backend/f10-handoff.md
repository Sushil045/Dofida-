# F10 private media checkpoint

Updated 2026-11-11 Asia/Calcutta. User resumed F10 and explicitly requested STOP AFTER F10; never start F11 automatically. Hosted services, real scanner provisioning, runtime migrations, spending and deployment remain separately authorized.

## Current slice verified

Storage.toFile previously unlinked the target even when exclusive creation failed; this deleted pre-existing sealed bytes. It now claims the destination using exclusive open before opening a source, and cleans up only its own created file. No schema, API or provider configuration changed.

Changed: packages/integrations/storage.ts and tests/storage-sealing.test.ts.

Regression evidence: initial three tests gave 1 pass / 2 failures, both showing existing targets deleted. After the fix, five focused storage tests pass: existing target preservation; size-limit partial cleanup/retry and checksum; missing source with existing target; late quarantine reuse and sealed copy integrity; missing source cleanup for a newly created target.

Final verification: node --import tsx --test tests/storage-sealing.test.ts tests/tenant-authorization.test.ts passed 10/10, including actual disposable PostgreSQL restricted-role tenant tests. npm.cmd run typecheck and npm.cmd run build passed. No running application database migrated. No credentials printed or modified.

## F10 is not complete

All three feature acceptance checks remain unchecked. Local storage regression evidence is partial F10-01 evidence, not proof of S3 URL/header behavior. Existing F08 test denies another tenant's preview grant, but does not prove the entire F10 original-byte/preview pipeline. Existing media processing tests historically injected clean/infected scanner results; do not call them real scanner verification.

Inspection: uploads/complete binds checksum and storage version; worker downloads a bounded sealed temp copy and checks checksum/type before scan. Image preview conversion exists. ZIP is accepted but has no explicit archive-inspection/expansion bounds in the worker; further hardening is required. Video adapters require configured binaries. ClamAV, ffprobe and ffmpeg were not found in PATH on this session's check. No scanner/tool installation or cloud adapter test was attempted.

## Exact next steps within F10

1. Reuse current code and disposable DB harness; add a focused F10 integration fixture independent of older stateful integration tests. Do not run those older tests alone without their setup/order prerequisites.
2. Add test-first archive fail-closed/expansion controls, supported-format and converter/resource-limit cases. Verify failed/infected files never become clean or get accessible previews. Keep unconfigured scanners fail-closed.
3. Complete upload quotas, resumable object-storage behavior, safe previews and private-intake file integration as required by the F10 specification. Do not silently call missing behavior complete.
4. Verify original/preview access and zero unauthorized bytes across project and tenant boundaries, including stale/revoked state.
5. Record configured private-storage and real scanner/video validation only when those dependencies are available and approved. Never substitute an injected scanner for production evidence.
6. Update F10-01/02/03 only when the full corresponding acceptance evidence exists. Then stop; do not start F11. Overall baseline at this checkpoint remains 26/85 = 30.6%.
