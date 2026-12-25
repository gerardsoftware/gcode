import * as NodeZlib from "node:zlib";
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
import { hasProjectLucideIcon, renderProjectLucideIconPng } from "./ProjectLucideIconImage.mjs";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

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

function decodePngRgba(png: Buffer): { width: number; height: number; rgba: Buffer } {
  expect(png.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idatChunks: Array<Buffer> = [];
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect(data[8]).toBe(8);
      expect(data[9]).toBe(6);
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  const raw = NodeZlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * 4;
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    expect(raw[y * (stride + 1)]).toBe(0);
    raw.copy(rgba, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1));
  }
  return { width, height, rgba };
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
      expect(adapted[0]?.faviconPath).toBe("lucide/rocket/blue.png");
      expect(adapted[1]).toEqual(scratchProject);
      expect(adapted[2]).toEqual(unknownLucideProject);
      expect(adapted[3]).toEqual(emojiProject);
      expect(adapted[4]).toEqual(monogramProject);
      expect(adapted[5]).toEqual(plainProject);

      const single = yield* adaptProjectShellForMobileClient(lucideProject);
      expect(single.projectIcon).toBeNull();
      expect(single.faviconPath).toBe("lucide/rocket/blue.png");
    }),
  );
});

describe("renderProjectLucideIconPng", () => {
  it("renders valid transparent colored 96x96 RGBA PNGs and caches results", () => {
    expect(hasProjectLucideIcon("rocket")).toBe(true);
    expect(hasProjectLucideIcon("alarm-check")).toBe(true);
    expect(hasProjectLucideIcon("create-lucide-icon")).toBe(false);

    const blueRocket = renderProjectLucideIconPng({
      kind: "lucide",
      name: "rocket",
      color: "blue",
    });
    expect(blueRocket).not.toBeNull();
    expect(renderProjectLucideIconPng({ kind: "lucide", name: "rocket", color: "blue" })).toBe(
      blueRocket,
    );

    const decoded = decodePngRgba(blueRocket!);
    expect(decoded.width).toBe(96);
    expect(decoded.height).toBe(96);
    // Top-left corner pixel is transparent.
    expect(decoded.rgba[3]).toBe(0);

    let opaqueBluePixels = 0;
    for (let i = 0; i < decoded.rgba.length; i += 4) {
      if ((decoded.rgba[i + 3] ?? 0) > 128) {
        expect(decoded.rgba[i]).toBe(0x3b);
        expect(decoded.rgba[i + 1]).toBe(0x82);
        expect(decoded.rgba[i + 2]).toBe(0xf6);
        opaqueBluePixels += 1;
      }
    }
    expect(opaqueBluePixels).toBeGreaterThan(200);

    for (const name of ["alarm-check", "folder-code", "circle", "square", "sparkles", "terminal"]) {
      const png = renderProjectLucideIconPng({ kind: "lucide", name, color: "purple" });
      expect(png).not.toBeNull();
      expect(png!.byteLength).toBeLessThan(32 * 1024);
      const { width, height, rgba } = decodePngRgba(png!);
      expect(width).toBe(96);
      expect(height).toBe(96);
      let visible = 0;
      for (let i = 3; i < rgba.length; i += 4) {
        if ((rgba[i] ?? 0) > 128) visible += 1;
      }
      expect(visible).toBeGreaterThan(100);
    }

    expect(
      renderProjectLucideIconPng({ kind: "lucide", name: "create-lucide-icon", color: "blue" }),
    ).toBeNull();
  });
});
