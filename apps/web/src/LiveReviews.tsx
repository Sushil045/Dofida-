import { ReviewArtwork } from "./ReviewArtwork";
import { useEffect, useRef, useState } from "react";

export type ReviewRequest = <T>(
  path: string,
  body?: Record<string, unknown>,
  method?: "POST" | "PATCH",
  key?: string,
) => Promise<T>;
type Version = {
  id: string;
  number: number;
  revision: number;
  review_state?: string;
  approval_terms: string;
  approval_terms_hash: string;
  published_at: string | null;
  withdrawn_at?: string | null;
  review_assets?: { id: string; kind: string; mime: string }[];
};
type Thread = {
  asset_id: string | null;
  id: string;
  kind: string;
  x: number | null;
  y: number | null;
  time_ms: number | null;
  page: number | null;
  body: string;
  visibility: string;
  resolved_at: string | null;
};
type Reply = { id: string; body: string };
type Round = {
  id: string;
  number: number;
  revision: number;
  review_state?: string;
  approval_terms: string;
  approval_terms_hash: string;
  state: string;
  body: string;
  classification: string;
};

function ThreadItem({
  thread,
  request,
  refresh,
  pin,
}: {
  thread: Thread;
  request: ReviewRequest;
  refresh: () => Promise<void>;
  pin?: number;
}) {
  const [replies, setReplies] = useState<Reply[]>();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Feedback could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <li>
      <p>
        <strong>
          {thread.visibility === "internal" ? "Staff only · " : ""}
          {thread.kind === "pdf"
            ? `PDF page ${thread.page}`
            : thread.kind === "video"
              ? `Video at ${(thread.time_ms ?? 0) / 1000}s`
              : thread.kind === "image"
                ? (pin ? `Pin ${pin}` : "Pinned change")
                : "General feedback"}
        </strong>
      </p>
      <p>{thread.body}</p>
      <p>{thread.resolved_at ? "Resolved" : "Open"}</p>
      <button
        className="button"
        disabled={busy}
        onClick={() =>
          void run(async () =>
            setReplies(
              await request<Reply[]>(
                "/api/business/review-threads/" + thread.id + "/comments",
              ),
            ),
          )
        }
      >
        Show replies
      </button>
      {replies && (
        <>
          <ul>
            {replies.map((r) => (
              <li key={r.id}>{r.body}</li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await request(
                  "/api/business/review-threads/" + thread.id + "/comments",
                  { body },
                );
                setBody("");
                setReplies(
                  await request<Reply[]>(
                    "/api/business/review-threads/" + thread.id + "/comments",
                  ),
                );
              });
            }}
          >
            <label className="catalog-field">
              Reply
              <textarea
                required
                maxLength={10000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <button className="button" disabled={busy || !body.trim()}>
              Send reply
            </button>
          </form>
        </>
      )}
      {!thread.resolved_at && (
        <button
          className="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await request(
                "/api/business/review-threads/" + thread.id + "/resolve",
                {},
              );
              await refresh();
            })
          }
        >
          Resolve thread
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

