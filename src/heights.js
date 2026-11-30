// heights.js — how high the floor is at each place in the venue: the stage deck and each seating zone sit above the room floor.
// Stored in inches on the venue (stageHeightIn) and on each seating zone (heightIn); the 3D view works in feet.
export const DEFAULT_STAGE_HEIGHT_IN = 24;   // Burgdorff Center stage is 24" off the floor

// Venues saved before this setting existed keep the Burgdorff height; other layouts start at floor level.
export const stageHeightIn = (venue) => {
  const h = venue?.stageHeightIn;
  if (typeof h === "number" && h >= 0) return h;
  return venue?.config && venue.config !== "burgdorff" ? 0 : DEFAULT_STAGE_HEIGHT_IN;
};
export const stageHeightFt = (venue) => stageHeightIn(venue) / 12;
export const zoneHeightFt = (az) => Math.max(0, +az?.heightIn || 0) / 12;

// Floor height at a point in 3D coordinates (feet, stage upstage-left corner at 0,0).
// `inStage` says whether the point is on the stage deck; seating zones are found from the venue.
export function floorHeightAt(venue, x, z, inStage) {
  if (inStage) return stageHeightFt(venue);
  const ox = -(venue.stageOffX || 0), oz = -(venue.stageOffY || 0);
  let h = 0;
  for (const az of venue.audience || []) {
    if (x >= ox + az.x && x <= ox + az.x + az.w && z >= oz + az.y && z <= oz + az.y + az.h) h = Math.max(h, zoneHeightFt(az));
  }
  return h;
}
