import { useEffect, useState } from "react";
import { LiveReviews, type ReviewRequest } from "./LiveReviews";
import { PortalSections, type PortalSection } from "./PortalSections";
import { StaffTools } from "./StaffTools";
import portalStyles from "./portal-workspace.module.css";
import { MeetingRequest } from "./MeetingRequest";
import { FinalPayment } from "./FinalPayment";
import { ProjectFiles, ProjectMessages } from "./PortalProjectPanels";

type ProjectCard = {
  id: string;
  organizationId: string;
  organizationName: string;
  brandId: string | null;
  brandName: string | null;
  title: string;
  status: string;
  etaAt: string | null;
  trackingReference: string;
  nextAction: string;
};
type Directory = { projects: ProjectCard[]; nextCursor: string | null };
type Task = {
  id: string;
  title: string;
  state: string;
  dueAt: string | null;
  clientVisible: boolean;
  assignedToViewer: boolean;
  canUpdate: boolean;
  revision: number;
};
type Project = Pick<
  ProjectCard,
  | "title"
  | "organizationName"
  | "brandName"
  | "etaAt"
  | "trackingReference"
  | "nextAction"
> & {
  id: string;
  workState: string;
  fundingState: string;
  releaseState: string;
  progressPercent: number | null;
  canApprove?: boolean;
  finalBalance?: { currency: string; minor: string; orderId: string; obligationId: string; checkoutReady: boolean } | null;
  milestones: {
    id: string;
    title: string;
    state: string;
    dueAt: string | null;
  }[];
  tasks: Task[];
  deliverables: {
    id: string;
    title: string;
    workState: string;
    versionNumber: number | null;
    reviewState: string | null;
  }[];
  timeline: { id: string; kind: string; value: string | null; at: string }[];
};
type Request = ReviewRequest;

const labels: Record<string, string> = {
  awaiting_requirements: "Awaiting requirements",
  queued: "Queued",
  in_progress: "In progress",
  in_review: "In review",
  ready_for_delivery: "Preparing delivery",
  delivered: "Work delivered",
  completed: "Complete",
  on_hold: "On hold",
  cancelled: "Cancelled",
  pending: "Pending",
  not_started: "Not started",
  ready_for_review: "Ready for review",
  changes_requested: "Changes requested",
  revoked: "Approval revoked",
  approved: "Approved",
  awaiting_setup: "Awaiting payment setup",
  awaiting_verification: "Awaiting verification",
  verified: "Funding verified",
  not_required: "No payment due",
  not_released: "Awaiting release",
  released: "Released",
  acknowledged: "Acknowledged",
  withdrawn: "Withdrawn",
};
const actions: Record<string, string> = {
  cancelled: "This project has been cancelled.",
  on_hold: "Check the latest studio update before taking further action.",
  complete:
    "Delivery has been acknowledged. Your project history remains available here.",
  acknowledge_delivery:
    "Review the delivery with the studio and confirm receipt.",
  delivery_available:
    "The studio has released the delivery. Ask your project approver to review it.",
  requirements_needed:
    "Share your remaining requirements with the studio before work can begin.",
  wait_for_payment_setup:
    "The studio will confirm the payment details before production.",
  wait_for_payment_verification:
    "Production is waiting for payment verification. Contact the studio if you have already paid.",
  review_work:
    "Review the latest work listed below and send your feedback to the studio.",
  review_in_progress: "Your project approver is reviewing the latest work.",
  wait_for_release: "The studio will confirm when delivery is ready.",
  follow_milestones:
    "Follow your upcoming milestones and the latest studio updates.",
};

function instant(value: string | null) {
  return value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : null;
}

function timelineText(kind: string, value: string | null) {
  if (kind === "client_update") return value;
  if (kind === "stage_changed")
    return "Work status changed to " + (value ? labels[value] : "unavailable");
  if (kind === "milestone_completed") return "Milestone completed · " + value;
  if (kind === "milestone_reopened") return "Milestone reopened · " + value;
  if (kind === "order_cancelled") return "Order cancelled";
  return "Project deadline updated";
}

