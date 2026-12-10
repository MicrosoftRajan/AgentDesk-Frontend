const path = require("node:path");
const express = require("express");
const { createRequestHandler } = require("expo-server/adapter/express");

const CLIENT = path.join(__dirname, "dist/client");
const SERVER = path.join(__dirname, "dist/server");

const app = express();
app.disable("x-powered-by");
app.use(express.static(CLIENT, { maxAge: "1h", index: false }));
app.all("/{*all}", createRequestHandler({ build: SERVER }));

const port = Number(process.env.PORT ?? 8081);
const server = app.listen(port, () => console.log(`Web listening on port ${port}`));
process.on("SIGTERM", () => server.close(() => process.exit(0)));