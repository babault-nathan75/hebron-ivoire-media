import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { registerOAuthRoutes } from "./oauth";
import { registerSeoRoutes } from "./seo";
import { registerStorageProxy } from "./storageProxy";
import { BRAND } from "@shared/brand";

const LEGACY_DOMAINS = new Set(["impact-nation.net", "www.impact-nation.net"]);

/** The API + SEO routes, shared by the long-running Node server and the Netlify function. */
export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    const hostname = req.hostname.toLowerCase().replace(/\.$/, "");
    if (LEGACY_DOMAINS.has(hostname)) {
      return res.redirect(301, `https://${BRAND.domain}${req.originalUrl}`);
    }
    next();
  });
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerSeoRoutes(app);
  registerOAuthRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  return app;
}
