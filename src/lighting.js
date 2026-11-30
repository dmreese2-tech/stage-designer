// lighting.js — fixture specs, hang heights, beam geometry, patch, load, colour cuts and CSV paperwork (pure functions).
import { GRID, GEL_PRESETS } from "./constants.js";
import { parseFtIn } from "./units.js";

// Generic starting values, NOT manufacturer data. Every fixture can override wattage, weight, footprint and
// colour-frame size in the Properties panel; check them against your actual inventory.
export const FIXTURE_SPECS = {
  ellipsoidal: { watts: 575,  lb: 15, footprint: 1,  angle: 36, frame: 6.25 },
  fresnel:     { watts: 750,  lb: 12, footprint: 1,  angle: 50, frame: 6.25 },
  par:         { watts: 750,  lb: 9,  footprint: 1,  angle: 30, frame: 7.5 },
  led_wash:    { watts: 150,  lb: 12, footprint: 8,  angle: 40, frame: 0 },
  spotlight:   { watts: 1000, lb: 60, footprint: 1,  angle: 8,  frame: 0 },
  strobe:      { watts: 1000, lb: 12, footprint: 2,  angle: 90, frame: 0 },
  hazer:       { watts: 500,  lb: 20, footprint: 2,  angle: 0,  frame: 0 },
  moving_head: { watts: 300,  lb: 35, footprint: 20, angle: 20, frame: 0 },
  strip_light: { watts: 100,  lb: 8,  footprint: 8,  angle: 60, frame: 0 },
};
export const specOf = (el) => {
  const s = FIXTURE_SPECS[el.type] || { watts: 500, lb: 10, footprint: 1, angle: 40, frame: 0 };
  return {
    watts: el.watts ?? s.watts, lb: el.weightLb ?? s.lb, footprint: el.footprint ?? s.footprint,
    angle: el.focusAngle || s.angle, frame: el.frameIn ?? s.frame,
  };
};
export const isFixture = (el) => el.category === "lighting";
export const gelHex = (code) => GEL_PRESETS.find((g) => g.code === code)?.hex || "#fff3d0";
export const trimFt = (b) => (typeof b?.trim === "number" ? b.trim : b?.trim ? parseFtIn(b.trim) : null);
export const DEFAULT_HANG_FT = 18;

// Height of a fixture above the stage floor, in feet.
export function mountHeightFt(el, elements) {
  if (el.z !== undefined && el.z !== null && el.z !== "") return +el.z;
  const b = elements.find((x) => x.id === el.battenId);
  const t = trimFt(b);
  if (t) return t;
  if (el.mount === "floor") return 0.5;
  if (el.mount === "boom") return 8;
  return DEFAULT_HANG_FT;
}
export const AIM_HEIGHT_FT = 5.5;   // beams land at head height unless the aim is on the floor

// Where a fixture points. The aim point (plan X/Y) and the tilt/pan angles are two ways to say the same thing:
//  - tilt is degrees below horizontal (90 = straight down, 0 = horizontal, negative = up);
//  - pan is degrees from straight downstage (toward the audience), positive toward stage left.
// With an aim point and no tilt, the beam runs to head height at the aim point (or horizontally for a low fixture), as before.
// Once a tilt is set it decides the angle: the beam lands at head height, or on the floor from a low fixture.
// Editing either one updates the other (see tiltPatch / panPatch / aimPatch), so the plot, 3D view, MVR and schedule always agree.
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
export function aimTarget(el, elements) {
  const h = mountHeightFt(el, elements), px = el.x / GRID, py = el.y / GRID, pos = [px, py, h];
  const hasTilt = isNum(el.tilt);
  const adx = el.aim ? el.aim.x / GRID - px : 0, ady = el.aim ? el.aim.y / GRID - py : 0;
  const panRad = Math.hypot(adx, ady) > 1e-6 ? Math.atan2(adx, ady) : (isNum(el.pan) ? el.pan * RAD : 0);
  const out = (tgt, dir, tilt, pan) => ({ pos, tgt, dir, tiltDeg: tilt, panDeg: pan, throwFt: Math.hypot(tgt[0] - px, tgt[1] - py, tgt[2] - h) });
  if (!el.aim && !hasTilt) return out([px, py, 0], [0, 0, -1], 90, isNum(el.pan) ? el.pan : 0);
  if (hasTilt) {
    const t = Math.max(-90, Math.min(90, el.tilt)), ct = Math.cos(t * RAD), st = Math.sin(t * RAD);
    const dir = [Math.sin(panRad) * ct, Math.cos(panRad) * ct, -st], landZ = h > AIM_HEIGHT_FT ? AIM_HEIGHT_FT : 0, drop = h - landZ;
    const L = t > 0.01 && drop > 0.001 ? drop / st : 10;
    return out([px + dir[0] * L, py + dir[1] * L, h + dir[2] * L], dir, t, panRad * DEG);
  }
  const tz = Math.min(AIM_HEIGHT_FT, h), v = [adx, ady, tz - h], L = Math.hypot(...v);
  if (L < 1e-6) return out([px, py, 0], [0, 0, -1], 90, isNum(el.pan) ? el.pan : 0);
  return out([px + adx, py + ady, tz], v.map((c) => c / L), Math.atan2(-v[2], Math.hypot(adx, ady)) * DEG, panRad * DEG);
}
const r1 = (n) => Math.round(n * 1000) / 1000;
// The changes to store when the tilt is typed in: the aim point (when there is one, or the beam lands somewhere) moves to match.
export function tiltPatch(el, elements, tilt) {
  const T = Math.max(-90, Math.min(90, tilt)), cur = aimTarget(el, elements), patch = { tilt: T, pan: r1(cur.panDeg) };
  const next = aimTarget({ ...el, ...patch }, elements), lands = T > 0.01 && Math.abs(next.tgt[2] - next.pos[2]) > 0.001;
  if (el.aim || lands) patch.aim = { x: next.tgt[0] * GRID, y: next.tgt[1] * GRID };
  return patch;
}
// Panning swings the aim point round the fixture at the same distance.
export function panPatch(el, elements, pan) {
  const patch = { pan }, run = el.aim ? Math.hypot(el.aim.x - el.x, el.aim.y - el.y) : 0;
  if (run > 1e-6) patch.aim = { x: el.x + run * Math.sin(pan * RAD), y: el.y + run * Math.cos(pan * RAD) };
  return patch;
}
// A new aim point decides the angle again, so a typed tilt is dropped.
export const aimPatch = (aim) => ({ aim, tilt: undefined });

