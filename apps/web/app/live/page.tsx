import { LiveAuth } from "../../src/LiveAuth";
import StudioShell from "../blueprint/StudioShell";
import styles from "../blueprint/studio-shell.module.css";
import { sessionConfig } from "../session-proxy";
import PortalJourney from "./PortalJourney";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dofida Live", robots: { index: false, follow: true } };

export default async function Live({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const { auth } = await searchParams;

  return (
    <StudioShell>
      <div className={styles.portalLayout}>
        <LiveAuth invalidLink={auth === "link-invalid"} trackingFirst configured={Boolean(sessionConfig())} />
        <PortalJourney />
      </div>
    </StudioShell>
  );
}