function ProjectDetail({
  project,
  changeTask,
  refreshProject,
  request,
  isStaff,
  canManage,
}: {
  project: Project;
  request: Request;
  isStaff: boolean;
  canManage: boolean;
  refreshProject: () => void;
  changeTask: (task: Task, state: string) => Promise<void>;
}) {
  const [section, setSection] = useState<PortalSection>(() => {
    const view = new URLSearchParams(window.location.search).get("view");
    return view === "review" ? "Review" : view === "payment" || view === "files" ? "Payment" : "Overview";
  });
  const linkedVersion = new URLSearchParams(window.location.search).get("version") ?? undefined;
  const latestUpdate = project.timeline.find((event) => event.kind === "client_update");
  const reviewable = project.deliverables.filter((deliverable) => deliverable.versionNumber !== null);
  const awaitingReview = reviewable.filter(item =>
    item.reviewState === "ready_for_review" || item.reviewState === "pending").length;
  const finalBalance = project.finalBalance && /^[A-Z]{3}$/.test(project.finalBalance.currency)
    ? new Intl.NumberFormat(undefined, { style: "currency", currency: project.finalBalance.currency })
        .format(Number(project.finalBalance.minor) / 100)
    : null;
  const deliveryReleased = project.releaseState === "released" || project.releaseState === "acknowledged";
  const reviewVersion = reviewable.length === 1 ? reviewable[0].versionNumber : null;
  const [pending, setPending] = useState("");
  const [messageVersion, setMessageVersion] = useState(0);
  const [taskError, setTaskError] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div className="live-workspace">
      <a className="quiet-link" href="/live?all=1">
        All projects
      </a>
      <header className="live-project-heading">
        <p>
          {project.organizationName || "Organization"}
          {project.brandName ? " / " + project.brandName : ""}
        </p>
        <h2>{project.title}</h2>
        <p>{labels[project.workState]} · {project.trackingReference}</p>
      </header>
      {isStaff && <StaffTools projectId={project.id} request={request} onChange={refreshProject} canManage={canManage} />}
      {section === "Overview" && (
      <section className="live-next-action" aria-labelledby="live-next-action">
        <h3 id="live-next-action">{project.nextAction === "review_work"
          ? (reviewVersion ? "Version " + reviewVersion + " is ready" : "Designs ready for review")
          : actions[project.nextAction]}</h3>
        {project.nextAction === "review_work" && <p>{reviewable.length} {reviewable.length === 1 ? "deliverable" : "deliverables"} ready to view</p>}
        {latestUpdate && project.nextAction !== "review_work" && <p>{latestUpdate.value}</p>}
        {project.nextAction === "review_work" && project.deliverables.length > 0 && (
          <button className="button primary" type="button" onClick={() => setSection("Review")}>Review designs</button>
        )}
        {["delivery_available", "acknowledge_delivery"].includes(project.nextAction) && (
          <button className="button primary" type="button" onClick={() => setSection("Payment")}>Open delivery</button>
        )}
        {finalBalance && !deliveryReleased && project.nextAction === "wait_for_release" && (
          <button className="button primary" type="button" onClick={() => setSection("Payment")}>View balance</button>
        )}
        {[
          "requirements_needed",
          "wait_for_payment_verification",
          "review_work",
          "acknowledge_delivery",
        ].includes(project.nextAction) && (
          <a className="quiet-link" href="/contact">
            Contact the studio
          </a>
        )}
      </section>
      )}
      <PortalSections section={section} onChange={setSection} cues={{
        Review: project.nextAction === "review_work" && awaitingReview > 0 ? `${awaitingReview} to review` : undefined,
        Payment: deliveryReleased && !finalBalance ? "Files ready" : finalBalance && project.finalBalance?.checkoutReady ? "Balance due" : undefined,
      }}>{{
        Overview: <>
      <div className={portalStyles.overviewGrid}>
        <section>
          <h3>Project progress</h3>
          {project.progressPercent === null ? <p>Milestone plan pending</p> : <>
            <strong className={portalStyles.percent}>{project.progressPercent}%</strong>
            <progress aria-label="Project progress" value={project.progressPercent} max={100} />
          </>}
          <h4>What’s done</h4>
          <p>{project.milestones.filter((item) => item.state === "completed").length} milestones complete</p>
          <h4>What’s remaining</h4>
          <p>{project.milestones.filter((item) => item.state !== "completed").length} milestones remaining</p>
        </section>
        <section>
          <h3>Project deliverables</h3>
          <p>{reviewable.length} available to view · {project.deliverables.length - reviewable.length} pending preview</p>
          {project.deliverables.length > 0 && <ul>
            {project.deliverables.map((item) => <li key={item.id}>
              <strong>{item.title}</strong> · {(item.reviewState && labels[item.reviewState]) || labels[item.workState] || "Update pending"}
              {item.versionNumber !== null && ` · Version ${item.versionNumber}`}
            </li>)}
          </ul>}
          {reviewable.length > 0 && <button type="button" className={portalStyles.flatAction} onClick={() => setSection("Review")}>Review artwork or request changes</button>}
        </section>
      </div>
      <dl className="live-project-states">
        <div>
          <dt>Work</dt>
          <dd>{labels[project.workState]}</dd>
        </div>
        <div>
          <dt>Production funding</dt>
          <dd>{labels[project.fundingState]}</dd>
        </div>
        <div>
          <dt>Release</dt>
          <dd>{labels[project.releaseState]}</dd>
        </div>
        <div>
          <dt>Progress</dt>
          <dd>
            {project.progressPercent === null
              ? "Milestone plan pending"
              : project.progressPercent + "%"}
          </dd>
        </div>
        <div>
          <dt>Project deadline</dt>
          <dd>
            {project.etaAt ? (
              <time dateTime={project.etaAt}>{instant(project.etaAt)}</time>
            ) : (
              "Awaiting agreement"
            )}
          </dd>
        </div>
      </dl>
      <p className="live-time-zone">Times shown in {zone}.</p>
      <div className="live-project-sections">
        <section aria-labelledby="live-milestones">
          <h3 id="live-milestones">Milestones</h3>
          {project.milestones.length ? (
            <ul className="live-item-list">
              {project.milestones.map((m) => (
                <li key={m.id}>
                  <strong>{m.title}</strong>
                  <span>
                    {labels[m.state]}
                    {m.dueAt && (
                      <>
                        {" "}
                        · <time dateTime={m.dueAt}>{instant(m.dueAt)}</time>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No active milestone plan yet.</p>
          )}
        </section>
        <section aria-labelledby="live-tasks">
          <h3 id="live-tasks">Tasks</h3>
          {project.tasks.length ? (
            <ul className="live-item-list">
              {project.tasks.map((t) => (
                <li key={t.id}>
                  <strong>{t.title}</strong>
                  <span>
                    {labels[t.state]}
                    {t.assignedToViewer ? " · Assigned to you" : ""}
                    {t.clientVisible ? "" : " · Staff only"}
                    {t.dueAt && (
                      <>
                        {" "}
                        · <time dateTime={t.dueAt}>{instant(t.dueAt)}</time>
                      </>
                    )}
                  </span>
                  {t.canUpdate && (
                    <button
                      type="button"
                      className="button live-task-action"
                      disabled={Boolean(pending)}
                      onClick={() => {
                        setTaskError("");
                        setPending(t.id);
                        const state =
                          t.state === "pending"
                            ? "in_progress"
                            : t.state === "in_progress"
                              ? "completed"
                              : "pending";
                        void changeTask(t, state)
                          .catch((cause) =>
                            setTaskError(
                              cause instanceof Error
                                ? cause.message
                                : "Could not update this task.",
                            ),
                          )
                          .finally(() => setPending(""));
                      }}
                    >
                      {pending === t.id
                        ? "Updating…"
                        : t.state === "pending"
                          ? "Start task"
                          : t.state === "in_progress"
                            ? "Complete task"
                            : "Reopen task"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>No tasks to show.</p>
          )}
          {taskError && <p role="alert">{taskError}</p>}
        </section>
        <section aria-labelledby="live-timeline">
          <h3 id="live-timeline">Timeline</h3>
          {project.timeline.length ? (
            <ol className="live-item-list">
              {project.timeline.map((event) => (
                <li key={event.id}>
                  <time dateTime={event.at}>{instant(event.at)}</time>
                  <p>{timelineText(event.kind, event.value)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p>No updates yet.</p>
          )}
        </section>
      </div>
      </>,
      Review: <section aria-labelledby="live-deliverables">
          <h3 id="live-deliverables">Deliverables</h3>
          {project.deliverables.length ? (
            <ul className="live-item-list">
              {project.deliverables.map((d) => (
                <li key={d.id}>
                  <strong>{d.title}</strong>
                  <span>
                    {labels[d.workState]}
                    {d.versionNumber ? " · Version " + d.versionNumber : ""}
                    {d.reviewState ? " · " + labels[d.reviewState] : ""}
                  </span>
                  <LiveReviews
                    projectId={project.id}
                    deliverableId={d.id}
                    title={d.title}
                    request={request}
                    isStaff={isStaff}
                    canApprove={project.canApprove === true && !isStaff}
                    initialVersion={linkedVersion}
                    onApproved={refreshProject}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p>No deliverables listed yet.</p>
          )}
        </section>,
      "Request meeting": <>
        <MeetingRequest onRequest={async (message, key) => {
          await request("/api/business/projects/" + project.id + "/messages", { body: message }, "POST", key);
          setMessageVersion((value) => value + 1);
        }} />
        <ProjectMessages key={messageVersion} projectId={project.id} request={request} />
      </>,
      Payment: <section id="client-delivery" className="live-delivery" aria-labelledby="live-payment-title">
          <h3 id="live-payment-title">Project payment</h3>
          {finalBalance && <p><strong>Remaining balance: {finalBalance}</strong></p>}
          {deliveryReleased && !finalBalance ? <>
            <h4>Downloads</h4>
            <ProjectFiles projectId={project.id} request={request} />
          </> : <>
            <p>Downloads appear after design approval, payment verification and studio release.</p>
            {finalBalance && project.finalBalance?.checkoutReady
              ? <FinalPayment key={project.finalBalance.obligationId} balance={project.finalBalance} amount={finalBalance} request={request} refresh={refreshProject} />
              : finalBalance && <p>Checkout is unavailable here. <a className="quiet-link" href="/contact">Contact the studio</a></p>}
            <button type="button" className="button" onClick={refreshProject}>Check payment status</button>
          </>}
        </section>,
      }}</PortalSections>
    </div>
  );
}

export function LiveWorkspace({
  request,
  role = "customer",
}: {
  request: Request;
  role?: string;
}) {
  const [directory, setDirectory] = useState<Directory>();
  const [project, setProject] = useState<Project>();
  const [organization, setOrganization] = useState("");
  const [brand, setBrand] = useState("");
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const id = new URLSearchParams(window.location.search).get("project");
    const load = async () => {
      if (id) {
        if (!/^[a-f0-9-]{36}$/i.test(id))
          throw new Error("Project unavailable.");
        const detail = await request<Project>(
          "/api/business/projects/" + id + "/workspace",
        );
        if (active) setProject(detail);
      } else {
        const result = await request<Directory>("/api/business/projects");
        if (!active) return;
        if (result.projects.length === 1 && !result.nextCursor && !new URLSearchParams(window.location.search).has("all")) {
          const projectId = result.projects[0].id;
          const detail = await request<Project>("/api/business/projects/" + projectId + "/workspace");
          if (active) setProject(detail);
        } else {
          setDirectory(result);
        }
      }
    };
    void load().catch((cause) => {
      if (active)
        setError(
          cause instanceof Error
            ? cause.message
            : "Projects could not be loaded.",
        );
    });
    return () => {
      active = false;
    };
  }, [request, attempt]);

  async function loadMore() {
    if (!directory?.nextCursor || more) return;
    setMore(true);
    setError("");
    try {
      const page = await request<Directory>(
        "/api/business/projects?cursor=" +
          encodeURIComponent(directory.nextCursor),
      );
      setDirectory({
        projects: [...directory.projects, ...page.projects],
        nextCursor: page.nextCursor,
      });
    } catch {
      setError("More projects could not be loaded. Try again.");
    } finally {
      setMore(false);
    }
  }

  if (project)
    return (
      <ProjectDetail
        project={project}
        request={request}
        refreshProject={() => {
          void request<Project>("/api/business/projects/" + project.id + "/workspace").then(setProject).catch(() => undefined);
        }}
        isStaff={["owner", "manager", "creative"].includes(role)}
        canManage={["owner", "manager"].includes(role)}
        changeTask={async (task, state) => {
          const updated = await request<
            Pick<Task, "id" | "state" | "revision">
          >(
            "/api/business/staff/tasks/" + task.id + "/status",
            { state, expectedRevision: task.revision },
            "PATCH",
          );
          setProject(
            (current) =>
              current && {
                ...current,
                tasks: current.tasks.map((row) =>
                  row.id === updated.id ? { ...row, ...updated } : row,
                ),
              },
          );
        }}
      />
    );
  if (!directory)
    return error ? (
      <div className="live-workspace">
        <p role="alert">{error}</p>
        <div className="live-auth-actions">
          <button
            className="button"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
          <a className="button" href="/live?all=1">
            All projects
          </a>
        </div>
      </div>
    ) : (
      <p role="status">Loading your projects…</p>
    );

  const organizations = new Map(
    directory.projects.map((p) => [
      p.organizationId,
      p.organizationName || "Organization",
    ]),
  );
  const scoped = directory.projects.filter(
    (p) => !organization || p.organizationId === organization,
  );
  const brands = new Map(
    scoped.flatMap((p) =>
      p.brandId ? [[p.brandId, p.brandName || "Brand"] as const] : [],
    ),
  );
  const visible = scoped.filter((p) => !brand || p.brandId === brand);
  return (
    <section className="live-workspace" aria-labelledby="live-projects">
      <h2 id="live-projects">Projects</h2>
      {directory.projects.length > 0 && (
        <div className="live-project-filters">
          <label className="catalog-field">
            Organization
            <select
              value={organization}
              onChange={(event) => {
                setOrganization(event.target.value);
                setBrand("");
              }}
            >
              <option value="">All organizations</option>
              {[...organizations].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {brands.size > 0 && (
            <label className="catalog-field">
              Brand
              <select
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
              >
                <option value="">All brands</option>
                {[...brands].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {visible.length ? (
        <ul className="live-project-list">
          {visible.map((item) => (
            <li key={item.id}>
              <a href={"/live?project=" + item.id}>
                <span>
                  {item.organizationName || "Organization"}
                  {item.brandName ? " / " + item.brandName : ""}
                </span>
                <strong>{item.title}</strong>
                <span>
                  {item.trackingReference} · {labels[item.status]}
                </span>
                <span>{actions[item.nextAction]}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          {directory.projects.length
            ? "No loaded projects match these filters."
            : "No projects are available for this account yet."}
        </p>
      )}
      {directory.nextCursor && (
        <button
          className="button"
          disabled={more}
          onClick={() => void loadMore()}
        >
          {more ? "Loading…" : "Load more projects"}
        </button>
      )}
      <section id="client-delivery" className="live-delivery" aria-labelledby="live-delivery-overview">
        <h3 id="live-delivery-overview">Delivery</h3>
        <p>Open an authorized project above to see its release status and delivery information.</p>
        <p>Final downloads require exact-version approval and verified final payment. Secure final downloads are still being built.</p>
      </section>      {error && <p role="alert">{error}</p>}
    </section>
  );
}



