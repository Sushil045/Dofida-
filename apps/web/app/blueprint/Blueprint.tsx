"use client";
import StudioFooter from "./StudioFooter";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { projects } from "../../src/data";
import { DeliverableExplorer, FeaturedWork } from "./HomeShowcases";
import styles from "./home.module.css";
import EditorialHeader from "./EditorialHeader";
import { rateGroups } from "./pricing/rates";

// Brand names of the real projects in work/collection.json, linking to their case studies.
const brands = [
  ["fortune-dishwasher", "Fortune"], ["great-hornbill", "Great Hornbill"], ["temperia-hair", "Temperia"],
  ["tru-basic", "TRU BASIC"], ["demezcla-clay-mask", "DeMezcla"], ["tezron-red-cable", "Tezron"],
  ["zuvaydi-makhana", "Zuvaydi"], ["brahm-aura", "Brahm Aura"], ["aaurash", "Aaurash"], ["healthy-land", "Healthy Land"],
] as const;

const services = [
  { title: "Improve a product listing", description: "Product images and feature graphics that make the details clear.", href: "/services/listing-images" },
  { title: "Build a campaign", description: "Artwork for ads, banners and the places your campaign needs to show up.", href: "/services/posters-banners" },
  { title: "Visualize a product", description: "Photography and rendering for products you want customers to see up close.", href: "/services/photography-rendering" },
];

// Homepage copy of the four process steps, each with how AI is used in it.
const workSteps = [
  ["Brief", "Your product, your audience, your goals. One shared starting point.",
    "AI turns your notes and listing into a structured brief and checks it for gaps."],
  ["Create", "A considered visual direction, developed one deliverable at a time.",
    "AI explores many directions and scenes in hours, not days. Designers choose, direct and finish each one."],
  ["Review", "See the work, leave clear feedback and shape the next version.",
    "Your feedback turns into precise revisions, so new versions come back faster."],
  ["Deliver", "Approved files, named and organized for the places they need to go.",
    "Every approved image is resized and exported for each marketplace and ad format."],
] as const;

