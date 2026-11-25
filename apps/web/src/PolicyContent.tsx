import { policies, type PolicyPage } from "./policies";

function sectionId(heading: string) {
  return heading.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "");
}

export function PolicyContent({ page }: { page: PolicyPage }) {
  const policy = policies[page];
  return <article className="policy-page" aria-labelledby="policy-title">
    <header>
      <h1 id="policy-title">{policy.title}</h1>
      <p>{policy.intro}</p>
    </header>
    <div className="policy-layout">
      <nav aria-label={"On this " + policy.title.toLowerCase() + " page"}>
        {policy.sections.map(([title]) => <a key={title} href={"#" + sectionId(title)}>{title}</a>)}
      </nav>
      <div>
        {policy.sections.map(([title, body]) => (
          <section key={title} aria-labelledby={sectionId(title)}>
            <h2 id={sectionId(title)}>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <a className="quiet-link" href="/contact">{policy.contact}</a>
      </div>
    </div>
  </article>;
}
