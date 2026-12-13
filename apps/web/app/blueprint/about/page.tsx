import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import { publicMetadata } from "../../seo";
import EditorialHeader from "../EditorialHeader";
import home from "../home.module.css";
import styles from "./about.module.css";

export const metadata: Metadata = publicMetadata("/about", "About", "Dofida is an India-based creative studio for brands that sell online. See how projects run from brief to final delivery.");

export default function AboutPage() {
  return (
    <div className={home.page}>
      <a className={home.skip} href="#about-main">Skip to content</a>
      <EditorialHeader />
      <main id="about-main" className={home.frame} tabIndex={-1}>
        <header className={styles.hero}>
          <div className={styles.intro}>
            <h1>About <em>Dofida.</em></h1>
            <p>Dofida is an India-based creative studio for brands that sell online. We design listing images, A+ content, campaign graphics and product films, and run every project through one client portal from brief to final files.</p>
            <div className={styles.profileLinks}>
              <a className={home.button} data-magnetic href="/services">See our services</a>
            </div>
          </div>
        </header>

        <section className={styles.approach} aria-labelledby="approach-title">
          <h2 id="approach-title">How projects <em>run.</em></h2>
          <div>
            <p>From brief to final files, every step and payment is set out before design begins.</p>
            <a className={styles.link} href="/process">See the process <span aria-hidden="true">↗</span></a>
            <a className={styles.link} href="/pricing">View starting prices <span aria-hidden="true">↗</span></a>
          </div>
        </section>

        <section className={home.closing} aria-labelledby="about-cta">
          <h2 id="about-cta">What are you <em>working on?</em></h2>
          <a className={home.button} data-magnetic href="/start">Start a project <span aria-hidden="true">↗</span></a>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}

