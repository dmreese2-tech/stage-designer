// bulkProps.js — editing one property on every selected element at once.
// A field is offered only when it applies to EVERY selected element (so a selection of flats and fixtures shows what they
// share: label, layer, notes, and so on). Each field says how to read its value from an element and what to store.
// Values are shown as one value when all selected elements agree, or "mixed" when they differ.
import { GRID, LAYERS, GEL_PRESETS, MOUNTS } from "./constants.js";
import { canMove } from "./scenes.js";
import { isOpeningFlat, getOpening } from "./openings.js";
import { isFixture, aimTarget, tiltPatch, panPatch } from "./lighting.js";
import { parseFtIn } from "./units.js";
import { templateOptions } from "./construction.js";

const PLATFORMS = ["platform", "tri_platform", "stairs"];
const isBatten = (e) => e.type === "batten", isText = (e) => e.type === "textlabel", isPin = (e) => e.type === "pin";
const plain = (e) => !isPin(e);
const upright = (e) => e.category === "set" && !isBatten(e) && !isText(e) && !PLATFORMS.includes(e.type);
const surface = (e) => !isBatten(e) && !isText(e) && !isFixture(e) && plain(e);
const r1 = (n) => Math.round(n * 10) / 10;
const con = (e) => e.construction || {};
const setCon = (e, k, v) => ({ construction: { ...con(e), [k]: v || undefined } });

// kind: text | textarea | number | deg | ftin (value in feet) | select | check | color
// clearable: an empty box clears the value on every selected element
export const BULK_FIELDS = [
  { key: "label", label: "Label / name", group: "General", kind: "text", applies: plain, get: (e) => e.label ?? "" },
  { key: "layer", label: "Layer", group: "General", kind: "select", applies: plain, get: (e) => e.layer || "set", options: () => LAYERS.map((l) => [l.id, l.label]) },
  { key: "notes", label: "Notes", group: "General", kind: "textarea", applies: (e) => plain(e) && !isText(e), get: (e) => e.notes ?? "" },
  { key: "build", label: "Needs to be built", group: "General", kind: "check", applies: (e) => templateOptions(e).length > 0, get: (e) => !e.construction?.skip, patch: (e, v) => ({ construction: { ...con(e), skip: v ? undefined : true } }) },
  { key: "motion", label: "Moves between scenes", group: "General", kind: "check", applies: canMove, get: (e) => e.motion === "moving", patch: (e, v) => ({ motion: v ? "moving" : undefined }) },
  { key: "color", label: "Colour", group: "General", kind: "color", applies: (e) => !isFixture(e) && plain(e), get: (e) => e.color || "#888888" },

  { key: "rotation", label: "Rotation °", group: "Size and position", kind: "number", applies: (e) => plain(e) && !isBatten(e) && e.x1 === undefined, get: (e) => e.rotation ?? 0 },
  { key: "w", label: "Width (ft-in)", group: "Size and position", kind: "ftin", applies: (e) => e.w !== undefined && !isBatten(e) && !isText(e) && plain(e), get: (e) => (e.w || 0) / GRID, patch: (e, v) => ({ w: Math.max(1, v * GRID) }) },
  { key: "h", label: "Depth (ft-in)", group: "Size and position", kind: "ftin", applies: (e) => e.h !== undefined && !isBatten(e) && !isText(e) && plain(e), get: (e) => (e.h || 0) / GRID, patch: (e, v) => ({ h: Math.max(1, v * GRID) }) },
  { key: "height", label: "Height (ft-in, vertical)", group: "Size and position", kind: "ftin", clearable: true, applies: upright, get: (e) => (e.height > 0 ? e.height / 12 : ""), patch: (e, v) => ({ height: v ? Math.round(v * 12 * 8) / 8 : undefined }) },
  { key: "elevation", label: "Raised off floor (ft-in)", group: "Size and position", kind: "ftin", applies: surface, get: (e) => (e.elevation ?? 0) / 12, patch: (e, v) => ({ elevation: Math.max(0, Math.round((v || 0) * 12 * 8) / 8) }) },
  { key: "fontSize", label: "Font size", group: "Size and position", kind: "number", applies: isText, get: (e) => e.fontSize ?? "" },

  { key: "dimmer", label: "Dimmer", group: "Lighting", kind: "text", applies: isFixture, get: (e) => e.dimmer ?? "" },
  { key: "universe", label: "DMX universe", group: "Lighting", kind: "number", applies: isFixture, get: (e) => e.universe ?? "" },
  { key: "focusAngle", label: "Focus angle °", group: "Lighting", kind: "number", applies: isFixture, get: (e) => e.focusAngle ?? "" },
  { key: "watts", label: "Wattage (W)", group: "Lighting", kind: "number", applies: isFixture, get: (e) => e.watts ?? "" },
  { key: "weightLb", label: "Weight (lb)", group: "Lighting", kind: "number", applies: isFixture, get: (e) => e.weightLb ?? "" },
  { key: "frameIn", label: "Colour frame (in, 0 = none)", group: "Lighting", kind: "number", applies: isFixture, get: (e) => e.frameIn ?? "" },
  { key: "gelCode", label: "Gel colour", group: "Lighting", kind: "select", applies: isFixture, get: (e) => e.gelCode || "Open", options: () => GEL_PRESETS.map((g) => [g.code, `${g.code} — ${g.name}`]) },
  { key: "focused", label: "Show beam", group: "Lighting", kind: "check", applies: isFixture, get: (e) => !!e.focused },
  { key: "battenId", label: "Assign to batten", group: "Lighting", kind: "select", applies: isFixture, get: (e) => e.battenId || "", options: (ctx) => [["", "— None —"], ...(ctx.battens || []).map((b) => [b.id, b.label || "Batten"])], patch: (e, v) => ({ battenId: v || null }) },
  { key: "mount", label: "Mount", group: "Lighting", kind: "select", applies: isFixture, get: (e) => e.mount || "batten", options: () => MOUNTS },
  { key: "neoBrand", label: "Neo brand", group: "Lighting", kind: "text", applies: isFixture, get: (e) => e.neoBrand ?? "", patch: (e, v) => ({ neoBrand: v || undefined }) },
  { key: "neoFixture", label: "Neo fixture name", group: "Lighting", kind: "text", applies: isFixture, get: (e) => e.neoFixture ?? "", patch: (e, v) => ({ neoFixture: v || undefined }) },
  { key: "z", label: "Mount height (ft-in)", group: "Lighting", kind: "ftin", clearable: true, applies: isFixture, get: (e) => (e.z === undefined || e.z === null || e.z === "" ? "" : +e.z), patch: (e, v) => ({ z: v }) },
  { key: "tilt", label: "Tilt ° (90 = down, 0 = level)", group: "Lighting", kind: "deg", applies: isFixture, get: (e, ctx) => r1(aimTarget(e, ctx.elements).tiltDeg), patch: (e, v, ctx) => tiltPatch(e, ctx.elements, v) },
  { key: "pan", label: "Pan ° (0 = downstage, + toward SL)", group: "Lighting", kind: "deg", applies: isFixture, get: (e, ctx) => r1(aimTarget(e, ctx.elements).panDeg), patch: (e, v, ctx) => panPatch(e, ctx.elements, v) },

  { key: "capacityLb", label: "Load capacity (lb)", group: "Batten", kind: "number", applies: isBatten, get: (e) => e.capacityLb ?? "" },
  { key: "trim", label: "Trim height (ft-in)", group: "Batten", kind: "ftin", clearable: true, applies: isBatten, get: (e) => (typeof e.trim === "number" ? e.trim : (parseFtIn(e.trim) ?? "")), patch: (e, v) => ({ trim: v }) },

  { key: "openW", label: "Opening width (in)", group: "Opening", kind: "number", applies: isOpeningFlat, get: (e, ctx) => r1(getOpening(e, ctx.shop || {}).openW), patch: (e, v) => setCon(e, "openW", v) },
  { key: "openH", label: "Opening height (in)", group: "Opening", kind: "number", applies: isOpeningFlat, get: (e, ctx) => r1(getOpening(e, ctx.shop || {}).openH), patch: (e, v) => setCon(e, "openH", v) },
  { key: "archRise", label: "Arch rise (in)", group: "Opening", kind: "number", applies: (e) => e.type === "arch_flat", get: (e, ctx) => r1(getOpening(e, ctx.shop || {}).rise), patch: (e, v) => setCon(e, "archRise", v) },
  { key: "hinge", label: "Door hinge", group: "Opening", kind: "select", applies: (e) => e.type === "door_flat", get: (e, ctx) => getOpening(e, ctx.shop || {}).hinge, options: () => [["left", "Left"], ["right", "Right"]] },
  { key: "swing", label: "Door swing side", group: "Opening", kind: "select", applies: (e) => e.type === "door_flat", get: (e, ctx) => getOpening(e, ctx.shop || {}).swing, options: () => [["down", "Down"], ["up", "Up"]] },
  { key: "showSwing", label: "Show door swing", group: "Opening", kind: "check", applies: (e) => e.type === "door_flat", get: (e) => e.showSwing !== false, patch: (e, v) => ({ showSwing: v ? undefined : false }) },
];

