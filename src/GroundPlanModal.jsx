// GroundPlanModal.jsx — Export > Ground plan: a preview of each scene's sheet, a notes box for the sheets, a PDF of every
// scene (one page each, through the print window), and PNG / SVG downloads of the sheet shown.
import { useMemo, useState } from "react";
import { COLORS } from "./constants.js";
import { Btn } from "./ui.jsx";
import { Dialog } from "./layout.jsx";
import { buildGroundPlanPages, buildGroundPlanPrint } from "./groundPlan.js";
import { getPrintSettings, paperDims, openPrintDoc } from "./printDoc.js";
import { sceneTitle } from "./scenes.js";
import LOGO_SVG from "./printLogo.js";

const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// Text widths from the browser's own fonts, so the title block fits what is really drawn.
const FONT = "'Helvetica Neue', Arial, 'DejaVu Sans', sans-serif";
let _ctx = null;
function measure(text, sizePx, weight = 400) {
  if (!_ctx) _ctx = document.createElement("canvas").getContext("2d");
  _ctx.font = `${weight} ${sizePx}px ${FONT}`;
  return _ctx.measureText(text).width;
}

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

const fileSafe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "-").trim();

export default function GroundPlanModal({ elements, scenes = [], activeSceneId, venue, stageW, stageH, projectInfo, setProjectInfo, onClose }) {
  const [busy, setBusy] = useState(false);
  const notes = projectInfo.groundPlanNotes || "";
  const date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const pages = useMemo(() => buildGroundPlanPages({ elements, scenes, venue, stageW, stageH, projectInfo, notes, date, logo: LOGO_SVG, measure }),
    [elements, scenes, venue, stageW, stageH, projectInfo, notes, date]);
  const [pick, setPick] = useState(() => Math.max(0, scenes.findIndex((s) => s.id === activeSceneId)));
  const i = Math.min(pick, pages.length - 1), plan = pages[i];
  const src = useMemo(() => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(plan.svg), [plan.svg]);
  const base = `${projectInfo.title || "stage"} - ground plan`;
  const one = plan.scene ? `${base} - ${fileSafe(sceneTitle(plan.scene))}` : base;
  const png = () => { setBusy(true); savePNG(plan.svg, plan.width, plan.height, `${one}.png`, (ok) => { setBusy(false); if (!ok) alert("The PNG could not be made in this browser. Try the SVG download instead."); }); };
  const pdf = () => {
    if (!openPrintDoc(buildGroundPlanPrint(pages, { title: base, paper: paperDims(getPrintSettings()) }))) alert("The print window was blocked. Allow pop-ups for this site and try again.");
  };
  const many = pages.length > 1;
  return (
    <Dialog title="Ground plan" width={1100} tall onClose={onClose}
      footer={<>
        <Btn onClick={() => save(new Blob([plan.svg], { type: "image/svg+xml" }), `${one}.svg`)}>{many ? "SVG (this scene)" : "SVG"}</Btn>
        <Btn onClick={png}>{busy ? "Making PNG…" : many ? "PNG (this scene)" : "PNG"}</Btn>
        <Btn active onClick={pdf}>{many ? `PDF, all ${pages.length} scenes` : "PDF"}</Btn>
      </>}>
      <div style={{ fontSize: 11, color: COLORS.textDim, marginBottom: 10, lineHeight: 1.5 }}>
        {many ? `One sheet per scene, ${pages.length} in all, with each moving piece where it stands in that scene. The PDF button opens every sheet in the print window, where you can print or save as PDF. ` : ""}
        Drawn to scale on the Upstage Systems title block. Pieces whose label starts with a number keep that number in the key on every sheet; the rest are numbered by type. Lights, battens and the house are left off.
      </div>
      {many && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Btn onClick={() => setPick(Math.max(0, i - 1))} disabled={i === 0}>‹</Btn>
          <select value={i} onChange={(e) => setPick(+e.target.value)}
            style={{ flex: 1, minWidth: 0, background: COLORS.bg, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "6px 8px", fontSize: 12 }}>
            {pages.map((p, n) => <option key={p.scene.id} value={n}>{`Page ${n + 1}: ${sceneTitle(p.scene)}`}</option>)}
          </select>
          <Btn onClick={() => setPick(Math.min(pages.length - 1, i + 1))} disabled={i === pages.length - 1}>›</Btn>
        </div>
      )}
      <img src={src} alt={`Ground plan preview, page ${i + 1}`} style={{ width: "100%", display: "block", borderRadius: 4, border: `1px solid ${COLORS.border}`, background: "#fff" }} />
      <label style={{ display: "block", marginTop: 12 }}>
        <div style={{ fontSize: 11, color: COLORS.textDim, marginBottom: 4 }}>Notes under the drawing, on every sheet (one per line, saved with the show)</div>
        <textarea value={notes} rows={4} onChange={(e) => setProjectInfo((p) => ({ ...p, groundPlanNotes: e.target.value }))}
          style={{ width: "100%", background: COLORS.bg, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "6px 8px", fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
      </label>
    </Dialog>
  );
}
