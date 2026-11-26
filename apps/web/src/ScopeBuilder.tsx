"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { InquiryForm } from "./InquiryForm";
import { calculateScope, maxScopeLines, type DisplayCurrency, type ScopeInput, type ScopeLine } from "./catalog-scope";
import { catalog, catalogServices, deliveryFormats, getCatalogService, listingBundles, proposalFormat, standardPackageGroups, standardPackages } from "./service-catalog";

const storageKey = "dofida:scope-draft:v1";
const initial: ScopeInput = { mode: "custom", currency: "USD", lines: [] };
type Scope = ReturnType<typeof calculateScope>;

export function ScopeBuilder({ editorial = false, inquiryAvailable = false }: { editorial?: boolean; inquiryAvailable?: boolean }) {
  const [draft, setDraft] = useState<ScopeInput>(initial);
  const [review, setReview] = useState<Scope | null>(null);
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [serviceToAdd, setServiceToAdd] = useState("");
  const reviewTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (review) reviewTitle.current?.focus();
  }, [review]);

  useEffect(() => {
    let restored: ScopeInput = initial;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const value = JSON.parse(saved);
        calculateScope(value);
        restored = value;
      }
    } catch {
      // Browser storage can be unavailable or contain an older catalog revision.
    }
    const params = new URLSearchParams(location.search);
    const service = getCatalogService(params.get("service") ?? "");
    const selectedPackage = standardPackages.find(item => item.id === params.get("package"));
    if (selectedPackage && !(restored.mode === "standard" && restored.packageId === selectedPackage.id)) {
      restored = { mode: "standard", currency: restored.currency, packageId: selectedPackage.id, version: selectedPackage.version };
    } else if (params.get("mode") === "custom" && restored.mode === "standard") {
      const { packageId } = restored;
      const offer = standardPackages.find(item => item.id === packageId);
      restored = { mode: "custom", currency: restored.currency, deadline: restored.deadline,
        lines: [...(offer?.lines ?? []), ...(restored.addOns ?? [])] };
    } else if (service) {
      const lines = restored.mode === "custom" && restored !== initial ? restored.lines : [];
      restored = {
        mode: "custom",
        currency: restored.currency,
        deadline: restored.deadline,
        lines: lines.some(line => line.serviceId === service.id)
          ? lines
          : [...lines, { serviceId: service.id, output: service.outputs[0], format: proposalFormat, quantity: 1 }],
      };
    }
    setDraft(restored);
  }, []);

  function change(next: ScopeInput) {
    setDraft(next);
    setReview(null);
    setError("");
    setNotice("");
  }

  function editLine(index: number, line: ScopeLine) {
    changeLines(editableLines.map((item, i) => i === index ? line : item));
  }

  function changeLines(lines: ScopeLine[]) {
    change(draft.mode === "custom" ? { ...draft, lines } : { ...draft, addOns: lines });
  }

  function chooseMode(mode: ScopeInput["mode"]) {
    if (mode === draft.mode) return;
    if (mode === "standard") {
      const offer = standardPackages[0];
      change({ mode, currency: draft.currency, deadline: draft.deadline, packageId: offer.id, version: offer.version });
      return;
    }
    const offer = draft.mode === "standard" && standardPackages.find(item => item.id === draft.packageId);
    const lines = offer && draft.mode === "standard" ? [...offer.lines, ...(draft.addOns ?? [])] : [];
    change({ mode, currency: draft.currency, deadline: draft.deadline, lines });
  }

  async function saveScope(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setError("");
    setReview(null);
    setBusy(true);
    try {
      const browserScope = calculateScope(draft);
      const response = await fetch("/api/scope", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const serverScope = await response.json();
      if (!response.ok) throw new Error(serverScope.error);
      if (JSON.stringify(browserScope) !== JSON.stringify(serverScope)) {
        throw new Error("The catalog changed. Refresh the page and review your scope again.");
      }
      setReview(browserScope);
      try {
        localStorage.setItem(storageKey, JSON.stringify(draft));
        setNotice("Scope reviewed and saved on this device.");
      } catch {
        setNotice("Scope reviewed. Browser storage is unavailable, so download a copy to keep it.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The scope could not be reviewed.");
    } finally {
      setBusy(false);
    }
  }

  function briefText() {
    if (!review) return "";
    const lines = review.lines.map(line => `- ${line.quantity} × ${line.output} (${line.title}) · ${line.format}`);
    return [
      review.package ? `${review.package.title} · version ${review.package.version}` : "Custom proposal",
      ...(bundle ? [`Advertised package price (USD): ${bundle.price}. Extras are quoted separately.`] : []),
      `Display currency preference: ${review.currency}`, ...lines, "",
      ...(review.deadline ? [`Preferred deadline: ${review.deadline}`] : []),
      "Pricing, deposit, timing, rights and revisions are to be agreed.",
      ...(notes.trim() ? ["", notes.trim()] : []),
    ].join("\n");
  }

  function download() {
    const body = `DOFIDA — Project brief\nLocal draft · not submitted\n\n${briefText()}`;
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "dofida-project-brief.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Your brief has been downloaded. It has not been submitted.");
  }

  const offer = draft.mode === "standard" ? standardPackages.find(item => item.id === draft.packageId) : undefined;
  const bundle = listingBundles.find(item => item.id === offer?.id);
  const editableLines = draft.mode === "custom" ? draft.lines : draft.addOns ?? [];
  const included = offer?.lines ?? [];
  const totalLines = [...included, ...editableLines];
  const units = totalLines.reduce((sum, line) => sum + line.quantity, 0);
  const services = new Set(totalLines.map((line) => line.serviceId));
  const editableServices = [...new Set(editableLines.map((line) => line.serviceId))];
  const serviceChoices = catalogServices.filter((service) => !editableServices.includes(service.id));
  const introduction = (
    <>
      <h1 id="scope-title">Start a project.</h1>
      <p>Choose your deliverables and download a draft brief.</p>
      <p><a className="quiet-link" href="/blueprint/pricing">Compare starting scopes</a></p>
    </>
  );
  return (
    <section className="section frame catalog-scope" aria-labelledby="scope-title">
      {editorial ? <header>{introduction}</header> : introduction}
      <form onSubmit={saveScope} className={editorial ? "scope-editorial-form" : undefined}>
        <fieldset disabled={busy}>
          <legend>Project scope</legend>
          {editorial && draft.mode === "custom" && (
            <label className="catalog-field">
              Project goal (optional)
              <textarea rows={2} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} />
            </label>
          )}
          <div className="scope-modes">
            <label><input type="radio" name="scope-mode" checked={draft.mode === "custom"} onChange={() => chooseMode("custom")} /> Custom quote</label>
            <label><input type="radio" name="scope-mode" checked={draft.mode === "standard"} onChange={() => chooseMode("standard")} /> Standard package</label>
          </div>
          {draft.mode === "standard" && offer ? (
            <>
              <label className="catalog-field">
                Package
                <select value={offer.id} onChange={event => {
                  const next = standardPackages.find(item => item.id === event.target.value)!;
                  change({ ...draft, packageId: next.id, version: next.version });
                }}>
                  {standardPackageGroups.map(group => (
                    <optgroup key={group.id} label={group.title}>
                      {group.packages.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <ul className="scope-deliverables">
                {offer.lines.map(line => <li key={line.output}>{line.quantity} × {line.output}</li>)}
              </ul>
              <p>{bundle ? `${bundle.price} USD · Extras quoted separately.` : "Available by quote."}</p>
            </>
          ) : null}
          <div className="scope-lines">
            {editableServices.map((serviceId) => {
              const service = getCatalogService(serviceId)!;
              const nextDeliverable = service.outputs.flatMap((output) =>
                deliveryFormats(service.id, output).map((format) => ({ serviceId, output, format, quantity: 1 }))
              ).find((option) => !totalLines.some((line) =>
                line.serviceId === serviceId && line.output === option.output && line.format === option.format
              ));
              return <fieldset key={serviceId} className="scope-service">
                <legend>{service.title}</legend>
                {editableLines.map((line, index) => line.serviceId === serviceId && (
                  <div className="scope-line" key={index} aria-label={`Deliverable ${index + 1}`}>
                    <label className="catalog-field">
                      Deliverable
                      <select value={line.output} onChange={event => editLine(index, { ...line, output: event.target.value, format: proposalFormat })}>
                        {service.outputs.map(output => <option key={output}>{output}</option>)}
                      </select>
                    </label>
                    <label className="catalog-field">
                      Delivery format
                      <select value={line.format} onChange={event => editLine(index, { ...line, format: event.target.value })}>
                        {deliveryFormats(service.id, line.output).map(format => <option key={format}>{format}</option>)}
                      </select>
                    </label>
                    <label className="catalog-field">
                      Quantity
                      <input type="number" min="1" max="100" step="1" required value={line.quantity || ""}
                        onChange={event => editLine(index, { ...line, quantity: Number(event.target.value) })} />
                    </label>
                    <button className="text-action" type="button" disabled={totalLines.length === 1}
                      aria-label={`Remove deliverable ${index + 1}`}
                      onClick={() => changeLines(editableLines.filter((_, i) => i !== index))}>Remove</button>
                  </div>
                ))}
                <button className="text-action" type="button" disabled={!nextDeliverable || totalLines.length >= maxScopeLines}
                  onClick={() => nextDeliverable && changeLines([...editableLines, nextDeliverable])}>Add a deliverable</button>
              </fieldset>;
            })}
            <div className="scope-add-service">
              <label className="catalog-field">
                {draft.mode === "standard" ? "Additional service" : totalLines.length ? "Choose another service" : "What are you making?"}
                <select value={serviceToAdd} onChange={event => setServiceToAdd(event.target.value)}>
                  <option value="">Select a service</option>
                  {catalog.map((group) => {
                    const options = serviceChoices.filter((service) => group.services.some((item) => item.id === service.id));
                    return options.length > 0 && <optgroup key={group.id} label={group.title}>
                      {options.map((service) => <option key={service.id} value={service.id}>{service.title}</option>)}
                    </optgroup>;
                  })}
                </select>
              </label>
              <button className="button" type="button" disabled={!serviceToAdd || totalLines.length >= maxScopeLines}
                onClick={() => {
                  const service = getCatalogService(serviceToAdd);
                  if (!service || !serviceChoices.includes(service)) return;
                  const line = service.outputs.flatMap((output) => deliveryFormats(service.id, output)
                    .map((format) => ({ serviceId: service.id, output, format, quantity: 1 })))
                    .find((option) => !totalLines.some((item) => item.serviceId === option.serviceId && item.output === option.output && item.format === option.format));
                  if (line) {
                    changeLines([...editableLines, line]);
                    setServiceToAdd("");
                  }
                }}>Add service</button>
            </div>
          </div>
          <label className="catalog-field">
            Preferred deadline (optional)
            <input type="date" value={draft.deadline ?? ""} onChange={event => change({ ...draft, deadline: event.target.value || undefined })} />
            <small>The studio confirms timing in your proposal.</small>
          </label>
          <label className="catalog-field scope-currency">
            Display currency
            <select value={draft.currency} onChange={event => change({ ...draft, currency: event.target.value as DisplayCurrency })}>
              <option value="USD">USD</option>
              <option value="INR">INR</option>
            </select>
          </label>
          {(!editorial || draft.mode === "standard") && <label className="catalog-field">
            Timing or revision needs (optional)
            <textarea rows={3} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} />
          </label>}
          {!editorial && <button className="button primary" type="submit" disabled={busy || !units}>{busy ? "Preparing…" : "Prepare project brief"}</button>}
        </fieldset>
        {editorial && <aside className="scope-draft-summary" aria-labelledby="draft-heading">
          <h2 id="draft-heading">Brief summary</h2>
          <p>{offer?.title ?? "Custom scope"} · {services.size} {services.size === 1 ? "service" : "services"} · {units} {units === 1 ? "deliverable" : "deliverables"}</p>
          <p>Turn your selected options into a draft brief.</p>
          {bundle && <p>{bundle.price} USD · Extras quoted separately.</p>}
          <button className="button primary" type="submit" disabled={busy || !units}>{busy ? "Preparing…" : "Prepare project brief"}</button>
        </aside>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </form>
      {review && (
        <section className="scope-review" aria-labelledby="review-title">
          <h2 id="review-title" ref={reviewTitle} tabIndex={-1}>Your scope</h2>
          <p>{review.totalUnits} {review.totalUnits === 1 ? "deliverable" : "deliverables"} · {bundle ? `${bundle.price} USD · Extras quoted separately` : "Pricing on request"}</p>
          {review.deadline && <p>Preferred deadline: <time dateTime={review.deadline}>{review.deadline}</time></p>}
          <ul className="scope-deliverables">
            {review.lines.map(line => <li key={JSON.stringify([line.serviceId, line.output, line.format])}><strong>{line.title}</strong> · {line.quantity} × {line.output} · {line.format}</li>)}
          </ul>
          <button className="button primary" type="button" onClick={download}>Download project brief</button>
          {inquiryAvailable && briefText().length <= 3000 ? <InquiryForm brief={briefText()} /> : (
            <p>{inquiryAvailable ? "This brief is too long to send here." : "Online enquiries are currently unavailable."} <a className="quiet-link" href="/contact">Contact the studio</a></p>
          )}
        </section>
      )}
    </section>
  );
}

