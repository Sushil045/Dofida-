import type { CatalogService } from "../../../src/service-catalog";

type Rate = readonly [CatalogService["id"], string, string, string];

export const rateGroups: readonly { id: string; title: string; rates: readonly Rate[]; note?: string }[] = [
  { id: "visuals", title: "Product visuals", rates: [
    ["listing-images", "Listing images", "$39/image", "One composed graphic using supplied product photography."],
    ["posters-banners", "Digital posters & banners", "$51/design", "One primary design and one export size."],
    ["photography-rendering", "Product photography & rendering", "$75/image", "One simple studio render from a production-ready 3D model. Photography, modeling and complex scenes are quoted separately."],
    ["a-plus", "Enhanced product graphics (A+ Content)", "$210/set", "Three simple modules using approved copy and existing imagery."],
  ] },
  { id: "motion", title: "Motion & video", rates: [
    ["product-films", "Animated showcases & explainers", "$390", "A simple 10–15-second animation using supplied assets."],
    ["web-motion", "Web animations & micro-interactions", "$120", "One simple animation and export. Implementation is quoted separately."],
    ["brand-motion", "Dynamic brand identity", "$150", "Motion for an existing brand identity. Deliverables confirmed in your proposal."],
    ["motion-ads", "Video & retargeting creatives", "$210", "One short edit from supplied, licensed footage."],
  ], note: "Custom 3D environments, internal component visualization and advanced explainers are quoted individually." },
  { id: "listings", title: "Listings & catalogs", rates: [
    ["listing-seo", "Listing creation & SEO", "$57/product", "One product listing using verified specifications."],
    ["catalog-architecture", "Catalog architecture", "$300", "One platform and up to 100 SKUs."],
    ["channel-syndication", "Multi-channel syndication", "$210/channel", "One standard channel connection and feed mapping."],
    ["inventory-setup", "Inventory management setup", "$390", "One source, one store and one supported stock-sync tool."],
  ], note: "Feed subscriptions, data cleanup, manual SKU entry and custom APIs are charged separately." },
  { id: "stores", title: "Stores & websites", rates: [
    ["platform-setup", "Store platform setup", "$900", "Standard Shopify or WooCommerce theme, core pages, basic configuration and up to 10 products."],
    ["store-design", "Store UI & UX design", "$540", "Three responsive page designs in Figma. Development is quoted separately."],
    ["checkout-integration", "Payment & checkout integration", "$210", "One provider, standard configuration and test transactions for your store."],
    ["store-apps", "Third-party store app integration", "$150/app", "Setup for one supported app."],
  ], note: "Headless stores, custom checkout, migrations and complex currency or tax requirements are quoted individually." },
  { id: "growth", title: "Marketing & growth", rates: [
    ["site-seo", "Search engine optimization", "$270/audit", "Technical and on-page audit of up to 10 pages. Ongoing SEO starts at $390/month."],
    ["paid-ads", "Paid advertising", "$300/month", "One channel and one market, with campaign limits agreed in the proposal and monthly reporting."],
    ["lifecycle-automation", "Email & SMS automation", "$150/flow", "One standard flow using supplied branding and copy inputs."],
    ["conversion-research", "Conversion rate optimization", "$360/audit", "Analytics review and prioritized recommendations. A/B testing is quoted separately."],
  ], note: "Ad spend, email and SMS provider fees, and experimentation software are separate." },
  { id: "operations", title: "Commerce operations", rates: [
    ["fulfillment", "Third-party logistics (3PL)", "$450/setup", "Partner onboarding, fulfillment configuration and a basic test workflow."],
    ["returns", "Returns management", "$210/setup", "One returns workflow configured to your approved policy."],
    ["support-setup", "Customer support infrastructure", "$300/setup", "Basic helpdesk, one channel and FAQ setup. Advanced AI chatbots are quoted separately."],
    ["review-workflows", "Customer review workflows", "$150/setup", "One approved review platform and an automated request sequence."],
  ], note: "Warehouse storage, picking and packing, shipping, returns processing and helpdesk subscriptions are third-party charges." },
];

export const rates: ReadonlyMap<string, { price: string; description: string }> = new Map(rateGroups.flatMap(group =>
  group.rates.map(([id, , price, description]) => [id, { price, description }] as const)));
