import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import { rateGroups } from "./rates";
import EditorialHeader from "../EditorialHeader";
import home from "../home.module.css";
import "../home-utilities.css";
import styles from "./pricing.module.css";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Compare starting scopes for ecommerce creative and prepare a brief for a tailored proposal.",
  robots: { index: false, follow: false },
};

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
          {rateGroups.map(group => <a key={group.id} href={`#pricing-${group.id}`}>{group.title}</a>)}
        </nav>
        <section className={styles.scopes} aria-label="Bundles and custom projects">
          <div className="df:grid df:grid-cols-1 df:md:grid-cols-3">
            <article className={styles.scope}>
              <h2>5-image listing pack</h2>
              <p><strong>$179.40</strong></p>
              <a className={styles.action} href="/contact" aria-label="Ask about the 5-image listing pack">Ask about this bundle <span className={styles.arrow} aria-hidden="true" /></a>
            </article>
            <article className={styles.scope}>
              <h2>Listing visuals + A+ Content</h2>
              <p>From <strong>$449.40</strong></p>
              <a className={styles.action} href="/contact" aria-label="Ask about the listing visuals and A+ Content bundle">Ask about this bundle <span className={styles.arrow} aria-hidden="true" /></a>
            </article>
            <article className={styles.scope}>
              <h2>Custom project</h2>
              <p>Combine services in one quote.</p>
              <a className={styles.action} href="/start?mode=custom">Build a custom brief <span className={styles.arrow} aria-hidden="true" /></a>
            </article>
          </div>
        </section>
        {rateGroups.map(group => (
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
