// seatingLayout.js — where the chairs of an audience zone go. Pure maths (no three.js) so the venue editor can show how many fit.
export const SEAT_DEFAULTS = { chairWIn: 20, rowPitchIn: 36, aisleIn: 36, color: "#7a2230" };

export const seatOpts = (az) => ({
  chairW: Math.max(12, +az.chairWIn || SEAT_DEFAULTS.chairWIn) / 12,
  pitch: Math.max(24, +az.rowPitchIn || SEAT_DEFAULTS.rowPitchIn) / 12,
  aisle: Math.max(0, az.aisleIn === undefined || az.aisleIn === "" ? SEAT_DEFAULTS.aisleIn : +az.aisleIn) / 12,
});

// Chair centres (feet) relative to the zone's upstage-left corner. Row 0 is nearest the stage (top of the zone in the plan);
// each row is centred between the left and right aisles. `seats` caps the count (0 or blank fills the zone).
export function chairLayout(az) {
  const { chairW, pitch, aisle } = seatOpts(az);
  const usable = az.w - 2 * aisle;
  const perRow = usable >= chairW ? Math.floor(usable / chairW + 1e-9) : 0;
  const maxRows = Math.floor(az.h / pitch + 1e-9);
  const capacity = perRow * maxRows;
  const want = +az.seats > 0 ? Math.floor(+az.seats) : capacity;
  const total = Math.min(want, capacity);
  const chairs = [];
  for (let r = 0; r < maxRows && chairs.length < total; r++) {
    const n = Math.min(perRow, total - chairs.length), x0 = aisle + (usable - n * chairW) / 2;
    for (let i = 0; i < n; i++) chairs.push({ x: x0 + chairW * (i + 0.5), z: pitch * (r + 0.5), row: r });
  }
  return { chairs, perRow, rows: maxRows, capacity, total, wanted: want, chairW, pitch, aisle };
}

