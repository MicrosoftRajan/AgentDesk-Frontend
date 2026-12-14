/* Phones: react-native-css's `react-native` stand-in lacks AssetRegistry, which broke every font
and image asset lookup in Expo Go ("Cannot read property 'getAssetByID' of undefined").
src/shared/lib/asset-registry-fix.ts adds it back. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const resolve = createRequire(join(root, "package.json")).resolve;

describe("asset registry on phones", () => {
  it("the root layout applies the fix before anything else loads", () => {
    const imports = read("src/app/_layout.tsx").match(/^import .*$/gm) ?? [];
    assert.equal(imports[0], 'import "../global.css";');
    assert.equal(imports[1], 'import "@/shared/lib/asset-registry-fix";');
  });

  it("the fix adds the getter to the module everyone receives, from React Native's own registry", () => {
    const fix = read("src/shared/lib/asset-registry-fix.ts");
    assert.match(fix, /import ReactNativeForImports, \{ LogBox \} from "react-native";/);
    assert.match(fix, /\[ReactNativeForImports, require\("react-native"\)\]/);
    assert.match(fix, /if \(reactNative && !\("AssetRegistry" in reactNative\)\)/);
    assert.match(fix, /get: \(\) => require\("react-native\/asset-registry"\)/);
    assert.doesNotMatch(read("src/shared/lib/asset-registry-fix.web.ts"), /require|defineProperty/);
  });

  it("is still needed: the installed react-native-css stand-in has no AssetRegistry (remove the fix once it does)", () => {
    const resolved = resolve("react-native-css/components");
    const pkg = resolved.slice(0, resolved.indexOf("/dist/"));
    for (const build of ["module", "commonjs"]) {
      assert.doesNotMatch(readFileSync(join(pkg, "dist", build, "components", "index.cjs"), "utf8"), /AssetRegistry/, build);
    }
    const asset = readFileSync(join(pkg, "..", "expo-asset", "build", "Asset.js"), "utf8");
    assert.match(asset, /import \{ AssetRegistry \} from 'react-native'/);
  });

  it("React Native's public registry entry exists", () => {
    assert.match(readFileSync(resolve("react-native/asset-registry"), "utf8"), /getAssetByID: AssetRegistry\.getAssetByID/);
  });
});
