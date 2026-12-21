// neo.js — patch export for the Vari-Lite (formerly Strand) Neo console family.
// Neo reads it with Options > Import Patch Data from CSV File. Its documented format is one row per channel:
//   channel, dimmer, fixture brand, fixture name
// A channel with several dimmers gets the dimmer list in quotation marks, and an intelligent fixture's brand and
// fixture name must match Neo's own fixture library (we quote them, as the manual recommends).
// "Dimmer" here is the absolute DMX output, 1 to 512 x universes, so universe 2 address 10 is 522.
import { isFixture } from "./lighting.js";
import { FIXTURE_DEFS } from "./constants.js";

// Fixture types that take more than one DMX slot and need a library fixture in Neo (conventionals are plain dimmers).
export const NEO_MULTI_TYPES = ["led_wash", "moving_head", "strobe", "strip_light", "hazer"];

const int = (v) => { const n = Number(String(v ?? "").trim()); return Number.isInteger(n) && n > 0 ? n : null; };
// Absolute DMX output for a fixture: universe/address first, then a numeric Dimmer field.
export function neoOutput(l) {
  const u = int(l.universe), a = int(l.address);
  if (a && a <= 512) return ((u || 1) - 1) * 512 + a;
  return int(l.dimmer);
}

// Builds the patch rows plus a list of plain-English problems for the user to fix or accept.
export function neoPatch(elements) {
  const name = (l) => l.label && l.label !== FIXTURE_DEFS[l.type]?.label ? l.label : FIXTURE_DEFS[l.type]?.label || l.type;
  const byCh = new Map(), problems = [];
  const lights = elements.filter(isFixture).sort((a, b) => (a.channel || 0) - (b.channel || 0));
  for (const l of lights) {
    const ch = int(l.channel);
    if (!ch) { problems.push(`${name(l)} has no channel, so it is left out.`); continue; }
    const out = neoOutput(l);
    if (!out) { problems.push(`Channel ${ch} (${name(l)}) has no DMX universe and address or numeric dimmer, so it is left out.`); continue; }
    (byCh.get(ch) || byCh.set(ch, []).get(ch)).push({ l, out });
  }
  const rows = [];
  for (const [ch, list] of [...byCh.entries()].sort((a, b) => a[0] - b[0])) {
    const lib = list.filter(({ l }) => l.neoFixture);
    if (lib.length) {
      // a library fixture owns its channel in Neo; only one can be patched to it
      const { l, out } = lib[0];
      if (list.length > 1) problems.push(`Channel ${ch} has ${list.length} fixtures and one of them is a Neo library fixture. Only ${name(l)} at ${out} is exported; give the others their own channels.`);
      rows.push({ channel: ch, dimmers: [out], brand: l.neoBrand || "", fixture: l.neoFixture });
      continue;
    }
    const multi = list.filter(({ l }) => NEO_MULTI_TYPES.includes(l.type));
    multi.forEach(({ l }) => problems.push(`Channel ${ch} (${name(l)}) has no Neo fixture name, so Neo will patch it as one plain dimmer at ${neoOutput(l)}. Add its brand and fixture name in Properties.`));
    rows.push({ channel: ch, dimmers: [...new Set(list.map(({ out }) => out))].sort((a, b) => a - b), brand: "", fixture: "" });
  }
  // the same output on two different channels would be patched twice
  const seen = new Map();
  rows.forEach((r) => r.dimmers.forEach((d) => { if (seen.has(d) && seen.get(d) !== r.channel) problems.push(`DMX ${d} is on channel ${seen.get(d)} and channel ${r.channel}.`); else seen.set(d, r.channel); }));
  return { rows, problems };
}

// CSV text Neo imports: no header row, CRLF line endings (Neo runs on Windows).
export function neoPatchCSV(rows) {
  const q = (s) => `"${String(s ?? "").replace(/"/g, "'")}"`;
  return rows.map((r) => [r.channel, r.dimmers.length > 1 ? `"${r.dimmers.join(",")}"` : r.dimmers[0], q(r.brand), q(r.fixture)].join(",")).join("\r\n") + "\r\n";
}

export function downloadNeoPatch(elements, title) {
  const { rows } = neoPatch(elements);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([neoPatchCSV(rows)], { type: "text/csv" }));
  a.download = `${(title || "show").replace(/[\\/:*?"<>|]+/g, "-")}-neo-patch.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
