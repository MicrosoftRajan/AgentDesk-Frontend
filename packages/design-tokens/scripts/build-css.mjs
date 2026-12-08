#!/usr/bin/env node
/* Regenerates tokens.css and tokens.web.css from tokens.json. Run `npm run tokens` from frontend/. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderTokensCss, renderWebCss } from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tokens = JSON.parse(readFileSync(join(root, "tokens.json"), "utf8"));

writeFileSync(join(root, "tokens.css"), renderTokensCss(tokens));
writeFileSync(join(root, "tokens.web.css"), renderWebCss(tokens));
console.log("design-tokens: wrote tokens.css and tokens.web.css");
