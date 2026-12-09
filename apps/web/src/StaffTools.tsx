"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { ReviewRequest as Request } from "./LiveReviews";
type Deliverable = { id: string; title: string; revision: number; version_number: number | null };

const stages = [["queued", "Queued"], ["in_progress", "In progress"], ["in_review", "In review"], ["on_hold", "On hold"]] as const;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const api = (path: string) => "/api/business" + path;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function sha256(file: File) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

// Upload one image through the API's quarantine and scan pipeline, then return its clean asset id.
async function uploadImage(request: Request, projectId: string, file: File, progress: (text: string) => void) {
  const created = await request<{ id: string; assetId: string; upload: { url?: string; path?: string; method: string; headers: Record<string, string> } }>(
    api(`/projects/${projectId}/uploads`),
    { kind: "image", fileName: file.name, mime: file.type, sizeBytes: file.size, checksum: await sha256(file) },
  );
  progress(`Uploading ${file.name}…`);
  const target = created.upload.url ?? created.upload.path!;
  const sent = await fetch(target, { method: created.upload.method, headers: created.upload.headers, body: file });
  if (!sent.ok) throw new Error(`${file.name} could not be uploaded.`);
  await request(api(`/uploads/${created.id}/complete`), {});
  progress(`Checking ${file.name} for safety…`);
  for (let attempt = 0; attempt < 60; attempt++) {
    const asset = await request<{ state: string }>(api(`/assets/${created.assetId}`));
    if (asset.state === "clean") return created.assetId;
    if (asset.state === "rejected" || asset.state === "failed") throw new Error(`${file.name} did not pass the safety check.`);
    await wait(2000);
  }
  throw new Error(`${file.name} is still being checked. Try publishing again in a minute.`);
}

export function StaffTools({ projectId, request, onChange, canManage }: { projectId: string; request: Request; onChange: () => void; canManage: boolean }) {
  const [revision, setRevision] = useState<number>();
  const [status, setStatus] = useState("");
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    void Promise.all([
      request<{ revision: number; status: string }>(api(`/projects/${projectId}`)),
      request<Deliverable[]>(api(`/projects/${projectId}/deliverables`)),
    ]).then(([project, rows]) => {
      setRevision(project.revision);
      setStatus(project.status);
      setDeliverables(rows);
    }).catch(() => setError("Staff tools could not be loaded."));
  }, [projectId, request, reload]);

  async function run(name: string, action: () => Promise<string>) {
    setBusy(name); setError(""); setMessage("");
    try {
      setMessage(await action());
      setReload(value => value + 1);
      onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That did not work. Try again.");
    } finally {
      setBusy("");
    }
  }

  function changeStage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run("stage", async () => {
      await request(api(`/staff/projects/${projectId}/transitions`),
        { status: form.get("status"), reason: String(form.get("reason")), expectedRevision: revision });
      return "Stage updated.";
    });
  }

  function postUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    void run("update", async () => {
      const client = form.get("visibility") === "client";
      await request(api(`/staff/projects/${projectId}/updates`),
        { body: String(form.get("body")), visibility: client ? "client" : "internal", publish: true });
      target.reset();
      return client ? "Update posted. The client can see it now." : "Internal note saved.";
    });
  }

  function publishImages(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    const deliverable = deliverables.find(row => row.id === form.get("deliverable"));
    const files = form.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
    if (!deliverable || !files.length) return setError("Choose a deliverable and at least one image.");
    const unsupported = files.find(file => !imageTypes.includes(file.type));
    if (unsupported) return setError(`${unsupported.name} is not a JPEG, PNG or WebP image.`);
    void run("publish", async () => {
      const assets: { assetId: string; role: string }[] = [];
      for (const file of files) {
        const assetId = await uploadImage(request, projectId, file, setMessage);
        assets.push({ assetId, role: "preview" }, { assetId, role: "final" });
      }
      setMessage("Creating the new version…");
      const version = await request<{ id: string; number: number; revision: number }>(
        api(`/staff/deliverables/${deliverable.id}/versions`), { expectedRevision: deliverable.revision, assets });
      await request(api(`/staff/deliverable-versions/${version.id}/publish`), { expectedRevision: version.revision });
      target.reset();
      return `Version ${version.number} of ${deliverable.title} is published. The client can review it now.`;
    });
  }

  return (
    <section className="staff-tools" aria-labelledby="staff-tools-title">
      <h3 id="staff-tools-title">Studio tools</h3>
      <p>Only your team sees this panel.</p>

      <form onSubmit={publishImages}>
        <h4>Publish images for review</h4>
        <label className="catalog-field">Deliverable
          <select name="deliverable" required disabled={!deliverables.length}>
            {deliverables.map(row => (
              <option key={row.id} value={row.id}>{row.title}{row.version_number ? ` (now v${row.version_number})` : ""}</option>
            ))}
          </select>
        </label>
        {!deliverables.length && <p>This project has no deliverables yet. They are created when the client’s order is accepted.</p>}
        <label className="catalog-field">Images (JPEG, PNG or WebP, up to 8 MB each)
          <input name="files" type="file" accept={imageTypes.join(",")} multiple required />
        </label>
        <button className="button primary" disabled={Boolean(busy) || !deliverables.length}>
          {busy === "publish" ? "Publishing…" : "Upload and publish"}
        </button>
      </form>

      <form onSubmit={postUpdate}>
        <h4>Post an update</h4>
        <label className="catalog-field">Message
          <textarea name="body" rows={3} maxLength={10000} required />
        </label>
        <label className="catalog-field">Who can see it
          <select name="visibility" defaultValue="client">
            <option value="client">Client and team</option>
            <option value="internal">Team only</option>
          </select>
        </label>
        <button className="button" disabled={Boolean(busy)}>{busy === "update" ? "Posting…" : "Post update"}</button>
      </form>

      {canManage && <form onSubmit={changeStage}>
        <h4>Project stage</h4>
        <label className="catalog-field">Stage
          <select name="status" key={status} defaultValue={stages.some(([value]) => value === status) ? status : "in_progress"}>
            {stages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="catalog-field">Reason (kept in the project history)
          <input name="reason" maxLength={1000} required />
        </label>
        <button className="button" disabled={Boolean(busy) || revision === undefined}>{busy === "stage" ? "Saving…" : "Change stage"}</button>
      </form>}

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
