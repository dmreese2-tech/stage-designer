// groundPlan.js — the ground plan export: the stage drawn to scale on a light drafting sheet, with dimension lines, the set
// pieces colour-coded and numbered on the plan, and a legend panel (title, team, numbered key, notes, scale bar).
// Pure string building (no DOM), so it runs in node for tests and previews. App.jsx turns the SVG into a PNG download.
//
// Key numbers: a piece whose label starts with a number ("7 Bench 2", "1a SC step") is filed under that number, and the
// badge on the plan shows the label's own token ("1a"). Pieces without a number are grouped by type and numbered after the
// highest number in use. A text label that starts with a number no piece uses ("9 APRON: direct address") becomes a key
// entry of its own. Entrances cut in the stage edges are lettered A, B, C.
import { GRID, SET_DEFS } from "./constants.js";
import { stageOutline } from "./stage.js";
import { resolveAccess } from "./access.js";
import { fmtFtIn } from "./units.js";
import { normalizeProjectInfo, rolesFor } from "./roles.js";

const FONT = "'Helvetica Neue', Arial, 'DejaVu Sans', sans-serif";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n2 = (v) => Math.round(v * 100) / 100;
const ENTRANCE_COL = "#c2187a";

// ── colour helpers ──
function rgb(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [110, 110, 110];
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
}
const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
function lum(hex) {
  const [R, G, B] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}
// A colour dark enough to read as text on white: darken until contrast is at least 4.5:1.
export function inkOf(hex) {
  let c = rgb(hex);
  for (let i = 0; i < 12 && (1.05 / (lum(toHex(c)) + 0.05)) < 4.5; i++) c = c.map((v) => v * 0.82);
  return toHex(c);
}
// Pieces drawn in near-black (soft goods) still need a visible, distinct key colour.
const keyColour = (hex) => (lum(hex) < 0.02 ? "#3b3b4a" : hex);

