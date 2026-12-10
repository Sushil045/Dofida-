"use client";

import { useState } from "react";
import styles from "./showcases.module.css";
import artwork from "./work/collection.json";

// A real delivered image from work/collection.json, picked by project and image number.
function pick(slug: string, index: number) {
  const item = artwork.find(entry => entry.slug === slug)!;
  const image = item.images[index];
  return { slug, title: item.title, category: item.label, image: image.src, width: image.width, height: image.height,
    alt: `${item.title}, ${item.label.toLowerCase()} by Dofida` };
}

// Strongest work first, each opening on its best image. Aaurash is left out: its files are only 533px wide.
const featuredProjects = [
  pick("brahm-aura", 1), pick("great-hornbill", 2), pick("fortune-dishwasher", 3),
  pick("tezron-red-cable", 0), pick("demezcla-clay-mask", 0),
];

const deliverables = [
  { id: "listing", label: "Listing image", service: "/services/listing-images", work: pick("great-hornbill", 0),
    use: "An image for the product gallery that makes the product easy to recognize." },
  { id: "story", label: "A+ content", service: "/services/a-plus", work: pick("demezcla-clay-mask", 1),
    use: "A product story module for the detail page, showing how the product is used and why it works." },
  { id: "campaign", label: "Campaign graphic", service: "/services/posters-banners", work: pick("brahm-aura", 0),
    use: "A wide creative composition for a campaign or storefront banner." },
] as const;

type Deliverable = (typeof deliverables)[number];

function ProductComposition({ item }: { item: Deliverable }) {
  const { work } = item;
  return (
    <figure className={styles.composition} key={item.id}>
      <a href={`/work/${work.slug}`} aria-label={`Open ${work.title} case study`}>
        <img src={work.image} alt={work.alt} width={work.width} height={work.height} loading="lazy" />
      </a>
      <figcaption><strong>{work.title}</strong><span>{work.category}</span></figcaption>
    </figure>
  );
}

export function FeaturedWork() {
  const [selected, select] = useState(0);
  const project = featuredProjects[selected];
  const [showReveal, setShowReveal] = useState(false);
  function choose(index: number) {
    if (index === selected) return;
    setShowReveal(true);
    select(index);
  }

  return (
    <div className={styles.featured}>
      <div className={styles.projectIndex} role="group" aria-label="Choose a featured project">
        {featuredProjects.map((item, index) => (
          <button key={item.slug} type="button" aria-pressed={index === selected}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") choose(index);
            }}
            onFocus={() => choose(index)} onClick={() => choose(index)}>
            <span>{item.title}<small>{item.category}</small></span>
          </button>
        ))}
      </div>
      <article className={styles.featuredProject} aria-labelledby="featured-project-title">
        <a className={styles.featuredImage} data-tilt href={`/work/${project.slug}`} aria-label={`Open ${project.title} case study`}>
          <div key={project.slug} className={styles.imageReveal} data-reveal={showReveal}>
            <img src={project.image} alt={project.alt} data-dofida-case-image={project.slug}
            width={project.width} height={project.height} loading="lazy" />
            <span aria-hidden="true" className={styles.revealBands}><i /><i /><i /></span>
          </div>
        </a>
        <div className={styles.projectNote}>
          <div><h3 id="featured-project-title">{project.title}</h3><p>{project.category}</p></div>
          <a className={styles.detailLink} href={`/work/${project.slug}`}>Read case study <span aria-hidden="true">↗</span></a>
        </div>
      </article>
    </div>
  );
}

export function DeliverableExplorer({ initialSelection = 0 }: { initialSelection?: number }) {
  const [selected, select] = useState(initialSelection);
  const item = deliverables[selected];

  return (
    <div className={styles.explorer}>
      <div className={styles.formatChoices} role="group" aria-label="Choose a deliverable format">
        {deliverables.map((option, index) => (
          <button key={option.id} type="button" aria-pressed={index === selected}
            onClick={() => select(index)}>{option.label}</button>
        ))}
      </div>
      <ProductComposition item={item} />
      <div className={styles.explorerNote} aria-live="polite">
        <p>{item.use}</p>
        <a className={styles.detailLink} href={item.service}>Explore {item.label.toLowerCase()} services <span aria-hidden="true">↗</span></a>
      </div>
    </div>
  );
}