export const fieldByKey = (key) => BULK_FIELDS.find((f) => f.key === key);
export const sharedFields = (picked) => (picked.length ? BULK_FIELDS.filter((f) => picked.every((e) => f.applies(e))) : []);

const same = (a, b) => a === b || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-6);
// { mixed, value } for one field across the selected elements
export function fieldValue(field, picked, ctx) {
  const vals = picked.map((e) => field.get(e, ctx));
  const first = vals[0];
  return vals.every((v) => same(v, first)) ? { mixed: false, value: first } : { mixed: true, value: undefined };
}

// Set one field on the selected elements. Elements on a locked layer are left alone. Returns the same array when nothing changes.
export function applyBulk(elements, ids, key, value, { layerLocked = {}, shop, battens } = {}) {
  const field = fieldByKey(key); if (!field) return elements;
  const ctx = { elements, shop, battens }, idSet = new Set(ids);
  let changed = false;
  const out = elements.map((e) => {
    if (!idSet.has(e.id) || layerLocked[e.layer] || !field.applies(e)) return e;
    const patch = field.patch ? field.patch(e, value, ctx) : { [key]: value };
    changed = true; return { ...e, ...patch };
  });
  return changed ? out : elements;
}
// how many of the selected elements the edit would skip because their layer is locked
export const lockedCount = (elements, ids, layerLocked = {}) => elements.filter((e) => ids.includes(e.id) && layerLocked[e.layer]).length;
