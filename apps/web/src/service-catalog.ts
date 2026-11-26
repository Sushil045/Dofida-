export const catalog = [
  {
    id: "graphics", title: "Creative and product graphics",
    services: [
      { id: "listing-images", title: "Listing images", input: "Product imagery, verified features and marketplace requirements.", outputs: ["Main image", "Feature graphic", "Lifestyle composition"] },
      { id: "posters-banners", title: "Digital posters and banners", input: "Brand guidelines, campaign copy, placements and sizes.", outputs: ["Homepage hero banner", "Promotional poster", "Collection header"] },
      { id: "photography-rendering", title: "Product photography and rendering", input: "Product samples or source models, shot list and usage requirements.", outputs: ["Studio product image", "Background removal", "Lifestyle render"] },
      { id: "a-plus", title: "Enhanced product graphics (A+ Content)", input: "Verified benefits, product images and marketplace or landing-page requirements.", outputs: ["A+ module", "Feature infographic", "Landing-page graphic"] },
      { id: "social-graphics", title: "Social media and ad graphics", input: "Brand assets, campaign copy, placements and target dimensions.", outputs: ["Meta creative", "TikTok creative", "Pinterest creative"] },
    ],
  },
  {
    id: "motion", title: "Motion graphics and video production",
    services: [
      { id: "product-films", title: "Animated showcases and explainers", input: "Storyboard, verified product details and available 3D models or footage.", outputs: ["Product showcase", "Product explainer", "Internal component visualization", "Virtual environment scene"] },
      { id: "web-motion", title: "Web animations and micro-interactions", input: "Existing interface, interaction states and accessibility requirements.", outputs: ["Lottie animation", "Scroll transition", "Hover interaction"] },
      { id: "brand-motion", title: "Dynamic brand identity", input: "Approved logos, typography and motion usage guidelines.", outputs: ["Logo intro", "Ad bumper", "Branded transition"] },
      { id: "motion-ads", title: "Video and retargeting creatives", input: "Licensed footage, placement specs, verified data and approved copy.", outputs: ["4K ad edit", "Animated text and data overlay", "Modular retargeting asset"] },
    ],
  },
  {
    id: "listings", title: "Product management and listings",
    services: [
      { id: "listing-seo", title: "Listing creation and SEO", input: "Verified specifications, target marketplace and approved product claims.", outputs: ["Listing title", "Listing bullets", "Product description"] },
      { id: "catalog-architecture", title: "Catalog architecture", input: "Current product export, variants, store filters and naming rules.", outputs: ["Category structure", "Metadata mapping", "Variant mapping"] },
      { id: "channel-syndication", title: "Multi-channel syndication", input: "Product feed, approved seller accounts and channel requirements.", outputs: ["Amazon feed", "eBay feed", "Etsy feed", "Google Shopping feed", "Feed synchronization"] },
      { id: "inventory-setup", title: "Inventory management setup", input: "Stock sources, fulfillment rules and approved integration access.", outputs: ["Real-time stock tracking setup", "Stock synchronization", "Oversell prevention workflow"] },
    ],
  },
  {
    id: "stores", title: "Store setup and web development",
    services: [
      { id: "platform-setup", title: "Store platform setup", input: "Business requirements, catalog and approved platform access.", outputs: ["Shopify setup", "WooCommerce setup", "Headless storefront setup"] },
      { id: "store-design", title: "Store UI and UX design", input: "Brand guidelines, customer journeys and existing storefront evidence.", outputs: ["Responsive storefront design", "Interactive storefront component"] },
      { id: "checkout-integration", title: "Client-store payment and checkout integration", input: "Approved merchant account, markets and verified tax and currency requirements.", outputs: ["Stripe integration", "PayPal integration", "Apple Pay integration", "Tax and currency setup"] },
      { id: "store-apps", title: "Third-party store app integration", input: "Approved app licenses, platform access and workflow requirements.", outputs: ["Loyalty app setup", "Subscription billing setup", "Upsell app setup"] },
    ],
  },
  {
    id: "growth", title: "Digital marketing and growth",
    services: [
      { id: "site-seo", title: "Search engine optimization", input: "Site URL, search data access and the markets you want to reach.", outputs: ["Technical SEO audit", "Page speed review", "Content strategy"] },
      { id: "paid-ads", title: "Paid advertising", input: "Approved budget, campaign goals and account access.", outputs: ["Google Search campaign", "Google Shopping campaign", "Paid social campaign", "Budget and targeting plan"] },
      { id: "lifecycle-automation", title: "Email and SMS automation", input: "Consent rules, existing templates and approved messaging accounts.", outputs: ["Abandoned-cart flow", "Welcome flow", "Post-purchase flow"] },
      { id: "conversion-research", title: "Conversion rate optimization", input: "Analytics access, baseline metrics and key shopper journeys.", outputs: ["Layout experiment", "CTA experiment", "Checkout experiment"] },
    ],
  },
  {
    id: "operations", title: "Fulfillment, logistics and customer support",
    services: [
      { id: "fulfillment", title: "Third-party logistics (3PL)", input: "Inventory profile, shipping markets and approved fulfillment partner.", outputs: ["Warehouse storage coordination", "Pick-and-pack workflow", "Direct-to-customer shipping"] },
      { id: "returns", title: "Returns management", input: "Approved returns policy, warehouse process and inspection criteria.", outputs: ["Returns intake", "Inspection workflow", "Restocking workflow"] },
      { id: "support-setup", title: "Customer support infrastructure", input: "Support channels, escalation rules and approved knowledge base.", outputs: ["Helpdesk setup", "Live chat setup", "AI chatbot setup", "Self-service FAQ"] },
      { id: "review-workflows", title: "Customer review workflows", input: "Approved request policy, purchase verification and channel rules.", outputs: ["Review request flow", "Purchase verification", "Review display"] },
    ],
  },
] as const;

