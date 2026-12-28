import * as NodeZlib from "node:zlib";
import { lucideIconByName } from "@t3tools/shared/lucideIconByName";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const ICON_SIZE = 96;
const VIEWBOX_SIZE = 24;
const SCALE = ICON_SIZE / VIEWBOX_SIZE;
const DEFAULT_STROKE_WIDTH = 2;
const MAX_CACHE_ENTRIES = 256;

/** @satisfies {Record<import("@t3tools/contracts/project").ProjectIconColor, readonly [number, number, number]>} */
const COLORS_RGB = {
  gray: [0x6b, 0x72, 0x80],
  red: [0xef, 0x44, 0x44],
  orange: [0xf9, 0x73, 0x16],
  amber: [0xf5, 0x9e, 0x0b],
  yellow: [0xea, 0xb3, 0x08],
  lime: [0x84, 0xcc, 0x16],
  green: [0x22, 0xc5, 0x5e],
  emerald: [0x10, 0xb9, 0x81],
  teal: [0x14, 0xb8, 0xa6],
  cyan: [0x06, 0xb6, 0xd4],
  sky: [0x0e, 0xa5, 0xe9],
  blue: [0x3b, 0x82, 0xf6],
  indigo: [0x63, 0x66, 0xf1],
  violet: [0x8b, 0x5c, 0xf6],
  purple: [0xa8, 0x55, 0xf7],
  fuchsia: [0xd9, 0x46, 0xef],
  pink: [0xec, 0x48, 0x99],
  rose: [0xf4, 0x3f, 0x5e],
};

/** @type {Map<string, Buffer>} */
const pngCache = new Map();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/** @param {Uint8Array} bytes */
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = (CRC_TABLE[(c ^ bytes[i]) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * @param {string} type
 * @param {Uint8Array} data
 */
function pngChunk(type, data) {
  const chunk = Buffer.allocUnsafe(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 4, "ascii");
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  return chunk;
}

/**
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgba
 */
function encodePngRgba(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (stride + 1);
    raw[rowOffset] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowOffset + 1);
  }
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", NodeZlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * @param {string} attrString
 * @returns {Record<string, string>}
 */
function parseAttributes(attrString) {
  /** @type {Record<string, string>} */
  const attrs = {};
  const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
  let match;
  while ((match = re.exec(attrString)) !== null) {
    const key = match[1];
    const value = match[2];
    if (key !== undefined && value !== undefined) {
      attrs[key] = value;
    }
  }
  return attrs;
}

/** @param {string | undefined} value */
function num(value, fallback = 0) {
  if (value === undefined) return fallback;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function addCubicSegments(segments, x0, y0, x1, y1, x2, y2, x3, y3) {
  const steps = 16;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    const nx = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
    const ny = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
    segments.push([px, py, nx, ny]);
    px = nx;
    py = ny;
  }
}

function addQuadraticSegments(segments, x0, y0, x1, y1, x2, y2) {
  const steps = 12;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    const nx = u * u * x0 + 2 * u * t * x1 + t * t * x2;
    const ny = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    segments.push([px, py, nx, ny]);
    px = nx;
    py = ny;
  }
}

