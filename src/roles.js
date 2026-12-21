// roles.js — the production team named in Project info, and which roles each piece of paperwork prints in its title block.
// Older files had one "designer" field (shown as Lighting Designer); normalizeProjectInfo moves it to lightingDesigner.

export const ROLES = [
  { key: "technicalDirector", label: "Technical Director" },
  { key: "setDesigner", label: "Set Designer" },
  { key: "lightingDesigner", label: "Lighting Designer" },
  { key: "director", label: "Director" },
  { key: "producer", label: "Producer" },
];
export const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.key, r.label]));

// Title-block roles per kind of paperwork (at most three, so the header fits on portrait paper).
export const DOC_ROLES = {
  design: ["setDesigner", "lightingDesigner", "director"],
  lighting: ["lightingDesigner", "director", "producer"],
  construction: ["technicalDirector", "setDesigner", "producer"],
  shifts: ["technicalDirector", "director", "producer"],
  groundPlan: ["setDesigner", "technicalDirector", "director", "lightingDesigner", "producer"],
};

export const blankProjectInfo = () => ({
  title: "", venue: "Apron with Upstage Cove",
  technicalDirector: "", setDesigner: "", lightingDesigner: "", director: "", producer: "", revision: "1",
});

export function normalizeProjectInfo(pi) {
  const out = { ...blankProjectInfo(), ...(pi || {}) };
  if (pi && "designer" in pi) {
    if (!out.lightingDesigner && pi.designer) out.lightingDesigner = pi.designer;
    delete out.designer;
  }
  ROLES.forEach(({ key }) => { if (out[key] == null) out[key] = ""; });
  return out;
}

// [{ key, label, name }] for a document's title block; blank names print as "—".
export function rolesFor(doc, projectInfo) {
  const pi = normalizeProjectInfo(projectInfo);
  return (DOC_ROLES[doc] || DOC_ROLES.design).map((key) => ({ key, label: ROLE_LABEL[key], name: pi[key] || "" }));
}
