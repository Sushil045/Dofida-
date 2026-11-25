import { PortalExample } from "../../../src/PortalSections";
import StudioShell from "../../blueprint/StudioShell";
import styles from "../../blueprint/studio-shell.module.css";

export const metadata = { title: "Example project", robots: { index: false, follow: true } };

export default function ExampleProject() {
  return (
    <StudioShell>
      <div className={styles.portalLayout}>
        <a className="quiet-link" href="/live">← Back to project sign-in</a>
        <PortalExample />
      </div>
    </StudioShell>
  );
}
