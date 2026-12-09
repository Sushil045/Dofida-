import { useEffect, useState } from "react";
import type { ReviewRequest } from "./LiveReviews";
import styles from "./portal-workspace.module.css";
import { MarkableArtwork, type ArtworkMark } from "./MarkableArtwork";
import { ModelPreview } from "./ModelPreview";

export function ReviewArtwork({ assets, request, marks = [], onMark }: {
  assets: { id: string; kind: string; mime: string }[];
  request: ReviewRequest;
  marks?: (ArtworkMark & { assetId: string })[];
  onMark?: (assetId: string, mark: ArtworkMark) => void;
}) {
  const images = assets.filter((asset) => asset.kind === "image" && asset.mime.startsWith("image/"));
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(false);
  const imageId = images[index]?.id;

  useEffect(() => {
    if (!imageId) return;
    let active = true;
    setPreview("");
    setZoom(false);
    setError(false);
    void request<{ path: string }>("/api/business/assets/" + imageId + "/downloads", { variant: "preview" }, "POST")
      .then(({ path }) => {
        const match = /^\/api\/(?:v1\/)?downloads\/([a-zA-Z0-9_-]+)$/.exec(path);
        if (!match) throw new Error("Invalid preview");
        if (active) setPreview("/api/downloads/" + match[1]);
      }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [imageId, request]);

  const models = assets.filter((asset) => asset.kind === "model");
  if (!imageId) return models.length ? <section aria-label="Review 3D models">
    {models.map((model, number) => <ModelReview key={model.id} id={model.id} label={"3D model " + (number + 1)} request={request} />)}
  </section> : null;
  return <section aria-label="Review artwork">
    {images.length > 1 && <p>Image {index + 1} of {images.length}</p>}
    {preview && !error && onMark && <p className={styles.markHint}>Click anywhere on the design to pin a change.</p>}
    {preview && !error && (onMark
      ? <MarkableArtwork src={preview} alt={"image " + (index + 1)}
          marks={marks.filter((mark) => mark.assetId === imageId)}
          onMark={(point) => onMark(imageId, point)} onError={() => setError(true)} />
      : <button className={styles.artworkZoom} type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)} aria-label={zoom ? "Zoom out" : "Zoom in"}>
      <img src={preview} alt={"Review image " + (index + 1)} onError={() => setError(true)} />
    </button>)}
    {error && <p role="alert">This preview is unavailable. Switch images or reopen the review to try again.</p>}
    {!preview && !error && <p role="status">Loading artwork…</p>}
    {images.length > 1 && <div className={styles.choices} aria-label="Choose image">
      {images.map((image, number) => <button key={image.id} type="button" aria-label={"Image " + (number + 1)} aria-pressed={index === number} onClick={() => setIndex(number)}>{number + 1}</button>)}
    </div>}
  </section>;
}

function ModelReview({ id, label, request }: { id: string; label: string; request: ReviewRequest }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void request<{ path: string }>("/api/business/assets/" + id + "/downloads", { variant: "preview" }, "POST")
      .then(({ path }) => {
        const match = /^\/api\/(?:v1\/)?downloads\/([a-zA-Z0-9_-]+)$/.exec(path);
        if (!match) throw new Error("Invalid preview");
        if (active) setSrc("/api/downloads/" + match[1]);
      }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, request]);
  if (failed) return <p role="alert">This 3D preview is unavailable. Reopen the review to try again.</p>;
  return src ? <ModelPreview src={src} label={label} /> : <p role="status">Preparing 3D preview…</p>;
}