// ── text helpers ──
const firstSentences = (s, max = 120) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  let out = "";
  for (const part of t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t]) {
    if (out && (out + part).length > max) break;
    out += part;
    if (out.length >= max * 0.6) break;
  }
  out = out.trim();
  if (out.length > max) out = out.slice(0, out.lastIndexOf(" ", max - 1)).replace(/[,;:]$/, "") + "…";
  return out;
};
export function wrap(text, maxChars) {
  const words = String(text || "").split(/\s+/).filter(Boolean), lines = [];
  let line = "";
  words.forEach((w) => { if (line && (line + " " + w).length > maxChars) { lines.push(line); line = w; } else line = line ? line + " " + w : w; });
  if (line) lines.push(line);
  return lines;
}
const leadToken = (label) => { const m = String(label || "").trim().match(/^(\d+)([a-z]?)\b\s*[-.:)]?\s*(.*)$/i); return m ? { num: +m[1], token: m[1] + m[2].toLowerCase(), sub: !!m[2], rest: m[3] } : null; };
const cleanTitle = (s) => String(s || "").replace(/\s*\((?:copy|[^)]*)\)\s*/gi, " ").replace(/\s+/g, " ").trim();
// longest run of words shared by every title ("Spinning leg" from "DSR Spinning leg SR" and "USL Spinning leg SL")
function commonRun(titles) {
  if (titles.length < 2) return titles[0] || "";
  const ws = titles.map((t) => t.split(" ")), base = ws[0];
  let best = "";
  for (let i = 0; i < base.length; i++) for (let j = i + 1; j <= base.length; j++) {
    const run = base.slice(i, j).join(" ");
    if (run.length > best.length && ws.every((w) => (" " + w.join(" ") + " ").toLowerCase().includes(" " + run.toLowerCase() + " "))) best = run;
  }
  return /^[\d\s]*$/.test(best) ? "" : best;
}
// what several pieces' notes say in common, cut back to a whole sentence or clause; else the first piece's first sentence
function sharedNote(list) {
  const notes = list.map((p) => String(p.notes || "").replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!notes.length) return "";
  if (notes.length === 1) return firstSentences(notes[0]);
  let i = 0; while (notes.every((n) => n[i] !== undefined && n[i] === notes[0][i])) i++;
  let pre = notes[0].slice(0, i);
  const stop = Math.max(pre.lastIndexOf(". "), pre.lastIndexOf(", "), pre.endsWith(".") ? pre.length - 1 : -1);
  pre = stop > 0 ? pre.slice(0, stop).replace(/[,]$/, "") + "." : "";
  return pre.length >= 20 ? firstSentences(pre) : firstSentences(notes[0].split(/(?<=[.!?])\s/)[0]);
}
const sentenceCase = (s) => s.replace(/^([A-Z][A-Z' ]{3,})(?=:|$)/, (m) => m[0] + m.slice(1).toLowerCase());
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const plural = (s) => (/s$/i.test(s) ? s : s + "s");

// ── geometry ──
const isSetPiece = (e) => e && e.category !== "lighting" && e.category !== "notes" && e.type !== "batten" && e.type !== "textlabel" && e.type !== "pin";
const HUNG_OK = new Set(["platform", "tri_platform", "stairs"]);
function footprintFt(e) {   // polygon corners in feet, stage coordinates
  if (e.type === "wall") return null;
  const hw = (e.w || 20) / 2, hh = (e.h || 20) / 2, a = ((e.rotation || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [(e.x + x * c - y * s) / GRID, (e.y + x * s + y * c) / GRID]);
}

// Build the numbered key from the pieces and text labels on the plan.
export function buildKey(pieces, labels = []) {
  const numbered = new Map(), loose = new Map();
  pieces.forEach((p) => {
    const t = leadToken(p.label);
    if (t) { if (!numbered.has(t.num)) numbered.set(t.num, []); numbered.get(t.num).push({ p, token: t.token, sub: t.sub, title: cleanTitle(t.rest) }); }
    else {
      const k = p.type;
      if (!loose.has(k)) loose.set(k, []);
      loose.get(k).push({ p, title: cleanTitle(p.label) || SET_DEFS[p.type]?.label || p.type });
    }
  });
  const entries = [];
  numbered.forEach((items, num) => {
    const main = items.filter((i) => !i.sub).length ? items.filter((i) => !i.sub) : items;
    const titles = [...new Set(main.map((i) => i.title).filter(Boolean))];
    let title = titles.length === 1 ? titles[0] : commonRun(titles);
    let desc = sharedNote(main.map((i) => i.p));
    if (!title) {   // nothing in common: name the group and list what is in it
      const names = [...new Set(titles.map((t) => t.replace(/\s+[A-Z0-9]$/, "")))];
      const small = main.every((i) => Math.max(i.p.w || 0, i.p.h || 0) / GRID < 4);
      title = names.join(", ").length <= 34 ? names.join(", ") : small ? "Small pieces" : "Mixed pieces";
      if (names.join(", ").length > 34) desc = names.join(", ") + ".";
    }
    const subs = items.filter((i) => i.sub);
    if (subs.length && main !== items) desc = (desc ? desc + " " : "") + `Plus ${subs.length} ${subs.length > 1 ? "pieces" : "piece"} marked ${[...new Set(subs.map((s) => s.token))].join(", ")}.`;
    entries.push({ num, title: cap(title), count: main.length, desc, color: keyColour(main[0].p.color), items: items.map((i) => ({ el: i.p, badge: i.token })) });
  });
  // text labels that start with a number nobody uses: a zone or note with its own key entry
  labels.forEach((l) => {
    const t = leadToken(l.label);
    if (!t || numbered.has(t.num) || entries.some((e) => e.num === t.num)) return;
    const [head, ...tail] = t.rest.split(/\s*[:–—]\s*|\s+-\s+/);
    entries.push({ num: t.num, title: cap(head.trim().toLowerCase()), count: 0, desc: sentenceCase(cap(tail.join(": ").trim())), color: keyColour(l.color || "#888888"), items: [], label: l });
  });
  entries.sort((a, b) => a.num - b.num);
  let next = entries.reduce((m, e) => Math.max(m, e.num), 0) + 1;
  [...loose.entries()].forEach(([type, items]) => {
    const titles = [...new Set(items.map((i) => i.title))];
    const typeName = SET_DEFS[type]?.label || type;
    const asType = titles.length > 1 || titles[0] === typeName;
    const title = asType ? (items.length > 1 ? plural(typeName.toLowerCase()) : typeName.toLowerCase()) : titles[0];
    const desc = titles.length > 1 ? titles.join(", ") + "." : sharedNote(items.map((i) => i.p));
    const num = next++;
    entries.push({ num, title: cap(title), count: items.length, desc, color: keyColour(items[0].p.color), items: items.map((i) => ({ el: i.p, badge: String(num) })) });
  });
  return entries;
}

// ── the drawing ──
// opts: { notes: string, sceneName: string, date: string, scale: px per foot }
export function buildGroundPlanSVG({ elements = [], venue = {}, stageW = 36, stageH = 24, projectInfo = {}, notes = "", sceneName = "", date, scale = 60, logo = "" } = {}) {
  const pi = normalizeProjectInfo(projectInfo);
  const S = scale, outline = stageOutline(venue, stageW, stageH).map(([x, y]) => [x / GRID, y / GRID]);
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const st = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const inPlan = (e) => { const x = (e.x ?? ((e.x1 + e.x2) / 2)) / GRID, y = (e.y ?? ((e.y1 + e.y2) / 2)) / GRID; return x > st.x0 - 4 && x < st.x1 + 4 && y > st.y0 - 4 && y < st.y1 + 4; };
  const pieces = elements.filter((e) => isSetPiece(e) && inPlan(e));
  const textLabels = elements.filter((e) => e.type === "textlabel" && e.label && inPlan(e));
  const key = buildKey(pieces, textLabels);
  const keyed = new Set(key.filter((k) => k.label).map((k) => k.label.id));

  // plan area in feet: stage plus room for the dimension lines on the top and left
  const box = { x0: st.x0 - 4.2, y0: st.y0 - 4.2, x1: st.x1 + 1.2, y1: st.y1 + 1.4 };
  pieces.forEach((p) => (footprintFt(p) || []).forEach(([x, y]) => { box.x0 = Math.min(box.x0, x - 1); box.x1 = Math.max(box.x1, x + 1); box.y1 = Math.max(box.y1, y + 1); }));
  const M = 40, planW = (box.x1 - box.x0) * S, planH = (box.y1 - box.y0) * S;
  const X = (ft) => n2(M + (ft - box.x0) * S), Y = (ft) => n2(M + (ft - box.y0) * S);
  const LW = 1320, Wb = Math.round(M + planW + M + LW);
  const fs = (k) => n2(S * k);   // font sizes scale with the plan
  const out = [];
  const push = (s) => out.push(s);

  push(`<defs>
  <clipPath id="gp-stage"><path d="${outline.map(([x, y], i) => `${i ? "L" : "M"}${X(x)},${Y(y)}`).join(" ")} Z"/></clipPath>
  <pattern id="gp-hatch" patternUnits="userSpaceOnUse" width="${n2(S * 0.5)}" height="${n2(S * 0.5)}" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${n2(S * 0.5)}" stroke="#c9a227" stroke-width="2.5" opacity="0.7"/></pattern>
  <style>.halo{paint-order:stroke;stroke:#fff;stroke-width:${n2(S * 0.09)}px;stroke-linejoin:round}</style>
</defs>`);

  // stage floor, grid, apron hatch
  const stagePath = `M${outline.map(([x, y]) => `${X(x)},${Y(y)}`).join(" L")} Z`;
  push(`<path d="${stagePath}" fill="#e2e2df"/>`);
  push(`<g clip-path="url(#gp-stage)" stroke="#c4c4c0" stroke-width="1">`);
  for (let x = Math.ceil(st.x0); x <= st.x1; x++) push(`<line x1="${X(x)}" y1="${Y(st.y0)}" x2="${X(x)}" y2="${Y(st.y1)}"${x % 5 ? "" : ' stroke="#aeaeaa"'}/>`);
  for (let y = Math.ceil(st.y0); y <= st.y1; y++) push(`<line x1="${X(st.x0)}" y1="${Y(y)}" x2="${X(st.x1)}" y2="${Y(y)}"${y % 5 ? "" : ' stroke="#aeaeaa"'}/>`);
  if (st.y1 > stageH + 0.01) push(`<rect x="${X(st.x0)}" y="${Y(stageH)}" width="${n2((st.x1 - st.x0) * S)}" height="${n2((st.y1 - stageH) * S)}" fill="url(#gp-hatch)"/>`);
  push(`</g>`);
  push(`<path d="${stagePath}" fill="none" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>`);
  // plaster line and centre line
  const cl = (st.x0 + st.x1) / 2;
  if (st.y1 > stageH + 0.01) {
    push(`<line x1="${X(st.x0)}" y1="${Y(stageH)}" x2="${X(st.x1)}" y2="${Y(stageH)}" stroke="#555" stroke-width="2" stroke-dasharray="18,8"/>`);
    push(`<text x="${X(cl + 0.4)}" y="${Y(stageH) - 8}" font-size="${fs(0.27)}" fill="#555" font-weight="bold" class="halo">PLASTER LINE</text>`);
  }
  push(`<line x1="${X(cl)}" y1="${Y(st.y0) - 14}" x2="${X(cl)}" y2="${Y(st.y1) + 14}" stroke="#777" stroke-width="1.5" stroke-dasharray="22,6,4,6"/>`);
  push(`<text x="${X(cl)}" y="${Y(st.y1) + 14 + fs(0.34)}" font-size="${fs(0.3)}" fill="#555" text-anchor="middle" font-weight="bold">CL</text>`);

  // dimension lines
  const dim = (a, b, at, horiz, text) => {
    const t = fs(0.12), size = fs(0.36), lab = esc(text ?? fmtFtIn(Math.abs(b - a)));
    const p = (u, v) => (horiz ? [X(u), Y(v)] : [X(v), Y(u)]);
    const [x1, y1] = p(a, at), [x2, y2] = p(b, at);
    const ticks = [[x1, y1], [x2, y2]].map(([x, y]) => `<line x1="${n2(x - t)}" y1="${n2(y + t)}" x2="${n2(x + t)}" y2="${n2(y - t)}" stroke="#333" stroke-width="2"/>`).join("");
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const txt = horiz
      ? `<text x="${n2(mx)}" y="${n2(my - 6)}" font-size="${size}" text-anchor="middle" fill="#222" class="halo">${lab}</text>`
      : `<text x="${n2(mx - 6)}" y="${n2(my)}" font-size="${size}" text-anchor="middle" fill="#222" class="halo" transform="rotate(-90 ${n2(mx - 6)} ${n2(my)})">${lab}</text>`;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" stroke-width="1.2"/>${ticks}${txt}`;
  };
  const ext = (x1, y1, x2, y2) => `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" stroke="#888" stroke-width="1"/>`;
  const topY = st.y0 - 3.2, top2 = st.y0 - 1.6, leftX = st.x0 - 3.2, left2 = st.x0 - 1.6;
  const notchW = venue.notch ? (venue.notchW || 13.875) : 0, notchD = venue.notch ? (venue.notchD || 4.5) : 0;
  const cx1 = venue.notch ? (st.x1 - st.x0 - notchW) / 2 + st.x0 : null, cx2 = venue.notch ? cx1 + notchW : null;
  push(`<g>`);
  push(ext(st.x0, topY - 0.4, st.x0, venue.notch ? notchD : st.y0) + ext(st.x1, topY - 0.4, st.x1, venue.notch ? notchD : st.y0));
  push(dim(st.x0, st.x1, topY, true));
  if (venue.notch) {
    push(ext(cx1, top2 - 0.4, cx1, st.y0) + ext(cx2, top2 - 0.4, cx2, st.y0));
    push(dim(st.x0, cx1, top2, true) + dim(cx1, cx2, top2, true) + dim(cx2, st.x1, top2, true));
  }
  push(ext(leftX - 0.4, st.y0, cx1 ?? st.x0, st.y0) + ext(leftX - 0.4, st.y1, (st.x0 + st.x1) / 2, st.y1));
  push(dim(st.y0, st.y1, leftX, false));
  const rows = [st.y0, ...(venue.notch ? [notchD] : []), stageH, ...(st.y1 > stageH + 0.01 ? [st.y1] : [])];
  for (let i = 1; i < rows.length; i++) push(dim(rows[i - 1], rows[i], left2, false));
  if (venue.notch) push(ext(left2 - 0.4, notchD, st.x0, notchD));
  push(ext(left2 - 0.4, stageH, st.x0, stageH));
  push(`</g>`);

  // entrances in the stage edges, lettered
  const entrances = resolveAccess(venue, stageW, stageH).filter((r) => r.host === "stage");
  const centroid = [(st.x0 + st.x1) / 2, (st.y0 + stageH) / 2];
  entrances.forEach((r, i) => {
    r.letter = String.fromCharCode(65 + i);
    const d = r.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
    push(`<polyline points="${d}" fill="none" stroke="#fafaf8" stroke-width="${n2(S * 0.16)}"/>`);
    push(`<polyline points="${d}" fill="none" stroke="${ENTRANCE_COL}" stroke-width="3" stroke-dasharray="10,6"/>`);
    let nx = -r.ctr.ty, ny = r.ctr.tx;
    if ((centroid[0] - r.ctr.x) * nx + (centroid[1] - r.ctr.y) * ny > 0) { nx = -nx; ny = -ny; }   // badge just outside the edge
    const bx = X(r.ctr.x + nx * 0.55), by = Y(r.ctr.y + ny * 0.55), rr = fs(0.3);
    push(`<circle cx="${bx}" cy="${by}" r="${rr}" fill="${ENTRANCE_COL}" stroke="#fff" stroke-width="2"/><text x="${bx}" y="${n2(by + rr * 0.36)}" font-size="${n2(rr * 1.05)}" font-weight="bold" fill="#fff" text-anchor="middle">${r.letter}</text>`);
  });

  // set pieces: footprint, then badges and short labels on top
  const drawPiece = (e, col) => {
    const hung = (e.elevation || 0) > 0 && !HUNG_OK.has(e.type);
    const dash = hung ? ` stroke-dasharray="${n2(S * 0.18)},${n2(S * 0.1)}"` : "";
    const ink = inkOf(col), sw = 2.5;
    if (e.type === "wall") return `<line x1="${X(e.x1 / GRID)}" y1="${Y(e.y1 / GRID)}" x2="${X(e.x2 / GRID)}" y2="${Y(e.y2 / GRID)}" stroke="${ink}" stroke-width="${n2(S * 0.3)}"${dash}/>`;
    const shape = SET_DEFS[e.type]?.shape, w = n2(((e.w || 20) / GRID) * S), h = n2(((e.h || 20) / GRID) * S);
    const tr = `translate(${X(e.x / GRID)},${Y(e.y / GRID)}) rotate(${e.rotation || 0})`;
    const paint = `fill="${col}" fill-opacity="${hung ? 0.12 : 0.3}" stroke="${ink}" stroke-width="${sw}"${dash}`;
    if (shape === "circle") return `<ellipse transform="${tr}" rx="${n2(w / 2)}" ry="${n2(h / 2)}" ${paint}/>`;
    if (shape === "triangle") return `<polygon transform="${tr}" points="${-w / 2},${h / 2} ${w / 2},${h / 2} ${-w / 2},${-h / 2}" ${paint}/>`;
    if (shape === "arc") { const R = (w * w / 4 + h * h) / (2 * h); return `<path transform="${tr}" d="M${-w / 2},${h / 2} A${n2(R)},${n2(R)} 0 0 1 ${w / 2},${h / 2} Z" ${paint}/>`; }
    return `<rect transform="${tr}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" ${paint}/>`;
  };
  // platforms first, then the rest, so decks sit under what stands on them
  const order = (k) => (HUNG_OK.has(k.el.type) ? 0 : (k.el.elevation || 0) > 0 ? 2 : 1);
  const placed = key.flatMap((k) => k.items.map((it) => ({ ...it, k }))).sort((a, b) => order(a) - order(b));
  placed.forEach(({ el, k }) => push(drawPiece(el, k.color)));

  // free text labels from the plan (the ones not turned into key entries)
  textLabels.forEach((l) => {
    const size = fs(Math.max(0.26, Math.min(0.42, ((l.fontSize || 12) / GRID) * 0.7)));
    const k = keyed.has(l.id) ? key.find((e) => e.label?.id === l.id) : null;
    const text = k ? `${k.num}  ${k.title.toUpperCase()}` : l.label;
    const lines = k ? [text, ...(k.desc ? wrap(k.desc, 60) : [])] : wrap(text, 20);
    push(`<text x="${X(l.x / GRID)}" y="${Y(l.y / GRID)}" font-size="${size}" fill="${inkOf(l.color || "#666")}" text-anchor="middle" font-weight="bold" class="halo">${lines.map((ln, i) => `<tspan x="${X(l.x / GRID)}" dy="${i ? n2(size * 1.2) : 0}">${esc(ln)}</tspan>`).join("")}</text>`);
  });

  // badges: one per piece at its centre; a short name under it when the piece is big enough to hold one
  placed.forEach(({ el, badge, k }) => {
    const cx = el.type === "wall" ? (el.x1 + el.x2) / 2 : el.x, cy = el.type === "wall" ? (el.y1 + el.y2) / 2 : el.y;
    const bx = X(cx / GRID), by = Y(cy / GRID), r = fs(badge.length > 1 ? 0.3 : 0.26);
    const dark = lum(k.color) < 0.4;
    push(`<circle cx="${bx}" cy="${by}" r="${r}" fill="${k.color}" stroke="#fff" stroke-width="2.5"/><text x="${bx}" y="${n2(by + r * 0.36)}" font-size="${n2(r * (badge.length > 1 ? 0.95 : 1.1))}" font-weight="bold" fill="${dark ? "#fff" : "#111"}" text-anchor="middle">${esc(badge)}</text>`);
    const big = Math.max(el.w || 0, el.h || 0) / GRID >= 3.5 && Math.min(el.w || 0, el.h || 0) / GRID >= 1.2;
    if (big) {
      const name = cleanTitle(leadToken(el.label)?.rest ?? el.label) || k.title;
      push(`<text x="${bx}" y="${n2(by + r + fs(0.34))}" font-size="${fs(0.27)}" font-weight="bold" fill="${inkOf(k.color)}" text-anchor="middle" class="halo">${esc(name.toUpperCase())}</text>`);
    }
  });

  // The sheet is laid out like the app's other printouts (printDoc.js): a bordered title block across the top, the
  // drawing and its key in the middle, and the Upstage Systems footer. Sizes are in points of an 11" wide sheet.
  const when = date || new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const W = Math.round(Wb / (1 - 57.6 / 792)), pt = W / 792, cpx = 0.75 * pt;   // cpx: one CSS pixel of the printouts
  const P = (v) => n2(v * pt), C = (v) => n2(v * cpx);
  const pad = 28.8 * pt, boxW = W - 2 * pad;
  const tw = (str, size, { bold = false, upper = false, sp = 0 } = {}) => String(str).length * size * pt * (upper ? 0.72 : bold ? 0.64 : 0.56) + String(str).length * sp * cpx;

  // ── legend panel (body coordinates) ──
  const LX = Math.round(M + planW + M), lx = LX + 44, colW = LW - 80;
  const leg = [];
  const L = (s) => leg.push(s);
  let y = M + P(11);
  const h2 = (t) => {
    L(`<text x="${lx}" y="${n2(y)}" font-size="${P(11)}" font-weight="900" fill="#111" letter-spacing="${C(1.5)}">${esc(t.toUpperCase())}</text>`);
    y += C(4) + P(2.5);
    L(`<line x1="${lx}" y1="${n2(y)}" x2="${lx + colW}" y2="${n2(y)}" stroke="#222" stroke-width="${C(2)}"/>`);
    y += C(8) + P(9);
  };
  const charsFor = (size, indent = 0) => Math.max(20, Math.floor((colW - indent) / (size * pt * 0.52)));
  // one key entry: number badge, then the bold coloured name running into its description (three lines at most)
  const entry = (badge, col, head, count, desc) => {
    const r = P(5.5), dark = lum(col) < 0.4, ind = 2 * r + P(5), n = charsFor(7.5, ind);
    const t = head + (count > 1 ? ` (${count})` : ""), cap1 = n - Math.ceil(t.length * 1.25) - 1;
    const words = String(desc || "").split(/\s+/).filter(Boolean);
    let first = "";
    while (words.length && (first ? first.length + 1 : 0) + words[0].length <= cap1) first += (first ? " " : "") + words.shift();
    let lines = [first, ...wrap(words.join(" "), n)];
    if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] = lines[2].replace(/[\s,.;:]*$/, "") + "…"; }
    L(`<circle cx="${n2(lx + r)}" cy="${n2(y - P(2.8))}" r="${r}" fill="${col}"/><text x="${n2(lx + r)}" y="${n2(y)}" font-size="${P(badge.length > 1 ? 6 : 7)}" font-weight="bold" fill="${dark ? "#fff" : "#111"}" text-anchor="middle">${esc(badge)}</text>`);
    lines.forEach((ln, i) => {
      const body = ln ? `<tspan fill="#333"${i ? "" : ` dx="${P(3)}"`}>${esc(ln)}</tspan>` : "";
      L(`<text x="${n2(lx + ind)}" y="${n2(y)}" font-size="${P(7.5)}">${i ? "" : `<tspan font-size="${P(8)}" font-weight="bold" fill="${inkOf(col)}">${esc(t)}</tspan>`}${body}</text>`);
      y += P(9.5);
    });
    y += P(4);
  };
  h2("Key");
  key.forEach((k) => entry(String(k.num), k.color, k.title, k.count, k.desc));
  if (entrances.length) {
    const desc = entrances.map((r) => `${r.letter}: ${r.label || r.edge.label} (${fmtFtIn(r.w)} wide)`).join("; ") + ".";
    entry(entrances.map((r) => r.letter).slice(0, 1).join(""), ENTRANCE_COL, entrances.length > 1 ? `Entrances ${entrances[0].letter} to ${entrances[entrances.length - 1].letter}` : "Entrance A", 0, desc);
  }
  const noteLines = String(notes || "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (noteLines.length) {
    y += P(6);
    h2("Notes");
    noteLines.forEach((n) => { wrap(n, charsFor(7.5, P(8))).forEach((ln, i) => { L(`<text x="${n2(lx + (i ? P(8) : 0))}" y="${n2(y)}" font-size="${P(7.5)}" fill="#222">${i ? "" : "• "}${esc(ln)}</text>`); y += P(9.5); }); y += P(2); });
  }
  // scale bar and the scale note sit at the bottom of the panel
  const apronD = st.y1 > stageH + 0.01 ? st.y1 - stageH : 0;
  const scaleNote = wrap(`Drawn to scale. Stage ${fmtFtIn(st.x1 - st.x0)} wide, ${fmtFtIn(stageH - st.y0)} deep to the plaster line${apronD ? `, plus a ${fmtFtIn(apronD)} apron` : ""}. Dashed outlines hang above the deck.`, charsFor(7));
  const footH = P(24) + scaleNote.length * P(9);
  const Hb = Math.round(Math.max(M * 2 + planH, y + P(12) + footH + M));
  let sy = Hb - M - footH + P(7);
  L(`<text x="${lx}" y="${n2(sy)}" font-size="${P(6.5)}" fill="#888" letter-spacing="${C(1)}">SCALE</text>`);
  for (let i = 0; i < 10; i++) L(`<rect x="${n2(lx + i * S)}" y="${n2(sy + P(3))}" width="${S}" height="${P(2.5)}" fill="${i % 2 ? "#fff" : "#222"}" stroke="#222" stroke-width="1.5"/>`);
  [0, 5, 10].forEach((v) => L(`<text x="${n2(lx + v * S)}" y="${n2(sy + P(12))}" font-size="${P(6.5)}" fill="#555" text-anchor="${v ? (v === 10 ? "end" : "middle") : "start"}">${v}${v === 10 ? " FT" : ""}</text>`));
  sy += P(24);
  scaleNote.forEach((ln) => { L(`<text x="${lx}" y="${n2(sy)}" font-size="${P(7)}" fill="#777">${esc(ln)}</text>`); sy += P(9); });
  push(`<line x1="${LX}" y1="${M}" x2="${LX}" y2="${Hb - M}" stroke="#222" stroke-width="${C(1.5)}"/>`);
  out.push(...leg);

  // ── title block, as on the app's printouts ──
  const head = [], H_ = (s) => head.push(s);
  const team = rolesFor("groundPlan", pi);
  const cells = [...team.map((r) => [r.label, r.name || "—"]), ...(sceneName ? [["Scene", sceneName]] : []), ["Date", when], ["Revision", pi.revision || "1"]];
  const nCol = Math.ceil(cells.length / 2), rowH = C(6) + P(6.5 * 1.3) + P(8.5 * 1.3);
  const colWs = Array.from({ length: nCol }, (_, c) => Math.max(...[cells[c], cells[c + nCol]].filter(Boolean).map(([k, v]) => Math.max(tw(k, 6.5, { upper: true, sp: 1 }), tw(v, 8.5, { bold: true })))) + C(18));
  const metaW = colWs.reduce((a, b) => a + b, 0);
  const show = pi.title || "Untitled Production", venueName = pi.venue || venue.name || "";
  const docW = Math.max(108 * pt, tw("GROUND PLAN", 15, { upper: true }) + C(24));
  const showW = boxW - metaW - docW;
  const venueLines = venueName ? wrap(venueName, Math.max(12, Math.floor((showW - C(20)) / (8.5 * pt * 0.54)))) : [];
  const hH = Math.max(2 * rowH, C(12) + P(14 * 1.2) + venueLines.length * P(8.5 * 1.3) + C(2));
  const hx = pad, hy = pad;
  H_(`<rect x="${n2(hx)}" y="${n2(hy)}" width="${n2(boxW)}" height="${n2(hH)}" fill="#fff" stroke="#222" stroke-width="${C(1.5)}"/>`);
  H_(`<text x="${n2(hx + C(10))}" y="${n2(hy + C(6) + P(13))}" font-size="${P(14)}" font-weight="900" fill="#111" letter-spacing="${C(0.5)}">${esc(show)}</text>`);
  venueLines.forEach((ln, i) => H_(`<text x="${n2(hx + C(10))}" y="${n2(hy + C(6) + P(14 * 1.15) + C(1) + P(8) + i * P(8.5 * 1.3))}" font-size="${P(8.5)}" fill="#555">${esc(ln)}</text>`));
  const mx = hx + showW;
  H_(`<line x1="${n2(mx)}" y1="${n2(hy)}" x2="${n2(mx)}" y2="${n2(hy + hH)}" stroke="#222" stroke-width="${C(1)}"/>`);
  let cx = mx;
  colWs.forEach((cw, c) => {
    [cells[c], cells[c + nCol]].forEach((cell, r) => {
      if (!cell) return;
      const ty = hy + r * rowH;
      H_(`<text x="${n2(cx + C(9))}" y="${n2(ty + C(3) + P(6.5))}" font-size="${P(6.5)}" fill="#888" letter-spacing="${C(1)}">${esc(cell[0].toUpperCase())}</text>`);
      H_(`<text x="${n2(cx + C(9))}" y="${n2(ty + C(3) + P(6.5 * 1.3) + P(8.5))}" font-size="${P(8.5)}" font-weight="bold" fill="#111">${esc(cell[1])}</text>`);
    });
    if (c < nCol - 1) H_(`<line x1="${n2(cx + cw)}" y1="${n2(hy)}" x2="${n2(cx + cw)}" y2="${n2(hy + hH)}" stroke="#ccc" stroke-width="${C(1)}"/>`);
    cx += cw;
  });
  H_(`<line x1="${n2(mx)}" y1="${n2(hy + rowH)}" x2="${n2(mx + metaW)}" y2="${n2(hy + rowH)}" stroke="#ccc" stroke-width="${C(1)}"/>`);
  H_(`<line x1="${n2(mx + metaW)}" y1="${n2(hy)}" x2="${n2(mx + metaW)}" y2="${n2(hy + hH)}" stroke="#222" stroke-width="${C(1)}"/>`);
  const dx = hx + boxW - C(12), dmid = hy + hH / 2;
  H_(`<text x="${n2(dx)}" y="${n2(dmid - P(5))}" font-size="${P(7)}" fill="#888" letter-spacing="${C(1)}" text-anchor="end">SET DESIGN</text>`);
  H_(`<text x="${n2(dx)}" y="${n2(dmid + P(9))}" font-size="${P(15)}" font-weight="900" fill="#111" text-anchor="end">GROUND PLAN</text>`);

  // ── footer: logo, generated date, show | venue, page ──
  const by = hy + hH + C(10), fy = by + Hb + C(8), logoH = C(26);
  const foot = [];
  foot.push(`<line x1="${n2(pad)}" y1="${n2(fy)}" x2="${n2(W - pad)}" y2="${n2(fy)}" stroke="#ccc" stroke-width="${C(1)}"/>`);
  const ly = fy + C(6), tY = ly + logoH / 2 + P(2.6);
  let gx = pad;
  const lg = embedSvg(logo, pad, ly, logoH);
  if (lg) { foot.push(lg.svg); gx += lg.width + C(10); }
  foot.push(`<text x="${n2(gx)}" y="${n2(tY)}" font-size="${P(7.5)}" fill="#777">Generated ${esc(when)}</text>`);
  foot.push(`<text x="${n2(W / 2)}" y="${n2(tY)}" font-size="${P(7.5)}" fill="#777" text-anchor="middle">${esc(show)}${venueName ? " | " + esc(venueName) : ""}</text>`);
  foot.push(`<text x="${n2(W - pad)}" y="${n2(tY)}" font-size="${P(7.5)}" font-weight="bold" fill="#777" text-anchor="end">Page 1 of 1</text>`);
  const H = Math.round(ly + logoH + 21.6 * pt);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`,
    `<rect width="${W}" height="${H}" fill="#fff"/>`,
    ...head,
    `<g transform="translate(${n2(pad - M)},${n2(by - M)})">`, ...out, `</g>`,
    ...foot,
    `</svg>`,
  ].join("\n");
  return { svg, width: W, height: H, key, entrances };
}

// Places an SVG document (the brand logo) inside the drawing at a given height. Returns null when there is none.
export function embedSvg(src, x, y, h) {
  const m = String(src || "").match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/i);
  if (!m) return null;
  const vb = (m[1].match(/viewBox="([^"]+)"/i) || [])[1];
  const [, , vw, vh] = (vb || "").split(/[\s,]+/).map(Number);
  if (!vw || !vh) return null;
  const inner = m[2].replace(/<title>[\s\S]*?<\/title>/gi, "");
  const width = (h * vw) / vh;
  return { width, svg: `<svg x="${n2(x)}" y="${n2(y)}" width="${n2(width)}" height="${n2(h)}" viewBox="${vb}">${inner}</svg>` };
}
