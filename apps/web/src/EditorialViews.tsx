import { useState } from "react";
import type { EditorialSection, PublishedEditorial, PublishedMedia } from "./editorial";

const formatLabel = (value: string) => value.replaceAll("-", " ");
const sectionPath = (section: EditorialSection) => section === "portfolio" ? "/work" : "/insights";

function EditorialImage({ media }: { media: PublishedMedia }) {
  return <img src={`/portfolio-media/${media.id}`} alt={media.alt}
    width={media.width} height={media.height} loading="lazy" decoding="async" />;
}

export function EditorialListing({ entries, section }: { entries: PublishedEditorial[]; section: EditorialSection }) {
  const [service, setService] = useState("");
  const [industry, setIndustry] = useState("");
  const work = section === "portfolio";
  const values = (key: "service" | "industry") =>
    [...new Set(entries.flatMap(item => item[key] ? [item[key]] : []))].sort();
  const shown = entries.filter(item => (!service || item.service === service) && (!industry || item.industry === industry));
  return (
    <section className="editorial-section section frame" aria-labelledby="editorial-title">
      {work ? <h2 id="editorial-title">Client case studies.</h2> : <h1 id="editorial-title">Insights.</h1>}
      {work && entries.length > 0 && (
        <div className="editorial-filters">
          <label className="catalog-field">Case study service
            <select value={service} onChange={event => setService(event.target.value)}>
              <option value="">All services</option>
              {values("service").map(value => <option key={value} value={value}>{formatLabel(value)}</option>)}
            </select>
          </label>
          <label className="catalog-field">Industry
            <select value={industry} onChange={event => setIndustry(event.target.value)}>
              <option value="">All industries</option>
              {values("industry").map(value => <option key={value} value={value}>{formatLabel(value)}</option>)}
            </select>
          </label>
        </div>
      )}
      {shown.length ? (
        <ul className="editorial-list">
          {shown.map(item => (
            <li key={item.slug}>
              {item.media[0] && <EditorialImage media={item.media[0]} />}
              <div>
                <h3><a href={sectionPath(section) + "/" + item.slug}>{item.title}</a></h3>
                <p>{item.metadata.description}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">{entries.length ? "No case studies match these filters." :
          work ? "Client work appears here when publication permission is recorded." : "Published articles will appear here."}</p>
      )}
    </section>
  );
}

export function EditorialDetail({ item, section }: { item: PublishedEditorial; section: EditorialSection }) {
  const compared = new Set(item.comparisons.flatMap(pair => [pair.beforeId, pair.afterId]));
  return (
    <article className="section frame editorial-section editorial-detail">
      <a className="quiet-link" href={sectionPath(section)}>{section === "portfolio" ? "All work" : "All insights"}</a>
      <h1>{item.title}</h1>
      <p>{item.metadata.description}</p>
      {item.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      {item.comparisons.map(pair => {
        const before = item.media.find(media => media.id === pair.beforeId);
        const after = item.media.find(media => media.id === pair.afterId);
        if (!before || !after) return null;
        return (
          <section className="editorial-comparison" aria-label="Before and after" key={pair.beforeId}>
            <figure><EditorialImage media={before} /><figcaption>Before</figcaption></figure>
            <figure><EditorialImage media={after} /><figcaption>After</figcaption></figure>
          </section>
        );
      })}
      {item.media.filter(media => !compared.has(media.id)).map(media => <EditorialImage key={media.id} media={media} />)}
    </article>
  );
}