// W3C SVG 1.1 F.6.5-F.6.6 endpoint-to-center arc conversion.
function addArcSegments(segments, x1, y1, rxIn, ryIn, phiDeg, largeArc, sweep, x2, y2) {
  if (x1 === x2 && y1 === y2) return;
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx < 1e-6 || ry < 1e-6) {
    segments.push([x1, y1, x2, y2]);
    return;
  }
  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;
  const rxSq = rx * rx;
  const rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;
  const lambda = x1pSq / rxSq + y1pSq / rySq;
  if (lambda > 1) {
    const root = Math.sqrt(lambda);
    rx *= root;
    ry *= root;
  }
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const numTerm = Math.max(0, rx2 * ry2 - rx2 * y1pSq - ry2 * x1pSq);
  const denTerm = rx2 * y1pSq + ry2 * x1pSq;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(denTerm > 0 ? numTerm / denTerm : 0);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  /**
   * @param {number} ux
   * @param {number} uy
   * @param {number} vx
   * @param {number} vy
   */
  const angle = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const cos = len > 0 ? Math.max(-1, Math.min(1, dot / len)) : 1;
    return (ux * vy - uy * vx < 0 ? -1 : 1) * Math.acos(cos);
  };

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;
  const theta1 = angle(1, 0, ux, uy);
  let deltaTheta = angle(ux, uy, vx, vy);
  if (sweep === 0 && deltaTheta > 0) deltaTheta -= 2 * Math.PI;
  if (sweep === 1 && deltaTheta < 0) deltaTheta += 2 * Math.PI;

  const steps = Math.max(8, Math.ceil(Math.abs(deltaTheta) / (Math.PI / 16)));
  let px = x1;
  let py = y1;
  for (let i = 1; i <= steps; i += 1) {
    const theta = theta1 + (deltaTheta * i) / steps;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const nx = cx + cosPhi * rx * cosT - sinPhi * ry * sinT;
    const ny = cy + sinPhi * rx * cosT + cosPhi * ry * sinT;
    segments.push([px, py, nx, ny]);
    px = nx;
    py = ny;
  }
}

/**
 * @param {string} d
 * @param {Array<[number, number, number, number]>} segments
 */
