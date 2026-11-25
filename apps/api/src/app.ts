import { Registry, createApplication, registerPlatformRoutes } from "./platform/http.js";
import { Database } from "./platform/database.js";
import type { RuntimeConfig } from "./platform/config.js";
import { catalogRoutes } from "./modules/catalog.js";
import { projectWorkspaceRoutes } from "./modules/project-workspace.js";
import { projectRoutes } from "./modules/projects.js";
import { identityRoutes } from "./modules/identity.js";
import { orderRoutes } from "./modules/orders.js";
import { trackingRoutes } from "./modules/tracking.js";
import { briefRoutes } from "./modules/briefs.js";
import { reviewRoutes } from "./modules/reviews.js";
import { billingRoutes } from "./modules/billing.js";
import { paymentSettlementRoutes } from "./modules/payment-settlements.js";
import { mediaRoutes } from './modules/media.js';
import { deliveryRoutes } from './modules/delivery.js';
import { deliveryPreparationRoutes } from "./modules/delivery-preparations.js";
import { portfolioRoutes } from "./modules/portfolio.js";
import { organizationRoutes } from "./modules/organizations.js";
import { enquiryRoutes } from "./modules/enquiries.js";
import { projectMessageRoutes } from "./modules/project-messages.js";
import { notificationRoutes } from "./modules/notifications.js";
import { recurringPlanRoutes } from "./modules/recurring-plans.js";
import { briefDraftRoutes } from "./modules/brief-drafts.js";
import { reportRoutes } from "./modules/reports.js";
import { privacyRequestRoutes } from "./modules/privacy-requests.js";
import { operationsHealthRoutes } from "./modules/operations-health.js";
export async function buildApp(config: RuntimeConfig) {
  const db = new Database(config.databaseUrl, config.databasePoolMax);
  try {
    await db.requireRuntimeRole("studio_api");
    const registry = implementedRegistry(config, db);
    const app = await createApplication(registry);
    return { app, db, registry };
  } catch (error) {
    await db.close();
    throw error;
  }
}

export function implementedRegistry(config: RuntimeConfig, db: Database) {
  const registry = new Registry(config, db);
  identityRoutes(registry);
  catalogRoutes(registry);
  orderRoutes(registry);
  projectRoutes(registry);
  projectWorkspaceRoutes(registry);
  projectMessageRoutes(registry);
  notificationRoutes(registry);
  trackingRoutes(registry);
  briefRoutes(registry);
  briefDraftRoutes(registry);
  reviewRoutes(registry);
  billingRoutes(registry);
  paymentSettlementRoutes(registry);
  recurringPlanRoutes(registry);
  reportRoutes(registry);
  privacyRequestRoutes(registry);
  operationsHealthRoutes(registry);
  mediaRoutes(registry);
  deliveryRoutes(registry);
  deliveryPreparationRoutes(registry);
  portfolioRoutes(registry);
  enquiryRoutes(registry);
  organizationRoutes(registry);
  if (registry.supabase) {
    // Legacy login endpoints issue application identities independently of Supabase.
    for (let index = registry.routes.length - 1; index >= 0; index--) {
      const path = registry.routes[index]!.path;
      if (path.startsWith("/auth/")) registry.routes.splice(index, 1);
    }
    registry.supabase.register();
  }
  registerPlatformRoutes(registry);
  return registry;
}