export function LiveReviews({
  projectId,
  deliverableId,
  title,
  request,
  isStaff = false,
  canApprove = false,
  initialVersion,
  onApproved,
}: {
  projectId: string;
  deliverableId: string;
  title: string;
  request: ReviewRequest;
  isStaff?: boolean;
  canApprove?: boolean;
  initialVersion?: string;
  onApproved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [selected, setSelected] = useState("");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [assetId, setAssetId] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("general");
  const [pendingMark, setPendingMark] = useState<{ assetId: string; x: number; y: number }>();
  const [x, setX] = useState("50");
  const [y, setY] = useState("50");
  const [page, setPage] = useState("1");
  const [seconds, setSeconds] = useState("0");
  const [internal, setInternal] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [classification, setClassification] = useState("included");
  const [compareId, setCompareId] = useState("");
  const [comparison, setComparison] = useState<{
    versions: { id: string; number: number; previewAssetIds: string[] }[];
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const attempt = useRef<{ body: string; key: string } | undefined>(undefined);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review could not be loaded.");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const [t, r] = await Promise.all([
      request<Thread[]>(
        "/api/business/deliverable-versions/" + selected + "/threads",
      ),
      request<Round[]>(
        "/api/business/projects/" + projectId + "/revision-requests",
      ),
    ]);
    setThreads(t);
    setRounds(r);
  }
  useEffect(() => {
    if (!open || !selected) return;
    let active = true;
    setError("");
    setThreads([]);
    setComparison(undefined);
    Promise.all([
      request<Thread[]>(
        "/api/business/deliverable-versions/" + selected + "/threads",
      ),
      request<Round[]>(
        "/api/business/projects/" + projectId + "/revision-requests",
      ),
    ])
      .then(([t, r]) => {
        if (active) {
          setThreads(t);
          setRounds(r);
        }
      })
      .catch((e) => {
        if (active)
          setError(e instanceof Error ? e.message : "Review unavailable.");
      });
    return () => {
      active = false;
    };
  }, [open, selected, request, projectId]);
  useEffect(() => {
    if (!initialVersion) return;
    let active = true;
    void request<Version[]>("/api/business/deliverables/" + deliverableId + "/versions").then((rows) => {
      if (!active || !rows.some((row) => row.id === initialVersion)) return;
      setVersions(rows);
      setSelected(initialVersion);
      setOpen(true);
    }).catch(() => { if (active) setError("The linked review could not be opened."); });
    return () => { active = false; };
  }, [initialVersion, deliverableId, request]);

  useEffect(() => {
    if (initialVersion) return;
    void loadVersions().catch(() => setError("Review unavailable. Reload the page to try again."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliverableId]);
  useEffect(() => { if (pendingMark) noteRef.current?.focus({ preventScroll: true }); }, [pendingMark]);
  const pinned = threads.filter((thread) => thread.asset_id && thread.x !== null && thread.y !== null);
  const current = versions.find((version) => version.id === selected);
  const latest = versions.find((version) => version.published_at && !version.withdrawn_at);
  async function loadVersions(preferred?: string) {
    const rows = await request<Version[]>("/api/business/deliverables/" + deliverableId + "/versions");
    setVersions(rows);
    setSelected(rows.find((row) => row.id === preferred)?.id ?? rows.find((row) => row.published_at && !row.withdrawn_at)?.id ?? rows[0]?.id ?? "");
    setOpen(true);
  }

  return (
    <section className="live-review" aria-label={"Review " + title}>
      <button
        className="button"
        aria-expanded={open}
        disabled={busy}
        onClick={() =>
          void run(async () => {
            if (open) {
              setOpen(false);
              return;
            }
            await loadVersions(initialVersion);
          })
        }
      >
        {open ? "Hide review" : "Open review"}
      </button>
      {open && (
        <div>
          <h4>Version feedback</h4>
          <p>
            Comments are saved to the selected version. Adding comments does not
            submit or consume a revision round.
          </p>
          {!versions.length ? (
            <p>
              No reviewable versions yet. The studio must publish clean work
              first.
            </p>
          ) : (
            <>
              <label className="catalog-field">
                Version
                <select
                  value={selected}
                  onChange={(e) => {
                    setSelected(e.target.value);
                    setAssetId("");
                    setConfirm(false);
                    setPendingMark(undefined);
                    setKind("general");
                  }}
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      Version {v.number}
                      {!v.published_at ? " · Draft" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {current?.published_at && <a className="quiet-link" href={`/live?project=${projectId}&view=review&version=${current.id}`}>Open link to version {current.number}</a>}
              {current && <ReviewArtwork key={current.id} assets={current.review_assets ?? []} request={request}
                marks={[
                  ...pinned.map((thread, index) => ({ assetId: thread.asset_id!, x: Number(thread.x), y: Number(thread.y), n: index + 1 })),
                  ...(pendingMark ? [{ ...pendingMark, n: pinned.length + 1, pending: true }] : []),
                ]}
                onMark={(id, mark) => {
                  setPendingMark({ assetId: id, ...mark });
                  setAssetId(id);
                  setX(String(mark.x * 100));
                  setY(String(mark.y * 100));
                  setKind("image");
                }} />}
              {canApprove && current && current.id === latest?.id && (
                <div>
                  {current.review_state === "approved" ? <p role="status">Version {current.number} approved. Check Payment for your balance and released downloads.</p> : <>
                    <a href={"#revision-" + deliverableId}>Request changes</a>{" "}
                    <button className="button primary" type="button" disabled={busy} onClick={() => setConfirm(!confirm)}>
                      {confirm ? "Cancel approval" : "Approve version " + current.number}
                    </button>
                    {confirm && <div>
                      <p>You are approving {title}, version {current.number}.</p>
                      <p>{current.approval_terms}</p>
                      <button className="button primary" type="button" disabled={busy} onClick={() => void run(async () => {
                        await request("/api/business/deliverable-versions/" + current.id + "/approvals", {
                          decision: "approved", expectedRevision: current.revision, termsHash: current.approval_terms_hash,
                        }, "POST", crypto.randomUUID());
                        setConfirm(false);
                        setVersions((rows) => rows.map((row) => row.id === current.id ? { ...row, review_state: "approved" } : row));
                        onApproved?.();
                      })}>Confirm approval</button>
                    </div>}
                  </>}
                </div>
              )}
              {kind !== "general" && kind !== "image" && (
                <label className="catalog-field">
                  File to annotate
                  <select
                    value={assetId}
                    onChange={(e) => setAssetId(e.target.value)}
                  >
                    <option value="">
                      Automatic only when one matching file exists
                    </option>
                    {(
                      versions.find((v) => v.id === selected)?.review_assets ??
                      []
                    )
                      .filter((a) =>
                        kind === "pdf"
                          ? a.kind === "document"
                          : a.kind === kind,
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.kind} · {a.id.slice(0, 8)}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {isStaff && <p>
                Private media access remains subject to the secure file
                pipeline. These controls do not unlock final files.
              </p>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const anchor =
                      kind === "image"
                        ? {
                            kind,
                            x: Number(x) / 100,
                            y: Number(y) / 100,
                            assetId: assetId || undefined,
                          }
                        : kind === "pdf"
                          ? {
                              kind,
                              page: Number(page),
                              assetId: assetId || undefined,
                            }
                          : kind === "video"
                            ? {
                                kind,
                                timeMs: Math.round(Number(seconds) * 1000),
                                assetId: assetId || undefined,
                              }
                            : { kind: "general" };
                    await request(
                      "/api/business/deliverable-versions/" +
                        selected +
                        "/threads",
                      {
                        body,
                        anchor,
                        visibility: internal ? "internal" : "client",
                      },
                    );
                    setBody("");
                    setPendingMark(undefined);
                    setKind("general");
                    await refresh();
                    setMessage("Feedback saved.");
                  });
                }}
              >
                {pendingMark && <p role="status" className="review-pin-status">
                  <span aria-hidden="true">{pinned.length + 1}</span> Pin {pinned.length + 1} placed. Describe the change below.
                  <button type="button" className="quiet-link" onClick={() => { setPendingMark(undefined); setKind("general"); }}>Remove pin</button>
                </p>}
                {kind === "image" && !pendingMark && <p className="review-pin-status">Click the design above to place your pin.</p>}
                <label className="catalog-field">
                  Comment on
                  <select
                    value={kind}
                    onChange={(e) => { setKind(e.target.value); setPendingMark(undefined); }}
                  >
                    <option value="general">The whole design</option>
                    <option value="image">A pinned spot</option>
                    {current?.review_assets?.some((a) => a.kind === "video") && <option value="video">A moment in the video</option>}
                    {current?.review_assets?.some((a) => a.kind === "document") && <option value="pdf">A PDF page</option>}
                  </select>
                </label>
                {kind === "video" && (
                  <label className="catalog-field">
                    Time in seconds
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.001"
                      value={seconds}
                      onChange={(e) => setSeconds(e.target.value)}
                    />
                  </label>
                )}
                {kind === "pdf" && (
                  <label className="catalog-field">
                    PDF page
                    <input
                      required
                      type="number"
                      min="1"
                      max="10000"
                      value={page}
                      onChange={(e) => setPage(e.target.value)}
                    />
                  </label>
                )}
                <label className="catalog-field">
                  {pendingMark ? "What should change at pin " + (pinned.length + 1) + "?" : "Your feedback"}
                  <textarea
                    ref={noteRef}
                    placeholder={pendingMark ? "For example: make the logo larger" : "Share what you think of this version"}
                    required
                    maxLength={10000}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </label>
                {isStaff && (
                  <label>
                    <input
                      type="checkbox"
                      checked={internal}
                      onChange={(e) => setInternal(e.target.checked)}
                    />{" "}
                    Staff-only note
                  </label>
                )}
                <button
                  className="button primary"
                  disabled={busy || !body.trim() || (kind === "image" && !pendingMark)}
                >
                  {busy ? "Saving…" : pendingMark ? "Save pin " + (pinned.length + 1) : "Save feedback"}
                </button>
              </form>
              <h4>Discussion</h4>
              {threads.length ? (
                <ul className="live-item-list">
                  {threads.map((t) => (
                    <ThreadItem
                      key={t.id}
                      thread={t}
                      request={request}
                      refresh={refresh}
                      pin={pinned.indexOf(t) + 1 || undefined}
                    />
                  ))}
                </ul>
              ) : (
                <p>No feedback on this version yet.</p>
              )}
              <h4>Version comparison</h4>
              <label className="catalog-field">
                Compare with
                <select
                  value={compareId}
                  onChange={(e) => setCompareId(e.target.value)}
                >
                  <option value="">Choose another version</option>
                  {versions
                    .filter((v) => v.id !== selected)
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        Version {v.number}
                      </option>
                    ))}
                </select>
              </label>
              <button
                className="button"
                disabled={busy || !compareId || compareId === selected}
                onClick={() =>
                  void run(async () =>
                    setComparison(
                      await request(
                        "/api/business/deliverable-versions/" +
                          selected +
                          "/comparison?withVersionId=" +
                          encodeURIComponent(compareId),
                      ),
                    ),
                  )
                }
              >
                Compare version summaries
              </button>
              {comparison && (
                <ul>
                  {comparison.versions.map((v) => (
                    <li key={v.id}>
                      Version {v.number}: {v.previewAssetIds.length} preview image{v.previewAssetIds.length === 1 ? "" : "s"}
                    </li>
                  ))}
                </ul>
              )}
              <h4 id={"revision-" + deliverableId}>Request changes</h4>
              <p>
                Submit one complete set of changes. Included rounds consume the
                agreed allowance. Studio defect corrections do not. Additional
                scope requires an accepted, paid change quote.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const payload = {
                      versionId: selected,
                      body: feedback,
                      classification,
                    };
                    const serialized = JSON.stringify(payload);
                    if (attempt.current?.body !== serialized)
                      attempt.current = {
                        body: serialized,
                        key: crypto.randomUUID(),
                      };
                    await request(
                      "/api/business/projects/" +
                        projectId +
                        "/revision-requests",
                      payload,
                      "POST",
                      attempt.current!.key,
                    );
                    attempt.current = undefined;
                    setFeedback("");
                    await refresh();
                    setMessage("Revision request recorded.");
                  });
                }}
              >
                <label className="catalog-field">
                  Request type
                  <select
                    value={classification}
                    onChange={(e) => setClassification(e.target.value)}
                  >
                    <option value="included">Included revision</option>
                    {isStaff && (
                      <option value="defect">Studio defect correction</option>
                    )}
                  </select>
                </label>
                <label className="catalog-field">
                  Consolidated changes
                  <textarea
                    required
                    maxLength={10000}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </label>
                <button
                  className="button primary"
                  disabled={busy || !feedback.trim()}
                >
                  Submit revision request
                </button>
              </form>
              <h4>Additional paid scope</h4>
              <p>
                Keep your changes in the field above. Open the studio contact
                form in a separate tab to request a change quote; this does not
                submit or charge for extra work. The accepted, paid change must
                be activated before its revision allowance is available.
              </p>
              <a
                className="button"
                href="/contact"
                target="_blank"
                rel="noopener noreferrer"
              >
                Request a change quote
              </a>
              <h4>Revision history</h4>
              {rounds.length ? (
                <ol>
                  {rounds.map((r) => (
                    <li key={r.id}>
                      Round {r.number} · {r.classification} · {r.state}
                      <p>{r.body}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>No submitted rounds.</p>
              )}
            </>
          )}
        </div>
      )}
      {busy && <p role="status">Saving or loading review…</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}





