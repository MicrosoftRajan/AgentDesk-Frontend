/* Plan 72 phase 3: phone-only fixes live in native `X.tsx` files whose `.web.tsx` twin is the v1.0
file, byte for byte. The website therefore runs exactly the code it ran before, and each native file
may differ from its twin only by the listed edits, so the two can never drift apart. Run with
`npm test`. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const src = join(import.meta.dirname, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const sha1 = (text: string) => createHash("sha1").update(text).digest("hex");

type Twin = { web: string; native: string; sha: string; edits: [web: string, native: string][] };

const ONE_LINE = "numberOfLines={1}";
const twoLines = (finding: string) => `numberOfLines={2 /* plan 72 ${finding}: phones only; the website keeps 1 */}`;

const twins: Twin[] = [
  {
    web: "shared/components/ui/Text.web.tsx",
    native: "shared/components/ui/Text.tsx",
    sha: "7b78c01283505ada8432f974b10234016fe6ec3b",
    edits: [
      [
        `export function Text({ variant = "body", tone, className, ...props }: TextProps) {`,
        `/* Plan 72 F5 (native only; the website uses Text.web.tsx, the v1.0 file): Android adds font padding
above every line, which pushes text off the centre line of the icons beside it. iOS ignores this prop. */
const NO_FONT_PADDING = { includeFontPadding: false } as const;

export function Text({ variant = "body", tone, className, style, ...props }: TextProps) {`,
      ],
      [
        `className={cn(variants[variant], tones[tone ?? defaultTones[variant]], className)}
      {...props}`,
        `className={cn(variants[variant], tones[tone ?? defaultTones[variant]], className)}
      style={[NO_FONT_PADDING, style]}
      {...props}`,
      ],
    ],
  },
  {
    web: "features/patients/components/dashboard/UpcomingAppointmentCard.web.tsx",
    native: "features/patients/components/dashboard/UpcomingAppointmentCard.tsx",
    sha: "86b0c80da65c321df2b0c55940e56a87a30a4757",
    edits: [[`<Text variant="h4" ${ONE_LINE}>`, `<Text variant="h4" ${twoLines("F1")}>`]],
  },
  {
    web: "features/staff/components/StatCard.web.tsx",
    native: "features/staff/components/StatCard.tsx",
    sha: "0a9bd3f5be86b08a149cea94e093acfc83537ce6",
    edits: [[`tone="secondary" ${ONE_LINE} className="min-w-0 flex-1"`, `tone="secondary" ${twoLines("F2")} className="min-w-0 flex-1"`]],
  },
  {
    web: "features/appointments/components/DoctorDirectoryCard.web.tsx",
    native: "features/appointments/components/DoctorDirectoryCard.tsx",
    sha: "7817ec49f16e0aeb664dd43e7c2cde4a852d880d",
    edits: [[`tone={tone} ${ONE_LINE} className="mt-3 w-full text-center"`, `tone={tone} ${twoLines("F3")} className="mt-3 w-full text-center"`]],
  },
];

describe("plan 72 native twins", () => {
  for (const twin of twins) {
    it(`${twin.web} is the v1.0 file, unchanged`, () => {
      assert.equal(sha1(read(twin.web)), twin.sha);
    });

    it(`${twin.native} differs from its website twin only by the listed edits`, () => {
      let expected = read(twin.web);
      for (const [from, to] of twin.edits) {
        assert.equal(expected.split(from).length, 2, `edit must match exactly once in ${twin.web}: ${from}`);
        expected = expected.replace(from, to);
      }
      assert.equal(read(twin.native), expected);
    });
  }
});
