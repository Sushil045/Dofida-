import styles from "./home.module.css";

export default function StudioFooter() {
  return <footer className={`${styles.frame} ${styles.footer}`}>
    <a className={styles.logo} href="/blueprint" aria-label="Dofida home">Dofida.</a>
    <nav aria-label="Footer navigation">
      <a href="/contact">Contact</a><a href="/process">Process</a>
      <a href="/privacy">Privacy</a><a href="/terms">Terms</a>
      <a href="/refunds">Refunds</a><a href="/accessibility">Accessibility</a>
      <a href="/live">Client portal</a>
    </nav>
  </footer>;
}