function parsePathData(d, segments) {
  let index = 0;
  const len = d.length;
  const skipWs = () => {
    while (index < len) {
      const ch = d.charCodeAt(index);
      if (ch === 32 || ch === 9 || ch === 10 || ch === 13 || ch === 44) {
        index += 1;
      } else {
        break;
      }
    }
  };
  const readNumber = () => {
    skipWs();
    const match = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(d.slice(index));
    if (!match) return null;
    index += match[0].length;
    return Number.parseFloat(match[0]);
  };
  const readFlag = () => {
    skipWs();
    const ch = d[index];
    if (ch !== "0" && ch !== "1") return null;
    index += 1;
    return ch === "1" ? 1 : 0;
  };
  const hasMoreNumbers = () => {
    skipWs();
    if (index >= len) return false;
    const ch = d[index] ?? "";
    return (ch >= "0" && ch <= "9") || ch === "+" || ch === "-" || ch === ".";
  };

  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCmd = "";
  let lastCtrlX = 0;
  let lastCtrlY = 0;

  while (index < len) {
    skipWs();
    if (index >= len) break;
    const ch = d[index];
    if (ch === undefined) break;
    let cmd = ch;
    if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      index += 1;
    } else if (lastCmd !== "") {
      cmd = lastCmd === "M" ? "L" : lastCmd === "m" ? "l" : lastCmd;
    } else {
      break;
    }

    const rel = cmd >= "a" && cmd <= "z";
    const upper = cmd.toUpperCase();

    if (upper === "Z") {
      if (cx !== sx || cy !== sy) {
        segments.push([cx, cy, sx, sy]);
      }
      cx = sx;
      cy = sy;
      lastCmd = cmd;
      continue;
    }

    let isFirstPair = true;
    while (isFirstPair || hasMoreNumbers()) {
      if (upper === "M" || upper === "L") {
        const x = readNumber();
        const y = readNumber();
        if (x === null || y === null) break;
        const nx = rel ? cx + x : x;
        const ny = rel ? cy + y : y;
        if (upper === "M" && isFirstPair) {
          sx = nx;
          sy = ny;
        } else {
          segments.push([cx, cy, nx, ny]);
        }
        cx = nx;
        cy = ny;
        lastCmd = upper === "M" && !isFirstPair ? (rel ? "l" : "L") : cmd;
        isFirstPair = false;
      } else if (upper === "H") {
        isFirstPair = false;
        const x = readNumber();
        if (x === null) break;
        const nx = rel ? cx + x : x;
        segments.push([cx, cy, nx, cy]);
        cx = nx;
        lastCmd = cmd;
      } else if (upper === "V") {
        isFirstPair = false;
        const y = readNumber();
        if (y === null) break;
        const ny = rel ? cy + y : y;
        segments.push([cx, cy, cx, ny]);
        cy = ny;
        lastCmd = cmd;
      } else if (upper === "C") {
        isFirstPair = false;
        const x1 = readNumber();
        const y1 = readNumber();
        const x2 = readNumber();
        const y2 = readNumber();
        const x = readNumber();
        const y = readNumber();
        if (x1 === null || y1 === null || x2 === null || y2 === null || x === null || y === null) {
          break;
        }
        const ax1 = rel ? cx + x1 : x1;
        const ay1 = rel ? cy + y1 : y1;
        const ax2 = rel ? cx + x2 : x2;
        const ay2 = rel ? cy + y2 : y2;
        const ax = rel ? cx + x : x;
        const ay = rel ? cy + y : y;
        addCubicSegments(segments, cx, cy, ax1, ay1, ax2, ay2, ax, ay);
        lastCtrlX = ax2;
        lastCtrlY = ay2;
        cx = ax;
        cy = ay;
        lastCmd = cmd;
      } else if (upper === "S") {
        isFirstPair = false;
        const x2 = readNumber();
        const y2 = readNumber();
        const x = readNumber();
        const y = readNumber();
        if (x2 === null || y2 === null || x === null || y === null) break;
        const prevUpper = lastCmd.toUpperCase();
        const ax1 = prevUpper === "C" || prevUpper === "S" ? 2 * cx - lastCtrlX : cx;
        const ay1 = prevUpper === "C" || prevUpper === "S" ? 2 * cy - lastCtrlY : cy;
        const ax2 = rel ? cx + x2 : x2;
        const ay2 = rel ? cy + y2 : y2;
        const ax = rel ? cx + x : x;
        const ay = rel ? cy + y : y;
        addCubicSegments(segments, cx, cy, ax1, ay1, ax2, ay2, ax, ay);
        lastCtrlX = ax2;
        lastCtrlY = ay2;
        cx = ax;
        cy = ay;
        lastCmd = cmd;
      } else if (upper === "Q") {
        isFirstPair = false;
        const x1 = readNumber();
        const y1 = readNumber();
        const x = readNumber();
        const y = readNumber();
        if (x1 === null || y1 === null || x === null || y === null) break;
        const ax1 = rel ? cx + x1 : x1;
        const ay1 = rel ? cy + y1 : y1;
        const ax = rel ? cx + x : x;
        const ay = rel ? cy + y : y;
        addQuadraticSegments(segments, cx, cy, ax1, ay1, ax, ay);
        lastCtrlX = ax1;
        lastCtrlY = ay1;
        cx = ax;
        cy = ay;
        lastCmd = cmd;
      } else if (upper === "T") {
        isFirstPair = false;
        const x = readNumber();
        const y = readNumber();
        if (x === null || y === null) break;
        const prevUpper = lastCmd.toUpperCase();
        const ax1 = prevUpper === "Q" || prevUpper === "T" ? 2 * cx - lastCtrlX : cx;
        const ay1 = prevUpper === "Q" || prevUpper === "T" ? 2 * cy - lastCtrlY : cy;
        const ax = rel ? cx + x : x;
        const ay = rel ? cy + y : y;
        addQuadraticSegments(segments, cx, cy, ax1, ay1, ax, ay);
        lastCtrlX = ax1;
        lastCtrlY = ay1;
        cx = ax;
        cy = ay;
        lastCmd = cmd;
      } else if (upper === "A") {
        isFirstPair = false;
        const rx = readNumber();
        const ry = readNumber();
        const rot = readNumber();
        const largeArc = readFlag();
        const sweep = readFlag();
        const x = readNumber();
        const y = readNumber();
        if (
          rx === null ||
          ry === null ||
          rot === null ||
          largeArc === null ||
          sweep === null ||
          x === null ||
          y === null
        ) {
          break;
        }
        const ax = rel ? cx + x : x;
        const ay = rel ? cy + y : y;
        addArcSegments(segments, cx, cy, rx, ry, rot, largeArc, sweep, ax, ay);
        cx = ax;
        cy = ay;
        lastCmd = cmd;
      } else {
        break;
      }
    }
  }
}

