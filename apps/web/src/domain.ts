import { projects, services, type ServiceId } from "./data.ts";
import type { PublicPage } from "./public-routes.ts";
import type { EditorialSection, PublishedEditorial } from "./editorial.ts";
export function normalizeScope(input: unknown): ServiceId[] {
  return services
    .filter((s) => Array.isArray(input) && input.includes(s.id))
    .map((s) => s.id);
}
export function makeBrief(input: unknown, brand: string, description: string) {
  const selected = normalizeScope(input);
  if (!selected.length) throw new Error("Choose at least one service.");
  if (!description.trim()) throw new Error("Describe your project.");
  return {
    status: "draft-not-submitted",
    brand: brand.trim().slice(0, 120),
    services: selected,
    description: description.trim().slice(0, 4000),
  };
}
export type Route =
  | { kind: "home" }
  | { kind: "project"; slug: string }
  | { kind: "service"; serviceId: string }
  | { kind: "editorial"; section: EditorialSection; item: PublishedEditorial }
  | { kind: "public"; page: PublicPage }
  | { kind: "not-found" };
export function readRoute(path: string): Route {
  if (path === "/" || path === "/index.html") return { kind: "home" };
  try {
    const match = decodeURIComponent(path).match(/^\/work\/([^/]+)\/?$/);
    if (match && projects.some((p) => p.slug === match[1]))
      return { kind: "project", slug: match[1] };
  } catch {
    /* malformed route is a regular not-found */
  }
  return { kind: "not-found" };
}
export const clamp = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
export function sceneFrame(value: number) {
  const p = clamp(value),
    eased = p * p * (3 - 2 * p);
  return {
    progress: p,
    cameraZ: 7 - eased * 3,
    rotation: eased * 0.09,
    starX: -3.2 + eased * 7,
    starY: 2.3 - eased * 4,
    wave: Math.sin(p * Math.PI) ** 6,
    settled: p > 0.98,
  };
}
