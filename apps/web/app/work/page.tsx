import { PublicSite } from "../public-site";
import { listEditorial } from "../editorial-data";
import { publicMetadata } from "../seo";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/work", "Ecommerce Design Portfolio",
  "Explore Dofida’s product imagery, Amazon A+ Content, and motion design through studio concepts and published case studies.");

export default async function WorkPage() {
  return <PublicSite route={{ kind: "public", page: "work" }} entries={await listEditorial("portfolio")} />;
}