// The beam as the plan draws it: seen from above, a cone from the fixture to where it lands. The plan and the 3D view both take the
// direction, throw and angle from aimTarget/specOf, so they always point the same way. Lengths in feet.
//  run = distance across the floor to the end of the beam, r = radius of the beam at its end (square to the beam),
//  rEnd = how far that end circle spreads along the beam when seen from above (it is round straight down, flat when level).
export function beamFootprint(el, elements) {
  const sp = specOf(el);
  // same rule as the 3D view: needs a beam angle, and an aim point, a tilt, or Show Beam
  const wants = !!el.aim || isNum(el.tilt) || !!el.focused;
  if (!(sp.angle > 0) || el.type === "hazer" || !wants) return null;
  const t = aimTarget(el, elements);
  const run = Math.hypot(t.tgt[0] - t.pos[0], t.tgt[1] - t.pos[1]), r = t.throwFt * Math.tan((sp.angle * RAD) / 2);
  return { panDeg: t.panDeg, tiltDeg: t.tiltDeg, run, r, rEnd: r * Math.abs(Math.sin(t.tiltDeg * RAD)), throwFt: t.throwFt, aimed: !!el.aim || isNum(el.tilt) };
}

// Throw distance and beam diameter from hang height, aim point and field angle.
export function beamInfo(el, elements) {
  const sp = specOf(el), t = aimTarget(el, elements), h = t.pos[2];
  const run = Math.hypot(t.tgt[0] - t.pos[0], t.tgt[1] - t.pos[1]);
  const throwFt = !el.aim && !isNum(el.tilt) ? Math.max(0, h - AIM_HEIGHT_FT) : t.throwFt;   // no aim yet: straight down to head height
  const dia = sp.angle > 0 ? 2 * throwFt * Math.tan((sp.angle * Math.PI) / 360) : 0;
  return { height: h, run, throwFt, dia, angle: sp.angle, aimed: !!el.aim || isNum(el.tilt), tilt: t.tiltDeg, pan: t.panDeg };
}

// ── Patch ───────────────────────────────────────────────────────────────────
// Channel numbers: SR to SL along each batten, battens from DS to US, unassigned last.
export function autoNumberChannels(elements, startAt = 1) {
  const lights = elements.filter(isFixture);
  const battens = elements.filter((e) => e.type === "batten").sort((a, b) => (b.y1 + b.y2) / 2 - (a.y1 + a.y2) / 2);
  const order = [];
  battens.forEach((b) => lights.filter((l) => l.battenId === b.id).sort((a, c) => a.x - c.x).forEach((l) => order.push(l.id)));
  lights.filter((l) => !battens.some((b) => b.id === l.battenId)).sort((a, c) => c.y - a.y || a.x - c.x).forEach((l) => order.push(l.id));
  const ch = {}; order.forEach((id, i) => { ch[id] = startAt + i; });
  return elements.map((e) => (ch[e.id] ? { ...e, channel: ch[e.id] } : e));
}
// DMX addresses in channel order; a fixture never straddles a universe boundary.
export function autoAddress(elements, startUniverse = 1) {
  const lights = elements.filter(isFixture).sort((a, b) => (a.channel || 0) - (b.channel || 0));
  let u = startUniverse, addr = 1; const out = {};
  for (const l of lights) {
    const n = Math.max(1, specOf(l).footprint);
    if (addr + n - 1 > 512) { u++; addr = 1; }
    out[l.id] = { universe: u, address: addr }; addr += n;
  }
  return elements.map((e) => (out[e.id] ? { ...e, ...out[e.id] } : e));
}
// Patch conflicts: two fixtures on overlapping addresses in the same universe.
export function patchConflicts(elements) {
  const used = {}, bad = new Set();
  elements.filter((e) => isFixture(e) && e.universe && e.address).forEach((e) => {
    const n = Math.max(1, specOf(e).footprint);
    for (let a = e.address; a < e.address + n; a++) { const k = `${e.universe}/${a}`; if (used[k] && used[k] !== e.id) { bad.add(e.id); bad.add(used[k]); } else used[k] = e.id; }
  });
  return bad;
}