export type CatalogService = (typeof catalog)[number]["services"][number];
export const catalogServices: readonly CatalogService[] = catalog.flatMap(group => [...group.services] as CatalogService[]);
export const featuredCatalogIds = { listing: "listing-images", aplus: "a-plus", films: "product-films" } as const;
export const getCatalogService = (id: string) => catalogServices.find(service => service.id === id);

export const proposalFormat = "Confirm in proposal";
const suppliedFormats: Partial<Record<CatalogService["id"], readonly string[]>> = {
  "listing-images": ["JPEG", "PNG", "WebP"],
  "posters-banners": ["JPEG", "PNG", "WebP", "PDF"],
  "photography-rendering": ["JPEG", "PNG", "WebP"],
  "a-plus": ["JPEG", "PNG"],
  "social-graphics": ["JPEG", "PNG"],
  "product-films": ["MP4", "WebM"],
  "brand-motion": ["MP4", "WebM"],
  "motion-ads": ["MP4", "WebM"],
  "listing-seo": ["Document", "CSV"],
  "catalog-architecture": ["Document", "CSV"],
  "channel-syndication": ["CSV", "XML"],
};
export function deliveryFormats(serviceId: CatalogService["id"], output: string) {
  if (serviceId === "web-motion") {
    return [proposalFormat, output === "Lottie animation" ? "Lottie JSON" : "Code"];
  }
  return [proposalFormat, ...(suppliedFormats[serviceId] ?? [])];
}

export const listingBundles = [
  { id: "listing-image-pack", version: 1, title: "5-image listing pack", price: "$179.40", lines: [
    { serviceId: "listing-images", output: "Main image", quantity: 1, format: proposalFormat },
    { serviceId: "listing-images", output: "Feature graphic", quantity: 4, format: proposalFormat },
  ] },
  { id: "listing-and-a-plus-pack", version: 1, title: "Listing visuals + A+ Content", price: "From $449.40", lines: [
    { serviceId: "listing-images", output: "Main image", quantity: 1, format: proposalFormat },
    { serviceId: "listing-images", output: "Feature graphic", quantity: 4, format: proposalFormat },
    { serviceId: "a-plus", output: "A+ module", quantity: 3, format: proposalFormat },
  ] },
] as const;

export const standardPackages = [
  { id: "listing-image-scope", version: 1, title: "Listing image scope", lines: [{ serviceId: "listing-images", output: "Main image", quantity: 1, format: proposalFormat }, { serviceId: "listing-images", output: "Feature graphic", quantity: 1, format: proposalFormat }] },
  { id: "a-plus-scope", version: 1, title: "A+ content scope", lines: [{ serviceId: "a-plus", output: "A+ module", quantity: 1, format: proposalFormat }, { serviceId: "a-plus", output: "Feature infographic", quantity: 1, format: proposalFormat }] },
  { id: "showcase-scope", version: 1, title: "Product showcase scope", lines: [{ serviceId: "product-films", output: "Product showcase", quantity: 1, format: proposalFormat }] },
  { id: "listing-seo-scope", version: 1, title: "Product listing and SEO scope", lines: [
    { serviceId: "listing-seo", output: "Listing title", quantity: 1, format: proposalFormat },
    { serviceId: "listing-seo", output: "Listing bullets", quantity: 1, format: proposalFormat },
    { serviceId: "listing-seo", output: "Product description", quantity: 1, format: proposalFormat },
  ] },
  { id: "shopify-setup-scope", version: 1, title: "Shopify setup scope", lines: [
    { serviceId: "platform-setup", output: "Shopify setup", quantity: 1, format: proposalFormat },
  ] },
  { id: "seo-audit-scope", version: 1, title: "SEO audit scope", lines: [
    { serviceId: "site-seo", output: "Technical SEO audit", quantity: 1, format: proposalFormat },
  ] },
  { id: "returns-scope", version: 1, title: "Returns workflow scope", lines: [
    { serviceId: "returns", output: "Returns intake", quantity: 1, format: proposalFormat },
    { serviceId: "returns", output: "Inspection workflow", quantity: 1, format: proposalFormat },
  ] },
  ...listingBundles,
] as const;

export const serviceCategoryTitles = {
  graphics: "Product visuals",
  motion: "Motion & video",
  listings: "Listings & catalogs",
  stores: "Stores & websites",
  growth: "Marketing & growth",
  operations: "Commerce operations",
} satisfies Record<(typeof catalog)[number]["id"], string>;

export const standardPackageGroups = catalog.map(group => ({
  id: group.id,
  title: serviceCategoryTitles[group.id],
  packages: standardPackages.filter(offer => offer.lines.every(line => group.services.some(service => service.id === line.serviceId))),
}));
