import type { Metadata } from "next";
import { ScopeBuilder } from "../../src/ScopeBuilder";
import StudioShell from "../blueprint/StudioShell";

export const metadata: Metadata = {
  title: "Start a project",
  description: "Build an editable scope for your next Dofida project.",
  robots: { index: false, follow: true },
};

export default function StartPage() {
  return (
    <StudioShell>
      <ScopeBuilder editorial />
    </StudioShell>
  );
}