export default function Blueprint() {
  const [divider, setDivider] = useState(50);
  const comparison = useRef({ current: 50, target: 50, frame: 0, timers: [] as number[] });
  // Glide the divider toward a target instead of jumping, so pointer and button changes read as one motion.
  function aimDivider(target: number, immediate = false) {
    const state = comparison.current;
    state.target = target;
    if (immediate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.current = target;
      setDivider(target);
      return;
    }
    if (state.frame) return;
    const step = () => {
      const gap = state.target - state.current;
      state.current = Math.abs(gap) < .15 ? state.target : state.current + gap * .14;
      setDivider(Math.round(state.current * 10) / 10);
      state.frame = state.current === state.target ? 0 : requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  }
  function dividerAt(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return bounds.width ? Math.round(Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)) * 1000) / 10 : comparison.current.target;
  }
  function stopIntro() {
    comparison.current.timers.forEach(clearTimeout);
    comparison.current.timers = [];
  }
  useEffect(() => {
    const state = comparison.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Opening reveal: start on the plain packshot, wipe across to the finished listing, then settle on the comparison.
    state.current = 100;
    setDivider(100);
    state.timers = [window.setTimeout(() => aimDivider(6), 650), window.setTimeout(() => aimDivider(50), 1900)];
    return () => { state.timers.forEach(clearTimeout); cancelAnimationFrame(state.frame); };
  }, []);
  const [product] = projects;
  const [serviceIndex, setServiceIndex] = useState(0);
  const selectedService = services[serviceIndex];
  const startingPrice = rateGroups[0].rates.find(([id]) => selectedService.href === `/services/${id}`)?.[2];
  const tagline = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const line = tagline.current;
    if (!line) return;
    try {
      const key = "dofida:hero-line-settled";
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    line.dataset.entrance = "settle";
  }, []);

  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#home-main">Skip to content</a>
      <EditorialHeader />

      <main id="home-main" className={styles.frame} tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.heroCopy}>
            <h1 id="home-title"><span>Graphic design</span><em ref={tagline}>for products sold online.</em></h1>
            <div className={styles.heroDetails}>
            <div className="df:flex df:flex-wrap df:items-center df:gap-5">
              <a className={styles.button} data-magnetic href="/start">Start a project <span aria-hidden="true">↗</span></a>
              <a className={styles.textLink} href="#selected-work">View work</a>
            </div>
            </div>
          </div>
          <figure className={styles.study}>
            <div className={styles.artwork}
              // Press and drag (mouse, pen or finger) moves the divider; hovering alone does nothing.
              onPointerDown={event => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                stopIntro();
                aimDivider(dividerAt(event), true);
              }}
              onPointerMove={event => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) aimDivider(dividerAt(event), true);
              }}
              // Stop the browser from dragging the photo itself, which would cancel the slide.
              onDragStart={event => event.preventDefault()}
              style={{ "--comparison-divider": `${divider}%` } as CSSProperties}>
              <img src="/assets/hero-soft-form-before.webp"
                alt="Plain studio packshot of the unbranded lavender Soft Form pump bottle"
                width="768" height="768" fetchPriority="high" />
              <div className={styles.listingVisual} aria-hidden="true">
                <img src="/assets/hero-soft-form-after.webp" alt="" width="768" height="768" />
              </div>
              <div className={styles.comparisonLabels} aria-hidden="true">
                {divider > 15 && <span>Without Dofida</span>}
                {divider < 85 && <span className={styles.afterLabel}>With Dofida</span>}
              </div>
              <span className={styles.divider} aria-hidden="true"><span>↔</span></span>
              <span className={styles.conceptLabel}>Studio concept · Soft Form body wash</span>
              <input className={styles.comparisonInput} type="range" min="0" max="100" value={divider}
                aria-label="Before and after divider" aria-valuetext={`${100 - divider}% with Dofida visible`}
                onChange={(event) => { stopIntro(); aimDivider(event.currentTarget.valueAsNumber, true); }} />
            </div>
            <figcaption className={styles.studyBar}>
              <p className={styles.heroExperience}><b>3 years</b> designing for brands that sell online</p>
              <ul className={styles.heroServices} aria-label="What we design">
                <li><a href="/services/listing-images">Listing images</a></li>
                <li><a href="/services/product-films">Product films</a></li>
                <li><a href="/services/posters-banners">Campaign graphics</a></li>
              </ul>
            </figcaption>
          </figure>
        </section>

        <section className={styles.brands} aria-labelledby="brands-title">
          <h2 id="brands-title">Brands designed for</h2>
          <div className={styles.marquee}>
            <ul>{brands.map(([slug, name]) => <li key={slug}><a href={`/work/${slug}`}>{name}</a></li>)}</ul>
            {/* Visual duplicate for a seamless loop; hidden from screen readers and keyboard. */}
            <ul aria-hidden="true">{brands.map(([slug, name]) => <li key={slug}><a href={`/work/${slug}`} tabIndex={-1}>{name}</a></li>)}</ul>
          </div>
        </section>

        <section id="selected-work" className={styles.section} aria-labelledby="work-title">
          <div className={styles.sectionHead}>
            <h2 id="work-title">Selected <em>work</em></h2>
            <a className={styles.textLink} href="/work">View all work</a>
          </div>
          <FeaturedWork />
        </section>

        <section className={styles.sampleBand} aria-labelledby="sample-title">
          <div>
            <p className={styles.sampleKicker}>Free sample</p>
            <h2 id="sample-title">See your product <em>before you pay.</em></h2>
            <p>Send us one product and we’ll design one listing image for it, free. No payment details, no obligation.</p>
          </div>
          <a className={styles.button} data-magnetic href="/sample">Get a free sample <span aria-hidden="true">↗</span></a>
        </section>

        <section className={styles.section} aria-labelledby="services-title">
          <div className={styles.sectionHead}>
            <h2 id="services-title">What are you <em>working on?</em></h2>
            <a className={styles.textLink} href="/services">All services</a>
          </div>
          <div className={styles.serviceSelector}>
            <div className={styles.serviceChoices} role="group" aria-label="Choose a project goal">
              {services.map((service, index) => (
                <button key={service.href} type="button" aria-pressed={index === serviceIndex}
                  onClick={() => setServiceIndex(index)}>
                  {service.title}
                </button>
              ))}
            </div>
            <div className={styles.serviceDetail} aria-live="polite">
              <h3 key={selectedService.href}>{selectedService.title}</h3>
              <p>{selectedService.description}</p>
              {startingPrice && <p>From {startingPrice} USD</p>}
              <a className={styles.textLink} href={selectedService.href}>Explore this service</a>
            </div>
          </div>
          <DeliverableExplorer key={serviceIndex} initialSelection={serviceIndex === 1 ? 2 : 0} />
        </section>

        <section className={styles.section} aria-labelledby="process-title">
          <div className={styles.sectionHead}>
            <h2 id="process-title">How we <em>work</em></h2>
            <a className={styles.textLink} href="/process">See the full process</a>
          </div>
          <ol className={styles.steps}>
            {workSteps.map(([title, text, ai], index) => (
              <li key={title}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                <p className={styles.stepAi}><b>With AI</b>{ai}</p>
              </li>
            ))}
          </ol>
          <p className={styles.stepsNote}>
            AI does the repetitive work so our designers spend their time on direction and finish. Every step happens in the <a href="/live">Client portal</a>: you see each version, leave feedback on it and download the approved files. Not sure yet? <a href="/sample">Get one free sample image</a> first.
          </p>
        </section>

        <section className={styles.closing} aria-labelledby="closing-title">
          <h2 id="closing-title">Tell us <em>what you’re launching.</em></h2>
          <div className="df:flex df:flex-wrap df:items-center df:gap-5">
            <a className={styles.button} data-magnetic href="/start">Start a project <span aria-hidden="true">↗</span></a>
            <a className={styles.textLink} href="/sample">Get a free sample</a>
            <a className={styles.textLink} href="/pricing">See pricing</a>
          </div>
        </section>
      </main>

      <StudioFooter />
    </div>
  );
}

