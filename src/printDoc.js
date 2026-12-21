// printDoc.js — shared print engine for every paper export (plot, schedule, set-piece sheets, ...).
// Builds one HTML document made of fixed-size sheets for the chosen paper. A small script inside the document
// paginates the content: tables split between rows (column heads repeat), headings stay with the first row after
// them, plots are scaled to the space left on their sheet. Every sheet gets the same header and footer, and the
// footer carries "Page X of Y". Pure string building (the logo is passed in), so it is testable in node.

import { rolesFor } from "./roles.js";

export const PAPERS = {
  letter: { label: "Letter (8.5 × 11 in)", w: 8.5, h: 11 },
  legal: { label: "Legal (8.5 × 14 in)", w: 8.5, h: 14 },
  tabloid: { label: "Tabloid / Ledger (11 × 17 in)", w: 11, h: 17 },
  a4: { label: "A4 (210 × 297 mm)", w: 210 / 25.4, h: 297 / 25.4 },
  a3: { label: "A3 (297 × 420 mm)", w: 297 / 25.4, h: 420 / 25.4 },
};
export const DEFAULT_PRINT = { paper: "letter", orient: "landscape", plot: { setOnly: true, fixturesOnly: true, battens: true } };
const KEY = "stage-designer.print";

export function normalizePrint(s) {
  const paper = s && PAPERS[s.paper] ? s.paper : DEFAULT_PRINT.paper;
  const orient = s && (s.orient === "portrait" || s.orient === "landscape") ? s.orient : DEFAULT_PRINT.orient;
  const pl = (s && s.plot) || {}, on = (k) => pl[k] !== false;
  return { paper, orient, plot: { setOnly: on("setOnly"), fixturesOnly: on("fixturesOnly"), battens: on("battens") } };
}
export function getPrintSettings() {
  try { return normalizePrint(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return normalizePrint(null); }
}
export function setPrintSettings(s) {
  const n = normalizePrint(s);
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch (e) { /* private mode: setting just won't persist */ }
  return n;
}
// Sheet size in inches for the chosen paper and orientation.
export function paperDims(settings) {
  const s = normalizePrint(settings), p = PAPERS[s.paper], lo = Math.min(p.w, p.h), hi = Math.max(p.w, p.h);
  return s.orient === "landscape" ? { w: hi, h: lo } : { w: lo, h: hi };
}

export const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The script that runs inside the print window. Kept as a plain string so it can be embedded as-is.
const PAGINATE = `
(function () {
  var root = document.getElementById("sheets"), sheets = [];
  var hdr = document.getElementById("tpl-hdr").innerHTML, ftr = document.getElementById("tpl-ftr").innerHTML;
  function newSheet(doc, sub) {
    var s = document.createElement("div"); s.className = "sheet";
    s.innerHTML = '<div class="hdr">' + hdr + '</div><div class="body"></div><div class="ftr">' + ftr + '</div>';
    s.querySelector(".docname").textContent = doc; s.querySelector(".docsub").textContent = sub;
    root.appendChild(s); sheets.push(s); return s;
  }
  function over(b) { return b.scrollHeight > b.clientHeight + 1; }
  function used(b) {
    var l = b.lastElementChild; if (!l) return 0;
    return l.offsetTop + l.offsetHeight + (parseFloat(getComputedStyle(l).marginBottom) || 0);
  }
  Array.prototype.slice.call(document.querySelectorAll("section.src")).forEach(function (src) {
    var doc = src.getAttribute("data-doc") || "", sub = src.getAttribute("data-sub") || "";
    var sheet = newSheet(doc, sub), body = sheet.querySelector(".body"), force = false, pendingH2 = null;
    function fresh() { sheet = newSheet(doc, sub); body = sheet.querySelector(".body"); }
    function empty() { return !body.firstElementChild; }
    var kids = Array.prototype.slice.call(src.children);
    kids.forEach(function (node, i) {
      if (force && !empty()) fresh(); force = false;
      if (node.classList.contains("plotfit")) {
        if (!empty() && body.clientHeight - used(body) < 170) fresh();
        var rem = body.clientHeight - used(body) - 6, keep = node.hasAttribute("data-keep"), h = rem;
        if (keep) {   // leave room for what follows (heading + table) so a plot and its table share a page where they can
          var m = document.createElement("div"); m.style.cssText = "position:absolute;visibility:hidden;left:-9999px;top:0;width:" + body.clientWidth + "px";
          kids.slice(i + 1).forEach(function (k) { m.appendChild(k.cloneNode(true)); });
          document.body.appendChild(m); var rest = m.offsetHeight + 8; document.body.removeChild(m);
          h = Math.max(rem * 0.45, rem - rest);
        }
        var ar = parseFloat(node.getAttribute("data-aspect"));   // a cropped plot: no taller than its own shape needs at full width
        if (ar > 0) h = Math.min(h, body.clientWidth / ar);
        node.style.height = Math.max(120, h) + "px"; body.appendChild(node);
        force = !keep; pendingH2 = null; return;
      }
      var isTable = node.tagName === "TABLE";
      if (isTable || node.hasAttribute("data-split")) {   // a table splits by row, a data-split block (grid of cards etc.) by child
        var thead = isTable ? node.querySelector("thead") : null;
        var rows = isTable ? Array.prototype.slice.call(node.querySelectorAll("tbody > tr")) : Array.prototype.slice.call(node.children);
        var shell = function () {
          var t = node.cloneNode(false); if (thead) t.appendChild(thead.cloneNode(true));
          if (!isTable) return { t: t, tb: t };
          var tb = document.createElement("tbody"); t.appendChild(tb); return { t: t, tb: tb };
        };
        var cur = shell(), n = 0; body.appendChild(cur.t);
        rows.forEach(function (r) {
          cur.tb.appendChild(r);
          if (!over(body)) { n++; return; }
          cur.tb.removeChild(r);
          if (n === 0) {
            body.removeChild(cur.t);
            if (pendingH2 && pendingH2.parentNode === body) body.removeChild(pendingH2);
            if (!empty()) fresh();
            if (pendingH2) body.appendChild(pendingH2);
          } else fresh();
          cur = shell(); body.appendChild(cur.t); cur.tb.appendChild(r); n = 1;
        });
        pendingH2 = null; return;
      }
      var had = !empty(); body.appendChild(node);
      if (had && over(body)) { body.removeChild(node); fresh(); body.appendChild(node); }
      pendingH2 = node.tagName === "H2" ? node : null;
    });
  });
  var total = sheets.length;
  sheets.forEach(function (s, i) { s.querySelector(".pgno").textContent = "Page " + (i + 1) + " of " + total; });
  document.body.className += " ready"; document.title = document.title;
})();
`;

// sections: [{ doc: "DESIGN PLOT", sub: "Stage & lighting", html: "<div class='summary'>..</div><div class='plotfit'>..</div><h2>..</h2><table>..</table>" }]
// Top-level nodes in html are the paginated units: a TABLE splits by row, .plotfit fills the rest of its sheet, anything else stays whole.
export function buildPrintDoc({ title, sections, projectInfo = {}, roles = "design", stageW, stageH, logo = "", settings, now, css = "" }) {
  const dims = paperDims(settings), orient = normalizePrint(settings).orient;
  const date = now || new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const pi = projectInfo || {};
  const show = escHtml(pi.title || "Untitled Production"), venue = escHtml(pi.venue || "");
  const f = (n) => Number(n.toFixed(4));
  const team = rolesFor(roles, pi);   // title-block roles for this kind of paperwork
  const hasSize = stageW != null && stageH != null, nCells = team.length + (hasSize ? 3 : 2);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escHtml(title)} — ${show}</title>
<style>
  @page { size: ${f(dims.w)}in ${f(dims.h)}in; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #777; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 10pt; color: #111; padding: 16px 0; }
  .sheet { width: ${f(dims.w)}in; height: ${f(dims.h - 0.02)}in; margin: 0 auto 16px; padding: 0.35in 0.4in 0.3in; background: #fff;
           display: flex; flex-direction: column; overflow: hidden; break-after: page; page-break-after: always; box-shadow: 0 2px 10px rgba(0,0,0,.4); }
  .hdr { flex: none; display: flex; border: 1.5px solid #222; margin-bottom: 10px; }
  .hdr .show { flex: 1; min-width: 0; padding: 6px 10px; border-right: 1px solid #222; }
  .hdr h1 { font-size: 14pt; font-weight: 900; letter-spacing: .5px; line-height: 1.15; }
  .hdr .vs { font-size: 8.5pt; color: #555; margin-top: 1px; }
  .hdr .meta { display: grid; grid-template-columns: repeat(${orient === "landscape" ? nCells : Math.min(3, nCells)}, auto); border-right: 1px solid #222; }
${orient === "portrait" ? `  .hdr { flex-wrap: wrap; }
  .hdr .show { flex: 1 1 60%; border-right: 1px solid #222; }
  .hdr .doc { order: 2; }
  .hdr .meta { order: 3; flex: 1 0 100%; grid-template-columns: repeat(${nCells}, 1fr); border-top: 1px solid #222; border-right: none; }
  .hdr .docname { font-size: 13pt; }
` : ""}  .hdr .mc { padding: 3px 9px; border-right: 1px solid #ccc; border-bottom: 1px solid #ccc; }
  .hdr .mk { font-size: 6.5pt; text-transform: uppercase; letter-spacing: 1px; color: #888; }
  .hdr .mv { font-size: 8.5pt; font-weight: bold; white-space: nowrap; }
  .hdr .doc { padding: 5px 12px; text-align: right; display: flex; flex-direction: column; justify-content: center; min-width: 1.5in; }
  .hdr .docsub { font-size: 7pt; text-transform: uppercase; letter-spacing: 1px; color: #888; }
  .hdr .docname { font-size: 15pt; font-weight: 900; line-height: 1.1; }
  .body { flex: 1; min-height: 0; overflow: hidden; position: relative; }
  .ftr { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; padding-top: 6px;
         border-top: 1px solid #ccc; font-size: 7.5pt; color: #777; }
  .ftr .lg { display: flex; align-items: center; gap: 10px; flex: none; }
  .ftr .logo { display: block; height: 26px; flex: none; }
  .ftr .logo svg { display: block; height: 26px; width: auto; }
  .ftr .mid { flex: 1; text-align: center; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ftr .pgno { flex: none; font-weight: bold; }

  h2 { font-size: 11pt; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px; border-bottom: 2px solid #222; padding-bottom: 4px; margin: 14px 0 8px; }
  h2:first-child { margin-top: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-bottom: 12px; }
  th { background: #222; color: #fff; padding: 5px 7px; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .5px; border: 1px solid #222; }
  td { padding: 4px 7px; border: 1px solid #ccc; vertical-align: middle; }
  tr:nth-child(even) td { background: #f8f8f8; }
  tr.grp td { background: #e4e4e4; font-weight: 900; text-transform: uppercase; letter-spacing: .5px; font-size: 8pt; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  .summary { display: flex; gap: 14px; margin-bottom: 12px; flex-wrap: wrap; }
  .stat { border: 1px solid #ddd; border-radius: 4px; padding: 6px 14px; text-align: center; min-width: 90px; }
  .stat .n { font-size: 16pt; font-weight: 900; color: #222; }
  .stat .k { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .5px; color: #888; margin-top: 2px; }
  .gel-legend { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .gel-chip { display: flex; align-items: center; gap: 5px; padding: 3px 8px; border: 1px solid #ddd; border-radius: 3px; font-size: 8pt; }
  .gel-dot { width: 14px; height: 14px; border-radius: 50%; border: 1px solid #555; }
  .plotfit { width: 100%; }
  .plot-frame { border: 1px solid #222; border-radius: 4px; overflow: hidden; background: #0B0E11; height: 100%; }
  .plot-frame svg { display: block; width: 100%; height: 100%; }
  .print-btn { position: fixed; top: 12px; right: 12px; background: #CC8530; color: #1D2127; border: none; padding: 10px 20px; border-radius: 6px;
               font-size: 11pt; cursor: pointer; font-weight: bold; z-index: 999; }
  ${css}
  @media print {
    html, body { background: #fff; padding: 0; }
    .sheet { margin: 0; box-shadow: none; }
    .sheet:last-child { break-after: auto; page-break-after: auto; }
    .no-print, template { display: none !important; }
  }
</style>
</head>
<body>
<button class="print-btn no-print" onclick="window.print()">Print / Save PDF</button>
<div id="sheets"></div>
<template id="tpl-hdr">
  <div class="show"><h1>${show}</h1><div class="vs">${venue}</div></div>
  <div class="meta">
    ${team.map((r) => `<div class="mc"><div class="mk">${escHtml(r.label)}</div><div class="mv">${escHtml(r.name || "—")}</div></div>`).join("")}
    ${hasSize ? `<div class="mc"><div class="mk">Stage size</div><div class="mv">${escHtml(stageW)}' × ${escHtml(stageH)}'</div></div>` : ""}
    <div class="mc"><div class="mk">Date</div><div class="mv">${escHtml(date)}</div></div>
    <div class="mc"><div class="mk">Revision</div><div class="mv">${escHtml(pi.revision || "1")}</div></div>
  </div>
  <div class="doc"><div class="docsub"></div><div class="docname"></div></div>
</template>
<template id="tpl-ftr">
  <span class="lg"><span class="logo">${logo}</span><span>Generated ${escHtml(date)}</span></span>
  <span class="mid">${show}${venue ? " | " + venue : ""}</span>
  <span class="pgno"></span>
</template>
${sections.map((s) => `<section class="src" hidden data-doc="${escHtml(s.doc)}" data-sub="${escHtml(s.sub || "")}">${s.html}</section>`).join("\n")}
<script>${PAGINATE}</script>
</body>
</html>`;
}

// Opens the finished document in a new tab. Returns false if the browser blocked the pop-up.
export function openPrintDoc(html) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  return true;
}
