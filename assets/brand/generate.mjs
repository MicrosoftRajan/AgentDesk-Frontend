// Generates AgentDesk brand SVGs from one geometry (48-unit grid).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

const C = { blue: "#2563EB", navy: "#0F172A", cyan: "#38BDF8", white: "#FFFFFF", bg: "#F8FAFC" };

/** g = half gap width. Returns shield paths for the 48 grid. */
const f = (n) => +n.toFixed(2);
const ROUND = 0.8; // corner softening: same-colour stroke with round joins

function shield(g) {
  const L = f(24 - g), R = f(24 + g);
  const dy = f(g * 2); // vertical offset between cap and body = gap width
  const notch = f(16.3 - g * 2.2); // top of the cross's upper arm
  const cap = [
    "M9 13.4", "Q18 13.4 22.4 9.7", "Q24 8.4 25.6 9.7", "Q30 13.4 39 13.4",
    "L39 18.3", `Q30.4 19.2 ${R} 16.3`, `L${R} ${notch}`, `L${L} ${notch}`,
    `L${L} 16.3`, "Q17.6 19.2 9 18.3", "Z",
  ].join(" ");
  const top = f(18.3 + dy), inner = f(16.3 + dy), mid = f(19.2 + dy);
  const right = [`M${R} ${inner}`, `Q30.4 ${mid} 38.7 ${top}`, `C37.6 30.4 32.2 37 ${R} 40.4`, "Z"].join(" ");
  const left = [
    `M9.3 ${top}`, `L16.6 ${f(top + 0.5)}`,
    `C17.6 ${f(top + 5.5)} 19.6 ${31} ${L} ${33.4}`,
    `L${L} 40.4`, `C15.8 37 10.4 30.4 9.3 ${top}`, "Z",
  ].join(" ");
  return { cap, right, left, node: { cx: 24, cy: f(16.3 + g), r: f(g * 0.6) } };
}

function symbolGroup({ fill, node, g = 1.8, withNode = true }) {
  const s = shield(g);
  const n = s.node;
  const attrs = `fill="${fill}" stroke="${fill}" stroke-width="${ROUND}" stroke-linejoin="round"`;
  return [
    `<path d="${s.cap}" ${attrs}/>`,
    `<path d="${s.left}" ${attrs}/>`,
    `<path d="${s.right}" ${attrs}/>`,
    withNode ? `<circle cx="${n.cx}" cy="${n.cy}" r="${n.r}" fill="${node}"/>` : "",
  ].join("\n  ");
}

const svg = (vb, body, w, h) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}" height="${h}"` : ""}>\n  ${body}\n</svg>\n`;

const font = `<style>@font-face{font-family:"Inter";font-weight:700;src:url("../fonts/Inter-Bold.ttf")}text{font-family:Inter,"SF Pro Display",system-ui,sans-serif;font-weight:700;letter-spacing:-0.6px}</style>`;

const files = {
  "symbol.svg": svg("0 0 48 48", symbolGroup({ fill: C.blue, node: C.cyan })),
  "symbol-mono-black.svg": svg("0 0 48 48", symbolGroup({ fill: "#000000", node: "#000000" })),
  "symbol-mono-white.svg": svg("0 0 48 48", symbolGroup({ fill: C.white, node: C.white })),
  "favicon.svg": svg("0 0 48 48",
    `<rect width="48" height="48" rx="11" fill="${C.navy}"/>\n  <g transform="translate(24 24) scale(1.12) translate(-24 -24.4)">${symbolGroup({ fill: C.white, g: 2.3, withNode: false })}</g>`),
  "app-icon.svg": svg("0 0 1024 1024",
    `<rect width="1024" height="1024" rx="228" fill="${C.navy}"/>\n  <g transform="translate(512 512) scale(17) translate(-24 -24.4)">${symbolGroup({ fill: C.white, node: C.cyan })}</g>`),
  "logo-light.svg": svg("0 0 236 56",
    `${font}\n  <rect width="236" height="56" fill="${C.bg}"/>\n  <g transform="translate(4 4)">${symbolGroup({ fill: C.blue, node: C.cyan })}</g>\n  <text x="58" y="37.5" font-size="26" fill="${C.navy}">Agent<tspan fill="${C.blue}">Desk</tspan></text>`),
  "logo-dark.svg": svg("0 0 236 56",
    `${font}\n  <rect width="236" height="56" fill="${C.navy}"/>\n  <g transform="translate(4 4)">${symbolGroup({ fill: C.white, node: C.cyan })}</g>\n  <text x="58" y="37.5" font-size="26" fill="${C.white}">Agent<tspan fill="#60A5FA">Desk</tspan></text>`),
  // Raster sources (not shipped): adaptive foreground in the 66% safe zone, monochrome, splash.
  "_android-foreground.svg": svg("0 0 48 48",
    `<g transform="translate(24 24) scale(0.62) translate(-24 -24.4)">${symbolGroup({ fill: C.white, node: C.cyan })}</g>`),
  "_android-monochrome.svg": svg("0 0 48 48",
    `<g transform="translate(24 24) scale(0.62) translate(-24 -24.4)">${symbolGroup({ fill: C.white, node: C.white })}</g>`),
  "_android-background.svg": svg("0 0 48 48", `<rect width="48" height="48" fill="${C.navy}"/>`),
  // Tight crop so the splash's imageWidth is the symbol's width.
  "_splash.svg": svg("8.2 7.6 31.6 33.6", symbolGroup({ fill: C.navy, node: C.cyan })),
  // iOS/Expo icon.png: full-bleed square; the OS applies its own corner mask.
  "_icon-square.svg": svg("0 0 1024 1024",
    `<rect width="1024" height="1024" fill="${C.navy}"/>\n  <g transform="translate(512 512) scale(17) translate(-24 -24.4)">${symbolGroup({ fill: C.white, node: C.cyan })}</g>`),
  // Icon Composer layer for expo.icon: tight crop, 510 pt wide on the 1024 canvas (matches app-icon.svg).
  "_ios-layer.svg": svg("8.2 7.6 31.6 33.6", symbolGroup({ fill: C.white, node: C.cyan }), 510, 542),
};

for (const [name, body] of Object.entries(files)) writeFileSync(join(OUT, name), body);
console.log(Object.keys(files).join("\n"));
