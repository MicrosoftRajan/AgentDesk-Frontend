// Builds docs/brand/brand-sheet.html with the brand SVGs inlined.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const [, , brandDir, outFile] = process.argv;
const raw = (n) => readFileSync(join(brandDir, n), "utf8")
  .replace(/<style>[\s\S]*?<\/style>\s*/g, "")
  .replace(/(<svg[^>]*?)\swidth="\d+" height="\d+"/, "$1")
  .trim();
const S = Object.fromEntries(
  ["symbol", "symbol-mono-black", "symbol-mono-white", "logo-light", "logo-dark", "app-icon", "favicon"]
    .map((n) => [n, raw(`${n}.svg`)]),
);

const variants = [
  ["Primary logo", "Symbol and wordmark on the light ground", "light", S["logo-light"], "wide"],
  ["Dark-mode logo", "White wordmark, lighter blue “Desk”", "dark", S["logo-dark"], "wide"],
  ["App icon", "White shield and cyan node on a navy rounded square", "light", S["app-icon"], ""],
  ["Favicon", "Wider gaps, no node, for 16–32 px", "light", S["favicon"], ""],
  ["Monochrome, black", "One colour on light grounds", "white", S["symbol-mono-black"], ""],
  ["Monochrome, white", "One colour on dark or photo grounds", "black", S["symbol-mono-white"], ""],
];

const sizes = [16, 32, 64, 180];
const swatches = [
  ["Primary Blue", "#2563EB", "Shield on light grounds, “Desk”"],
  ["Deep Navy", "#0F172A", "Icon tile, dark ground, “Agent”"],
  ["Cyan", "#38BDF8", "AI node only"],
  ["White", "#FFFFFF", "Shield on navy"],
  ["Light Background", "#F8FAFC", "Light ground"],
];

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AgentDesk brand sheet</title>
<meta name="claude:search" content="A brand identity sheet for AgentDesk, a clinic scheduling app. It shows a split-shield symbol with a negative-space medical cross and a cyan node, the wordmark, the app icon, the favicon, monochrome versions, small-size tests and the colour palette. Similar to a logo guidelines page or brand book.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" rel="stylesheet">
<style>
/* VOICE clinical, calm, exact — a brand book page, not a pitch.
   IDEA a printed logo guidelines sheet: construction, variants, minimum sizes, palette.
   PICTURE the app icon, large, on a full-width Primary Blue field.
   COLOUR AND TYPE the brand's own blue, navy and one cyan accent; Inter throughout.
   LAYOUT blue hero band, then variant grid, size ladder, construction notes, palette. */
