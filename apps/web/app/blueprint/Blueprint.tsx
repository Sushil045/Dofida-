"use client";
import StudioFooter from "./StudioFooter";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { projects } from "../../src/data";
import { DeliverableExplorer, ExampleDelivery, FeaturedWork } from "./HomeShowcases";
import styles from "./home.module.css";
import EditorialHeader from "./EditorialHeader";
import { rateGroups } from "./pricing/rates";

const services = [
  { title: "Improve a product listing", description: "Product images and feature graphics that make the details clear.", href: "/services/listing-images" },
  { title: "Build a campaign", description: "Artwork for ads, banners and the places your campaign needs to show up.", href: "/services/posters-banners" },
  { title: "Visualize a product", description: "Photography and rendering for products you want customers to see up close.", href: "/services/photography-rendering" },
];

const process = [
  ["Brief", "Tell us what you’re launching."],
  ["Scope", "Agree the files, timing and review rounds."],
  ["Design and review", "Review the work and share feedback."],
  ["Delivery", "Receive the agreed files once the project is ready for release."],
];

export default function Blueprint() {
  const [divider, setDivider] = useState(50);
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
  const [product] = projects;

  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#home-main">Skip to content</a>
      <EditorialHeader />

      <main id="home-main" className={styles.frame} tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.heroCopy}>
            <h1 id="home-title"><span>Graphic design</span><em ref={tagline}>for products sold online.</em></h1>
            <div className={styles.heroDetails}>
            <p>Listing images, product films and campaign graphics.</p>
            <div className="df:flex df:flex-wrap df:items-center df:gap-5">
              <a className={styles.button} href="/start">Start a project <span aria-hidden="true">↗</span></a>
              <a className={styles.textLink} href="#selected-work">View work</a>
            </div>
            </div>
          </div>
          <figure className={styles.study}>
            <div className={styles.artwork}
              onPointerMove={event => {
                if (event.pointerType !== "mouse") return;
                const bounds = event.currentTarget.getBoundingClientRect();
                if (bounds.width) setDivider(Math.round(Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)) * 100));
              }}
              style={{ "--comparison-divider": `${divider}%` } as CSSProperties}>
              <img src="/assets/hero-soft-form-before.webp"
                alt="Plain studio packshot of the Soft Form lavender pump bottle"
                width="768" height="768" fetchPriority="high" />
              <div className={styles.listingVisual} aria-hidden="true">
                <img src="/assets/hero-soft-form-after.webp" alt="" width="768" height="768" />
              </div>
              <div className={styles.comparisonLabels} aria-hidden="true">
                {divider > 15 && <span>Without Dofida</span>}
                {divider < 85 && <span className={styles.afterLabel}>With Dofida</span>}
              </div>
              <span className={styles.divider} aria-hidden="true"><span>↔</span></span>
              <input className={styles.comparisonInput} type="range" min="0" max="100" value={divider}
                aria-label="Before and after divider" aria-valuetext={`${100 - divider}% with Dofida visible`}
                onChange={(event) => setDivider(event.currentTarget.valueAsNumber)} />
            </div>
            <figcaption className={styles.studyBar}>
              <a href={`/blueprint/work/${product.slug}`}>Soft Form · Oat + Vanilla Body Wash</a>
              <div className={styles.switch} role="group" aria-label="Product image layers">
                <button type="button" aria-pressed={divider === 100} onClick={() => setDivider(100)}>Without Dofida</button>
                <button type="button" aria-pressed={divider === 50} onClick={() => setDivider(50)}>Compare both</button>
                <button type="button" aria-pressed={divider === 0} onClick={() => setDivider(0)}>With Dofida</button>
              </div>
            </figcaption>
          </figure>
        </section>

        <section id="selected-work" className={styles.section} aria-labelledby="work-title">
          <div className={styles.sectionHead}>
            <h2 id="work-title">Selected <em>work</em></h2>
            <a className={styles.textLink} href="/blueprint/work">View all work</a>
          </div>
          <FeaturedWork />
        </section>

        <section className={styles.section} aria-labelledby="services-title">
          <div className={styles.sectionHead}>
            <h2 id="services-title">What are you <em>working on?</em></h2>
            <a className={styles.textLink} href="/blueprint/services">All services</a>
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
          <div className={styles.sectionHead}><h2 id="process-title">How projects <em>run</em></h2></div>
          <ol className={`${styles.process} df:grid df:gap-6 df:sm:grid-cols-2 df:lg:grid-cols-4`}>
            {process.map(([title, description]) => <li key={title}><h3>{title}</h3><p>{description}</p></li>)}
          </ol>
        </section>

        <section className={styles.section} aria-labelledby="delivery-title">
          <div className={styles.sectionHead}>
            <h2 id="delivery-title">Inside an <em>example delivery</em></h2>
          </div>
          <ExampleDelivery />
        </section>

        <section className={styles.quote} aria-labelledby="quote-title">
          <h2 id="quote-title">What shapes <em>your quote</em></h2>
          <div>
            <p>Deliverables, formats and deadline shape your quote.</p>
            <a className={styles.textLink} href="/blueprint/pricing">Explore pricing</a>
          </div>
        </section>

        <section className={styles.closing} aria-labelledby="closing-title">
          <h2 id="closing-title">Tell us <em>what you’re launching.</em></h2>
          <div className="df:flex df:flex-wrap df:items-center df:gap-5">
            <a className={styles.button} href="/start">Start a project <span aria-hidden="true">↗</span></a>
            <a className={styles.textLink} href="/contact">Contact the studio</a>
          </div>
        </section>
      </main>

      <StudioFooter />
    </div>
  );
}
