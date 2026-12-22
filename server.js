const path = require("node:path");
const express = require("express");
const { createRequestHandler } = require("expo-server/adapter/express");

const CLIENT = path.join(__dirname, "dist/client");
const SERVER = path.join(__dirname, "dist/server");

/* Plan 81: security headers on every web response. The API has its own (helmet).
There is no script-src rule yet: the pages use inline scripts and the animations load WebAssembly, so a
rule strict enough to help needs per-request nonces first (docs/security/deployment-security-checklist.md).
HSTS is ignored by browsers on plain http://localhost and takes effect once the site is served over HTTPS. */
function securityHeaders(_req, res, next) {
  res.set({
    "Content-Security-Policy": "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000",
  });
  next();
}

function start() {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(express.static(CLIENT, { maxAge: "1h", index: false }));
  app.all("/{*all}", createRequestHandler({ build: SERVER }));

  const port = Number(process.env.PORT ?? 8081);
  const server = app.listen(port, () => console.log(`Web listening on port ${port}`));
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
}

// Started directly (node server.js), not when a test loads the headers.
if (require.main === module) start();

module.exports = { securityHeaders };
