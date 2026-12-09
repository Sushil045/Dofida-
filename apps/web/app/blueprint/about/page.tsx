import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import { publicMetadata } from "../../seo";
import EditorialHeader from "../EditorialHeader";
import home from "../home.module.css";
import styles from "./about.module.css";

export const metadata: Metadata = publicMetadata("/about", "About", "Meet the designer, founder of Dofida, and see how studio projects run from brief to final delivery.");

export default function AboutPage() {
  return (
    <div className={home.page}>
      <a className={home.skip} href="#about-main">Skip to content</a>
      <EditorialHeader />
      <main id="about-main" className={home.frame} tabIndex={-1}>
        <header className={styles.hero}>
          <div className={styles.intro}>
            <h1>the designer <em>Gour.</em></h1>
            <p>the designer founded Dofida, an India-based creative studio for brands selling online. She has three years of graphic design experience and has worked with international clients on product listings, storefront graphics and campaigns.</p>
            <div className={styles.profileLinks}>
              <a className={home.button} data-magnetic href="/work/fortune-dishwasher">See the Fortune project</a>
              <a className={styles.profileLink} href="[profile link removed]">the designer on LinkedIn</a>
            </div>
          </div>
          <figure className={styles.figure}>
            <img src="/assets/[founder photo]" alt="the designer, founder of Dofida" width={640} height={640} fetchPriority="high" />
          </figure>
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

