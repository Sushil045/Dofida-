"use client";

import { useId, useState, type ReactNode } from "react";
import { MarkableArtwork, type ArtworkMark } from "./MarkableArtwork";
import { MeetingRequest } from "./MeetingRequest";
import { DeliveryPreview } from "./DeliveryPreview";
import styles from "./portal-workspace.module.css";

const sections = ["Overview", "Review", "Request meeting", "Payment"] as const;
export type PortalSection = typeof sections[number];

export function PortalSections({ section, onChange, children }: {
  section: PortalSection;
  onChange: (section: PortalSection) => void;
  children: Record<PortalSection, ReactNode>;
}) {
  const id = useId();
  return <>
    <nav className={styles.navigation} aria-label="Project sections">
      {sections.map((name) => <button key={name} type="button"
        aria-current={section === name ? "true" : undefined}
        aria-controls={id} onClick={() => onChange(name)}>{name}</button>)}
    </nav>
    <div id={id} className={styles.content} key={section}>{children[section]}</div>
  </>;
}

const artwork = [
  { title: "Hero composition", src: "/assets/product-study.webp" },
  { title: "Listing detail", src: "/assets/work-collection/temperia-hair/03-preview.webp" },
];

export function PortalExample() {
  const [section, setSection] = useState<PortalSection>("Overview");
  const [image, setImage] = useState(0);
  const [feedback, setFeedback] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [decision, setDecision] = useState<"approve" | "changes" | "approved" | "requested">();
  const [marks, setMarks] = useState<(ArtworkMark & { image: number; note: string })[]>([]);
  const [general, setGeneral] = useState("");
  const [payment, setPayment] = useState<"outstanding" | "paid" | "released">("outstanding");
  const activeMarks = marks.filter((mark) => mark.image === image);
  const incompleteImage = marks.find(mark => !mark.note.trim())?.image;
  const completed = decision === "approved" ? 75 : 60;

  return <section className={styles.example} aria-labelledby="example-project">
    <header className={styles.heading}>
      <p className={styles.eyebrow}>Example project</p>
      <h2 id="example-project">Skincare listing refresh</h2>
      <p>{decision === "approved" ? "Version 1 approved" : decision === "requested" ? "Changes requested" : "Designs ready for review"}</p>
    </header>
    <PortalSections section={section} onChange={setSection}>{{
      Overview: <div className={styles.overviewGrid}>
        <section>
          <h3>Project progress</h3>
          <strong className={styles.percent}>{completed}%</strong>
          <progress aria-label="Project progress" value={completed} max={100} />
          <h4>What's done</h4>
          <p>Brief confirmed · 2 designs completed</p>
          <h4>What's remaining</h4>
          <p>{decision === "approved" ? "One listing image and final delivery" : "One listing image, design approval and final delivery"}</p>
        </section>
        <section>
          <h3>Project images</h3>
          <p>2 completed · 1 remaining</p>
          <div className={styles.projectImages}>{artwork.map((item, index) =>
            <button type="button" key={item.src} onClick={() => { setImage(index); setSection("Review"); }}>
              <img src={item.src} alt="" /><span>{item.title}</span>
            </button>
          )}</div>
          <button type="button" className={styles.flatAction}
            onClick={() => { setDecision("changes"); setSection("Review"); }}>Request changes <span aria-hidden="true">→</span></button>
        </section>
      </div>,
      Review: <div className={styles.lead}>
        <div>
          <p>Version 1 · Image {image + 1} of {artwork.length}</p>
          {decision === "changes" ? <MarkableArtwork src={artwork[image].src} alt={artwork[image].title} marks={activeMarks}
            onMark={(point) => setMarks([...marks, { ...point, image, note: "" }])} /> :
          <button type="button" className={styles.artworkZoom} aria-pressed={zoom} aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={() => setZoom(!zoom)}>
            <img src={artwork[image].src} alt={artwork[image].title} />
          </button>}
          <div className={styles.choices}>{artwork.map((item, index) =>
            <button key={item.src} type="button" aria-pressed={image === index} onClick={() => { setImage(index); setZoom(false); }}><img src={item.src} alt="" />{item.title}</button>)}</div>
        </div>
        <div>
          <h3>Design feedback</h3>
          <button type="button" aria-expanded={feedback} onClick={() => setFeedback(!feedback)}>{feedback ? "Hide feedback" : "Show feedback"}</button>
          {feedback && <p><strong>Example note:</strong> Could we make the product name larger on the hero image?</p>}
                    <div className={styles.choices}>
            <button type="button" onClick={() => setDecision("changes")}>Request changes</button>
            <button type="button" className={styles.primary} onClick={() => setDecision("approve")}>Approve version 1</button>
          </div>
          {decision === "approve" && <div>
            <p>This sample approval covers both images in version 1.</p>
            <button type="button" onClick={() => setDecision(undefined)}>Cancel</button>{" "}
            <button type="button" className={styles.primary} onClick={() => setDecision("approved")}>Confirm sample approval</button>
          </div>}
          {decision === "changes" && <form onSubmit={(event) => {
            event.preventDefault();
            setDecision("requested");
          }}>
            <p>Tap the image to add numbered marks, or type your feedback below.</p>
            {activeMarks.map((mark, index) => <label className={styles.feedbackLabel} key={index}>
              Mark {index + 1}
              <textarea required value={mark.note} onChange={(event) => {
                const note = event.target.value;
                setMarks((items) => items.map((item) => item === mark ? { ...item, note } : item));
              }} />
              <button type="button" onClick={() => setMarks(marks.filter((item) => item !== mark))}>Remove mark {index + 1}</button>
            </label>)}
            <label className={styles.feedbackLabel}>General feedback<textarea value={general} onChange={(event) => setGeneral(event.target.value)} /></label>
            {incompleteImage !== undefined && incompleteImage !== image && <p>
              Add a note for each mark on {artwork[incompleteImage].title}.{" "}
              <button type="button" onClick={() => setImage(incompleteImage)}>Open image</button>
            </p>}
            <button type="button" onClick={() => setDecision(undefined)}>Cancel</button>{" "}
            <button type="submit" className={styles.flatAction} disabled={(!general.trim() && !marks.length) || marks.some((mark) => !mark.note.trim())}>Submit sample feedback</button>
          </form>}
          {decision === "approved" && <p role="status">Sample approval recorded. Final delivery follows payment verification.</p>}
          {decision === "requested" && <p role="status">Sample feedback recorded. The next version will return here for review.</p>}
        </div>
      </div>,
      "Request meeting": <MeetingRequest />,
      Payment: <section className={styles.meeting} aria-label="Example payment">
        <h3>Project payment</h3>
        <p role="status"><strong>{payment === "outstanding" ? "Sample outstanding balance: $150.00" :
          payment === "paid" ? "Sample payment verified · Awaiting studio release" : "Sample files released"}</strong></p>
        {payment === "released" ? <DeliveryPreview title="Final artwork" files={artwork.map((item) => ({
          id: item.src, label: item.title, format: "WebP", image: item.src, href: item.src,
        }))} /> : <>
          <p>Downloads appear after payment is verified and the studio releases the final files.</p>
          {payment === "outstanding"
            ? <button type="button" className={styles.flatAction} onClick={() => setPayment("paid")}>Simulate payment</button>
            : <button type="button" className={styles.flatAction} onClick={() => setPayment("released")}>Simulate studio release</button>}
        </>}
      </section>,
    }}</PortalSections>
  </section>;
}





