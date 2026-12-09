"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { InquiryForm } from "./InquiryForm";
import { ScopeServicePicker } from "./ScopeServicePicker";
import { rates } from "../app/blueprint/pricing/rates";
import { calculateScope, maxScopeLines, type DisplayCurrency, type ScopeInput, type ScopeLine } from "./catalog-scope";
import { catalog, studioAreas, catalogServices, deliveryFormats, getCatalogService, listingBundles, proposalFormat, standardPackageGroups, standardPackages, type CatalogService } from "./service-catalog";

const storageKey = "dofida:scope-draft:v1";
const initial: ScopeInput = { mode: "custom", currency: "USD", lines: [] };
type Scope = ReturnType<typeof calculateScope>;

export function ScopeBuilder({ editorial = false, inquiryAvailable = false }: { editorial?: boolean; inquiryAvailable?: boolean }) {
  const [draft, setDraft] = useState<ScopeInput>(initial);
  const [review, setReview] = useState<Scope | null>(null);
  const [showServices, setShowServices] = useState(false);
  const editTitle = useRef<HTMLHeadingElement>(null);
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
      restored = { mode: "standard", currency: restored.currency, deadline: restored.deadline, products: restored.products,
        notes: restored.notes, packageId: selectedPackage.id, version: selectedPackage.version };
    } else if (params.get("mode") === "custom" && restored.mode === "standard") {
      const { packageId } = restored;
      const offer = standardPackages.find(item => item.id === packageId);
      restored = { mode: "custom", currency: restored.currency, deadline: restored.deadline, products: restored.products, notes: restored.notes,
        lines: [...(offer?.lines ?? []).map(line => ({ ...line, productId: restored.mode === "standard" ? restored.packageProductId : undefined })), ...(restored.addOns ?? [])] };
    } else if (service) {
      const lines = restored.mode === "custom" && restored !== initial ? restored.lines : [];
      restored = {
        mode: "custom",
        currency: restored.currency,
        deadline: restored.deadline,
        products: restored.products,
        notes: restored.notes,
        lines: lines.some(line => line.serviceId === service.id)
          ? lines
          : [...lines, { serviceId: service.id, output: service.outputs[0], format: proposalFormat, quantity: 1 }],
      };
    }
    setDraft(restored);
  }, []);

  function change(next: ScopeInput) {
    setDraft(next);
    try {
      calculateScope(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Retain the last valid draft while a field is incomplete.
    }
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
      change({ mode, currency: draft.currency, deadline: draft.deadline, products: draft.products, notes: draft.notes,
        packageId: offer.id, version: offer.version, addOns: draft.mode === "custom" ? draft.lines : [] });
      return;
    }
    const offer = draft.mode === "standard" && standardPackages.find(item => item.id === draft.packageId);
    const lines = offer && draft.mode === "standard" ? [...offer.lines.map(line => ({ ...line, productId: packageProductId })), ...(draft.addOns ?? [])] : [];
    change({ mode, currency: draft.currency, deadline: draft.deadline, products: draft.products, notes: draft.notes, lines });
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
    const lines = review.lines.map((line, index) => `- ${index < included.length ? "Included: " : offer ? "Extra to quote: " : ""}${line.quantity} × ${line.output} (${line.title}) · ${line.format} · ${review.products?.find(product => product.id === line.productId)?.name ?? "Unassigned"}`);
    return [
      review.package ? `${review.package.title} · version ${review.package.version}` : "Custom proposal",
      ...(bundle ? [`Advertised package price (USD): ${bundle.price}. Extras are quoted separately.`] : []),
      `Display currency preference: ${review.currency}`,
      ...(review.products ?? []).map(product => `Product: ${product.name}${product.url ? ` · ${product.url}` : ""}`),
      ...lines, "",
      ...(review.deadline ? [`Preferred deadline: ${review.deadline}`] : []),
      "Pricing, deposit, timing, rights and revisions are to be agreed.",
      ...(review.notes ? ["", review.notes] : []),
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
  const products = draft.products ?? [];
  const packageProductId = draft.mode === "standard" ? draft.packageProductId : undefined;
  const totalLines = [...included.map(line => ({ ...line, productId: packageProductId })), ...editableLines];
  const units = totalLines.reduce((sum, line) => sum + line.quantity, 0);
  const services = new Set(totalLines.map((line) => line.serviceId));
  const editableServices = [...new Set(editableLines.map((line) => line.serviceId))];
  const serviceChoices = catalogServices.filter((service) => !editableServices.includes(service.id));
  const showProducts = products.length > 0 || totalLines.some(line =>
    catalog.slice(0, 3).some(group => group.services.some(service => service.id === line.serviceId)));

  function availableLine(service: CatalogService) {
    return service.outputs.flatMap(output => deliveryFormats(service.id, output)
      .map(format => ({ serviceId: service.id, output, format, quantity: 1 })))
      .find(option => !totalLines.some(line => line.serviceId === option.serviceId &&
        line.output === option.output && line.format === option.format && !line.productId));
  }

  function addService(service: CatalogService) {
    const line = availableLine(service);
    if (!line || totalLines.length >= maxScopeLines) return;
    changeLines([...editableLines, line]);
    requestAnimationFrame(() => document.getElementById(`scope-service-${service.id}`)?.focus());
  }

  function removeProduct(id: string) {
    const remaining = products.filter(product => product.id !== id);
    const lines: ScopeLine[] = [];
    for (const line of editableLines) {
      const next = line.productId === id ? { ...line, productId: undefined } : line;
      const match = lines.find(item => item.serviceId === next.serviceId && item.output === next.output &&
        item.format === next.format && item.productId === next.productId);
      if (!match) lines.push({ ...next });
      else if (match.quantity + next.quantity <= 100) match.quantity += next.quantity;
      else {
        setError("Reassign a deliverable before removing this product. Combined quantities must be 100 or fewer.");
        return;
      }
    }
    change(draft.mode === "custom" ? { ...draft, products: remaining, lines } :
      { ...draft, products: remaining, addOns: lines, packageProductId: packageProductId === id ? undefined : packageProductId });
  }

  function productOptions() {
    return <>
      <option value="">Unassigned</option>
      {products.map((product, index) => <option key={product.id} value={product.id}>{product.name || `Product ${index + 1}`}</option>)}
    </>;
  }

  function summary(lines: ScopeLine[]) {
    return [...(review?.products ?? products), { id: undefined, name: products.length ? "Unassigned work" : "Project work", url: "" }]
      .map((product, position) => {
        const group = lines.map((line, index) => ({ line, index })).filter(({ line }) => line.productId === product.id);
        if (!group.length && !product.id) return null;
        return <div key={product.id ?? "unassigned"} className="scope-summary-group">
          <h3>{product.name || `Product ${position + 1}`}</h3>
          {review && product.url && <p>{product.url}</p>}
          {group.length ? [...new Set(group.map(({ line }) => line.serviceId))].map(serviceId => (
            <div key={serviceId}>
              <strong>{getCatalogService(serviceId)?.title}</strong>
              {!offer && rates.has(serviceId) && <small> · From {rates.get(serviceId)!.price} USD</small>}
              <ul>{group.filter(({ line }) => line.serviceId === serviceId).map(({ line, index }) =>
                <li key={index}>{line.quantity} × {line.output}{review && ` · ${line.format}`}{index < included.length ? " · Included" : offer ? " · Extra to quote" : ""}</li>)}</ul>
            </div>
          )) : <p>No deliverables assigned yet.</p>}
        </div>;
      });
  }
  const introduction = (
    <>
      <h1 id="scope-title">Start a project.</h1>
      <p>Choose what you need and review your project brief.</p>
      <p><a className="quiet-link" href="/pricing">Compare packages and prices</a></p>
    </>
  );
  return (
    <section className="section frame catalog-scope" aria-labelledby="scope-title">
      {editorial ? <header>{introduction}</header> : introduction}
      {editorial && !inquiryAvailable && <p className="scope-availability">Your brief saves in this browser as you go. Download it at the end to send it to us.</p>}
      {editorial && !review && <nav className="scope-progress" aria-label="Brief progress"><ol>
        {([
          ["#scope-choose", "Services", true, units > 0],
          ...(showProducts ? [["#scope-products", "Products", true, products.length > 0 && products.every(product => product.name.trim())] as const] : []),
          ["#scope-edit", "Deliverables", units > 0, false],
          ["#draft-heading", "Summary", units > 0, false],
        ] as const).map(([href, label, open, done], index) =>
          <li key={href} data-done={done || undefined}>
            {open ? <a href={href}><span aria-hidden="true">{done ? "✓" : index + 1}</span>{label}{done && <span className="visually-hidden"> (done)</span>}</a>
              : <span aria-disabled="true"><span aria-hidden="true">{index + 1}</span>{label}</span>}
          </li>)}
      </ol></nav>}
      <form hidden={editorial && !!review} onSubmit={saveScope} className={editorial ? "scope-editorial-form" : undefined}>
        <fieldset disabled={busy}>
          <legend>Project scope</legend>
          {editorial && <section className="scope-block" aria-labelledby="scope-choose">
            <h2 id="scope-choose" ref={editTitle} tabIndex={-1}>What do you need?</h2>
            {units > 0 && <div className="scope-steps">
              <button type="button" className="button" aria-expanded={showServices}
                onClick={() => setShowServices(value => !value)}>{showServices ? "Hide services" : "Add another service"}</button>
              <a className="button" href={showProducts ? "#scope-products" : "#scope-edit"} data-tone="graphics">
                {showProducts ? "Continue to product details" : "Configure deliverables"}
              </a>
            </div>}
            {(!units || showServices) && <ScopeServicePicker onAdd={addService}
              disabled={service => totalLines.length >= maxScopeLines || !availableLine(service)} />}
          </section>}
          <div className="scope-modes">
            <label><input type="radio" name="scope-mode" checked={draft.mode === "custom"} onChange={() => chooseMode("custom")} /> Custom quote</label>
            <label><input type="radio" name="scope-mode" checked={draft.mode === "standard"} onChange={() => chooseMode("standard")} /> Standard package</label>
          </div>
          {editorial && showProducts && <section className="scope-block" aria-labelledby="scope-products">
            <h2 id="scope-products" tabIndex={-1}>Which products is this for?</h2>
            <p>Add the items you want us to work on. This is optional.</p>
            {products.map((product, index) => <fieldset key={product.id} className="scope-product">
              <legend>Product {index + 1}</legend>
              <label className="catalog-field">Product name
                <input id={`scope-product-${product.id}`} value={product.name} maxLength={120} required onChange={event =>
                  change({ ...draft, products: products.map(item => item.id === product.id ? { ...item, name: event.target.value } : item) })} />
              </label>
              <label className="catalog-field">Product or listing URL (optional)
                <input type="url" value={product.url} maxLength={500} onChange={event =>
                  change({ ...draft, products: products.map(item => item.id === product.id ? { ...item, url: event.target.value } : item) })} />
              </label>
              <button type="button" className="text-action" onClick={() => removeProduct(product.id)}>Remove product {index + 1}</button>
            </fieldset>)}
            <button type="button" className="button" disabled={products.length === 20}
              onClick={() => {
                const id = crypto.randomUUID();
                change({ ...draft, products: [...products, { id, name: "", url: "" }] });
                requestAnimationFrame(() => document.getElementById(`scope-product-${id}`)?.focus());
              }}>Add a product</button>
          </section>}
          {editorial && units > 0 && <h2 id="scope-edit" tabIndex={-1}>Configure deliverables</h2>}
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
              {editorial && products.length > 0 && <label className="catalog-field">Product for included deliverables
                <select value={packageProductId ?? ""} onChange={event => change({ ...draft, packageProductId: event.target.value || undefined })}>
                  {productOptions()}
                </select>
              </label>}
              <p>{bundle ? `${bundle.price} USD · Extras quoted separately.` : "Available by quote."}</p>
            </>
          ) : null}
          <div className="scope-lines">
            {editableServices.map((serviceId) => {
              const service = getCatalogService(serviceId)!;
              const nextDeliverable = service.outputs.flatMap((output) =>
                deliveryFormats(service.id, output).map((format) => ({ serviceId, output, format, quantity: 1 }))
              ).find((option) => !totalLines.some((line) =>
                line.serviceId === serviceId && line.output === option.output && line.format === option.format && !line.productId
              ));
              return <fieldset key={serviceId} className="scope-service" id={`scope-service-${serviceId}`} tabIndex={-1}>
                <legend>{service.title}</legend>
                {editableLines.map((line, index) => line.serviceId === serviceId && (
                  <div className="scope-line" key={index} aria-label={`Deliverable ${index + 1}`}>
                    <label className="catalog-field">
                      Deliverable
                      <select value={line.output} onChange={event => editLine(index, { ...line, output: event.target.value, format: proposalFormat })}>
                        {service.outputs.map(output => <option key={output}>{output}</option>)}
                      </select>
                    </label>
                    <details open={line.format !== proposalFormat || undefined}>
                      <summary>More options</summary>
                      <label className="catalog-field">
                      Delivery format
                      <select value={line.format} onChange={event => editLine(index, { ...line, format: event.target.value })}>
                        {deliveryFormats(service.id, line.output).map(format => <option key={format}>{format}</option>)}
                      </select>
                      </label>
                    </details>
                    <label className="catalog-field">
                      Quantity
                      <input type="number" min="1" max="100" step="1" required value={line.quantity || ""}
                        onChange={event => editLine(index, { ...line, quantity: Number(event.target.value) })} />
                    </label>
                    {editorial && products.length > 0 && <label className="catalog-field">Product
                      <select value={line.productId ?? ""} onChange={event => editLine(index, { ...line, productId: event.target.value || undefined })}>
                        {productOptions()}
                      </select>
                    </label>}
                    <button className="text-action" type="button" disabled={!editorial && totalLines.length === 1}
                      aria-label={`Remove deliverable ${index + 1}`}
                      onClick={() => changeLines(editableLines.filter((_, i) => i !== index))}>Remove</button>
                  </div>
                ))}
                <button className="text-action" type="button" disabled={!nextDeliverable || totalLines.length >= maxScopeLines}
                  onClick={() => nextDeliverable && changeLines([...editableLines, nextDeliverable])}>Add a deliverable</button>
              </fieldset>;
            })}
            {!editorial && <div className="scope-add-service">
              <label className="catalog-field">
                {draft.mode === "standard" ? "Additional service" : totalLines.length ? "Choose another service" : "What are you making?"}
                <select value={serviceToAdd} onChange={event => setServiceToAdd(event.target.value)}>
                  <option value="">Select a service</option>
                  {studioAreas.map((group) => {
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
            </div>}
          </div>
          {(!editorial || units > 0) && <div className="scope-block">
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
          <label className="catalog-field">
            Project notes (optional)
            <textarea rows={3} maxLength={2000} value={draft.notes ?? ""} onChange={event => change({ ...draft, notes: event.target.value })} />
          </label>
          </div>}
          {!editorial && <button className="button primary" type="submit" disabled={busy || !units}>{busy ? "Preparing…" : "Prepare project brief"}</button>}
        </fieldset>
        {editorial && <aside className="scope-draft-summary" aria-labelledby="draft-heading">
          <h2 id="draft-heading" tabIndex={-1}>Brief summary</h2>
          <p>{offer?.title ?? "Your selection"} ·{services.size} {services.size === 1 ? "service" : "services"} · {units} {units === 1 ? "deliverable" : "deliverables"}</p>
          {summary(totalLines)}
          {draft.deadline && <p>Preferred deadline · <time dateTime={draft.deadline}>{draft.deadline}</time></p>}
          {bundle && <p>{bundle.price} USD · Extras quoted separately.</p>}
          {showProducts && <a className="quiet-link" href="#scope-products">Edit products</a>}
          {units > 0 && <a className="quiet-link" href="#scope-edit">Edit deliverables</a>}
          <button className="button primary" type="submit" disabled={busy || !units}>{busy ? "Reviewing…" : "Review brief"}</button>
        </aside>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </form>
      {review && (
        <section className="scope-review" aria-labelledby="review-title">
          <h2 id="review-title" ref={reviewTitle} tabIndex={-1}>Your scope</h2>
          <p>{review.totalUnits} {review.totalUnits === 1 ? "deliverable" : "deliverables"} · {bundle ? `${bundle.price} USD · Extras quoted separately` : "Starting prices shown below. Final price confirmed in your proposal"}</p>
          {review.deadline && <p>Preferred deadline: <time dateTime={review.deadline}>{review.deadline}</time></p>}
          {summary(review.lines)}
          <div className="scope-review-actions">
            {editorial && <button className="button" type="button" onClick={() => {
              setReview(null);
              requestAnimationFrame(() => editTitle.current?.focus());
            }}>Edit brief</button>}
            <button className="button primary" type="button" onClick={download}>Download project brief</button>
          </div>
          {editorial && notice && <p role="status">{notice}</p>}
          {inquiryAvailable ? <InquiryForm brief={briefText()} /> : (
            <p>Online enquiries are currently unavailable. <a className="quiet-link" href="/contact">Contact the studio</a></p>
          )}
        </section>
      )}
    </section>
  );
}

