# Project continuity

- At the start of each session, read the **Quick resume** section of `progress.md` and **Active roadmap summary** of `plan.md` before making changes. Read only the relevant detailed sections and linked handoff next; do not reread the entire running history by default.
- Keep these two short entry sections current at meaningful milestones and before handoff, including authorization/pause state, next action, relevant files, last verified results and blockers. Verify only the workspace/runtime state needed for the next task; do not repeat completed discovery or tests without a reason.
- Keep rejected/discarded ideas out of active summaries, requirements and build steps. If a previously accepted idea is rejected, remove it from the active plan and retain any necessary old record only as clearly labeled historical material; do not restore it without a new user request.
- Treat `plan.md` as the living roadmap. Update affected steps and its requirement-change history whenever the user changes scope or priorities. Distinguish confirmed requirements from proposals.
- Update `progress.md` during the work at meaningful milestones, after significant decisions or verification, and before handing control back to the user. Keep current state, next action, and blockers accurate.
- Use the running log to preserve what changed, why, what was actually verified, and what remains unfinished. Do not claim a step is complete without evidence.
- Before ending a session, leave enough context in these files for another session to continue without relying on chat history.
- Never write credentials, tokens, secrets, or customer data into the planning or progress files.

## Fast recovery after interruptions

- Run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/resume.ps1` to read only the two canonical entry sections. This read-only helper does not start services, run tests or resume paused work.
- Keep Quick resume compact: authorization, current task, last action, exact next action, relevant paths, last verified evidence and blockers. Link detailed handoffs rather than copying history.
- Checkpoint before a long command or substantial edit batch and after its result. Record unfinished work and command/session identifiers if a process may still be running. Never mark a started command as passed.
- Save edits and refresh the checkpoint before anticipated handoff/context limits. A hard usage cutoff can arrive without warning, so do not leave the only progress update until the end.
- On resume, inspect only the recorded unfinished operation or affected files. Rerun checks when changes, failures or uncertain state justify it, not just because a new session started.
- A request to continue resumes only the currently authorized task. Credit refill does not authorize paused work or guarantee an old server is running.

## Required session completion report

- End every work session with a concise report containing session completion percentage, overall project completion percentage, completed work, verification, remaining/blocked work and next action. Save the same status in `progress.md` before handoff.
- Calculate session completion as completed agreed session tasks divided by total agreed session tasks, multiplied by 100. State the scope; finishing a documentation request does not mean finishing the application.
- Calculate overall project completion from distinct, current implementation acceptance steps in `plan.md`: verified complete steps divided by total steps, multiplied by 100. Count partial, blocked, paused and unverified steps as unfinished; exclude duplicates, rejected ideas and historical requirements. Use at most one decimal place and include the numerator/denominator.
- This is acceptance-step completion, not an estimate of hours, effort or production readiness. A feature is complete only when its defined acceptance checks pass; label frontend-only, example and sandbox scope accurately.
- Reconcile stale plan checkboxes against linked evidence before establishing the first overall baseline. Until then, explicitly state that overall percentage is not yet baselined rather than inventing one. Do not run the whole application test suite merely to calculate a documentation baseline.
- If requirements change, update the denominator and explain any resulting percentage decrease. Preserve the previous reported baseline in the progress history.
