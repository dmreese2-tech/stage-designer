// plotPages.js — which extra pages the Plot PDF gets and which fixtures belong on each (pure, no DOM).
import { isFixture, beamInfo } from "./lighting.js";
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
