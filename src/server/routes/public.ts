import type { FastifyInstance } from "fastify";
import { registerPublicCatalogRoutes } from "./public-catalog.js";
import { registerPublicOrderRoutes } from "./public-orders.js";

export function registerPublicRoutes(app: FastifyInstance): void {
  registerPublicCatalogRoutes(app);
  registerPublicOrderRoutes(app);
}
