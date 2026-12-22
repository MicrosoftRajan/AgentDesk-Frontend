/* Plan 81 (F7): the web server's security headers. Uses the real middleware from server.js on a small
Express app, so no web export is needed. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);

test("every web response carries the security headers", async () => {
  const express = require("express");
  const { securityHeaders } = require("../server.js");
  const app = express();
  app.use(securityHeaders);
  app.get("/page", (_req: unknown, res: { send(body: string): void }) => res.send("<p>ok</p>"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    for (const path of ["/page", "/missing"]) {
      const { headers } = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
      assert.equal(headers.get("x-content-type-options"), "nosniff", path);
      assert.equal(headers.get("x-frame-options"), "DENY", path);
      assert.equal(headers.get("referrer-policy"), "no-referrer", path);
      assert.match(headers.get("strict-transport-security") ?? "", /^max-age=\d{7,}$/, path);
      const csp = headers.get("content-security-policy") ?? "";
      if (path === "/page") for (const rule of ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'"]) assert.ok(csp.includes(rule), rule);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
