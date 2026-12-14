/* Phone keyboard handling and pull-to-refresh (plan 68, phase 4), and the website staying as it was.
Run with `npm test`. */
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("keyboard", () => {
  it("the website renders plain views and sets no keyboard props", () => {
    const web = read("src/shared/components/ui/KeyboardArea.web.tsx");
    assert.match(web, /return <View className="flex-1">\{children\}<\/View>;/);
    assert.match(web, /return <View className=\{className\}>\{children\}<\/View>;/);
    assert.match(web, /keyboardScroll = \{\};/);
    assert.match(web, /dialogFit = undefined;/);
  });

  it("every screen with a text field in its own scroll view uses keyboardScroll", () => {
    const screens = globSync("src/features/{staff,appointments}/components/**/*Screen.tsx", { cwd: root });
    const withFields = screens.filter((path) => {
      const outsideDialogs = read(path).replace(/<Modal\b[\s\S]*?<\/Modal>/g, "");
      return /<(?:TextInput|Input|Textarea|PatientPicker|PatientForm|ConsultationPanel|PrescriptionEditor)\b/.test(outsideDialogs);
    });
    assert.ok(withFields.length >= 10, String(withFields.length));
    for (const path of withFields) assert.match(read(path), /\{\.\.\.keyboardScroll\}/, path);
  });

  it("shells, dialogs and sheets use the shared pieces", () => {
    for (const path of ["src/features/patients/components/shell/PatientShell.tsx", "src/features/staff/components/shell/StaffShell.tsx"]) {
      assert.match(read(path), /<KeyboardArea>\{children\}<\/KeyboardArea>/, path);
    }
    for (const path of ["src/shared/components/ui/Modal.tsx", "src/shared/components/ui/BottomSheet.tsx"]) {
      assert.match(read(path), /<KeyboardOverlay className="flex-1 /, path);
    }
  });
});

describe("pull to refresh", () => {
  it("the website has none", () => {
    assert.match(read("src/shared/hooks/usePullToRefresh.web.ts"), /usePullToRefresh\(\): undefined/);
  });

  it("every data hook registers a refetch, and covered screens are skipped", () => {
    for (const path of [
      "src/shared/hooks/useRemoteData.ts",
      "src/features/staff/hooks/useSections.ts",
      "src/features/appointments/hooks/useAppointments.ts",
      "src/features/appointments/hooks/useFavourites.ts",
    ]) {
      assert.match(read(path), /usePullTarget\(/, path);
    }
    assert.match(read("src/shared/hooks/usePullToRefresh.tsx"), /filter\(\(target\) => !target\.away\.current\)/);
  });

  it("a screen that asks for it passes it to its scroll view", () => {
    const screens = globSync("src/features/**/*.tsx", { cwd: root }).filter((path) => read(path).includes("usePullToRefresh()"));
    assert.equal(screens.length, 18); // plan 69 added the phone home (parked by plan 72, still in the tree)
    for (const path of screens) assert.match(read(path), /refreshControl=\{pull\}/, path);
  });
});
