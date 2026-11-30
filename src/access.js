// access.js — access entrances (vomitories, doors, exits) cut through a room wall or a stage edge.
// Everything here is in feet with the stage's upstage-right corner at (0,0): x runs toward stage left, y toward the audience.
// An entrance stores: host ("room" | "stage"), wall ("N","S","E","W") or edge (index into stageEdges), posFt (distance from the
// start of the wall/edge to the CENTRE of the opening), w (ft), hIn (inches, default 84), label. Older files stored pos as a 0–1 fraction.
import { stageOutline } from "./stage.js";
import { GRID } from "./constants.js";

export const DEFAULT_ENTRANCE_H_IN = 84;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const polyLength = (pts) => pts.reduce((t, p, i) => (i ? t + segLen(pts[i - 1], p) : 0), 0);

// point, direction and (left-hand) normal at distance s along a polyline
export function pointAlong(pts, s) {
  let rest = clamp(s, 0, polyLength(pts));
  for (let i = 1; i < pts.length; i++) {
    const L = segLen(pts[i - 1], pts[i]);
    if (rest <= L || i === pts.length - 1) {
      const t = L ? Math.min(1, rest / L) : 0, tx = L ? (pts[i][0] - pts[i - 1][0]) / L : 1, ty = L ? (pts[i][1] - pts[i - 1][1]) / L : 0;
      return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, tx, ty };
    }
    rest -= L;
  }
  return { x: pts[0][0], y: pts[0][1], tx: 1, ty: 0 };
}
// the part of a polyline between distances s0 and s1 (keeps the corners in between)
export function sliceAlong(pts, s0, s1) {
  const a = pointAlong(pts, s0), b = pointAlong(pts, s1), out = [[a.x, a.y]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) { acc += segLen(pts[i - 1], pts[i]); if (acc > s0 + 1e-9 && acc < s1 - 1e-9) out.push([pts[i][0], pts[i][1]]); }
  out.push([b.x, b.y]); return out;
}

export function roomEdges(venue) {
  const l = -(venue.stageOffX || 0), t = -(venue.stageOffY || 0), r = l + (venue.roomW || 0), b = t + (venue.roomH || 0);
  const mk = (wall, label, from, pts) => ({ id: "room:" + wall, host: "room", wall, label, from, pts, length: polyLength(pts) });
  return [
    mk("N", "North wall (upstage)", "the SR corner", [[l, t], [r, t]]),
    mk("S", "South wall (downstage)", "the SR corner", [[l, b], [r, b]]),
    mk("W", "West wall (SR side)", "the upstage corner", [[l, t], [l, b]]),
    mk("E", "East wall (SL side)", "the upstage corner", [[r, t], [r, b]]),
  ];
}

// The stage floor's edges as polylines (the curved apron is one edge, measured along the curve), named by which way they face.
export function stageEdges(venue, stageW, stageH) {
  const P = stageOutline(venue, stageW, stageH).map(([x, y]) => [x / GRID, y / GRID]), n = P.length;
  let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area >= 0 ? 1 : -1, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys);
  const arcSeg = (a, b) => Math.max(a[1], b[1]) > stageH + 1e-6;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], arc = arcSeg(a, b), last = raw[raw.length - 1];
    if (arc && last && last.arc) last.pts.push(b); else raw.push({ arc, pts: [a, b] });
  }
  const edges = raw.map((e) => {
    const a = e.pts[0], b = e.pts[e.pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], nx = sgn * dy, ny = -sgn * dx;
    let name;
    if (e.arc) name = "Downstage apron (curved)";
    else {
      const outer = (Math.abs(ny) > Math.abs(nx)) ? (ny < 0 ? Math.abs(a[1] - minY) < 1e-6 : Math.abs(a[1] - stageH) < 1e-6) : (nx < 0 ? Math.abs(a[0] - minX) < 1e-6 : Math.abs(a[0] - maxX) < 1e-6);
      const dir = Math.abs(ny) > Math.abs(nx) ? (ny < 0 ? "Upstage" : "Downstage") : (nx < 0 ? "SR side" : "SL side");
      name = outer ? dir : `${dir} step`;
    }
    return { name, arc: e.arc, pts: e.pts, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], horiz: Math.abs(dy) < Math.abs(dx) };
  });
  const count = {}; edges.forEach((e) => { count[e.name] = (count[e.name] || 0) + 1; });
  return edges.map((e, i) => {
    let label = e.name;
    if (count[e.name] > 1) label += e.horiz ? (e.mid[0] < (minX + maxX) / 2 ? " (SR)" : " (SL)") : (e.mid[1] < (minY + stageH) / 2 ? " (US)" : " (DS)");
    const a = e.pts[0];
    return { id: "stage:" + i, host: "stage", index: i, label, from: `${a[0].toFixed(1)}', ${a[1].toFixed(1)}' on the plan`, pts: e.pts, length: polyLength(e.pts), arc: e.arc };
  });
}

// Every entrance resolved to real geometry. Old files (pos as 0–1) still resolve; an entrance is kept inside its wall or edge.
export function resolveAccess(venue, stageW, stageH) {
  const rooms = roomEdges(venue), stages = stageEdges(venue, stageW, stageH);
  return (venue.vomitories || []).map((v, index) => {
    const host = v.host === "stage" ? "stage" : "room";
    const edge = host === "stage" ? (stages[v.edge] || stages[0]) : (rooms.find((e) => e.wall === v.wall) || rooms[1]);
    const L = edge.length, w = clamp(+v.w || 4, 0.5, Math.max(0.5, L));
    const raw = v.posFt !== undefined && v.posFt !== "" ? +v.posFt : (v.pos ?? 0.5) * L;
    const center = clamp(Number.isFinite(raw) ? raw : L / 2, w / 2, Math.max(w / 2, L - w / 2));
    const hIn = +v.hIn > 0 ? +v.hIn : DEFAULT_ENTRANCE_H_IN;
    return { index, host, edge, label: v.label || "", w, hIn, hFt: hIn / 12, center, s0: center - w / 2, s1: center + w / 2, length: L,
      pts: sliceAlong(edge.pts, center - w / 2, center + w / 2), ctr: pointAlong(edge.pts, center) };
  });
}

// Split a wall of the given length into boxes (distance range and height range), leaving each opening open up to its height.
export function wallSegments(length, openings, H = 22) {
  const out = []; let at = 0;
  [...openings].sort((a, b) => a.s0 - b.s0).forEach((o) => {
    const s0 = Math.max(at, o.s0), s1 = Math.min(length, o.s1); if (s1 <= s0) return;
    if (s0 > at) out.push({ s0: at, s1: s0, y0: 0, y1: H });
    if (H > o.hFt) out.push({ s0, s1, y0: o.hFt, y1: H });
    at = s1;
  });
  if (at < length) out.push({ s0: at, s1: length, y0: 0, y1: H });
  return out;
}

// What to store when an entrance is edited: always the current resolved position in feet (drops the old fraction).
export function settled(v, r) {
  const { pos, ...rest } = v; // eslint-disable-line no-unused-vars
  return { ...rest, host: r.host, posFt: Math.round(r.center * 1000) / 1000, w: r.w, hIn: r.hIn };
}
