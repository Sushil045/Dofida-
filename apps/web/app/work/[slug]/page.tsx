import "../../case-transition.css";
import { notFound } from "next/navigation";
import { projects } from "../../../src/data";
import { PublicSite } from "../../public-site";
import { getEditorial } from "../../editorial-data";
import { publicMetadata } from "../../seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const project = projects.find(item => item.slug === slug);
  if (!project) {
    const study = await getEditorial("portfolio", slug);
    if (study) return publicMetadata(`/work/${slug}`, study.metadata.title, study.metadata.description);
  }
  if (!project) notFound();
  return publicMetadata(`/work/${slug}`, `${project.title} — Concept study`, project.description);
}

export default async function WorkDetailPage({ params }: Props) {
  const { slug } = await params;
  if (projects.some(item => item.slug === slug)) return <PublicSite route={{ kind: "project", slug }} />;
  const item = await getEditorial("portfolio", slug);
  if (!item) notFound();
  return <PublicSite route={{ kind: "editorial", section: "portfolio", item }} />;
}
