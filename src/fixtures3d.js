// fixtures3d.js — procedural 3D models for the lighting fixtures (no model files, so the 3D view and the glTF /
// USDZ exports stay small). Sizes are in feet and roughly match real instruments; they are look-alikes, not
// manufacturer geometry. Each model has a body that tilts about a pivot, plus a yoke and clamp (or a stand).
//
// Local frame: origin at the tilt pivot, +Y up, the beam leaves the front lens along local -Y.
import * as THREE from "three";

const cache = new Map();
const M = (color, o = {}) => { const k = color + JSON.stringify(o); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, ...o })); return cache.get(k); };
const DARK = () => M("#2b2e34"), SILVER = () => M("#9aa0a8", { metalness: 0.6, roughness: 0.4 });
const lensMat = (hex) => M(hex, { emissive: hex, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0, side: THREE.DoubleSide });

// cylinder along the beam axis from distance s0 to s1 in front of the pivot (r0 at the back, r1 at the front)
function seg(g, s0, s1, r0, r1, mat, n = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, s1 - s0, n), mat); m.position.y = -(s0 + s1) / 2; g.add(m); return m;
}
function box(g, w, h, d, x, y, z, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
// the glowing lens / LED face, looking down the beam
function face(g, s, w, d, hex, round) {
  const geo = round ? new THREE.CircleGeometry(w, 24) : new THREE.PlaneGeometry(w, d);
  const m = new THREE.Mesh(geo, lensMat(hex)); m.rotation.x = Math.PI / 2; m.position.y = -s; g.add(m); return m;
}

const BUILD = {
  ellipsoidal(t, c) {
    seg(t, -0.45, 0.05, 0.27, 0.27, DARK()); seg(t, 0.05, 0.8, 0.24, 0.24, DARK());
    seg(t, 0.32, 0.5, 0.285, 0.285, M(c.color)); seg(t, 0.8, 1.32, 0.2, 0.2, DARK()); seg(t, 1.32, 1.4, 0.245, 0.245, SILVER());
    face(t, 1.41, 0.2, 0, c.gel, true);
    return { drop: 0.62, r: 0.28, lensLen: 1.42, aims: true };
  },
  fresnel(t, c) {
    seg(t, -0.4, 0.45, 0.3, 0.3, DARK()); seg(t, 0.18, 0.3, 0.335, 0.335, M(c.color)); seg(t, 0.45, 0.7, 0.34, 0.36, SILVER());
    face(t, 0.71, 0.33, 0, c.gel, true);
    for (let i = 0; i < 4; i++) {   // barn doors
      const hinge = new THREE.Group(); hinge.rotation.y = (i * Math.PI) / 2; t.add(hinge);
      const pivot = new THREE.Group(); pivot.position.set(0, -0.72, 0.36); pivot.rotation.x = 0.45; hinge.add(pivot);
      box(pivot, 0.5, 0.3, 0.012, 0, -0.15, 0, DARK());
    }
    return { drop: 0.58, r: 0.34, lensLen: 0.75, aims: true };
  },
  par(t, c) {
    seg(t, -0.35, -0.3, 0.2, 0.2, DARK()); seg(t, -0.3, 0.9, 0.26, 0.26, SILVER()); seg(t, 0.88, 0.97, 0.285, 0.285, M(c.color));
    face(t, 0.98, 0.24, 0, c.gel, true);
    return { drop: 0.5, r: 0.28, lensLen: 1.0, aims: true };
  },
  led_wash(t, c) {
    const w = Math.min(c.W, 1.2), d = Math.min(c.D, 0.9);
    box(t, w, 0.4, d, 0, -0.2, 0, DARK()); box(t, w + 0.04, 0.04, d + 0.04, 0, -0.42, 0, M(c.color));
    for (let i = -1; i <= 1; i++) box(t, w * 0.8, 0.12, 0.02, 0, 0.06, i * d * 0.28, DARK());   // rear cooling fins
    face(t, 0.43, w * 0.88, d * 0.88, c.gel, false);
    return { drop: 0.55, r: w / 2, lensLen: 0.45, aims: true };
  },
  spotlight(t, c) {
    seg(t, -1.0, 2.2, 0.25, 0.25, DARK()); seg(t, 2.2, 2.7, 0.25, 0.33, SILVER()); seg(t, 0.4, 0.55, 0.28, 0.28, M(c.color));
    box(t, 0.1, 0.1, 0.5, 0, 0.3, 0, DARK());   // handle
    face(t, 2.71, 0.32, 0, c.gel, true);
    return { drop: 0.7, r: 0.3, lensLen: 2.7, aims: true };
  },
  strobe(t, c) {
    const w = Math.min(c.W, 2), d = Math.min(c.D, 0.9);
    box(t, w, 0.35, d, 0, -0.175, 0, DARK()); box(t, w + 0.04, 0.04, d + 0.04, 0, -0.36, 0, M(c.color));
    face(t, 0.37, w * 0.9, d * 0.8, c.gel, false);
    return { drop: 0.45, r: w / 2, lensLen: 0.4, aims: true };
  },
  hazer(t, c) {
    box(t, 1.3, 0.8, 0.9, 0, 0, 0, DARK()); box(t, 1.32, 0.08, 0.92, 0, 0.3, 0, M(c.color));
    seg(t, 0.4, 0.75, 0.12, 0.2, SILVER());   // vent
    return { drop: 0.8, r: 0.65, lensLen: 0, aims: false };
  },
  moving_head(t, c, root) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.2, 24), DARK()); base.position.y = 0.65; root.add(base);
    box(root, 0.08, 0.7, 0.2, 0.34, 0.3, 0, DARK()); box(root, 0.08, 0.7, 0.2, -0.34, 0.3, 0, DARK());   // yoke arms
    seg(t, -0.35, 0.35, 0.26, 0.26, DARK()); seg(t, 0.3, 0.38, 0.28, 0.28, M(c.color));
    face(t, 0.39, 0.22, 0, c.gel, true);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), SILVER()); stem.position.y = 0.85; root.add(stem);
    return { drop: 0.9, r: 0.3, lensLen: 0.4, aims: true, ownYoke: true };
  },
  strip_light(t, c) {
    const w = Math.min(c.W, 4);
    box(t, w, 0.25, 0.3, 0, -0.125, 0, DARK()); box(t, w + 0.04, 0.03, 0.34, 0, -0.26, 0, M(c.color));
    face(t, 0.265, w * 0.94, 0.22, c.gel, false);
    return { drop: 0.4, r: w / 2, lensLen: 0.27, aims: true };
  },
};

