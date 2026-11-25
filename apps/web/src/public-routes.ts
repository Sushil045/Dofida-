export const publicPages = {
  services: { title: "Services" },
  work: { title: "Concept work" },
  insights: { title: "Insights" },
  about: { title: "About" },
  process: { title: "Process" },
  contact: { title: "Contact" },
  start: { title: "Start a project" },
  live: { title: "Dofida Live", preview: true },
  privacy: { title: "Privacy", preview: true },
  terms: { title: "Terms", preview: true },
  refunds: { title: "Refunds", preview: true },
  accessibility: { title: "Accessibility" },
} satisfies Record<string, { title: string; preview?: boolean }>;

export type PublicPage = keyof typeof publicPages;

export function isPublicPage(value: string): value is PublicPage {
  return Object.hasOwn(publicPages, value);
}
