import { notFound } from "next/navigation";
import { PublicSite } from "../../public-site";
import { getEditorial } from "../../editorial-data";
import { publicMetadata } from "../../seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = await getEditorial("insights", slug);
  return article ? publicMetadata(`/insights/${slug}`, article.metadata.title, article.metadata.description) : {};
}

export default async function InsightPage({ params }: Props) {
  const item = await getEditorial("insights", (await params).slug);
  if (!item) notFound();
  return <PublicSite route={{ kind: "editorial", section: "insights", item }} />;
}
