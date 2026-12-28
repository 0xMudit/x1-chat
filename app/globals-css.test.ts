import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "globals.css"),
  "utf8"
);

function forcedColorsBlock(source: string): string {
  const start = source.indexOf("@media (forced-colors: active)");
  if (start === -1) return "";
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return "";
}

const block = forcedColorsBlock(css);

describe("globals.css forced colors", () => {
  it("has a forced-colors block", () => {
    expect(block).not.toBe("");
  });

  it("keeps a visible focus outline", () => {
    expect(block).toContain(":focus-visible");
    expect(block).toContain("outline: 2px solid Highlight !important");
    expect(block).toContain("outline-offset: 2px");
  });

  it("gives controls a ButtonText border", () => {
    expect(block).toContain("button");
    expect(block).toContain("input");
    expect(block).toContain("textarea");
    expect(block).toContain("select");
    expect(block).toContain("border: 1px solid ButtonText !important");
  });

  it("maps selected states to Highlight, excluding aria-current=false", () => {
    expect(block).toContain('[aria-pressed="true"]');
    expect(block).toContain('[aria-selected="true"]');
    expect(block).toContain('[aria-current]:not([aria-current="false"])');
    expect(block).toContain("background: Highlight");
    expect(block).toContain("color: HighlightText");
  });

  it("maps the active sidebar item and its button to Highlight", () => {
    expect(block).toContain(".bg-sidebar-accent");
    expect(block).toContain(".bg-sidebar-accent button");
  });

  it("maps primary actions to Highlight", () => {
    expect(block).toContain(".bg-primary");
  });

  it("maps a checked switch to Highlight with a ButtonText thumb", () => {
    expect(block).toContain('[role="switch"][aria-checked="true"]');
    expect(block).toContain('[role="switch"] span');
    expect(block).toContain("background: ButtonText");
  });

  it("uses GrayText for disabled controls and placeholders", () => {
    expect(block).toContain(":disabled");
    expect(block).toContain("::placeholder");
    expect(block).toContain("color: GrayText");
    expect(block).toContain("border-color: GrayText !important");
  });

  it("does not highlight aria-current=false via a bare selector", () => {
    expect(block).not.toMatch(/\[aria-current\]\s*[,{]/);
    expect(block).not.toContain('[aria-current="false"] {');
  });

  it("does not opt out of forced colors", () => {
    expect(css).not.toContain("forced-color-adjust: none");
    expect(css).not.toContain("forced-color-adjust:none");
  });
});
