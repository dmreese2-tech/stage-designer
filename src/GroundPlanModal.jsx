// GroundPlanModal.jsx — Export > Ground plan: a preview of the drawing, a notes box for the legend, and PNG / SVG downloads.
import { useMemo, useState } from "react";
import { COLORS } from "./constants.js";
import { Btn } from "./ui.jsx";
import { Dialog } from "./layout.jsx";
import { buildGroundPlanSVG } from "./groundPlan.js";
import LOGO_SVG from "./printLogo.js";

const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// Draws the SVG onto a canvas at its own pixel size and saves it as a PNG.
function savePNG(svg, width, height, name, onDone) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = width; c.height = height;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, width, height); ctx.drawImage(img, 0, 0, width, height);
    c.toBlob((b) => { if (b) save(b, name); onDone(!!b); }, "image/png");
  };
  img.onerror = () => onDone(false);
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export default function GroundPlanModal({ elements, venue, stageW, stageH, projectInfo, setProjectInfo, sceneName, onClose }) {
  const [busy, setBusy] = useState(false);
  const notes = projectInfo.groundPlanNotes || "";
  const date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const plan = useMemo(() => buildGroundPlanSVG({ elements, venue, stageW, stageH, projectInfo, notes, sceneName, date, logo: LOGO_SVG }),
    [elements, venue, stageW, stageH, projectInfo, notes, sceneName, date]);
  const src = useMemo(() => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(plan.svg), [plan.svg]);
  const base = `${projectInfo.title || "stage"} - ground plan`;
  const png = () => { setBusy(true); savePNG(plan.svg, plan.width, plan.height, `${base}.png`, (ok) => { setBusy(false); if (!ok) alert("The PNG could not be made in this browser. Try the SVG download instead."); }); };
  return (
    <Dialog title="Ground plan" width={1100} tall onClose={onClose}
      footer={<><Btn onClick={() => save(new Blob([plan.svg], { type: "image/svg+xml" }), `${base}.svg`)}>Download SVG</Btn><Btn active onClick={png}>{busy ? "Making PNG…" : "Download PNG"}</Btn></>}>
      <div style={{ fontSize: 11, color: COLORS.textDim, marginBottom: 10, lineHeight: 1.5 }}>
        The set as it stands on the plan{sceneName ? ` in the current scene (${sceneName})` : ""}, drawn to scale with the stage's dimensions, on the same Upstage Systems title block and footer as the printouts. Pieces whose label starts with a number share that number in the key; the rest are numbered by type. Lights, battens and the house are left off.
      </div>
      <img src={src} alt="Ground plan preview" style={{ width: "100%", display: "block", borderRadius: 4, border: `1px solid ${COLORS.border}`, background: "#fff" }} />
      <label style={{ display: "block", marginTop: 12 }}>
        <div style={{ fontSize: 11, color: COLORS.textDim, marginBottom: 4 }}>Notes for the legend (one per line, saved with the show)</div>
        <textarea value={notes} rows={4} onChange={(e) => setProjectInfo((p) => ({ ...p, groundPlanNotes: e.target.value }))}
          style={{ width: "100%", background: COLORS.bg, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "6px 8px", fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
      </label>
    </Dialog>
  );
}
