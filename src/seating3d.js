// seating3d.js — theatre chairs for audience seating zones (layout lives in seatingLayout.js). Merges every chair of
// a zone into one mesh so a few hundred seats stay light on an iPad and export cleanly to glTF/USDZ.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SEAT_DEFAULTS, chairLayout } from "./seatingLayout.js";

// One chair facing the stage (stage is toward -z), origin on the floor at the centre of its footprint. Sizes in feet.
function chairGeometry(chairW) {
  const W = chairW, D = 1.5, parts = [];
  const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y + h / 2, z); parts.push(g); };
  box(W - 0.12, 0.25, D * 0.85, 0, 1.3, -0.05);                 // seat, 18" up
  box(W - 0.12, 1.4, 0.2, 0, 1.55, D / 2 - 0.1, 0.12);           // back, leans slightly away from the stage
  for (const s of [-1, 1]) {
    box(0.14, 0.1, D * 0.8, s * (W / 2 - 0.07), 1.95, 0);        // armrest
    box(0.1, 1.3, 0.25, s * (W / 2 - 0.12), 0, 0.2);             // side support
  }
  const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g;
}

// A Mesh with every chair of the zone, positioned in the 3D scene. (ox, oz) is the zone's corner in scene feet, floorFt its floor height.
export function buildZoneChairs(az, ox, oz, floorFt, color) {
  const L = chairLayout(az); if (!L.chairs.length) return null;
  const one = chairGeometry(L.chairW), all = L.chairs.map((c) => { const g = one.clone(); g.translate(ox + c.x, floorFt, oz + c.z); return g; });
  const geo = mergeGeometries(all); all.forEach((g) => g.dispose()); one.dispose();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: az.chairColor || color || SEAT_DEFAULTS.color, roughness: 0.9, metalness: 0.02 }));
  m.name = "seats"; return m;
}
