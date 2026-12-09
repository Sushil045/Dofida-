"use client";

import { useState } from "react";
import { projects } from "../../src/data";
import styles from "./showcases.module.css";
import artwork from "./work/collection.json";

const product = projects[0];
// One real project per service type, in collection order (shortcut: owner has not picked the featured set yet).
const featuredProjects = ["fortune-dishwasher", "great-hornbill", "demezcla-clay-mask", "brahm-aura"].map(slug => {
  const item = artwork.find(entry => entry.slug === slug)!;
  return { slug, title: item.title, category: item.label, image: item.images[0].src, alt: `${item.title}, ${item.label.toLowerCase()} by Dofida` };
});

const deliverables = [
  {
    id: "listing",
    label: "Listing image",
    service: "/services/listing-images",
    headline: "Daily body wash.",
    use: "An image for the product gallery that makes the product easy to recognize.",
    output: "Product gallery image",
    format: "JPEG",
    filename: "soft-form-listing.jpg",
  },
  {
    id: "story",
    label: "A+ content",
    service: "/services/a-plus",
    headline: "A closer look at Soft form.",
    use: "A product story module for the detail page, with room for verified features and material details.",
    output: "Product detail page module",
    format: "PNG",
    filename: "soft-form-a-plus.png",
  },
  {
    id: "campaign",
    label: "Campaign graphic",
    service: "/services/posters-banners",
    headline: "Make time for Soft form.",
    use: "A wide creative composition for a campaign or storefront banner.",
    output: "Campaign banner",
    format: "WebP",
    filename: "soft-form-campaign.webp",
  },
] as const;

type Deliverable = (typeof deliverables)[number];

function ProductComposition({ item }: { item: Deliverable }) {
  return (
    <figure className={styles.composition} data-layout={item.id} key={item.id}>
      <img src={product.image} alt={product.alt} width={1400} height={933} loading="lazy" />
      <figcaption>
        <strong>{item.headline}</strong>
      </figcaption>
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
            width={1400} height={933} loading="lazy" />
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
