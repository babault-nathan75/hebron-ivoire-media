import { createServer } from "node:http";
import type { Request } from "express";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";
import { injectSeo } from "./seo";

describe("canonical site domain", () => {
  it("uses citedimpact.net in canonical metadata regardless of the request host", async () => {
    const request = {
      originalUrl: "/",
      protocol: "https",
      get: () => "impact-nation.net",
    } as unknown as Request;

    const html = await injectSeo("<html><head><title>Test</title></head><body></body></html>", request);

    expect(html).toContain('<link rel="canonical" href="https://citedimpact.net/" />');
    expect(html).toContain('<meta property="og:url" content="https://citedimpact.net/" />');
  });

  it("redirects the old domain while preserving the requested path and query", async () => {
    const server = createServer(createApp());
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Could not determine test server port");

      const response = await fetch(`http://127.0.0.1:${address.port}/actualites?page=2`, {
        headers: { "x-forwarded-host": "impact-nation.net" },
        redirect: "manual",
      });

      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe("https://citedimpact.net/actualites?page=2");
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
