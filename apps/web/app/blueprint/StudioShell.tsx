import StudioFooter from "./StudioFooter";
import type { ReactNode } from "react";
import "../case-transition.css";
import EditorialHeader from "./EditorialHeader";
import NavigationMotion from "./NavigationMotion";
import home from "./home.module.css";
import styles from "./studio-shell.module.css";

export default function StudioShell({ children }: { children: ReactNode }) {
  return (
    <div className={home.page}>
      <NavigationMotion />
      <a className={home.skip} href="#studio-main">Skip to content</a>
      <EditorialHeader />
      <main className={`${home.frame} ${styles.workspace}`} id="studio-main" tabIndex={-1}>{children}</main>
      <StudioFooter />
    </div>
  );
}
