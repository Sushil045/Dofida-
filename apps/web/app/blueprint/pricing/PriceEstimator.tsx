"use client";

import { useState } from "react";
import { rateGroups } from "./rates";
import { listingBundles } from "../../../src/service-catalog";
import styles from "./pricing.module.css";

// Product visuals rates, priced per unit ("$39/image").
const items = rateGroups[0].rates.map(([id, title, price, scope]) => ({
  id, title, scope,
  unit: price.split("/")[1] ?? "item",
  amount: Number(price.match(/\d+/)?.[0] ?? 0),
}));

// Point to a pack when the selection matches one exactly (prices from listingBundles).
function packTip(counts: Record<string, number>) {
  const picked = Object.entries(counts).filter(([, count]) => count > 0).map(([id, count]) => `${id}:${count}`).sort().join(",");
  const pack = listingBundles.find(bundle => bundle.id === (picked === "listing-images:5" ? "listing-image-pack"
    : picked === "a-plus:1,listing-images:5" ? "listing-and-a-plus-pack" : ""));
  return pack && `Tip: the ${pack.title} pack covers this ${pack.price.startsWith("From") ? pack.price.replace("From", "from") : `for ${pack.price}`}.`;
}

export default function PriceEstimator() {
  const [counts, setCounts] = useState<Record<string, number>>({ "listing-images": 5 });
  const total = items.reduce((sum, item) => sum + item.amount * (counts[item.id] ?? 0), 0);
  const set = (id: string, value: number) => setCounts(current => ({ ...current, [id]: Math.max(0, Math.min(20, value)) }));

  return (
    <section className={styles.estimator} aria-labelledby="estimator-title">
      <div className={styles.estimatorHead}>
        <h2 id="estimator-title">Estimate your project</h2>
        <p>Pick quantities to see the starting price before you brief us. No sign-up.</p>
      </div>
      <ul className={styles.estimatorList}>
        {items.map(item => {
          const count = counts[item.id] ?? 0;
          return (
            <li key={item.id} data-active={count > 0 || undefined}>
              <div><h3>{item.title}</h3><p>${item.amount} per {item.unit}. {item.scope}</p></div>
              <div className={styles.stepper} role="group" aria-label={`${item.title} quantity`}>
                <button type="button" onClick={() => set(item.id, count - 1)} disabled={count === 0} aria-label={`Fewer ${item.title}`}>−</button>
                <output aria-live="polite">{count}</output>
                <button type="button" onClick={() => set(item.id, count + 1)} disabled={count === 20} aria-label={`More ${item.title}`}>+</button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className={styles.estimatorTotal}>
        <p><span>Starting price</span><strong aria-live="polite">${total.toLocaleString("en-US")} USD</strong></p>
        <p>{packTip(counts) ?? "Your proposal confirms the final scope and price."}</p>
        <a className={styles.action} href="/start?mode=custom">Turn this into a brief <span className={styles.arrow} aria-hidden="true" /></a>
      </div>
    </section>
  );
}
