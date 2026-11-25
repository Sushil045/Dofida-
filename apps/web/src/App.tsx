import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { projects, services, type ServiceId } from "./data";
import { makeBrief, normalizeScope, type Route } from "./domain";
import { LiveAuth } from "./LiveAuth";
import { PublicInfo } from "./PublicInfo";
import { CatalogDetail, CatalogDirectory } from "./CatalogDirectory";
import { ScopeBuilder } from "./ScopeBuilder";
import { featuredCatalogIds } from "./service-catalog";
import { EditorialDetail, EditorialListing } from "./EditorialViews";
import type { PublishedEditorial } from "./editorial";
import { CosmicCanvas } from "./experience/CosmicCanvas";
import { Intro } from "./experience/Intro";
import { useChoreography } from "./motion";

const StarMark = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <path
      d="M50 0C53 36 64 47 100 50C64 53 53 64 50 100C47 64 36 53 0 50C36 47 47 36 50 0Z"
      fill="currentColor"
    />
  </svg>
);
const Arrow = () => <span aria-hidden="true">↗</span>;
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => matchMedia(reducedMotionQuery).matches;
const serverReducedMotion = () => false;
function subscribeToMotionPreference(onChange: () => void) {
  const media = matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function App({ embedded = false, route, publicRoutes = false, entries = [], inquiryAvailable = false, liveAvailable = false, invalidAuthLink = false }: {
  embedded?: boolean; route: Route; publicRoutes?: boolean; entries?: PublishedEditorial[]; inquiryAvailable?: boolean; liveAvailable?: boolean; invalidAuthLink?: boolean;
}) {
  const reduced = useSyncExternalStore(
    subscribeToMotionPreference,
    prefersReducedMotion,
    serverReducedMotion,
  );
  const page = route.kind === "public" ? route.page : undefined;
  const [paused, setPaused] = useState(false),
    [menu, setMenu] = useState(false),
    [selected, setSelected] = useState<ServiceId[]>([]),
    [filter, setFilter] = useState("all");
  const [briefOpen, setBriefOpen] = useState(false),
    [status, setStatus] = useState("");
  const [graphicsReady,setGraphicsReady]=useState(false);

  const dialog = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLElement | null>(null),
    menuButton = useRef<HTMLButtonElement>(null);
  const home = route.kind === "home",
    motionOff = reduced || paused;
  const progress = useChoreography(home, motionOff, filter);
  useEffect(() => {
    document.documentElement.dataset.motion = motionOff ? "off" : "on";
  }, [motionOff]);
  useEffect(() => {
    const el = dialog.current;
    if (briefOpen && !el?.open) {
      opener.current = document.activeElement as HTMLElement;
      el?.showModal();
    } else if (!briefOpen && el?.open) {
      el.close();
      opener.current?.focus();
    }
  }, [briefOpen]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [menu]);
  const toggle = (id: ServiceId) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : normalizeScope([...s, id]),
    );
  const openBrief = (id?: ServiceId) => {
    if (id) setSelected((s) => normalizeScope([...s, id]));
    setStatus("");
    setBriefOpen(true);
  };
  function download(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const brief = makeBrief(
        selected,
        String(form.get("brand") || ""),
        String(form.get("description") || ""),
      );
      const content = `DOFIDA — Project brief\nLocal draft · not submitted\n\nBrand: ${brief.brand || "Not specified"}\nServices: ${brief.services.map((id) => services.find((s) => s.id === id)!.title).join(", ")}\n\n${brief.description}\n\nScope, pricing and schedule are to be agreed. No order or payment has been placed.\n`;
      const url = URL.createObjectURL(
        new Blob([content], { type: "text/plain;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "dofida-project-brief.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Your brief has been downloaded. It has not been submitted.");
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Please check your brief.",
      );
    }
  }
  const ServicesHeading = page === "services" ? "h1" : "h2";
  const servicesSection = (
    <section
      id="services"
      className="services section frame"
      aria-labelledby="services-title"
    >
      <div className="section-head reveal">
        <div>
          <ServicesHeading id="services-title">
            Creative services.
            <br />A new perspective.
          </ServicesHeading>
        </div>
        <p>
          One image or a whole launch.
          <br />
          Choose the creative you need.
        </p>
      </div>
      <div className="service-list">
        {services.map((s) => (
          <article className="service reveal" key={s.id}>
            <div className="service-name">
              <h3>{s.title}</h3>
              <p>{s.line}</p>
            </div>
            <div className="service-detail">
              <p>{s.description}</p>
              <ul>
                {s.deliverables.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              {publicRoutes ? (
                <a className="text-action" href={`/start?service=${featuredCatalogIds[s.id]}`}>
                  Add to your scope <Arrow />
                </a>
              ) : <button
                className="text-action"
                onClick={() => {
                  setSelected((v) => normalizeScope([...v, s.id]));
                  document
                    .querySelector<HTMLElement>("#scope-title")
                    ?.focus({ preventScroll: true });
                  document
                    .querySelector("#scope")
                    ?.scrollIntoView({
                      behavior: motionOff ? "instant" : "smooth",
                    });
                }}
              >
                Add to your scope <Arrow />
              </button>}
            </div>
          </article>
        ))}
      </div>
      {publicRoutes && <a className="button secondary" href="/services">View all services <Arrow /></a>}
    </section>
  );
  const WorkHeading = page === "work" ? "h1" : "h2";
  const workSection = (
    <section
      id="work"
      className="work section frame"
      aria-labelledby="work-title"
    >
      <div className="section-head reveal">
        <div>
          <WorkHeading id="work-title">
            Product. Meet
            <br />
            <em>possibility.</em>
          </WorkHeading>
        </div>
        <p>
          Considered visuals.
          <br />A world around your product.
          <br />
          <span className="muted">
            Original concept studies, ready to explore.
          </span>
        </p>
      </div>
      <div
        className="filter"
        role="group"
        aria-label="Filter creative studies"
      >
        {[
          ["all", "All work"],
          ["listing", "Listing images"],
          ["aplus", "A+ content"],
          ["films", "Films & motion"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="work-grid">
        {projects
          .filter((p) => filter === "all" || p.service === filter)
          .map((project) => (
            <article
              className={`project project-${project.service} reveal`}
              key={project.slug}
            >
              <a
                className="project-image"
                href={`/work/${project.slug}`}
                aria-label={`View ${project.title} concept study`}
              >
                <img
                  src={project.image}
                  alt={project.alt}
                  width="1400"
                  height="933"
                  loading="lazy"
                />
                {project.service === "aplus" && (
                  <div className="art-type" aria-hidden="true">
                    Everyday.
                    <br />
                    <i>Extraordinary.</i>
                  </div>
                )}
                <span className="project-open" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M5 19 19 5M5 5h14v14" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
                </span>
              </a>
              <div className="project-caption">
                <div>
                  <h3>
                    <a href={`/work/${project.slug}`}>
                      {project.title}
                    </a>
                  </h3>
                  <p>{project.description}</p>
                </div>
                <span>{project.category}</span>
              </div>
            </article>
          ))}
      </div>
      <p className="work-note">
        Concept artwork illustrates our creative direction. Client
        projects will be added when approved for publication.
      </p>
    </section>
  );
  const ScopeHeading = page === "start" ? "h1" : "h2";
  const scopeSection = (
    <section
      id="scope"
      className="scope section frame"
      aria-labelledby="scope-title"
    >
      <div className="scope-heading reveal">
        <ScopeHeading id="scope-title" tabIndex={-1}>
          A fresh perspective.
          <br />
          <em>A brief to match.</em>
        </ScopeHeading>
        <p>Build a starting scope. We’ll shape the details together.</p>
      </div>
      <div className="scope-layout">
        <fieldset className="scope-options" data-ui>
          <legend>What does your product need?</legend>
          {services.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox"
                checked={selected.includes(s.id)}
                onChange={() => toggle(s.id)}
              />
              <span>
                <strong>{s.title}</strong>
                <small>{s.deliverables.join(" · ")}</small>
              </span>
              <span className="check" aria-hidden="true">
                {selected.includes(s.id) ? "−" : "+"}
              </span>
            </label>
          ))}
        </fieldset>
        <aside className="scope-summary">
          <h3>Your scope.</h3>
          <p className="scope-count" role="status">
            {selected.length
              ? `${selected.length} creative ${selected.length === 1 ? "service" : "services"}`
              : "Room for your idea."}
          </p>
          <ul aria-live="polite">
            {selected.length ? (
              services
                .filter((s) => selected.includes(s.id))
                .map((s) => (
                  <li key={s.id}>
                    {s.title}
                    <button
                      aria-label={`Remove ${s.title}`}
                      onClick={() => toggle(s.id)}
                    >
                      ×
                    </button>
                  </li>
                ))
            ) : (
              <li>Choose a service to get started.</li>
            )}
          </ul>
          <p>
            Every project has its own shape. Final deliverables, price
            and timing are agreed before work begins.
          </p>
          <button
            className="button primary"
            disabled={!selected.length}
            onClick={() => openBrief()}
          >
            Build your brief <Arrow />
          </button>
          <button className="text-action" onClick={() => openBrief()}>
            Have a custom project? <Arrow />
          </button>
          <small>
            Package pricing is being finalized. Online checkout is not
            available yet.
          </small>
        </aside>
      </div>
    </section>
  );
  const ProcessHeading = page === "process" ? "h1" : "h2";
  const processSection = (
    <section
      className="process section frame"
      aria-labelledby="process-title"
    >
      <div className="section-head reveal">
        <div>
          <ProcessHeading id="process-title">
            Creative freedom.
            <br />A clear process.
          </ProcessHeading>
        </div>
        <p>
          You bring the product.
          <br />
          We keep the journey clear.
        </p>
      </div>
      <ol className="process-grid">
        {[
          [
            "Brief",
            "Your product, your audience, your goals. One shared starting point.",
          ],
          [
            "Create",
            "A considered visual direction, developed one deliverable at a time.",
          ],
          [
            "Review",
            "See the work, leave clear feedback and shape the next version.",
          ],
          [
            "Deliver",
            "Approved files, named and organized for the places they need to go.",
          ],
        ].map(([title, copy], i) => (
          <li className="reveal" key={title}>
            <span>Step {i + 1}</span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </li>
        ))}
      </ol>
      <ProjectDemo />
      {embedded && <nav className="process-next" aria-label="After the project example">
        <a href="/start">Start a project</a><a href="/live">Open the client portal</a>
      </nav>}
    </section>
  );
  const AboutHeading = page === "about" ? "h1" : "h2";
  const aboutSection = (
    <section
      id="about"
      className="about section frame"
      aria-labelledby="about-title"
    >
      <div>
        <AboutHeading id="about-title">
          About DOFIDA.
          <br />A different view.
        </AboutHeading>
        <p className="muted">Ecommerce creative · India</p>
      </div>
      <div className="about-copy reveal">
        <p>
        Every product has a story. We bring it into focus.
        </p>
        <p className="body-copy">
          DOFIDA brings listing design, A+ content and product films
          into one creative conversation. A place to shape the first
          impression, explain the details and imagine what comes next.
        </p>
      </div>
    </section>
  );
  const standalone = page === "services" ? <CatalogDirectory />
    : page === "work" ? <>{workSection}<EditorialListing section="portfolio" entries={entries} /></>
    : page === "insights" ? <EditorialListing section="insights" entries={entries} />
    : page === "start" ? <ScopeBuilder />
    : page === "process" ? processSection
    : page === "about" ? aboutSection
    : page === "live" && liveAvailable ? <LiveAuth invalidLink={invalidAuthLink} />
    : page ? <PublicInfo page={page} inquiryAvailable={inquiryAvailable} />
    : null;
  if (embedded) {
    if (route.kind === "service") return <CatalogDetail serviceId={route.serviceId} />;
    if (route.kind === "editorial") return <EditorialDetail item={route.item} section={route.section} />;
    return standalone;
  }
  return (
    <>
      <CosmicCanvas progress={progress} paused={motionOff} reduced={reduced} detail={!home} onReady={setGraphicsReady}/>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="header frame">
        <a className="brand" href="/" aria-label="Dofida home">
          dofida
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {[
            ["Home", ""],
            ["Services", "services"],
            ["Work", "work"],
            ["About", "about"],
          ].map(([label, id]) => (
            <a key={label} href={id ? `/#${id}` : "/"}>
              {label}
            </a>
          ))}
          {publicRoutes && <a href="/live">Dofida Live</a>}
        </nav>
        <a className="contact-nav" href={publicRoutes ? "/contact" : "/#contact"}>
          Let’s talk <Arrow />
        </a>
        <button
          ref={menuButton}
          className="menu-toggle"
          aria-expanded={menu}
          aria-controls="mobile-nav"
          onClick={() => setMenu(!menu)}
        >
          {menu ? "Close" : "Menu"}{" "}
          <span aria-hidden="true">{menu ? "−" : "+"}</span>
        </button>
        {menu && (
          <nav
            id="mobile-nav"
            className="mobile-nav"
            aria-label="Mobile navigation"
          >
            {[
              ["Home", ""],
              ["Services", "services"],
              ["Work", "work"],
              ["About", "about"],
              ["Contact", "contact"],
            ].map(([label, id]) => (
              <a
                key={label}
                href={id === "contact" && publicRoutes ? "/contact" : id ? `/#${id}` : "/"}
                onClick={() => setMenu(false)}
              >
                {label}
                <Arrow />
              </a>
            ))}
            {publicRoutes && <a href="/live">Dofida Live <Arrow /></a>}
          </nav>
        )}
        <button
          className="motion-control"
          aria-pressed={motionOff}
          disabled={reduced}
          onClick={() => setPaused((p) => !p)}
        >
          {reduced
            ? "Reduced motion"
            : paused
              ? "Resume motion"
              : "Pause motion"}{" "}
          <span aria-hidden="true">{motionOff ? "▷" : "Ⅱ"}</span>
        </button>
      </header>

      <main id="main" tabIndex={-1}>
        {home ? (
          <>
            <section className="hero frame" aria-labelledby="hero-title">
              <div className="hero-top">
                <p className="hero-category">
                  Ecommerce graphic design studio
                  <br />
                  Independent minds. Based in India.
                </p>
                <div className="hero-entry-actions"><Intro reduced={reduced} disabled={motionOff||!graphicsReady}/><a className="quiet-link explore" href="#work">
                  Skip to the work <span aria-hidden="true">↓</span>
                </a></div>
              </div>
              <div className="hero-message">
                <h1 id="hero-title">
                  Ecommerce,
                  <br />
                  in a new light.
                </h1>
                <div className="hero-intro">
                  <p>
                    From the first product image
                    <br className="desktop-break" /> to the story that follows.
                  </p>
                  <a className="button primary" href="#services">
                    Explore services <Arrow />
                  </a>
                </div>
              </div>
              <div className="wordmark" aria-hidden="true">
                DOFIDA
                <span>
                  <StarMark />
                </span>
              </div>
              <div className="hero-bottom">
                <p>
                  Listing images <span> / </span> A+ content <span> / </span> 2D
                  & 3D films
                </p>
                <a href="#services">
                  Follow the light <span aria-hidden="true">↓</span>
                </a>
              </div>
            </section>
            {servicesSection}
            {workSection}
            {publicRoutes && <div className="frame"><a className="quiet-link" href="/work">View all work <Arrow /></a></div>}
            {scopeSection}
            {processSection}
            {aboutSection}
            <section className="faq section frame" aria-labelledby="faq-title">
              <h2 id="faq-title">Before we begin.</h2>
              <div>
                {[
                  [
                    "Can I combine services?",
                    "Yes. Add listing images, A+ content and films to the same scope. The final deliverables are shaped around your product and goals.",
                  ],
                  [
                    "What should I include in my brief?",
                    "Tell us about the product, audience, marketplace and launch plans. Existing brand guidelines, product information and reference images help define the direction.",
                  ],
                  [
                    "How are price and timeline decided?",
                    "Scope, price and timing are agreed before a project begins. Final package prices are still being prepared; this preview does not accept payments.",
                  ],
                  [
                    "Can I track and review my project here?",
                    "The project workspace above is an interactive example. Live sign-in, tracking, private reviews and file delivery are not connected yet.",
                  ],
                ].map(([q, a]) => (
                  <details key={q}>
                    <summary>
                      {q}
                      <span aria-hidden="true">+</span>
                    </summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </>
        ) : route.kind === "public" ? (
          <div className="public-page">{standalone}</div>
        ) : route.kind === "service" ? (
          <div className="public-page"><CatalogDetail serviceId={route.serviceId} /></div>
        ) : route.kind === "editorial" ? (
          <div className="public-page"><EditorialDetail item={route.item} section={route.section} /></div>
        ) : route.kind === "project" ? (
          <ProjectDetail slug={route.slug} onBrief={openBrief} />
        ) : (
          <section className="not-found frame">
            <p className="context-label">404</p>
            <h1>A little off orbit.</h1>
            <p>{publicRoutes ? "This page could not be found." : "This project could not be found."}</p>
            <a className="button primary" href="/#work">
              Back to the work <Arrow />
            </a>
          </section>
        )}
      </main>
      <footer id="contact" className="footer frame">
        {page !== "contact" && page !== "start" && <div className="footer-top">
          <div>
            <h2>
              Your product.
              <br />A new light.
            </h2>
          </div>
          <div>
            {publicRoutes ? <a className="button primary" href="/start">
              Start a project <Arrow />
            </a> : <button className="button primary" onClick={() => openBrief()}>
              Start a project <Arrow />
            </button>}
            <p>Based in India. Open to your next idea.</p>
            <small>
              Contact details coming soon.
              <br />
              For now, prepare and download your project brief.
            </small>
          </div>
        </div>}
        {publicRoutes && (
          <nav className="public-footer-links" aria-label="More about Dofida">
            <a href="/services">Services</a>
            <a href="/work">Work</a>
            <a href="/insights">Insights</a>
            <a href="/process">Process</a>
            <a href="/about">About</a>
            <a href="/start">Start a project</a>
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/refunds">Refunds</a>
            <a href="/accessibility">Accessibility</a>
          </nav>
        )}
        <a className="footer-wordmark" href="/" aria-label="Dofida home">
          DOFIDA
          <span>
            <StarMark />
          </span>
        </a>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} DOFIDA</span>
          <span>Ecommerce graphic design & motion</span>
          <a href="#main">Back to top ↑</a>
        </div>
      </footer>
      <dialog
        ref={dialog}
        className="brief-dialog"
        aria-labelledby="brief-title"
        onCancel={() => setBriefOpen(false)}
        onClose={() => {
          setBriefOpen(false);
          opener.current?.focus();
        }}
      >
        <button
          className="dialog-close"
          onClick={() => setBriefOpen(false)}
          aria-label="Close project brief"
        >
          ×
        </button>
        <h2 id="brief-title">Start with an idea.</h2>
        <p>Choose your services and tell us what you have in mind.</p>
        <form onSubmit={download}>
          <fieldset>
            <legend>Services</legend>
            {services.map((s) => (
              <label className="brief-check" key={s.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(s.id)}
                  onChange={() => toggle(s.id)}
                />
                {s.title}
              </label>
            ))}
          </fieldset>
          <label>
            Brand or product <span className="muted">(optional)</span>
            <input
              name="brand"
              maxLength={120}
              autoComplete="organization"
              placeholder="Your brand name"
            />
          </label>
          <label>
            What are you making?
            <textarea
              name="description"
              required
              maxLength={4000}
              rows={4}
              placeholder="Your product, audience, deliverables and timing…"
            />
          </label>
          <p className="form-note">
            This creates a local draft. Your information is not sent, and no
            order or payment is placed.
          </p>
          <button
            className="button primary"
            type="submit"
            disabled={!selected.length}
          >
            Download your brief <span aria-hidden="true">↓</span>
          </button>
          <p className="form-status" role="status">
            {status}
          </p>
        </form>
      </dialog>
    </>
  );
}

function ProjectDemo() {
  const [item, setItem] = useState<ServiceId>("listing"),
    [tab, setTab] = useState("preview"),
    [notes, setNotes] = useState(""),
    [saved, setSaved] = useState(""),
    [approved, setApproved] = useState(false);
  const project = projects.find((p) => p.service === item)!;
  return (
    <div id="project-example" className="workspace" data-ui>
      <div className="workspace-heading">
        <div>
          <h3>A place for every piece.</h3>
          <p>Explore an example project workspace.</p>
        </div>
        <span className="sample-label">Interactive example</span>
      </div>
      <div className="workspace-layout">
        <div
          className="deliverables"
          role="group"
          aria-label="Example deliverables"
        >
          {services.map((s) => (
            <button
              key={s.id}
              aria-pressed={item === s.id}
              onClick={() => {
                setItem(s.id);
                setTab("preview");
                setNotes("");
                setSaved("");
                setApproved(false);
              }}
            >
              <span>{s.title}</span>
              <small>
                {item === s.id && approved ? "Approved" : "Sample deliverable"}{" "}
                <Arrow />
              </small>
            </button>
          ))}
        </div>
        <div className="workspace-content">
          <div
            className="workspace-tabs"
            role="group"
            aria-label="Example workspace views"
          >
            {["preview", "review", "delivery"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "preview" ? (
            <>
              <img
                src={project.image}
                alt={project.alt}
                width="1400"
                height="933"
                loading="lazy"
              />
              <p>Concept study · Illustrative preview</p>
            </>
          ) : tab === "review" ? (
            <div className="review-panel">
              <h4>Review the creative direction.</h4>
              <label>
                Your feedback
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Try leaving a note about this sample…"
                />
              </label>
              <button
                className="button secondary"
                disabled={!notes.trim()}
                onClick={() => {
                  setSaved(notes.trim());
                  setNotes("");
                }}
              >
                Save example note
              </button>
              {saved && (
                <p className="saved-note">Your example note: {saved}</p>
              )}
              <button
                className="text-action"
                onClick={() => setApproved(!approved)}
              >
                {approved
                  ? "Undo example approval"
                  : "Approve example direction"}{" "}
                <span aria-hidden="true">→</span>
              </button>
              <p role="status">
                {approved
                  ? "Example approved. No actual project status changed."
                  : "Feedback stays in this example and resets when you leave."}
              </p>
            </div>
          ) : (
            <div className="delivery-panel">
              <h4>Everything, in its place.</h4>
              <p>
                A real project will include the final formats agreed in your
                scope. This example has no production files.
              </p>
              <ul>
                <li>
                  Final exports <span>Example folder</span>
                </li>
                <li>
                  Platform-ready versions <span>Example folder</span>
                </li>
                <li>
                  Readme & usage notes <span>Example folder</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProjectDetail({
  slug,
  onBrief,
}: {
  slug: string;
  onBrief: (id?: ServiceId) => void;
}) {
  const p = projects.find((p) => p.slug === slug)!;
  useEffect(() => {
    document.title = `${p.title} — DOFIDA concept study`;
  }, [p]);
  return (
    <article className={`project-detail frame detail-${p.service}`}>
      <a className="quiet-link" href="/#work">
        ← Back to the work
      </a>
      <div className="detail-heading">
        <div>
          <p className="context-label">{p.category} · Original concept study</p>
          <h1>{p.title}</h1>
        </div>
        <p>{p.description}</p>
      </div>
      <img
        className="detail-hero"
        data-dofida-case-image={p.slug}
        src={p.image}
        alt={p.alt}
        width="1400"
        height="933"
        fetchPriority="high"
      />
      <div className="detail-overview">
        <h2>The direction.</h2>
        <div>
          <p className="large-copy">{p.overview}</p>
          <div className="detail-columns">
            <div>
              <h3>The objective</h3>
              <p>{p.challenge}</p>
            </div>
            <div>
              <h3>The approach</h3>
              <p>{p.approach}</p>
            </div>
          </div>
          <ul className="tags">
            {p.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="muted">
            Illustrative work. No client relationship or commercial results are
            claimed.
          </p>
        </div>
      </div>
      <figure className="detail-gallery">
        <img
          src={p.image}
          alt={`Close-up: ${p.alt}`}
          width="1400"
          height="933"
          loading="lazy"
        />
        <figcaption>{p.galleryNote}</figcaption>
      </figure>
      <div className="detail-cta">
        <h2>Imagine your product here.</h2>
        <button
          className="button primary"
          onClick={() => onBrief(p.service as ServiceId)}
        >
          Start a similar project <Arrow />
        </button>
      </div>
      <div className="related">
        <h2>More possibilities.</h2>
        <div>
          {projects
            .filter((x) => x.slug !== p.slug)
            .map((x) => (
              <a key={x.slug} href={`/work/${x.slug}`}>
                <img
                  src={x.image}
                  alt={x.alt}
                  width="1400"
                  height="933"
                  loading="lazy"
                />
                <h3>
                  {x.title} <Arrow />
                </h3>
                <p>{x.category}</p>
              </a>
            ))}
        </div>
      </div>
    </article>
  );
}
