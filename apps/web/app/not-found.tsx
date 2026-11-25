import { PublicSite } from "./public-site";

export default function NotFoundPage() {
  return <PublicSite route={{ kind: "not-found" }} />;
}
