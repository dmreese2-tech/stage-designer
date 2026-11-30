// plotPages.js — which extra pages the Plot PDF gets and which fixtures belong on each (pure, no DOM).
import { isFixture, beamInfo, beamFootprint } from "./lighting.js";
import { GRID } from "./constants.js";

// Battens ordered downstage to upstage (like the channel numbering), each with its fixtures by channel then position
// stage right to left. Fixtures whose batten is missing (floor, boom, unassigned) come back as `unhung`.
export function battenGroups(elements) {
  const fixtures = elements.filter((e) => isFixture(e) && e.type !== "hazer");
  const battens = elements.filter((e) => e.type === "batten").sort((a, b) => (b.y1 ?? b.y ?? 0) - (a.y1 ?? a.y ?? 0));
  const ids = new Set(battens.map((b) => b.id));
  const order = (a, b) => (a.channel ?? 1e9) - (b.channel ?? 1e9) || (a.x ?? 0) - (b.x ?? 0);
  return {
    groups: battens.map((b) => ({ batten: b, fixtures: fixtures.filter((f) => f.battenId === b.id).sort(order) })),
    unhung: fixtures.filter((f) => !f.battenId || !ids.has(f.battenId)).sort(order),
  };
}

// Which pages follow the overview plot, given the saved options and what the design contains.
export function plotPagePlan(elements, plot = {}) {
  const { groups, unhung } = battenGroups(elements);
  const nFix = groups.reduce((n, g) => n + g.fixtures.length, 0) + unhung.length;
  const on = (k) => plot[k] !== false;
  return {
    setOnly: on("setOnly") && nFix > 0,                 // identical to the overview when there are no fixtures
    fixturesOnly: on("fixturesOnly") && nFix > 0,
    battens: on("battens") ? groups.filter((g) => g.fixtures.length > 0) : [],
    unhung: on("battens") ? unhung : [],
  };
}

// One focus-table row: aim point (ft), tilt and pan in degrees; blank when the fixture has no aim yet.
export function focusRow(f, elements) {
  const bi = beamInfo(f, elements), aimed = !!bi.aimed;
  const ft = (px) => (Math.round((px / GRID) * 10) / 10).toFixed(1) + "'";
  return {
    channel: f.channel ?? "", aim: f.aim ? `${ft(f.aim.x)} , ${ft(f.aim.y)}` : "—",
    tilt: aimed ? Math.round(bi.tilt) + "°" : "—", pan: aimed ? Math.round(bi.pan) + "°" : "—",
  };
}

// ── zoom boxes: each extra plot page is cropped to the items it is about (plan px) ──
const RAD = Math.PI / 180;
const box = (x0, y0, x1, y1) => ({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) });
export function unionBounds(list) {
  const l = list.filter(Boolean);
  return l.length ? l.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) })) : null;
}
export const battenBounds = (b) => box((b.x1 ?? b.x ?? 0) - 10, (b.y1 ?? b.y ?? 0) - 10, (b.x2 ?? b.x ?? 0) + 10, (b.y2 ?? b.y ?? 0) + 10);
export function pieceBounds(p) {
  if (p.type === "wall") return box((p.x1 || 0) - 6, (p.y1 || 0) - 6, (p.x2 || 0) + 6, (p.y2 || 0) + 6);
  if (p.x == null || p.y == null) return null;
  const half = Math.hypot(p.w || 20, p.h || 20) / 2;     // half-diagonal, so any rotation fits
  return box(p.x - half, p.y - half, p.x + half, p.y + half);
}
// The fixture symbol, plus its beam footprint (the lit ellipse where it lands) when withBeam.
export function fixtureBounds(f, elements, withBeam = true) {
  const hw = (f.w || 24) / 2 + 8, hh = (f.h || 24) / 2 + 8;
  let b = box(f.x - hw, f.y - hh, f.x + hw, f.y + hh);
  const bm = withBeam ? beamFootprint(f, elements) : null;
  if (bm) {
    const run = bm.run * GRID, r = Math.max(bm.r, bm.rEnd) * GRID, a = -bm.panDeg * RAD;
    const cx = f.x - run * Math.sin(a), cy = f.y + run * Math.cos(a);
    b = unionBounds([b, box(cx - r, cy - r, cx + r, cy + r)]);
  }
  return b;
}
// Pad the bounds and keep the crop from being a sliver or a pinpoint: at least minFt wide, at least 30% as tall as wide.
export function fitBox(b, { padFrac = 0.08, padMinFt = 3, minFt = 12 } = {}) {
  if (!b) return null;
  const pad = Math.max(padMinFt * GRID, Math.max(b.x1 - b.x0, b.y1 - b.y0) * padFrac);
  let x0 = b.x0 - pad, y0 = b.y0 - pad, x1 = b.x1 + pad, y1 = b.y1 + pad;
  const grow = (lo, hi, need) => (hi - lo >= need ? [lo, hi] : [(lo + hi) / 2 - need / 2, (lo + hi) / 2 + need / 2]);
  [x0, x1] = grow(x0, x1, minFt * GRID);
  [y0, y1] = grow(y0, y1, (x1 - x0) * 0.3);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
