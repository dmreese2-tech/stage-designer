// furniture3d.js — procedural 3D models for furniture, columns, windows and swing doors (no model files).
// Each builder returns Meshes positioned in the piece's local frame: origin at the plan position, y = 0 at the
// stage floor plus the piece's elevation, plan x = three x, plan y = three z. "Back" of a chair, sofa, bed or
// podium is the plan's top edge (upstage, z negative) so a piece faces the audience until you rotate it.
// Sizes follow the piece's footprint (W × D, feet) and height (hIn, inches); parts scale to fit.
import * as THREE from "three";

const mats = new Map();
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.05, ...o })); return mats.get(k); };
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return "#" + c.getHexString(); };
const WOOD = "#6b5a3a";

function kit(color) {
  const parts = [];
  const add = (m, x, y, z) => { m.position.set(x, y, z); parts.push(m); return m; };
  // y is the BOTTOM of the part
  const box = (w, h, d, x, y, z, c = color, o) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)), x, y + h / 2, z);
  const cyl = (rt, rb, h, x, y, z, c = color, sz = 1) => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 28), mat(c)), x, y + h / 2, z); m.scale.z = sz; return m; };
  return { parts, box, cyl, add };
}

const BUILD = {
  chair({ W, D, hIn, color }) {
    const k = kit(color), seat = hIn <= 24 ? hIn / 12 : hIn / 24, lg = 0.1, ix = W / 2 - 0.08, iz = D / 2 - 0.08;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(lg, seat - 0.12, lg, sx * ix, 0, sz * iz, shade(color, 0.8));
    k.box(W, 0.12, D, 0, seat - 0.12, 0);
    k.box(W * 0.92, 1.1, 0.09, 0, seat, -D / 2 + 0.07, shade(color, 0.9));
    return k.parts;
  },
  stool({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, r = W / 2;
    k.cyl(r, r, 0.12, 0, H - 0.12, 0, color, D / W);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; k.box(0.08, H - 0.12, 0.08, Math.cos(a) * r * 0.65, 0, Math.sin(a) * r * 0.65 * (D / W), shade(color, 0.8)); }
    return k.parts;
  },
  table({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, lg = 0.14;
    k.box(W, 0.12, D, 0, H - 0.12, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(lg, H - 0.12, lg, sx * (W / 2 - 0.2), 0, sz * (D / 2 - 0.2), shade(color, 0.8));
    return k.parts;
  },
  round_table({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, r = W / 2, sz = D / W;
    k.cyl(r, r, 0.12, 0, H - 0.12, 0, color, sz);
    k.cyl(0.14, 0.18, H - 0.22, 0, 0.1, 0, shade(color, 0.8));
    k.cyl(r * 0.5, r * 0.55, 0.1, 0, 0, 0, shade(color, 0.7), sz);
    return k.parts;
  },
  column({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, r = W / 2, sz = D / W;
    k.cyl(r * 0.95, r, 0.35, 0, 0, 0, shade(color, 0.9), sz);
    k.cyl(r * 0.72, r * 0.8, H - 0.7, 0, 0.35, 0, color, sz);
    k.cyl(r, r * 0.9, 0.35, 0, H - 0.35, 0, shade(color, 0.9), sz);
    return k.parts;
  },
  sofa({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, seat = Math.min(1.5, H * 0.55), arm = Math.min(0.6, W * 0.12), lg = 0.35, back = Math.min(0.75, D * 0.35);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.12, lg, 0.12, sx * (W / 2 - 0.15), 0, sz * (D / 2 - 0.15), shade(color, 0.5));
    k.box(W, seat - lg - 0.45, D, 0, lg, 0, shade(color, 0.85));
    const n = W > 5.5 ? 3 : 2, cw = (W - 2 * arm) / n;
    for (let i = 0; i < n; i++) k.box(cw - 0.03, 0.45, D - back, -W / 2 + arm + cw * (i + 0.5), seat - 0.45, back / 2, color);
    for (let i = 0; i < n; i++) k.box(cw - 0.03, H - seat - 0.05, back * 0.8, -W / 2 + arm + cw * (i + 0.5), seat, -D / 2 + back * 0.55, shade(color, 1.08));
    k.box(W, H - seat + 0.05, back * 0.45, 0, seat - 0.45, -D / 2 + back * 0.22, shade(color, 0.9));
    for (const sx of [-1, 1]) k.box(arm, Math.min(H - 0.1, seat + 0.55) - lg, D, sx * (W / 2 - arm / 2), lg, 0, shade(color, 0.9));
    return k.parts;
  },
  bed({ W, D, hIn, color }) {
    const k = kit(color), H = Math.max(hIn / 12, 1.2), base = 0.75;
    k.box(W, base, D, 0, 0.15, 0, shade(color, 0.6));
    k.box(W - 0.08, H - base - 0.15, D - 0.1, 0, base + 0.15, 0.02, "#d9d6cc");   // mattress
    k.box(W, H + 1.1, 0.15, 0, 0.15, -D / 2 + 0.08, shade(color, 0.85));        // headboard
    k.box(W, 0.9, 0.15, 0, 0.15, D / 2 - 0.08, shade(color, 0.85));             // footboard
    const pw = W > 4 ? W * 0.4 : W * 0.8, n = W > 4 ? 2 : 1;
    for (let i = 0; i < n; i++) k.box(pw - 0.05, 0.3, 1.1, n === 1 ? 0 : (i ? 1 : -1) * W * 0.23, H, -D / 2 + 0.85, "#f2efe8");   // pillows
    k.box(W - 0.02, 0.1, D * 0.6, 0, H - 0.05, D * 0.15, color);                // blanket
    return k.parts;
  },
  podium({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12;
    k.box(W * 0.9, H - 0.2, D * 0.85, 0, 0, -D * 0.05, shade(color, 0.9));
    const top = k.box(W, 0.1, D, 0, H - 0.1, 0, color); top.rotation.x = 0.28;   // sloped reading desk, lower toward the audience
    k.box(W, 0.1, 0.08, 0, H - 0.06 + D * 0.12, D / 2 - 0.04, shade(color, 0.8)).rotation.x = 0.28;
    return k.parts;
  },
  window({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, T = Math.max(D, 0.2), f = Math.min(0.25, W * 0.15, H * 0.15);
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-W / 2 + f, f); hole.lineTo(-W / 2 + f, H - f); hole.lineTo(W / 2 - f, H - f); hole.lineTo(W / 2 - f, f); hole.closePath(); sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: T * 0.8, bevelEnabled: false }); geo.translate(0, 0, -T * 0.4);
    k.add(new THREE.Mesh(geo, mat(shade(color, 1.3))), 0, 0, 0);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * f, H - 2 * f), mat("#bcd8f0", { transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, roughness: 0.1 }));
    glass.userData.noEdges = true; glass.userData.glass = true; k.add(glass, 0, H / 2, 0);
    k.box(0.05, H - 2 * f, 0.05, 0, f, 0, shade(color, 1.3));              // muntins
    k.box(W - 2 * f, 0.05, 0.05, 0, H / 2 - 0.025, 0, shade(color, 1.3));
    k.box(W + 0.2, 0.08, T + 0.2, 0, -0.06, 0.05, shade(color, 1.15));     // sill
    return k.parts;
  },
  door({ W, D, hIn, color }) {
    const k = kit(color), H = hIn / 12, T = Math.max(D, 0.2), j = 0.12;
    k.box(j, H, T, -W / 2 + j / 2, 0, 0, shade(color, 0.8)); k.box(j, H, T, W / 2 - j / 2, 0, 0, shade(color, 0.8)); k.box(W, j, T, 0, H - j, 0, shade(color, 0.8));
    k.box(W - 2 * j - 0.04, H - j - 0.02, 0.15, 0, 0.01, 0, color);          // closed leaf
    const knob = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat("#c9b27a", { metalness: 0.7, roughness: 0.3 })), W / 2 - 0.3, 3, T / 2 + 0.04);
    knob.userData.noEdges = true;
    return k.parts;
  },
};

export const hasFurniture = (type) => !!BUILD[type];
// Returns Meshes for the piece, or null if the type has no model. Caller adds them, applies elevation and edges.
export function buildFurniture(type, p) { return BUILD[type] ? BUILD[type](p) : null; }
