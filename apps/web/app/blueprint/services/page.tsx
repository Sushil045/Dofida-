import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import { publicMetadata } from "../../seo";
import { onRequestLine, studioAreas } from "../../../src/service-catalog";
import EditorialHeader from "../EditorialHeader";
import ServiceAccordion from "./ServiceAccordion";
import home from "../home.module.css";
import work from "../work/work.module.css";
import styles from "./services.module.css";

export const metadata: Metadata = publicMetadata("/services", "Creative services", "Explore brand identity, packaging, product visuals, motion, print, illustration and 3D, copy and deck design.");

const categories = {
  graphics: { title: "Product visuals", description: "Give shoppers a clear picture of what they’re buying." },
  motion: { title: "Motion & video", description: "Show how it works, how it moves and what makes it distinctive." },
  brand: { title: "Brand identity", description: "A logo, look and rules your whole brand can grow from." },
  packaging: { title: "Packaging & labels", description: "Boxes, labels and inserts that sell on the shelf and at the door." },
  print: { title: "Print & collateral", description: "Catalogs, brochures, stationery and displays, ready for the printer." },
  illustration: { title: "Illustration & 3D", description: "Drawn and modeled visuals made for your product." },
  content: { title: "Copy, decks & digital", description: "Words, decks, pages and posts that carry the brand." },
  listings: { title: "Listings & catalogs", description: "Make your products easier to find, compare and understand." },
  stores: { title: "Stores & websites", description: "Build the place where customers explore and buy." },
  growth: { title: "Marketing & growth", description: "Plan campaigns and improve the journeys they lead to." },
  operations: { title: "Commerce operations", description: "Set up the workflows customers rely on after purchase." },
} as const;

const examples: Partial<Record<string, string>> = {
  "listing-images": "fortune-dishwasher",
  "a-plus": "demezcla-clay-mask",
  "posters-banners": "brahm-aura",
  "product-films": "kinetic-form",
};

export default function ServicesPage() {
  return (
    <div className={home.page}>
      <a className={home.skip} href="#services-main">Skip to content</a>
      <EditorialHeader />
      <main id="services-main" className={home.frame} tabIndex={-1}>
        <header className={`${work.masthead} ${styles.intro}`}>
          <h1>Creative <em>services.</em></h1>
          <p>Brand identity, packaging, product visuals, motion, print, illustration and 3D, copy and decks.</p>
        </header>
        <section className={styles.directory} aria-labelledby="service-directory">
          <div className={styles.directoryHeading}>
            <h2 id="service-directory">Explore <em>services.</em></h2>
            <a className={home.textLink} href="/work">See examples in Work <span aria-hidden="true">↗</span></a>
          </div>
          <ServiceAccordion className={styles.categories}>
            {studioAreas.map(group => (
              <details name="dofida-service-category" id={`service-${group.id}`} className={styles.category} key={group.id} data-area={group.id} suppressHydrationWarning>
                <summary className={styles.categoryHeader}>
                  <span className={styles.categoryCopy}>
                    <span className={styles.categoryTitle}>{categories[group.id].title}</span>
                    <span className={styles.categoryDescription}>{categories[group.id].description}</span>
                  </span>
                  <span className={styles.categoryCount}>{group.services.length} services</span>
                  <span className={styles.categoryIcon} aria-hidden="true" />
                </summary>
                <div className={styles.rows}>
                  {group.services.map(service => (
                    <article key={service.id} id={`capability-${service.id}`} className={styles.row}>
                      <h3>{service.title}</h3>
                      <div className={styles.rowBody}>
                        <div><h4>Deliverables</h4><ul>{service.outputs.map(output => <li key={output}>{output}</li>)}</ul></div>
                        <div><h4>What we need from you</h4><p>{service.input}</p>
                          <div className={styles.rowActions}>
                            <a className={home.textLink} href={`/services/${service.id}`} aria-label={`View details for ${service.title}`}>Service details</a>
                            {examples[service.id] && <a className={home.textLink} href={`/work/${examples[service.id]}`} aria-label={`See an example of ${service.title}`}>See example</a>}
                            <a className={styles.briefAction} href={`/start?service=${service.id}`} aria-label={`Start a brief for ${service.title}`}>Start brief <span aria-hidden="true">↗</span></a>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </details>
            ))}
          </ServiceAccordion>
          <p className={styles.categoryDescription}><a href="/start?mode=custom">{onRequestLine}</a></p>
        </section>

        <section className={styles.scope} aria-labelledby="scope-heading">
          <h2 id="scope-heading">Start with <em>a clear scope.</em></h2>
          <p>Your proposal sets the scope, timing and usage rights. Platform work requires approved access.</p>
          <a className={home.textLink} href="/pricing">See what shapes your quote</a>
        </section>
        <section className={home.closing} aria-labelledby="services-cta">
          <h2 id="services-cta">What are you <em>making next?</em></h2>
          <a className={home.button} data-magnetic href="/start">Start a project <span aria-hidden="true">↗</span></a>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}
