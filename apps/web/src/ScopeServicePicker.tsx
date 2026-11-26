import { useState } from "react";
import { catalog, serviceCategoryTitles, type CatalogService } from "./service-catalog";
import { rateGroups } from "../app/blueprint/pricing/rates";

const rates = new Map(rateGroups.flatMap(group => group.rates.map(([id, , price, description]) =>
  [id, { price, description }] as const)));

export function ScopeServicePicker({ onAdd, disabled }: {
  onAdd: (service: CatalogService) => void;
  disabled: (service: CatalogService) => boolean;
}) {
  const [category, setCategory] = useState<(typeof catalog)[number]["id"]>("graphics");
  const group = catalog.find(item => item.id === category)!;
  return <div className="scope-picker">
    <div className="scope-categories" role="group" aria-label="Service categories">
      {catalog.map(item => <button type="button" className="button" key={item.id}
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
  </div>;
}
