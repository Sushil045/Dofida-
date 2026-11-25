import { useState } from "react";
import { catalog, getCatalogService } from "./service-catalog";

export function CatalogDirectory() {
  const [area, setArea] = useState("all");
  return (
    <section className="section frame catalog-directory" aria-labelledby="catalog-title">
      <div className="section-head">
        <div>
          <h1 id="catalog-title">Creative services.</h1>
          <p>Find the deliverables and inputs for your project.</p>
        </div>
        <label className="catalog-field">
          Service area
          <select value={area} onChange={event => setArea(event.target.value)}>
            <option value="all">All services</option>
            {catalog.map(group => <option key={group.id} value={group.id}>{group.title}</option>)}
          </select>
        </label>
      </div>
      {catalog.filter(group => area === "all" || area === group.id).map(group => (
        <section className="catalog-group" key={group.id} aria-labelledby={`catalog-${group.id}`}>
          <h2 id={`catalog-${group.id}`}>{group.title}</h2>
          <ul>
            {group.services.map(service => (
              <li key={service.id}>
                <a href={`/services/${service.id}`}>{service.title} <span aria-hidden="true">↗</span></a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

export function CatalogDetail({ serviceId }: { serviceId: string }) {
  const service = getCatalogService(serviceId);
  if (!service) return null;
  return (
    <section className="section frame catalog-detail" aria-labelledby="catalog-detail-title">
      <a className="quiet-link" href="/services">All services</a>
      <h1 id="catalog-detail-title">{service.title}</h1>
      <div className="catalog-detail-content">
        <div>
          <h2>What to provide</h2>
          <p>{service.input}</p>
        </div>
        <div>
          <h2>Deliverables to scope</h2>
          <ul>{service.outputs.map(output => <li key={output}>{output}</li>)}</ul>
        </div>
      </div>
      <p>Pricing, timing and revisions are agreed in the proposal. Platform work depends on eligibility and approved access.</p>
      <a className="button primary" href={`/start?service=${service.id}`}>Add to your scope</a>
    </section>
  );
}
