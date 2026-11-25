import type { Metadata } from "next";
import OrbitPreview from "./OrbitPreview";
import styles from "./orbit.module.css";

export const metadata: Metadata = {
  title: "Orbit preview",
  robots: { index: false, follow: false },
};

export default function OrbitPage() {
  return <div className={styles.page}>
    <header className={styles.header}>
      <a className={styles.logo} href="/blueprint" aria-label="Dofida homepage">DOFIDA</a>
      <a href="/blueprint">Back to homepage ↗</a>
    </header>
    <main>
      <section className={styles.hero} aria-labelledby="orbit-title">
        <div className={styles.copy}>
          <p>Independent creative agency</p>
          <h1 id="orbit-title">Visual experiences<br /><em>beyond ordinary.</em></h1>
          <p>Product imagery, motion and digital experiences.</p>
          <a href="#orbit-work">Explore our work ↘</a>
        </div>
        <OrbitPreview />
      </section>
      <section className={styles.work} id="orbit-work" aria-labelledby="work-title">
        <div className={styles.workHeading}>
          <h2 id="work-title">Selected work</h2>
          <a href="/blueprint/work">View all work ↗</a>
        </div>
        <div className={styles.projects}>
          <a href="/work/soft-form"><img src="/assets/product-study.webp" alt="Lavender pump bottle on sculptural satin" /><span>Soft form.</span></a>
          <a href="/work/kinetic-form"><img src="/assets/motion-study.webp" alt="Blue trainer framed by translucent ribbons" /><span>Kinetic form.</span></a>
        </div>
      </section>
    </main>
  </div>;
}
