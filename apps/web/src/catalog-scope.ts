import { deliveryFormats, getCatalogService, standardPackages } from "./service-catalog.ts";

export type ScopeProduct = { id: string; name: string; url: string };
export type ScopeLine = { serviceId: string; output: string; format: string; quantity: number; productId?: string };
export type DisplayCurrency = "INR" | "USD";
export type ScopeInput = ({ products?: ScopeProduct[]; notes?: string } & (
  | { mode: "custom"; currency: DisplayCurrency; lines: ScopeLine[]; deadline?: string }
  | { mode: "standard"; currency: DisplayCurrency; packageId: string; version: number; addOns?: ScopeLine[]; deadline?: string; packageProductId?: string }));

export const maxScopeLines = 50;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateLines(lines: unknown, products: ScopeProduct[]) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > maxScopeLines) {
    throw new Error("Choose between 1 and 50 deliverable lines.");
  }
  const seen = new Set<string>();
  return lines.map(line => {
    if (!record(line) || Object.keys(line).some(key => !["serviceId", "output", "format", "quantity", "productId"].includes(key)) || typeof line.serviceId !== "string") {
      throw new Error("Each line needs a service, deliverable, format and quantity.");
    }
    const service = getCatalogService(line.serviceId);
    if (!service || typeof line.output !== "string" || !(service.outputs as readonly string[]).includes(line.output)) {
      throw new Error("Choose an available deliverable for that service.");
    }
    const format = line.format;
    if (typeof format !== "string" || !deliveryFormats(service.id, line.output).includes(format)) {
      throw new Error("Choose an available format for that deliverable.");
    }
    const quantity = line.quantity;
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new Error("Choose a whole quantity from 1 to 100.");
    }
    const productId = line.productId;
    if (productId !== undefined && !products.some(product => product.id === productId)) {
      throw new Error("Assign deliverables to a product in this brief.");
    }
    const key = JSON.stringify([service.id, line.output, format, productId]);
    if (seen.has(key)) throw new Error("Combine duplicate deliverables into one line.");
    seen.add(key);
    return { serviceId: service.id, title: service.title, output: line.output, format, quantity,
      ...(typeof productId === "string" && { productId }) };
  });
}

export function calculateScope(input: unknown) {
  if (!record(input) || (input.currency !== "INR" && input.currency !== "USD")) {
    throw new Error("Choose INR or USD as your display currency.");
  }
  const offer = input.mode === "standard" && standardPackages.find(
    item => item.id === input.packageId && item.version === input.version,
  );
  const allowed = input.mode === "standard"
    ? ["mode", "currency", "packageId", "version", "addOns", "deadline", "products", "notes", "packageProductId"]
    : ["mode", "currency", "lines", "deadline", "products", "notes"];
  if (input.mode === "standard" && (!offer || Object.keys(input).some((key) => !allowed.includes(key)))) {
    throw new Error("Choose a current standard package without custom overrides.");
  }
  if (input.mode !== "standard" && (input.mode !== "custom" || Object.keys(input).some((key) => !allowed.includes(key)))) {
    throw new Error("Choose a standard package or build a custom scope.");
  }
  const deadline = input.deadline;
  if (deadline !== undefined && (typeof deadline !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
    !Number.isFinite(Date.parse(deadline)) || new Date(deadline).toISOString().slice(0, 10) !== deadline)) {
    throw new Error("Choose a valid preferred deadline.");
  }
  if (offer && input.addOns !== undefined && !Array.isArray(input.addOns)) {
    throw new Error("Choose valid additional services.");
  }
  const products: ScopeProduct[] = [];
  if (input.products !== undefined) {
    if (!Array.isArray(input.products) || input.products.length > 20) throw new Error("Use up to 20 products.");
    for (const item of input.products) {
      if (!record(item) || typeof item.id !== "string" || !/^[\w-]{1,50}$/.test(item.id) ||
          products.some(product => product.id === item.id) || typeof item.name !== "string" ||
          !item.name.trim() || item.name.length > 120 || typeof item.url !== "string" || item.url.length > 500) {
        throw new Error("Enter a name for each product.");
      }
      if (item.url && !URL.canParse(item.url)) throw new Error("Enter a valid product URL.");
      if (item.url && !["https:", "http:"].includes(new URL(item.url).protocol)) {
        throw new Error("Use an HTTP or HTTPS product URL.");
      }
      products.push({ id: item.id, name: item.name.trim(), url: item.url });
    }
  }
  if (input.notes !== undefined && (typeof input.notes !== "string" || input.notes.length > 2000)) {
    throw new Error("Keep project notes within 2,000 characters.");
  }
  const packageLines = offer ? offer.lines.map(line => ({ ...line, productId: input.packageProductId })) : [];
  const lines = validateLines(offer ? [...packageLines, ...(Array.isArray(input.addOns) ? input.addOns : [])] : input.lines, products);
  return {
    mode: input.mode,
    currency: input.currency,
    ...(offer && { package: { id: offer.id, version: offer.version, title: offer.title } }),
    ...(deadline && { deadline }),
    ...(products.length > 0 && { products }),
    ...(typeof input.notes === "string" && input.notes.trim() && { notes: input.notes.trim() }),
    lines,
    totalUnits: lines.reduce((total, line) => total + line.quantity, 0),
    pricing: "on-request" as const,
    checkoutAvailable: false,
  };
}