/**
 * @param {string} pointsAttr
 * @param {boolean} closed
 * @param {Array<[number, number, number, number]>} segments
 */
function addPolylineSegments(pointsAttr, closed, segments) {
  const nums = pointsAttr.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g);
  if (!nums || nums.length < 4) return;
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([Number.parseFloat(nums[i] ?? "0"), Number.parseFloat(nums[i + 1] ?? "0")]);
  }
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a && b) segments.push([a[0] ?? 0, a[1] ?? 0, b[0] ?? 0, b[1] ?? 0]);
  }
  if (closed && pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first && last) segments.push([last[0] ?? 0, last[1] ?? 0, first[0] ?? 0, first[1] ?? 0]);
  }
}

function addEllipseSegments(cx, cy, rx, ry, segments) {
  if (rx <= 0 || ry <= 0) {
    segments.push([cx, cy, cx, cy]);
    return;
  }
  const steps = 36;
  let px = cx + rx;
  let py = cy;
  for (let i = 1; i <= steps; i += 1) {
    const theta = (2 * Math.PI * i) / steps;
    const nx = cx + rx * Math.cos(theta);
    const ny = cy + ry * Math.sin(theta);
    segments.push([px, py, nx, ny]);
    px = nx;
    py = ny;
  }
}

function addRectSegments(x, y, w, h, rxIn, ryIn, segments) {
  if (w <= 0 || h <= 0) return;
  let rx = rxIn;
  let ry = ryIn;
  if (rx <= 0 && ry > 0) rx = ry;
  if (ry <= 0 && rx > 0) ry = rx;
  rx = Math.min(Math.max(rx, 0), w / 2);
  ry = Math.min(Math.max(ry, 0), h / 2);
  if (rx === 0 && ry === 0) {
    segments.push([x, y, x + w, y]);
    segments.push([x + w, y, x + w, y + h]);
    segments.push([x + w, y + h, x, y + h]);
    segments.push([x, y + h, x, y]);
    return;
  }
  segments.push([x + rx, y, x + w - rx, y]);
  addArcSegments(segments, x + w - rx, y, rx, ry, 0, 0, 1, x + w, y + ry);
  segments.push([x + w, y + ry, x + w, y + h - ry]);
  addArcSegments(segments, x + w, y + h - ry, rx, ry, 0, 0, 1, x + w - rx, y + h);
  segments.push([x + w - rx, y + h, x + rx, y + h]);
  addArcSegments(segments, x + rx, y + h, rx, ry, 0, 0, 1, x, y + h - ry);
  segments.push([x, y + h - ry, x, y + ry]);
  addArcSegments(segments, x, y + ry, rx, ry, 0, 0, 1, x + rx, y);
}

/**
 * @param {string} svg
 * @returns {Array<[number, number, number, number]>}
 */
