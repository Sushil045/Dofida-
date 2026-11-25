import type { EditorialSection, PublishedEditorial } from "../src/editorial";
import { editorialSlug, publicMediaId } from "../src/editorial";
import { fetchPublicApi } from "./public-api";
export { fetchPublicApi as fetchEditorial } from "./public-api";

function isEditorial(value: unknown): value is PublishedEditorial {
  if (!value || typeof value !== "object") return false;
  const item = value as PublishedEditorial;
  return typeof item.slug === "string" && editorialSlug.test(item.slug) &&
    typeof item.title === "string" && typeof item.body === "string" &&
    typeof item.metadata?.title === "string" && typeof item.metadata.description === "string" &&
    (item.service === null || typeof item.service === "string") &&
    (item.industry === null || typeof item.industry === "string") &&
    Array.isArray(item.media) && item.media.every(media => media &&
      typeof media.id === "string" && publicMediaId.test(media.id) &&
      typeof media.alt === "string" && media.alt.trim().length > 0 &&
      Number.isInteger(media.width) && media.width > 0 && media.width <= 1600 &&
      Number.isInteger(media.height) && media.height > 0 && media.height <= 1600) &&
    Array.isArray(item.comparisons) && item.comparisons.every(pair => pair &&
      pair.beforeId !== pair.afterId && item.media.some(media => media.id === pair.beforeId) &&
      item.media.some(media => media.id === pair.afterId));
}

async function read(path: string) {
  const response = await fetchPublicApi(path);
  if (!response?.ok) return null;
  try { return (await response.json()).data as unknown; } catch { return null; }
}

function publicFields(item: PublishedEditorial): PublishedEditorial {
  const { slug, title, body, service, industry } = item;
  return { slug, title, body, service, industry,
    metadata: { title: item.metadata.title, description: item.metadata.description },
    media: item.media.map(({ id, alt, width, height }) => ({ id, alt, width, height })),
    comparisons: item.comparisons.map(({ beforeId, afterId }) => ({ beforeId, afterId })),
  };
}

export async function listEditorial(section: EditorialSection) {
  const result = await read("/" + section);
  return Array.isArray(result) ? result.filter(isEditorial).map(publicFields) : [];
}

export async function getEditorial(section: EditorialSection, slug: string) {
  if (slug.length > 100 || !editorialSlug.test(slug)) return null;
  const result = await read("/" + section + "/" + slug);
  return isEditorial(result) && result.slug === slug ? publicFields(result) : null;
}
