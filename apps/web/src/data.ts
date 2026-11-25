// Existing original concept assets are permitted as labeled examples only.
export const conceptAssets = {
  product: { path: "/assets/product-study.webp", provenance: "Existing DOFIDA original product concept", permission: "concept-example" },
  motion: { path: "/assets/motion-study.webp", provenance: "Existing DOFIDA original motion concept still", permission: "concept-example" },
} as const;

export const services = [
  {
    id: "listing",
    title: "Listing images",
    line: "Give your product the first impression it deserves.",
    description:
      "Hero images, feature callouts, infographics and lifestyle compositions for Amazon and other marketplaces.",
    deliverables: [
      "Main image direction",
      "Feature & benefit graphics",
      "Lifestyle compositions",
    ],
  },
  {
    id: "aplus",
    title: "A+ content",
    line: "Turn the detail page into a brand experience.",
    description:
      "A clear visual story, from product benefits to brand modules. Designed to help shoppers understand what makes your product different.",
    deliverables: [
      "Brand story modules",
      "Product comparison layouts",
      "Desktop & mobile compositions",
    ],
  },
  {
    id: "films",
    title: "2D & 3D films",
    line: "Make the product move. Make the story stick.",
    description:
      "Product films, animated explainers and ad creatives, shaped around your product and the platforms where it will be seen.",
    deliverables: [
      "Product visualization",
      "Motion & animation",
      "Social & marketplace edits",
    ],
  },
] as const;
export type ServiceId = (typeof services)[number]["id"];
export const projects = [
  {
    slug: "soft-form",
    title: "Soft form.",
    category: "Listing design",
    service: "listing",
    image: conceptAssets.product.path,
    alt: "Original concept artwork of a lavender pump bottle on a sculptural satin landscape",
    description: "A quieter kind of product presence.",
    overview:
      "An original skincare concept exploring product-first composition, tactile materials and a connected image system.",
    challenge:
      "Make a simple product feel distinctive while keeping its shape and essential details easy to read.",
    approach:
      "A single lavender palette brings the bottle, surface and fabric together. Space around the product leaves room for clear benefit messaging.",
    galleryNote: "Material and composition study",
    tags: ["Art direction", "Listing imagery", "Product composition"],
  },
  {
    slug: "a-clearer-story",
    title: "A clearer story.",
    category: "A+ content",
    service: "aplus",
    image: conceptAssets.product.path,
    alt: "Lavender skincare product concept used in an editorial brand story layout",
    description: "From a product detail to a complete visual story.",
    overview:
      "An illustrative A+ content direction using the Soft form concept to explore hierarchy, material details and modular storytelling.",
    challenge:
      "Organize a product story into a sequence shoppers can understand quickly, on both large and small screens.",
    approach:
      "Lead with the product, follow with a focused visual detail, then finish with space for verified features. All final claims and specifications await real product data.",
    galleryNote: "Illustrative brand story direction",
    tags: ["A+ modules", "Visual hierarchy", "Brand storytelling"],
  },
  {
    slug: "kinetic-form",
    title: "Kinetic form.",
    category: "2D & 3D films",
    service: "films",
    image: conceptAssets.motion.path,
    alt: "Original electric-blue trainer concept with translucent flowing ribbons",
    description: "Built for a different kind of momentum.",
    overview:
      "An original still-frame direction for a product film, exploring motion, dimensional form and light.",
    challenge:
      "Create a sense of energy without losing the product silhouette or the viewer’s attention.",
    approach:
      "Sculptural ribbons carry the eye around the shoe. A consistent blue light treatment connects the material details to a clear, energetic frame.",
    galleryNote: "Film direction still — animation not supplied",
    tags: ["Film direction", "3D product visuals", "Motion concept"],
  },
] as const;
export type Project = (typeof projects)[number];