function extractSegments(svg) {
  /** @type {Array<[number, number, number, number]>} */
  const segments = [];
  const elementRe = /<(path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*)\/?>/g;
  let match;
  while ((match = elementRe.exec(svg)) !== null) {
    const tag = match[1];
    const attrs = parseAttributes(match[2] ?? "");
    if (tag === "path" && attrs.d) {
      parsePathData(attrs.d, segments);
    } else if (tag === "circle") {
      const r = num(attrs.r);
      addEllipseSegments(num(attrs.cx), num(attrs.cy), r, r, segments);
    } else if (tag === "ellipse") {
      addEllipseSegments(num(attrs.cx), num(attrs.cy), num(attrs.rx), num(attrs.ry), segments);
    } else if (tag === "rect") {
      addRectSegments(
        num(attrs.x),
        num(attrs.y),
        num(attrs.width),
        num(attrs.height),
        num(attrs.rx),
        num(attrs.ry),
        segments,
      );
    } else if (tag === "line") {
      segments.push([num(attrs.x1), num(attrs.y1), num(attrs.x2), num(attrs.y2)]);
    } else if (tag === "polyline" && attrs.points) {
      addPolylineSegments(attrs.points, false, segments);
    } else if (tag === "polygon" && attrs.points) {
      addPolylineSegments(attrs.points, true, segments);
    }
  }
  return segments;
}

/**
 * @param {Array<[number, number, number, number]>} segments
 * @param {readonly [number, number, number]} rgb
 */
function rasterizeSegmentsToPng(segments, rgb) {
  const alpha = new Float32Array(ICON_SIZE * ICON_SIZE);
  const radius = (DEFAULT_STROKE_WIDTH / 2) * SCALE;

  for (const segment of segments) {
    const ax = segment[0] * SCALE;
    const ay = segment[1] * SCALE;
    const bx = segment[2] * SCALE;
    const by = segment[3] * SCALE;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    const minX = Math.max(0, Math.floor(Math.min(ax, bx) - radius - 1));
    const maxX = Math.min(ICON_SIZE - 1, Math.ceil(Math.max(ax, bx) + radius + 1));
    const minY = Math.max(0, Math.floor(Math.min(ay, by) - radius - 1));
    const maxY = Math.min(ICON_SIZE - 1, Math.ceil(Math.max(ay, by) + radius + 1));

    for (let py = minY; py <= maxY; py += 1) {
      const cy = py + 0.5;
      const rowOffset = py * ICON_SIZE;
      for (let px = minX; px <= maxX; px += 1) {
        const cx = px + 0.5;
        let t = 0;
        if (lenSq > 1e-8) {
          t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lenSq));
        }
        const dist = Math.hypot(cx - (ax + t * dx), cy - (ay + t * dy));
        const cov = radius + 0.5 - dist;
        if (cov > 0) {
          const clamped = cov >= 1 ? 1 : cov;
          const idx = rowOffset + px;
          if (clamped > (alpha[idx] ?? 0)) {
            alpha[idx] = clamped;
          }
        }
      }
    }
  }

  const rgba = new Uint8Array(ICON_SIZE * ICON_SIZE * 4);
  const [r, g, b] = rgb;
  for (let i = 0; i < alpha.length; i += 1) {
    const a = alpha[i] ?? 0;
    if (a <= 0) continue;
    const offset = i * 4;
    rgba[offset] = r;
    rgba[offset + 1] = g;
    rgba[offset + 2] = b;
    rgba[offset + 3] = Math.round(a * 255);
  }
  return encodePngRgba(ICON_SIZE, ICON_SIZE, rgba);
}

/** @param {string} name */
export function hasProjectLucideIcon(name) {
  return lucideIconByName(name) !== undefined;
}

/** @param {import("@t3tools/contracts/project").ProjectLucideIcon} icon */
export function renderProjectLucideIconPng(icon) {
  const cacheKey = `${icon.name}:${icon.color}`;
  const cached = pngCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const component = lucideIconByName(icon.name);
  if (!component) return null;

  const svg = renderToStaticMarkup(createElement(component, { size: VIEWBOX_SIZE }));
  const segments = extractSegments(svg);
  const png = rasterizeSegmentsToPng(segments, COLORS_RGB[icon.color]);

  if (pngCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = pngCache.keys().next().value;
    if (oldest !== undefined) pngCache.delete(oldest);
  }
  pngCache.set(cacheKey, png);
  return png;
}
