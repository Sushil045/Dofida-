import type { Metadata } from "next";
import { ScopeBuilder } from "../../src/ScopeBuilder";
import StudioShell from "../blueprint/StudioShell";
import { fetchPublicApi } from "../public-api";

export const metadata: Metadata = {
  title: "Start a project",
  description: "Build an editable scope for your next Dofida project.",
  robots: { index: false, follow: true },
};

export default async function StartPage() {
  const contact = await fetchPublicApi("/contact");
  return (
    <StudioShell>
      <ScopeBuilder editorial inquiryAvailable={contact?.ok === true} />
    </StudioShell>
  );
}
