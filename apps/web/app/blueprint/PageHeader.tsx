import HeaderLinks from "./HeaderLinks";
import styles from "./blueprint.module.css";

export default function PageHeader() {
  return <header className={styles.header} data-scrolled="false" data-intro="done">
    <a className={styles.logo} href="/blueprint" aria-label="Dofida home">DOFIDA</a>
    <nav className={styles.nav} aria-label="Main navigation">
      <HeaderLinks />
      <div className={styles.actions}>
        <a href="/live">Client portal</a>
        <a className={styles.start} href="/start">Start a project</a>
      </div>
    </nav>
  </header>;
}
