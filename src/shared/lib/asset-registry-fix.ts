/* Phones only (the website uses asset-registry-fix.web.ts, which does nothing).

NativeWind points every `react-native` import at react-native-css's components module, which
re-exports React Native through a fixed list of getters. react-native-css 3.1.0-rc.0 predates
React Native 0.88's public `AssetRegistry`, so the list lacks it, and expo-asset's
`import { AssetRegistry } from "react-native"` gets undefined. Then every asset lookup fails:
`useFonts` (Inter), @expo/vector-icons' font load ("Cannot read property 'getAssetByID' of
undefined") and expo-asset's resolveAssetSource.

This adds the missing getter, pointing at React Native's own registry (the public
`react-native/asset-registry` entry, the same registry Metro's asset modules register into). It
must run before anything loads an asset, so `src/app/_layout.tsx` imports it first. Remove it when
react-native-css exports AssetRegistry itself (4.0.0-rc.1 does); test/asset-registry.test.ts says when. */

import ReactNativeForImports, { LogBox } from "react-native";

/* Metro hands `import` and `require()` two different builds of the stand-in (dist/module and
dist/commonjs), and neither has AssetRegistry. expo-asset uses `import`, so patch both. A default
import of a CommonJS module is the module's own exports object (a namespace import would be a copy). */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- plan 77: require() reaches the CommonJS build, which import cannot (see above).
const standIns = [ReactNativeForImports, require("react-native")] as unknown as Record<string, unknown>[];

/* React Native's Babel preset appends a "deep imports are deprecated" warning to this file for
`react-native/asset-registry`, the only way to reach the registry here (Metro needs the literal path).
Hide exactly that one warning; the call runs before the appended warning does. */
LogBox.ignoreLogs(["Deep imports from the 'react-native' package are deprecated ('react-native/asset-registry')"]);

for (const reactNative of new Set(standIns)) {
  if (reactNative && !("AssetRegistry" in reactNative)) {
    Object.defineProperty(reactNative, "AssetRegistry", {
      configurable: true,
      enumerable: true,
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- plan 77: lazy, and Metro needs this literal path.
      get: () => require("react-native/asset-registry"),
    });
  }
}
