import { describe, expect, it } from "@effect/vitest";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationProjectShell } from "@t3tools/contracts/orchestrationProject";
import type { ProjectIconOverride } from "@t3tools/contracts/project";
import * as Effect from "effect/Effect";

import {
  adaptProjectShellForMobileClient,
  adaptProjectShellsForMobileClient,
  isMobileAppUserAgent,
} from "./MobileProjectIcon.ts";
import { hasProjectLucideIcon, renderProjectLucideIconSvg } from "./ProjectLucideIconImage.mjs";

function makeProjectShell(
  projectIcon: ProjectIconOverride | null,
  faviconPath: string | null = "favicon.ico",
): OrchestrationProjectShell {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    id: ProjectId.make("project-1"),
    title: "Sample Project",
    workspaceRoot: "/tmp/sample-project",
    defaultModelSelection: null,
    scripts: [],
    faviconPath,
    projectIcon,
    repositoryIdentity: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe("isMobileAppUserAgent", () => {
  it("matches native Android and iOS mobile app user agents", () => {
    expect(isMobileAppUserAgent("okhttp/4.12.0")).toBe(true);
    expect(isMobileAppUserAgent("T3Code/1.2.3 CFNetwork/1496.0.7 Darwin/23.5.0")).toBe(true);
    expect(isMobileAppUserAgent("T3 Code Mobile")).toBe(true);
  });

  it("does not match web browsers, mobile browsers, desktop Electron, or missing headers", () => {
    expect(
      isMobileAppUserAgent(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
    expect(
      isMobileAppUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      isMobileAppUserAgent(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) T3Code/0.1.0 Electron/36.3.2 Chrome/136.0.0.0 Safari/537.36",
      ),
    ).toBe(false);
    expect(isMobileAppUserAgent("undici")).toBe(false);
    expect(isMobileAppUserAgent(undefined)).toBe(false);
  });
});

describe("adaptProjectShellsForMobileClient", () => {
  it.effect("omits projectIcon and sets a cache-busting faviconPath for valid Lucide icons", () =>
    Effect.gen(function* () {
      const lucideProject = makeProjectShell({ kind: "lucide", name: "rocket", color: "blue" });
      const scratchProject = makeProjectShell({
        kind: "lucide",
        name: "message-square-dashed",
        color: "gray",
      });
      const unknownLucideProject = makeProjectShell({
        kind: "lucide",
        name: "not-a-real-icon",
        color: "red",
      });
      const emojiProject = makeProjectShell({ kind: "emoji", emoji: "🚀" });
      const monogramProject = makeProjectShell({
        kind: "monogram",
        text: "GC",
        color: "green",
      });
      const plainProject = makeProjectShell(null, "brand.png");

      const adapted = yield* adaptProjectShellsForMobileClient([
        lucideProject,
        scratchProject,
        unknownLucideProject,
        emojiProject,
        monogramProject,
        plainProject,
      ]);

      expect(adapted[0]?.projectIcon).toBeNull();
      expect(adapted[0]?.faviconPath).toBe("lucide/rocket/blue.svg");
      expect(adapted[1]).toEqual(scratchProject);
      expect(adapted[2]).toEqual(unknownLucideProject);
      expect(adapted[3]).toEqual(emojiProject);
      expect(adapted[4]).toEqual(monogramProject);
      expect(adapted[5]).toEqual(plainProject);

      const single = yield* adaptProjectShellForMobileClient(lucideProject);
      expect(single.projectIcon).toBeNull();
      expect(single.faviconPath).toBe("lucide/rocket/blue.svg");
    }),
  );
});

describe("renderProjectLucideIconSvg", () => {
  it("renders only built-in icons with a fixed size and the selected project color", () => {
    const icon = { kind: "lucide", name: "rocket", color: "blue" } as const;
    const rocket = renderProjectLucideIconSvg(icon);
    expect(renderProjectLucideIconSvg(icon)).toBe(rocket);
    const svg = rocket?.toString("utf8");
    expect(svg).toContain('width="96"');
    expect(svg).toContain('height="96"');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('stroke="#3b82f6"');
    expect(svg).toContain('fill="none"');
    expect(svg).toContain("<path");
    expect(hasProjectLucideIcon("create-lucide-icon")).toBe(false);
    expect(renderProjectLucideIconSvg({ ...icon, name: "create-lucide-icon" })).toBeNull();
  });
});
