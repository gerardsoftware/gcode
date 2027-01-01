import { lucideIconByName } from "@t3tools/shared/lucideIconByName";
import { PROJECT_ICON_COLORS } from "@t3tools/shared/mobileTheme";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const MAX_CACHE_ENTRIES = 256;

/** @type {Map<string, Buffer>} */
const svgCache = new Map();

/** @param {string} name */
export function hasProjectLucideIcon(name) {
  return lucideIconByName(name) !== undefined;
}

/** @param {import("@t3tools/contracts/project").ProjectLucideIcon} icon */
export function renderProjectLucideIconSvg(icon) {
  const cacheKey = `${icon.name}:${icon.color}`;
  const cached = svgCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const component = lucideIconByName(icon.name);
  if (!component) return null;

  const svg = Buffer.from(
    renderToStaticMarkup(
      createElement(component, { size: 96, color: PROJECT_ICON_COLORS[icon.color] }),
    ),
  );
  if (svgCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = svgCache.keys().next().value;
    if (oldest !== undefined) svgCache.delete(oldest);
  }
  svgCache.set(cacheKey, svg);
  return svg;
}
