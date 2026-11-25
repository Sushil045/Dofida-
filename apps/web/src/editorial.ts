export type PublishedMedia = { id: string; alt: string; width: number; height: number };
export type PublishedEditorial = {
  slug: string;
  title: string;
  body: string;
  metadata: { title: string; description: string };
  service: string | null;
  industry: string | null;
  media: PublishedMedia[];
  comparisons: { beforeId: string; afterId: string }[];
};

export const publicMediaId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const editorialSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export type EditorialSection = "portfolio" | "insights";
