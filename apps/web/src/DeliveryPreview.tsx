import styles from "./portal-workspace.module.css";

type DeliveryItem = { id: string; label: string; format: string; image?: string; href?: string };

export function DeliveryPreview({ title, files, onDownload, busy }: {
  title: string;
  files: DeliveryItem[];
  onDownload?: (id: string) => void;
  busy?: boolean;
}) {
  return <section className={styles.deliveryPreview} aria-label={title}>
    <header className={styles.deliveryHeading}>
      <h4>{title}</h4>
      <p>{files.length} {files.length === 1 ? "file" : "files"} ready to download</p>
    </header>
    <ul className={styles.deliveryGrid}>
      {files.map((file) => <li key={file.id} className={styles.deliveryItem}>
        <div className={styles.deliveryArt}>
          {file.image ? <img src={file.image} alt={file.label + " preview"} loading="lazy" />
            : <span className={styles.fileMark} aria-hidden="true">↓</span>}
        </div>
        <div className={styles.deliveryInfo}>
          <div>
            <strong>{file.label}</strong>
            <span className={styles.fileFormat}>{file.format.toUpperCase()}</span>
          </div>
          {file.href ? <a href={file.href} download aria-label={"Download " + file.label}>↓</a>
            : <button type="button" disabled={busy} onClick={() => onDownload?.(file.id)}
                aria-label={"Download " + file.label}>↓</button>}
        </div>
      </li>)}
    </ul>
  </section>;
}