// ── Load ────────────────────────────────────────────────────────────────────
export function loadSummary(elements, volts = 120) {
  const lights = elements.filter(isFixture), battens = elements.filter((e) => e.type === "batten");
  const rows = battens.map((b) => {
    const on = lights.filter((l) => l.battenId === b.id);
    const lb = on.reduce((s, l) => s + specOf(l).lb, 0), w = on.reduce((s, l) => s + specOf(l).watts, 0);
    const cap = b.capacityLb > 0 ? b.capacityLb : null;
    return { id: b.id, label: b.label || "Batten", count: on.length, lb, watts: w, amps: w / volts, capacity: cap, over: cap ? lb > cap : false };
  });
  const assigned = new Set(rows.flatMap((r) => lights.filter((l) => l.battenId === r.id).map((l) => l.id)));
  const loose = lights.filter((l) => !assigned.has(l.id));
  const total = lights.reduce((s, l) => s + specOf(l).watts, 0);
  return { rows, loose: { count: loose.length, lb: loose.reduce((s, l) => s + specOf(l).lb, 0), watts: loose.reduce((s, l) => s + specOf(l).watts, 0) }, totalWatts: total, totalAmps: total / volts, volts, count: lights.length };
}

// ── Colour cut list and equipment key ───────────────────────────────────────
export function colourCuts(elements, sheetW = 20, sheetL = 24) {
  const by = {};
  elements.filter(isFixture).forEach((l) => {
    const code = l.gelCode || "Open", sp = specOf(l);
    if (code === "Open" || !sp.frame) return;
    const k = `${code}|${sp.frame}`;
    (by[k] ||= { code, name: GEL_PRESETS.find((g) => g.code === code)?.name || "", frame: sp.frame, qty: 0 }).qty++;
  });
  return Object.values(by).map((r) => {
    const per = Math.floor(sheetW / r.frame) * Math.floor(sheetL / r.frame) || 1;
    return { ...r, perSheet: per, sheets: Math.ceil(r.qty / per) };
  }).sort((a, b) => a.code.localeCompare(b.code));
}
export function equipmentKey(elements, label) {
  const by = {};
  elements.filter(isFixture).forEach((l) => { const sp = specOf(l); const k = l.type; (by[k] ||= { type: k, name: label(l), qty: 0, watts: sp.watts, lb: sp.lb }).qty++; });
  return Object.values(by);
}

// ── CSV paperwork (opens in Lightwright, Excel, console patch importers that take CSV) ─────────
export function patchCSV(elements, label) {
  const q = (c) => `"${String(c ?? "").replace(/"/g, '""')}"`;
  const bl = {}; elements.filter((e) => e.type === "batten").forEach((b) => { bl[b.id] = b.label || "Batten"; });
  const rows = [["Channel", "Dimmer", "Universe", "Address", "Footprint", "Position", "Unit type", "Wattage", "Weight (lb)", "Colour", "Mount height (ft)", "Focus angle", "Tilt (deg)", "Pan (deg)", "Notes"]];
  elements.filter(isFixture).sort((a, b) => (a.channel || 0) - (b.channel || 0)).forEach((l) => {
    const sp = specOf(l), at = l.aim || isNum(l.tilt) ? aimTarget(l, elements) : null;
    rows.push([l.channel, l.dimmer, l.universe, l.address, sp.footprint, bl[l.battenId] || "", label(l), sp.watts, sp.lb, l.gelCode && l.gelCode !== "Open" ? l.gelCode : "", Math.round(mountHeightFt(l, elements) * 10) / 10, sp.angle || "", at ? Math.round(at.tiltDeg * 10) / 10 : "", at ? Math.round(at.panDeg * 10) / 10 : "", l.notes]);
  });
  return rows.map((r) => r.map(q).join(",")).join("\n");
}

// Horizontal axis of the side elevation in the paperwork (looking from stage right, so downstage is on the RIGHT):
// plan y = 0 is the upstage wall and sits at the left; plan y = stageH is the downstage edge at the right.
export function sectionAxis(stageH, width, padL = 30, padR = 20) {
  const sx = (width - padL - padR) / stageH;
  return { sx, X: (yFt) => padL + yFt * sx };
}
