import StudioShell from "../blueprint/StudioShell";
import { fetchPublicApi } from "../public-api";
import { publicMetadata } from "../seo";
import SampleForm from "./SampleForm";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/sample", "Get a free sample",
  "Ask Dofida for one free sample image for your product, so you can see our work before you start a project.");

export default async function SamplePage() {
  const contact = await fetchPublicApi("/contact");
  return (
    <StudioShell>
      <section className="section frame catalog-scope" aria-labelledby="sample-title">
        <header>
          <h1 id="sample-title">Get a free sample.</h1>
          <p>Tell us about one product and we’ll design one listing image for it, free. It’s the quickest way to see how we work before you start a project.</p>
        </header>
        <ul className="scope-promises">
          <li>One free sample per brand.</li>
          <li>No payment details and no obligation to continue.</li>
          <li>We reply by email to confirm the details before we start.</li>
        </ul>
        {contact?.ok === true ? <SampleForm /> : (
          <p role="status">Sample requests can’t be sent right now. Please try again later or use the <a href="/contact">contact page</a>.</p>
        )}
      </section>
    </StudioShell>
  );
}
