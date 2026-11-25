import { projects } from "../../src/data";

export const sectors = [
  { id: "beauty", title: "Beauty & skincare" },
  { id: "fashion", title: "Fashion & footwear" },
  { id: "technology", title: "Technology & electronics" },
  { id: "home", title: "Home & living" },
  { id: "food", title: "Food & beverage" },
  { id: "wellness", title: "Health & wellness" },
  { id: "accessories", title: "Jewelry & accessories" },
  { id: "other", title: "Other sectors" },
] as const;
export const portfolio = projects.map(project => ({ ...project, sector: project.slug === "kinetic-form" ? "fashion" : "beauty" }));
export const workTypes = [{ id: "listing", title: "Listing images" }, { id: "aplus", title: "A+ content" }, { id: "films", title: "Motion & films" }] as const;
