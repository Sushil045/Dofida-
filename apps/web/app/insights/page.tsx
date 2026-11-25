import { PublicSite } from "../public-site";
import { listEditorial } from "../editorial-data";
import { publicMetadata } from "../seo";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/insights", "Ecommerce Design Insights",
  "Read Dofida’s published insights on product visuals, ecommerce design, and the creative process.");

export default async function InsightsPage() {
  return <PublicSite route={{ kind: "public", page: "insights" }} entries={await listEditorial("insights")} />;
}
