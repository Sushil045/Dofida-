import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import { publicMetadata } from "../../seo";
import { rateGroups } from "./rates";
import { listingBundles, onRequestLine } from "../../../src/service-catalog";

// rateGroups lists the studio areas (visuals, motion) first; the rest are on request.
const studioRates = rateGroups.slice(0, 2);
import EditorialHeader from "../EditorialHeader";
import home from "../home.module.css";
import "../home-utilities.css";
import styles from "./pricing.module.css";
import PriceEstimator from "./PriceEstimator";

export const metadata: Metadata = publicMetadata("/pricing", "Pricing", "Compare starting scopes for ecommerce creative and prepare a brief for a tailored proposal.");

const paymentSteps = {
  Proposal: "Confirm your price, files, usage rights and timing.",
  Deposit: "Production starts after the deposit.",
  "Final balance": "Approve the work, then pay the balance to receive your files.",
};

export default function PricingPage() {
  return (
    <div className={home.page}>
      <a className={home.skip} href="#pricing-main">Skip to content</a>
      <EditorialHeader />
      <main id="pricing-main" className={home.frame} tabIndex={-1}>
        <header className={styles.hero}>
          <h1>Pricing</h1>
          <p>Starting prices in USD. Your proposal confirms the final scope and price.</p>
        </header>
        <nav className={styles.categoryNav} aria-label="Pricing categories">
          {studioRates.map(group => <a key={group.id} href={`#pricing-${group.id}`}>{group.title}</a>)}
        </nav>
        <section className={styles.scopes} aria-label="Bundles and custom projects">
          <div className="df:grid df:grid-cols-1 df:md:grid-cols-3">
            {listingBundles.map(bundle => (
              <article className={styles.scope} data-spotlight key={bundle.id}>
                <h2>{bundle.title}</h2>
                <p><strong>{bundle.price}</strong></p>
                <a className={styles.action} href={`/start?package=${bundle.id}`} aria-label={`Start with ${bundle.title}`}>Start with this pack <span className={styles.arrow} aria-hidden="true" /></a>
              </article>
            ))}
            <article className={styles.scope} data-spotlight>
              <h2>Custom project</h2>
              <p>Combine services in one quote.</p>
              <a className={styles.action} href="/start?mode=custom">Build a custom brief <span className={styles.arrow} aria-hidden="true" /></a>
            </article>
          </div>
        </section>
        <PriceEstimator />
        {studioRates.map(group => (
          <section className={styles.rateGroup} key={group.id} id={`pricing-${group.id}`} aria-labelledby={`title-${group.id}`}>
            <h2 id={`title-${group.id}`}>{group.title}</h2>
            <ul className={styles.rateList}>
              {group.rates.map(([id, title, price, scope]) => (
                <li key={id} className={styles.rate}>
                  <div><h3>{title}</h3><p>{scope}</p></div>
                  <span className={styles.ratePrice}>From <strong>{price}</strong></span>
                  <a href={`/start?service=${id}`} aria-label={`Start a brief for ${title}`}>Start brief</a>
                </li>
              ))}
            </ul>
            {group.note && <p className={styles.rateNote}>{group.note}</p>}
          </section>
        ))}
        <p className={styles.rateNote}><a href="/start?mode=custom">{onRequestLine}</a></p>
        <section className={styles.terms} aria-labelledby="pricing-terms">
          <h2 id="pricing-terms">How payment works</h2>
          <dl>
            {Object.entries(paymentSteps).map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}
