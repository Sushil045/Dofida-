import { useEffect, useState } from "react";
import type { ReviewRequest } from "./LiveReviews";
import styles from "./portal-workspace.module.css";
import { MarkableArtwork, type ArtworkMark } from "./MarkableArtwork";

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
  const [marking, setMarking] = useState(false);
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

  if (!imageId) return null;
  return <section aria-label="Review artwork">
    <p>Image {index + 1} of {images.length}</p>
    {preview && !error && onMark && <button type="button" aria-pressed={marking} onClick={() => setMarking(!marking)}>{marking ? "Exit marking" : "Mark image"}</button>}
    {preview && !error && (marking && onMark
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
