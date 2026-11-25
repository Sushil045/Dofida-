import { deliveryFormats, getCatalogService, standardPackages } from "./service-catalog.ts";

export type ScopeLine = { serviceId: string; output: string; format: string; quantity: number };
export type DisplayCurrency = "INR" | "USD";
export type ScopeInput =
  | { mode: "custom"; currency: DisplayCurrency; lines: ScopeLine[]; deadline?: string }
  | { mode: "standard"; currency: DisplayCurrency; packageId: string; version: number; addOns?: ScopeLine[]; deadline?: string };

export const maxScopeLines = 50;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateLines(lines: unknown) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > maxScopeLines) {
    throw new Error("Choose between 1 and 50 deliverable lines.");
  }
  const seen = new Set<string>();
  return lines.map(line => {
    if (!record(line) || Object.keys(line).length !== 4 || typeof line.serviceId !== "string") {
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
    const key = JSON.stringify([service.id, line.output, format]);
    if (seen.has(key)) throw new Error("Combine duplicate deliverables into one line.");
    seen.add(key);
    return { serviceId: service.id, title: service.title, output: line.output, format, quantity };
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
    ? ["mode", "currency", "packageId", "version", "addOns", "deadline"]
    : ["mode", "currency", "lines", "deadline"];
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
  const lines = validateLines(offer ? [...offer.lines, ...(Array.isArray(input.addOns) ? input.addOns : [])] : input.lines);
  return {
    mode: input.mode,
    currency: input.currency,
    ...(offer && { package: { id: offer.id, version: offer.version, title: offer.title } }),
    ...(deadline && { deadline }),
    lines,
    totalUnits: lines.reduce((total, line) => total + line.quantity, 0),
    pricing: "on-request" as const,
    checkoutAvailable: false,
  };
}
