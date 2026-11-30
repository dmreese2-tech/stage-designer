// openings.js — one place that says where the opening is in a door flat or arch flat.
// The plan, the 3D view and the Build dialog all read it, so the three can't drift apart.
// Sizes come from the piece's own Build data (construction.openW / openH / archRise, in inches) and fall back
// to the Shop Standards door size. The opening is centred in the flat, which is what the Build drawing assumes.
import { GRID } from "./constants.js";

export const DEFAULT_DOOR_W = 32;   // inches
export const DEFAULT_DOOR_H = 80;
export const isOpeningFlat = (el) => !!el && (el.type === "door_flat" || el.type === "arch_flat");

export function getOpening(el, shop = {}) {
  const inch = (px) => (px || 0) / GRID * 12;
  const a = inch(el.w), b = inch(el.h), len = Math.max(a, b), thick = Math.min(a, b);
  const c = el.construction || {};
  const height = el.height > 0 ? el.height : 96;
  const openW = Math.min(c.openW || shop.doorW || DEFAULT_DOOR_W, len);
  const openH = Math.min(c.openH || shop.doorH || DEFAULT_DOOR_H, height);
  const arch = el.type === "arch_flat";
  const rise = arch ? Math.min(c.archRise || openW / 2, Math.max(0, openH - 6)) : 0;
  const side = (len - openW) / 2;
  return {
    len, thick, height, openW, openH, arch, rise,
    vertical: (el.h || 0) > (el.w || 0),   // long side runs along the plan's y axis when the piece is unrotated
    offset: side, side,                      // inches from the start (left / top) end to the opening
    hinge: el.hinge === "right" ? "right" : "left",
    swing: el.swing === "up" ? "up" : "down",
  };
}
