import { useEffect, useState, type FormEvent } from "react";
import type { ReviewRequest } from "./LiveReviews";
import { DeliveryPreview } from "./DeliveryPreview";

type Message = { sequence: string; body: string; visibility: string; created_at: string };
type MessagePage = { events: Message[]; nextCursor: string; hasMore: boolean };
type Release = { id: string; number: number; withdrawn_at: string | null; items: { asset_id: string; label: string; format: string }[] };

export function ProjectMessages({ projectId, request }: { projectId: string; request: ReviewRequest }) {
  const path = "/api/business/projects/" + projectId + "/messages";
  const [page, setPage] = useState<MessagePage>();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void request<MessagePage>(path).then((result) => {
      if (active) setPage(result);
    }).catch(() => { if (active) setError("Messages could not be loaded."); });
    return () => { active = false; };
  }, [path, request]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await request(path, { body: body.trim() }, "POST", crypto.randomUUID());
      setBody("");
      const result = await request<MessagePage>(path + "?after=" + (page?.nextCursor ?? "0"));
      setPage({ ...result, events: [...(page?.events ?? []), ...result.events] });
    } catch {
      setError("Could not complete the message update. Reopen Messages to check the conversation.");
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Project messages">
    <h3>Project messages</h3>
    {!page && !error && <p role="status">Loading messages…</p>}
    {page && (page.events.length ? <ol className="live-item-list">
      {page.events.map((message) => <li key={message.sequence}>
        <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>
        {message.visibility === "internal" && <strong>Staff only</strong>}
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.body}</p>
      </li>)}
    </ol> : <p>No messages yet.</p>)}
    {page?.hasMore && <button className="button" type="button" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const next = await request<MessagePage>(path + "?after=" + page.nextCursor);
        setPage({ ...next, events: [...page.events, ...next.events] });
      } catch {
        setError("More messages could not be loaded.");
      } finally {
        setBusy(false);
      }
    }}>Load more messages</button>}
    {page && <form onSubmit={send}>
      <label className="catalog-field">Message<textarea required maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      <button className="button primary" disabled={busy || !body.trim()}>Send message</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function ProjectFiles({ projectId, request }: { projectId: string; request: ReviewRequest }) {
  const [releases, setReleases] = useState<Release[]>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let active = true;
    void request<Release[]>("/api/business/projects/" + projectId + "/deliveries").then((result) => {
      if (active) setReleases(result.filter((release) => !release.withdrawn_at));
    }).catch(() => { if (active) setError("Files could not be loaded."); });
    return () => { active = false; };
  }, [projectId, request]);

  async function download(assetId: string, releaseId: string) {
    setPending(true);
    setError("");
    try {
      const ticket = await request<{ path: string }>("/api/business/assets/" + assetId + "/downloads", { variant: "original", releaseId }, "POST");
      const match = /^\/api\/(?:v1\/)?downloads\/([a-zA-Z0-9_-]+)$/.exec(ticket.path);
      if (!match) throw new Error("Invalid download ticket");
      const link = document.createElement("a");
      link.href = "/api/downloads/" + match[1];
      link.download = "";
      document.body.append(link);
      link.click();
      link.remove();
    } catch {
      setError("This file could not be downloaded. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const latest = releases?.[0];
  const archive = latest?.items.find((item) => item.format.toLowerCase() === "zip");
  return <>
    {!releases && !error && <p role="status">Loading files…</p>}
    {releases?.length === 0 && <p>No final files have been released yet.</p>}
    {latest && archive && <button className="button primary" type="button" disabled={pending}
      onClick={() => void download(archive.asset_id, latest.id)}>Download delivery archive</button>}
    {releases?.map((release) => <DeliveryPreview key={release.id} title={"Delivery " + release.number}
      busy={pending} files={release.items.map((item) => ({ id: item.asset_id, label: item.label, format: item.format }))}
      onDownload={(assetId) => void download(assetId, release.id)} />)}
    {error && <p role="alert">{error}</p>}
  </>;
}


