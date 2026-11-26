import StudioFooter from "../StudioFooter";
import type { Metadata } from "next";
import EditorialHeader from "../EditorialHeader";
import home from "../home.module.css";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About",
  description: "Meet the designer, founder of Dofida, and see how studio projects run from brief to final delivery.",
  robots: { index: false, follow: false },
};

const projectSteps = [
  ["Send your brief", "Tell us what you sell, where customers see it, and what you want to improve. Share any product photography, brand guidelines or references you have."],
  ["Agree the scope", "Your proposal sets out deliverables, timing, review rounds and the project fee before design begins."],
  ["Review the designs", "See the latest version in the client portal. Mark up the artwork or write feedback, then approve the agreed version when it’s ready."],
  ["Download the final files", "After approval and verified payment, the released files appear in the Payment tab of your client portal."],
];

const paymentSteps = [
  ["Proposal", "Your proposal confirms the total price, currency and payment schedule."],
  ["Deposit", "If your proposal calls for a deposit, production begins once that payment is verified."],
  ["Final balance", "Approve the work first, then settle the remaining balance. Once payment is verified and the delivery is released, you can download the agreed files."],
];

export default function AboutPage() {
  return (
    <div className={home.page}>
      <a className={home.skip} href="#about-main">Skip to content</a>
      <EditorialHeader />
      <main id="about-main" className={home.frame} tabIndex={-1}>
        <header className={styles.hero}>
          <div className={styles.intro}>
            <p className={styles.role}>Founder of Dofida</p>
            <h1>the designer <em>Gour.</em></h1>
            <p>the designer founded Dofida, an India-based creative studio for brands selling online. She has three years of graphic design experience and has worked with international clients on product listings, storefront graphics and campaigns.</p>
            <div className={styles.profileLinks}>
              <a className={home.button} href="/blueprint/work/fortune-dishwasher">See the Fortune project</a>
              <a className={styles.profileLink} href="[profile link removed]">the designer on LinkedIn</a>
            </div>
          </div>
          <figure className={styles.figure}>
            <img src="/assets/[founder photo]" alt="the designer, founder of Dofida" width={640} height={640} fetchPriority="high" />
          </figure>
        </header>

        <section className={styles.approach} aria-labelledby="approach-title">
          <h2 id="approach-title">Your product sets <em>the direction.</em></h2>
          <div>
            <p>We use detail, sequence and motion to show how a product works.</p>
            <p>In Soft form, giving the product name its own space turns a photo into a listing visual.</p>
            <a className={styles.link} href="/blueprint/services">Explore services <span aria-hidden="true">↗</span></a>
          </div>
        </section>

        <section className={styles.process} aria-labelledby="collaboration-title">
          <h2 id="collaboration-title">From brief <em>to delivery.</em></h2>
          <ol>
            {projectSteps.map(([title, description]) => (
              <li key={title}><h3>{title}</h3><p>{description}</p></li>
            ))}
          </ol>
        </section>

        <section className={styles.process} aria-labelledby="payments-title">
          <div>
            <h2 id="payments-title">How <em>payment works.</em></h2>
            <a className={styles.link} href="/blueprint/pricing">View starting prices</a>
          </div>
          <ol>
            {paymentSteps.map(([title, description]) => (
              <li key={title}><h3>{title}</h3><p>{description}</p></li>
            ))}
          </ol>
        </section>

        <section className={home.closing} aria-labelledby="about-cta">
          <h2 id="about-cta">What are you <em>working on?</em></h2>
          <a className={home.button} href="/start">Start a project <span aria-hidden="true">↗</span></a>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}