// Yoke and C-clamp for a hung fixture (clamp wraps the pipe `drop` above the pivot), or a U-yoke on a stand.
function addSupport(root, info, hung, standH, hex) {
  const x = info.r + 0.05, accent = M(hex);
  if (hung) {
    const top = info.drop - 0.15;
    box(root, 0.04, top, 0.1, x, top / 2, 0, DARK()); box(root, 0.04, top, 0.1, -x, top / 2, 0, DARK());
    box(root, 2 * x + 0.04, 0.04, 0.1, 0, top, 0, DARK());
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), SILVER()); stem.position.y = top + 0.08; root.add(stem);
    box(root, 0.08, 0.06, 0.06, 0, info.drop - 0.1, 0, SILVER());
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), accent); ring.rotation.y = Math.PI / 2; ring.position.y = info.drop; root.add(ring);
  } else {
    const low = -(info.r + 0.18);
    box(root, 0.04, -low, 0.1, x, low / 2, 0, DARK()); box(root, 0.04, -low, 0.1, -x, low / 2, 0, DARK());
    box(root, 2 * x + 0.04, 0.04, 0.1, 0, low, 0, DARK());
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, standH + low, 10), SILVER()); post.position.y = low - (standH + low) / 2; root.add(post);
    const baseR = Math.max(0.35, info.r + 0.1), base = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR, 0.04, 20), DARK()); base.position.y = -standH + 0.02; root.add(base);
  }
}

// Build one fixture and aim it. pos = the mount point (on the pipe for a hung fixture), tgt = aim point or null.
// Returns { group, apex, dir }: the Group to add to the scene, the lens position and the beam direction.
export function buildFixture(el, o) {
  const { type, color, gel, pos, tgt, hung, W, D } = o;
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const info = (BUILD[type] || BUILD.ellipsoidal)(tilt, { color, gel, W, D }, root);
  const standH = hung ? 0 : Math.max(pos.y, 1.1);
  const pivot = new THREE.Vector3(pos.x, hung ? pos.y - info.drop : standH, pos.z);
  const dir = new THREE.Vector3(0, -1, 0);
  if (tgt && info.aims) { dir.copy(tgt).sub(pivot); if (dir.length() < 0.01) dir.set(0, -1, 0); dir.normalize(); }
  const horiz = Math.hypot(dir.x, dir.z);
  root.rotation.y = horiz > 1e-4 ? Math.atan2(-dir.x, -dir.z) : -((el.rotation || 0) * Math.PI) / 180;
  tilt.rotation.x = Math.acos(THREE.MathUtils.clamp(-dir.y, -1, 1));
  root.position.copy(pivot);
  if (!info.ownYoke) addSupport(root, info, hung, standH, color);
  return { group: root, apex: pivot.clone().addScaledVector(dir, info.lensLen), dir };
}
