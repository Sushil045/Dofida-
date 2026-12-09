import { useState } from "react";
import { studioAreas as catalog, onRequestLine, serviceCategoryTitles, type CatalogService } from "./service-catalog";
import { rates } from "../app/blueprint/pricing/rates";

export function ScopeServicePicker({ onAdd, disabled }: {
  onAdd: (service: CatalogService) => void;
  disabled: (service: CatalogService) => boolean;
}) {
  const [category, setCategory] = useState<(typeof catalog)[number]["id"]>("graphics");
  const group = catalog.find(item => item.id === category)!;
  return <div className="scope-picker">
    <div className="scope-categories" role="group" aria-label="Service categories">
      {catalog.map(item => <button type="button" className="button" key={item.id}
        data-tone={item.id}
        aria-pressed={item.id === category} aria-controls="scope-service-options"
        onClick={() => setCategory(item.id)}>{serviceCategoryTitles[item.id]}</button>)}
    </div>
    <ul id="scope-service-options" className="scope-options" aria-label={serviceCategoryTitles[category]}>
      {group.services.map(service => {
        const rate = rates.get(service.id);
        return <li key={service.id}>
          <div><strong>{service.title}</strong>
            {rate && <p>{rate.description}</p>}
            {rate && <small>From {rate.price} USD</small>}
          </div>
          <button type="button" className="button" disabled={disabled(service)}
            aria-label={`Add ${service.title}`} onClick={() => onAdd(service)}>Add</button>
        </li>;
      })}
    </ul>
    <p className="scope-on-request">{onRequestLine}</p>
  </div>;
}