:root{color-scheme:light dark;--bg:light-dark(#F8FAFC,#0B1120);--card:light-dark(#FFFFFF,#111A2E);--ink:light-dark(#0F172A,#E2E8F0);--mute:light-dark(#475569,#94A3B8);--line:light-dark(#E2E8F0,#1E293B);--blue:#2563EB;--navy:#0F172A}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
svg text{font-family:Inter,system-ui,sans-serif;font-weight:700;letter-spacing:-0.6px}
.band{padding:clamp(28px,4vw,64px) max(5vw,16px)}
.wrap{max-width:1240px;margin:0 auto}
.hero{background:var(--blue);color:#fff}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center}
h1{font-size:clamp(34px,5vw,52px);line-height:1.05;margin:0 0 16px;text-wrap:balance;letter-spacing:-1px}
h2{font-size:28px;line-height:1.15;margin:0 0 20px;letter-spacing:-0.4px;text-wrap:balance}
.hero p{max-width:34em;margin:0;color:#DBEAFE;font-size:17px}
.hero .icon{width:min(100%,360px);justify-self:center;filter:drop-shadow(0 24px 40px rgba(15,23,42,.35))}
.hero .icon svg{display:block;width:100%;height:auto}
.grid{display:grid;grid-auto-flow:dense;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.card.wide{grid-column:span 2}
.stage{display:grid;place-items:center;height:200px;padding:24px}
.stage svg{max-height:120px;max-width:100%;width:auto;height:100%}
.wide .stage svg{height:auto;width:min(100%,420px)}
.stage.light{background:#F8FAFC}.stage.dark{background:#0F172A}.stage.white{background:#fff}.stage.black{background:#0F172A}
.meta{padding:14px 18px;border-top:1px solid var(--line)}
.meta b{display:block;font-weight:600}.meta span{color:var(--mute);font-size:14px}
.ladder{display:flex;flex-wrap:wrap;gap:16px}
.rung{flex:1 1 220px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:14px}
.row{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap}
.row div{display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--mute);font-size:13px}
.row svg{display:block}
.on-dark{background:#0F172A;border-radius:10px;padding:10px}
.two{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:clamp(20px,4vw,56px);align-items:start}
.construct{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
.construct svg{display:block;width:100%;height:auto;background:
  linear-gradient(var(--line) 1px,transparent 1px) 0 0/calc(100%/12) calc(100%/12),
  linear-gradient(90deg,var(--line) 1px,transparent 1px) 0 0/calc(100%/12) calc(100%/12)}
dl{margin:0;display:grid;gap:18px}dt{font-weight:700}dd{margin:4px 0 0;color:var(--mute);max-width:60ch}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:16px}
.sw div{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--card)}
.sw i{display:block;height:88px}
.sw p{margin:0;padding:12px 16px;font-size:14px;color:var(--mute)}.sw b{display:block;color:var(--ink);font-size:15px}
code{font-size:13px}
.note{color:var(--mute);font-size:14px;margin-top:24px}
@media(max-width:760px){.hero .wrap,.two{grid-template-columns:minmax(0,1fr)}.card.wide{grid-column:auto}.hero .icon{width:min(70%,260px)}}
@media(prefers-reduced-motion:no-preference){.hero .icon{animation:rise .7s ease-out both}@keyframes rise{from{opacity:0;transform:translateY(12px)}}}
</style></head><body>

<section class="band hero"><div class="wrap">
  <div>
    <h1>AgentDesk: a shield with a cross inside</h1>
    <p>The symbol refines your split-shield draft. The gaps between its three pieces leave a medical cross in empty space. The peaked cap and the two legs form an “A”. One cyan node marks the assistant. It uses flat colour, no gradients, and stays readable at 16&nbsp;px.</p>
  </div>
  <div class="icon" role="img" aria-label="AgentDesk app icon">${S["app-icon"]}</div>
</div></section>

<section class="band"><div class="wrap">
  <h2>Six versions for every surface</h2>
  <div class="grid">
    ${variants.map(([t, d, bg, svg, w]) => `<div class="card ${w}"><div class="stage ${bg}">${svg}</div><div class="meta"><b>${t}</b><span>${d}</span></div></div>`).join("\n    ")}
  </div>
</div></section>

<section class="band"><div class="wrap">
  <h2>It still reads at favicon size</h2>
  <div class="ladder">
    <div class="rung"><b>Favicon cut</b><div class="row">${sizes.map((s) => `<div>${S.favicon.replace("<svg ", `<svg width="${s}" height="${s}" `)}${s}px</div>`).join("")}</div></div>
    <div class="rung"><b>Colour symbol, light</b><div class="row">${sizes.map((s) => `<div>${S.symbol.replace("<svg ", `<svg width="${s}" height="${s}" `)}${s}px</div>`).join("")}</div></div>
    <div class="rung"><b>White symbol, dark</b><div class="row on-dark">${sizes.map((s) => `<div>${S["symbol-mono-white"].replace("<svg ", `<svg width="${s}" height="${s}" `)}${s}px</div>`).join("")}</div></div>
  </div>
</div></section>

<section class="band"><div class="wrap two">
  <div class="construct" role="img" aria-label="Symbol on its 48-unit construction grid">${S.symbol}</div>
  <div>
    <h2>How the symbol is built</h2>
    <dl>
      <dt>Shield: trust</dt><dd>A peaked cap over a body split down the middle, drawn on a 48-unit grid (the same grid as the in-app mark). Corners are softened by 0.4 units. The two legs echo the current “A” monogram: one solid and one open.</dd>
      <dt>Medical cross: care</dt><dd>The gap under the cap, the short notch above it and the split below meet in one “+”. The cross is empty space, not a red-cross graphic, so it never looks like a hospital sign.</dd>
      <dt>“A”: AgentDesk</dt><dd>The peak is the apex, the legs are the strokes, and the horizontal gap is the crossbar.</dd>
      <dt>Cyan node: the assistant</dt><dd>One small dot at the centre of the cross. It is the only cyan in the system. One-colour versions draw it in the shield colour, and the favicon cut leaves it out.</dd>
    </dl>
  </div>
</div></section>

<section class="band"><div class="wrap">
  <h2>Palette</h2>
  <div class="sw">
    ${swatches.map(([n, h, u]) => `<div><i style="background:${h}"></i><p><b>${n}</b><code>${h}</code> · ${u}</p></div>`).join("\n    ")}
  </div>
  <p class="note">The masters are in <code>frontend/assets/brand/</code>, generated by <code>generate.mjs</code>. Since plan 57 the in-app mark (<code>BrandMark</code>) shows this shield on its v1.0 near-black tile, with the node in the <code>brand-glow</code> token. The design tokens are unchanged. The wordmark is live Inter Bold, not outlined paths.</p>
</div></section>
</body></html>
`;
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, html);
console.log("wrote", outFile, html.length, "bytes");
