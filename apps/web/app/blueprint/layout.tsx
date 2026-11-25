import type { ReactNode } from "react";
import "../case-transition.css";
import NavigationMotion from "./NavigationMotion";

export default function BlueprintLayout({ children }: { children: ReactNode }) {
  return <><NavigationMotion />{children}</>;
}
