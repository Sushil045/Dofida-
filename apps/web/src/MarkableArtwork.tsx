import type { MouseEvent } from "react";
import styles from "./portal-workspace.module.css";

export type ArtworkMark = { x: number; y: number; n?: number; pending?: boolean };

export function MarkableArtwork({ src, alt, marks, onMark, onError }: {
  src: string;
  alt: string;
  marks: ArtworkMark[];
  onMark: (mark: ArtworkMark) => void;
  onError?: () => void;
}) {
  function mark(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) {
      onMark({ x: .5, y: .5 });
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    onMark({
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
    });
  }

  return <button type="button" className={styles.markable} onClick={mark} aria-label={"Place a mark on " + alt}>
    <img src={src} alt={alt} onError={onError} />
    {marks.map((point, index) => <span className={styles.pin} data-pending={point.pending || undefined} key={index} aria-hidden="true"
      style={{ left: point.x * 100 + "%", top: point.y * 100 + "%" }}>{point.n ?? index + 1}</span>)}
  </button>;
}
