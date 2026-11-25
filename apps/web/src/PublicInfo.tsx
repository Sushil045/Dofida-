import { publicPages, type PublicPage } from "./public-routes";
import { InquiryForm } from "./InquiryForm";
import { PolicyContent } from "./PolicyContent";
import { isPolicyPage, type PolicyPage } from "./policies";

type InfoPage = Exclude<PublicPage, "services" | "work" | "insights" | "start" | "process" | "about">;

const info = {
  contact: {
    text: "Based in India. Contact details are being prepared. You can download a project brief to keep for your records.",
    action: { href: "/start", label: "Prepare a project brief" },
  },
  live: {
    text: "Dofida Live sign-in is unavailable in this preview. The example workspace shows how project review and delivery can work.",
    action: { href: "/process#project-example", label: "Explore the example workspace" },
  },
} satisfies Record<Exclude<InfoPage, PolicyPage>, { text: string; action?: { href: string; label: string } }>;

export function PublicInfo({ page, inquiryAvailable = false }: { page: InfoPage; inquiryAvailable?: boolean }) {
  if (isPolicyPage(page)) return <PolicyContent page={page} />;
  const content = info[page];
  return (
    <section className="public-info section frame" aria-labelledby="public-page-title">
      <h1 id="public-page-title">{publicPages[page].title}</h1>
      <p>{page === "contact" && inquiryAvailable
        ? "Send a quick message about what you’re working on and where we can reach you. For a list of deliverables you can review and download, prepare a project brief."
        : content.text}</p>
      {page === "contact" && inquiryAvailable && <InquiryForm />}
      {"action" in content && (
        <a className={page === "contact" && inquiryAvailable ? "quiet-link" : "button primary"}
          href={content.action.href}>{content.action.label}</a>
      )}
    </section>
  );
}
