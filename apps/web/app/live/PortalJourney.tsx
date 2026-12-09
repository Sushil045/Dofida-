"use client";

import { useEffect, useState } from "react";
import { processSteps } from "../../src/process-steps";
import styles from "./journey.module.css";

const artwork = "/assets/work-collection/fortune-dishwasher/01.webp";
const status = ["Brief confirmed", "In design · Version 1", "2 designs ready for your review", "Final files ready"];

function Screen({ stage }: { stage: number }) {
  if (stage === 0) return (
    <ul className={styles.checklist}>
      {["5 listing images", "1 A+ Content set", "Marketplace: Amazon", "Deadline agreed"].map((item, index) =>
        <li key={item} style={{ animationDelay: `${index * 140}ms` }}><span aria-hidden="true">✓</span>{item}</li>)}
    </ul>
  );
  if (stage === 3) return (
    <ul className={styles.files}>
      {["main-image.jpg", "feature-graphic-01.jpg", "feature-graphic-02.jpg", "a-plus-module.png"].map((file, index) =>
        <li key={file} style={{ animationDelay: `${index * 120}ms` }}><span>{file}</span><span aria-hidden="true">↓</span></li>)}
    </ul>
  );
  return (
    <div className={styles.art} data-stage={stage}>
      <img src={artwork} alt="" width={970} height={600} />
      {stage === 2 && <><i className={styles.pin} style={{ left: "30%", top: "38%" }} /><i className={styles.pin} style={{ left: "72%", top: "62%", animationDelay: "400ms" }} /></>}
    </div>
  );
}

export default function PortalJourney() {
  const [stage, setStage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setStage(current => (current + 1) % processSteps.length), 3600);
    return () => clearTimeout(timer);
  }, [stage, paused]);

  return (
    <section className={styles.journey} aria-labelledby="journey-title" data-spotlight
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <h2 id="journey-title">Your project, <em>live.</em></h2>
      <p className={styles.lede}>One link shows where your project stands, from brief to final files.</p>
      <div className={styles.track} role="group" aria-label="Project stages">
        <span className={styles.fill} style={{ scale: `${(stage + 1) / processSteps.length} 1` }} aria-hidden="true" />
        {processSteps.map(([title], index) => (
          <button key={title} type="button" aria-pressed={index === stage} data-done={index < stage || undefined}
            onClick={() => setStage(index)}>
            <span aria-hidden="true">{index < stage ? "✓" : index + 1}</span>{title}
          </button>
        ))}
      </div>
      <div className={styles.window} data-tilt>
        <div className={styles.bar} aria-hidden="true"><i /><i /><i /><span>Dofida Live · how it works</span></div>
        <div className={styles.body} key={stage}>
          <p className={styles.status} role="status"><span aria-hidden="true" />{status[stage]}</p>
          <Screen stage={stage} />
          <p className={styles.caption}>{processSteps[stage][1]}</p>
        </div>
      </div>
    </section>
  );
}
