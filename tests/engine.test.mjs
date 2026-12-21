import assert from "node:assert/strict";
import { buildAll, planAll, DEFAULT_SHOP, ftIn, cutListCSV, stageProgress, BUILD_STAGES, templateOptions } from "../src/construction.js";
import { sheetsDXF } from "../src/constructionDXF.js";
import { svgIso, boxes3D, stepFigures, svgPiece, printHTML } from "../src/constructionDraw.js";
const G = 20;
const shop = JSON.parse(JSON.stringify(DEFAULT_SHOP));
const S = (id, type, wFt, hFt, extra = {}) => ({ id, type, category: "set", layer: "set", label: type, w: wFt * G, h: hFt * G, ...extra });
const q = (pc, key) => pc.lumber.concat(pc.sheets).find((p) => p.key === key);

// 1) Broadway flat 4x8, 1x3: stiles 2@96, rails 2@43, toggle 1@43, 4 corner blocks, 2 keystones
let r = buildAll([S("a", "flat", 0.2, 4, { construction: { heightIn: 96 } })], shop, G);
let p = r.pieces[0];
assert.equal(p.template, "broadway_flat");
assert.deepEqual([q(p,"stile").len,q(p,"stile").qty],[96,2]);
assert.deepEqual([q(p,"rail").len,q(p,"rail").qty],[43,2]);
assert.deepEqual([q(p,"toggle").len,q(p,"toggle").qty],[43,1]);
assert.equal(q(p,"cblk").qty,4); assert.equal(q(p,"kstn").qty,2);
console.log("broadway ok", p.dims);

// 2) Hollywood: rails/toggles 46.5, 3 toggles, one facing sheet 48x96
r = buildAll([S("a","flat",0.2,4,{construction:{template:"hollywood_flat"}})], shop, G); p = r.pieces[0];
assert.equal(q(p,"rail").len,46.5); assert.equal(q(p,"toggle").qty,3);
assert.deepEqual([q(p,"face").w,q(p,"face").h,q(p,"face").qty],[48,96,1]);
console.log("hollywood ok");

// 3) Plan: Broadway 4x8 -> 2 stiles need 10' stock (96+kerf+trim > 96), rails fit a 12'
r = buildAll([S("a","flat",0.2,4)], shop, G);
let plan = planAll(r, shop); const l = plan.lumber[0];
console.log("buy", JSON.stringify(l.byStock), "waste%", l.wastePct);
assert.equal(l.bad.length,0); assert.ok(l.boards.every(b=>b.cuts.every(c=>c.len>0)));

// 4) Platform 4x8 @ 24" : 6 legs, 5 joists, rim 2x96 + 2x45, deck 1 sheet
r = buildAll([S("p","platform",8,4,{elevation:24})], shop, G); p = r.pieces[0];
assert.equal(q(p,"rimL").len,96); assert.equal(q(p,"rimS").len,45); assert.equal(q(p,"joist").qty,5);
assert.equal(q(p,"leg").qty,6); assert.equal(q(p,"leg").len,24-0.75-3.5);
assert.equal(q(p,"deck").qty,1);
console.log("platform ok", p.dims, p.warnings);
// platform below frame depth -> warning, no legs
r = buildAll([S("p","platform",4,4,{elevation:4})], shop, G); assert.ok(r.pieces[0].warnings.length===1 && !q(r.pieces[0],"leg"));

// 5) Stairs 24" rise, 3 wide: ceil(24/7.75)=4 risers, 3 treads, stringers 2 (<=36)
r = buildAll([S("s","stairs",3,2.5,{elevation:24})], shop, G); p = r.pieces[0];
assert.equal(q(p,"tread").qty,3); assert.equal(q(p,"riser").qty,4); assert.equal(q(p,"stringer").qty,2);
console.log("stairs ok", p.warnings, p.dims);

// 6) Door flat 6' wide with 36x80 opening
r = buildAll([S("d","door_flat",0.2,6)], shop, G); p = r.pieces[0];
console.log("door", p.lumber.map(x=>`${x.letter}:${x.name} ${x.qty}@${ftIn(x.len)}`).join(" | "), p.warnings);
assert.ok(q(p,"jack")); 
// narrow door flat warns
r = buildAll([S("d","door_flat",0.2,4)], shop, G); console.log("door4", r.pieces[0].warnings);

// 7) Wall run 12' -> 3 flats of 48"
r = buildAll([{ id:"w", type:"wall", category:"set", layer:"set", x1:0,y1:0,x2:12*G,y2:0, label:"Wall" }], shop, G); p = r.pieces[0];
assert.equal(p.mult,3); assert.equal(q(p,"stile").qty,6);
console.log("wall ok", p.dims);

// 8) Mixed production + sheets + csv
r = buildAll([S("a","flat",0.2,4),S("b","flat",0.2,4),S("c","platform",8,4,{elevation:12}),S("t","table",3,2)], shop, G);
plan = planAll(r, shop);
console.log("pieces", r.pieces.map(x=>x.id).join(","), "others", r.others.map(o=>o.reason));
console.log("lumber", plan.lumber.map(x=>`${x.material}: ${JSON.stringify(x.byStock)} waste ${x.wastePct}%`));
console.log("sheets", plan.sheets.map(x=>`${x.material}: ${x.count} util ${x.utilPct}%`));
assert.ok(cutListCSV(r, plan).split("\n").length > 5);
assert.equal(ftIn(46.5), `3'-10 1/2"`); assert.equal(ftIn(0.75), `3/4"`); assert.equal(ftIn(6), `6"`); assert.equal(ftIn(0), `0"`); assert.equal(ftIn(121.75), `10'-1 3/4"`); assert.equal(ftIn(96), `8'-0"`);

// 9) Assembly steps: every piece has steps, no unresolved {tokens}, letters resolved
r = buildAll([S("a","flat",0.2,4),S("h","flat",0.2,4,{construction:{template:"hollywood_flat"}}),S("d","door_flat",0.2,6),S("p","platform",8,4,{elevation:24}),S("s","stairs",3,2.5,{elevation:24})], shop, G);
for (const pc of r.pieces) { assert.ok(pc.steps.length >= 5, pc.id); pc.steps.forEach(st => assert.ok(!/[{}]/.test(st.text), st.text)); }
assert.ok(/\[[A-Z]\]/.test(r.pieces[0].steps[1].text));
console.log("steps ok:", r.pieces[0].steps.map(s=>s.text.slice(0,40)).join(" | "));

// 10) Wagon: casters, legs shortened by caster height
r = buildAll([S("w","platform",8,4,{elevation:24,construction:{template:"wagon"}})], shop, G); p = r.pieces[0];
assert.equal(p.template,"wagon"); assert.equal(q(p,"leg").len,24-0.75-3.5-4); assert.equal(q(p,"leg").qty,4);
assert.equal(p.misc.find(m=>/casters$/.test(m.name)).qty,4);
r = buildAll([S("w","platform",12,4,{elevation:24,construction:{template:"wagon"}})], shop, G); assert.equal(r.pieces[0].misc.find(m=>/casters$/.test(m.name)).qty,6);
assert.equal(r.pieces[0].draw.nx*r.pieces[0].draw.ny,6);
r = buildAll([S("w","platform",4,4,{elevation:6,construction:{template:"wagon"}})], shop, G); assert.ok(r.pieces[0].warnings.length===1);

// 11) Triangle platform 8x6: hyp 10', joists every 16" shrinking, 3 corners + A>72 midpoint + hyp>96 midpoint = 5 legs
r = buildAll([S("t","triangle",8,6,{elevation:24})], shop, G); p = r.pieces[0];
assert.equal(p.template,"platform_tri"); assert.equal(q(p,"rimA").len,96); assert.equal(q(p,"rimH").len,120);
const js = p.lumber.filter(x=>/^j\d/.test(x.key)); assert.ok(js.length>=4); assert.ok(js[0].len>js[js.length-1].len);
assert.equal(q(p,"leg").qty,5); assert.equal(templateOptions({type:"platform"}).join(),"platform,wagon");
console.log("tri ok", p.dims, js.map(j=>j.len).join(","));
plan = planAll(r, shop); assert.equal(plan.lumber.reduce((n,l)=>n+l.bad.length,0),0);
assert.ok(svgPiece(p).includes("<polygon"));

// 12) Build status
const el = { construction: { stages: { cut: true, assembled: true } } };
assert.equal(stageProgress(el),2); assert.equal(stageProgress({}),0); assert.equal(BUILD_STAGES.length,4);

// 13) DXF
r = buildAll([S("a","flat",0.2,4),S("b","flat",0.2,4),S("c","platform",8,4,{elevation:12})], shop, G); plan = planAll(r, shop);
const dxf = sheetsDXF(plan, shop);
const nParts = plan.sheets.reduce((n,m)=>n+m.sheets.reduce((k,sh)=>k+sh.items.length,0),0), nSheets = plan.sheets.reduce((n,m)=>n+m.count,0);
assert.ok(dxf.startsWith("0\nSECTION")); assert.ok(dxf.trimEnd().endsWith("EOF"));
assert.equal(dxf.split("\n0\nPOLYLINE").length-1, nParts+nSheets);
assert.equal(dxf.split("\n0\nVERTEX").length-1, (nParts+nSheets)*4);
console.log("dxf ok", nSheets, "sheets", nParts, "parts", dxf.length, "bytes");

// 14) 3D + step figures + print doc
p = buildAll([S("p","platform",8,4,{elevation:24})], shop, G).pieces[0];
assert.ok(boxes3D(p).length > 12); assert.ok(svgIso(p,{explode:true,labels:true}).includes("<polygon"));
const figs = stepFigures(p); assert.equal(figs.length,p.steps.length); assert.ok(figs.some(f=>f.svg));
const doc = printHTML(buildAll([S("a","flat",0.2,4),S("p","platform",8,4,{elevation:24}),S("t","triangle",8,6,{elevation:24})],shop,G), plan, shop, {title:"T"});
assert.ok(doc.includes("BUILD STATUS") && doc.includes("Exploded view") && doc.includes("@page"));

// ── round 4 templates ──
// curved flat: chord 8 ft, depth 2 ft -> R = (48^2... ) check geometry
r = buildAll([S("c","curved_flat",8,2,{construction:{heightIn:96}})], shop, G); p = r.pieces[0];
assert.equal(p.template,"curved_flat");
const Rx = (96*96/4 + 24*24)/(2*24); assert.ok(Math.abs(p.draw.R-Rx)<1e-6, "radius");
assert.ok(p.draw.Larc>96 && p.draw.Larc<115);
assert.equal(q(p,"rib").qty, 5*1); // 96/24+1 = 5 ribs, chord fits one sheet
assert.ok(q(p,"skin")); assert.ok(svgPiece(p).includes("PLAN"));
console.log("curved ok R", p.draw.R.toFixed(1), "arc", p.draw.Larc.toFixed(1));
// wide curved flat splits ribs into segments
r = buildAll([S("c","curved_flat",14,3)], shop, G); p = r.pieces[0]; assert.equal(q(p,"rib").qty, 5*2);
// column
r = buildAll([S("k","column",2,2,{construction:{heightIn:96}})], shop, G); p = r.pieces[0];
assert.equal(p.template,"column"); assert.equal(q(p,"ring").qty,5); assert.equal(q(p,"stiff").qty,4);
assert.ok(svgPiece(p).includes("ELEVATION"));
console.log("column ok", p.dims);
// arch flat: door flat + 2 spandrels
r = buildAll([S("a","arch_flat",0.2,6,{construction:{heightIn:96,openW:36,openH:84}})], shop, G); p = r.pieces[0];
assert.equal(p.template,"arch_flat"); assert.deepEqual([q(p,"span").qty,q(p,"span").w,q(p,"span").h],[2,18,18]);
assert.ok(svgPiece(p).includes("<path"));
console.log("arch ok", p.dims);
// soft goods yardage: 12 ft traveler x 12 ft, 1.5x fullness, 54" fabric -> 4 panels x (144+8)" = 16.9 yd +5% -> 17.5 yd
r = buildAll([S("t","traveler",12,0.4,{layer:"softgoods"})], shop, G); p = r.pieces[0];
assert.equal(p.template,"softgoods"); assert.equal(p.draw.panels, Math.ceil(144*1.5/53));
const fab = p.misc.find(m=>m.unit==="yd"); assert.equal(fab.qty, Math.ceil(p.draw.panels*152/36*1.05*2)/2);
r = buildAll([S("b","backdrop",10,0.2)], shop, G); assert.equal(r.pieces[0].draw.full,1);
console.log("soft ok", fab.qty,"yd");
// stairs + triangle now have exploded views and step pictures
r = buildAll([S("s","stairs",3,2.5,{construction:{heightIn:24}})], shop, G); p = r.pieces[0];
assert.ok(boxes3D(p).length>10); assert.ok(svgIso(p,{explode:true,labels:true}).includes("<polygon"));
assert.ok(stepFigures(p).filter(s=>s.svg).length>=3);
r = buildAll([S("t","tri_platform",8,6,{construction:{heightIn:24}})], shop, G); p = r.pieces[0];
assert.ok(boxes3D(p).some(b=>b.poly)); assert.ok(svgIso(p,{explode:true,labels:true}).length>500);
assert.ok(stepFigures(p).filter(s=>s.svg).length>=4);
console.log("exploded stairs+tri ok");
// whole print doc with every new type
const all=buildAll([S("a","flat",0.2,4),S("c","curved_flat",8,2),S("k","column",2,2),S("d","arch_flat",0.2,6),S("t","traveler",12,0.4,{layer:"softgoods"})],shop,G);
const pl=planAll(all,shop); assert.ok(printHTML(all,pl,shop,{title:"x"}).length>5000);
assert.ok(pl.misc.some(m=>m.unit==="yd"));
console.log("ALL PASS");

// options replace hard-coded rules
{
  const s2 = JSON.parse(JSON.stringify(DEFAULT_SHOP));
  const plat = (sh, h=30) => buildAll([S("p","platform",8,4,{construction:{heightIn:h}})], sh, G).pieces[0];
  const base = plat(s2); const baseLegs = q(base,"leg").qty, baseBr = q(base,"braceL");
  assert.ok(baseBr && baseBr.material==="1x4");
  s2.braceLegs=false; assert.equal(q(plat(s2),"braceL"), undefined);
  s2.braceLegs=true; s2.braceLumber="2x4"; assert.equal(q(plat(s2),"braceL").material,"2x4");
  s2.braceMinHeight=48; assert.equal(q(plat(s2),"braceL"), undefined);
  s2.braceMinHeight=24; s2.legSpacing=24; assert.ok(q(plat(s2),"leg").qty > baseLegs);
  const s3 = JSON.parse(JSON.stringify(DEFAULT_SHOP)); s3.stringerNarrow=24; s3.stringerSpacing=12;
  const st = (sh)=>buildAll([S("s","stairs",3,2.5,{construction:{heightIn:24}})], sh, G).pieces[0];
  assert.equal(q(st(DEFAULT_SHOP),"stringer").qty,2); assert.equal(q(st(s3),"stringer").qty,Math.ceil(36/12)+1);
  const s4 = JSON.parse(JSON.stringify(DEFAULT_SHOP)); s4.cornerBlock=8; s4.stiffenerCount=6; s4.fabricWaste=10;
  assert.equal(q(buildAll([S("a","flat",0.2,4)],s4,G).pieces[0],"cblk").w,8);
  assert.equal(q(buildAll([S("k","column",2,2)],s4,G).pieces[0],"stiff").qty,6);
  const yd=(sh)=>buildAll([S("t","traveler",12,0.4,{layer:"softgoods"})],sh,G).pieces[0].misc.find(m=>m.unit==="yd").qty;
  assert.ok(yd(s4) > yd(DEFAULT_SHOP));
  console.log("options ok");
}

{
  const { partsDXF, partShapes } = await import("../src/constructionDXF.js");
  const all = buildAll([S("c","curved_flat",8,2),S("k","column",2,2),S("a","arch_flat",0.2,6,{construction:{openW:36,openH:84}}),S("t","tri_platform",8,6,{construction:{heightIn:24}})],shop,G);
  const dxf = partsDXF(all);
  const nPoly = (dxf.match(/POLYLINE/g)||[]).length;
  // curved: 5 ribs x 2 segments = 10; column: 5 rings x 2 (outer+inner) = 10; arch: 2 spandrels; tri: blank + cut = 2; plus deck? count >= 24
  assert.ok(nPoly >= 24, "polylines "+nPoly);
  assert.ok(dxf.includes("EOF") && dxf.includes("LAYER"));
  const rib = all.pieces[0].sheets.find(s=>s.key==="rib"), sh = partShapes(all.pieces[0], {...rib, segIndex:0});
  assert.ok(Math.abs(sh.w - 96) < 0.6 && sh.h > 22 && sh.h < 30, `rib shape ${sh.w} x ${sh.h}`);
  console.log("part DXF ok", nPoly, "polylines; rib", sh.w.toFixed(1), "x", sh.h.toFixed(1));
}
console.log("ALL PASS 3");

// scenes and shift list
{
  const { syncScene, applyScene, computeShifts, shiftCSV, isMoving } = await import("../src/scenes.js");
  const els = [{ id: "w", type: "platform", category: "set", label: "Wagon A", motion: "moving", x: 100, y: 200, rotation: 0 }, { id: "p", type: "flat", category: "set", label: "Flat", x: 50, y: 50 }, { id: "b", type: "batten", category: "batten", label: "1E", motion: "moving", trim: 18 }];
  let scenes = [{ id: "s1", act: "1", scene: "1", name: "Kitchen", pose: {} }, { id: "s2", act: "1", scene: "2", name: "Garden", cue: "Q14", crew: "A, B", pose: {} }];
  scenes = syncScene(scenes, "s1", els);
  assert.deepEqual(Object.keys(scenes[0].pose).sort(), ["b", "w"]);
  assert.equal(syncScene(scenes, "s1", els), scenes, "no change keeps the same array");
  assert.deepEqual(Object.keys(scenes[1].pose).sort(), ["b", "w"], "flagging a piece backfills other scenes");
  const moved = els.map((e) => (e.id === "w" ? { ...e, x: 400, rotation: 90 } : e.id === "b" ? { ...e, trim: 30 } : e));
  scenes = syncScene(scenes, "s2", moved);
  const back = applyScene(moved, scenes[0]);
  assert.equal(back.find((e) => e.id === "w").x, 100); assert.equal(back.find((e) => e.id === "p").x, 50);
  const sh = computeShifts(scenes, els, 36, 27, 20);
  assert.equal(sh.length, 1); assert.deepEqual(sh[0].rows.map((r) => r.action).sort(), ["Fly", "Shift"]);
  assert.ok(shiftCSV(sh).includes("Q14") && shiftCSV(sh).includes("Wagon A"));
  assert.ok(isMoving(els[0]) && !isMoving(els[1]));
  console.log("scenes ok", sh[0].rows.map((r) => r.name + ": " + r.from + " -> " + r.to).join(" | "));
}
{
  const pr = buildAll([{id:"p1",category:"set",type:"practical_table",x:0,y:0,w:12,h:12,construction:{watts:25,channel:"12"}}], shop, G).pieces[0];
  assert.equal(pr.template,"practical"); assert.ok(pr.id.startsWith("PR-"));
  assert.ok(pr.misc.some(m=>/Bulb/.test(m.name)&&m.note==="25 W")); assert.ok(pr.misc.some(m=>m.name==="Inline dimmer"));
  assert.ok(pr.notes.some(n=>/channel 12/.test(n)));
}
{
  const f = buildAll([{id:"f1",category:"set",type:"flat",x:0,y:0,w:80,h:4,height:120}], shop, G).pieces[0];
  assert.ok(/10'/.test(f.dims) || /120|10'-0/.test(f.dims), "flat uses el.height: "+f.dims);
}
console.log("ALL PASS 4");

// Door / arch flat openings (shared by the plan, 3D and Build)
{
  const { getOpening } = await import("../src/openings.js");
  const door = { type: "door_flat", w: 4, h: 80, height: 0 };   // 4' long (vertical on the plan), 4" thick = 0.2 ft
  let o = getOpening(door, DEFAULT_SHOP);
  assert.equal(o.len, 48); assert.equal(o.vertical, true);
  assert.equal(DEFAULT_SHOP.doorW, 32, "shop door default is a 32 in door");
  assert.equal(o.openW, 32); assert.equal(o.openH, 80); assert.equal(o.side, 8, "8 in of flat each side of a 32 in door in a 4' flat");
  o = getOpening({ ...door, construction: { openW: 60 } }, DEFAULT_SHOP);
  assert.equal(o.openW, 48, "opening can't be wider than the flat");
  o = getOpening({ type: "arch_flat", w: 4, h: 120, construction: { openW: 36, openH: 84 } }, DEFAULT_SHOP);
  assert.equal(o.arch, true); assert.equal(o.rise, 18, "default arch rise is half the width"); assert.equal(o.side, 18);
  o = getOpening({ type: "arch_flat", w: 4, h: 120, construction: { openW: 36, openH: 40, archRise: 60 } }, DEFAULT_SHOP);
  assert.equal(o.rise, 34, "rise leaves 6 in of straight leg, as the Build dialog does");
  console.log("ALL PASS openings");
}

// 3D fixture models point their lens along the aim direction
{
  const THREE = await import("three");
  const { buildFixture } = await import("../src/fixtures3d.js");
  const base = { color: "#ffdd44", gel: "#ffffff", W: 1, D: 1, hung: true };
  const aimed = (type, tgt) => {
    const f = buildFixture({ rotation: 0 }, { ...base, type, pos: new THREE.Vector3(10, 18, 10), tgt });
    f.group.updateMatrixWorld(true);
    const tilt = f.group.children[0], d = new THREE.Vector3(0, -1, 0).transformDirection(tilt.matrixWorld);
    return { f, d };
  };
  for (const type of ["ellipsoidal", "fresnel", "par", "led_wash", "strobe", "moving_head", "strip_light", "spotlight"]) {
    const tgt = new THREE.Vector3(14, 5.5, 20), { f, d } = aimed(type, tgt);
    const want = tgt.clone().sub(f.group.position).normalize();
    assert.ok(d.distanceTo(want) < 1e-6, `${type} lens points at the aim point`);
    assert.ok(f.apex.distanceTo(f.group.position) > 0.2, `${type} lens is in front of the pivot`);
  }
  const { d } = aimed("ellipsoidal", null); assert.ok(Math.abs(d.y + 1) < 1e-6, "no aim point = straight down");
  const { f: hz } = aimed("hazer", new THREE.Vector3(14, 5.5, 20)); assert.ok(Math.abs(hz.dir.y + 1) < 1e-6, "a hazer never tilts");
  const fl = buildFixture({}, { ...base, type: "ellipsoidal", hung: false, pos: new THREE.Vector3(0, 0.5, 0), tgt: null });
  assert.ok(fl.group.position.y >= 1.1, "a floor-mounted fixture sits on a stand above the floor");
  console.log("ALL PASS fixtures3d");
}

// 3D furniture models stay inside the piece's footprint and height
{
  const THREE = await import("three");
  const { buildFurniture, hasFurniture } = await import("../src/furniture3d.js");
  const cases = { chair: [2, 2, 18], table: [5, 2.5, 30], round_table: [5, 5, 30], stool: [2, 2, 24], sofa: [6.7, 2.7, 32], bed: [5, 6.7, 24], podium: [2.5, 2.5, 42], column: [3.3, 3.3, 96], window: [4, 0.4, 48], door: [3, 0.4, 80] };
  for (const [type, [W, D, hIn]] of Object.entries(cases)) {
    assert.ok(hasFurniture(type), `${type} has a model`);
    const parts = buildFurniture(type, { W, D, hIn, color: "#886644" });
    assert.ok(parts.length >= 3, `${type} is built from several parts`);
    const box = new THREE.Box3(); parts.forEach((m) => { m.updateMatrixWorld(true); box.expandByObject(m); });
    assert.ok(box.min.y > -0.3 && box.min.y < 0.2, `${type} sits on the floor (min y ${box.min.y.toFixed(2)})`);
    const pad = type === "window" ? 0.45 : type === "bed" ? 0.2 : 0.35;
    assert.ok(box.max.x - box.min.x <= W + pad && box.max.z - box.min.z <= D + pad + (type === "bed" || type === "podium" ? 0.3 : 0), `${type} stays within its footprint`);
    const tall = box.max.y * 12, extra = { chair: 1.9, bed: 1.6, podium: 1.15, window: 1.0, sofa: 1.0, door: 1.0, table: 1.0, round_table: 1.0, stool: 1.0, column: 1.0 }[type];
    assert.ok(tall <= hIn * extra + 8 && tall >= hIn * 0.6, `${type} height ${tall.toFixed(0)} in is near ${hIn} in`);
  }
  assert.equal(hasFurniture("flat"), false); assert.equal(buildFurniture("flat", {}), null);
  console.log("ALL PASS furniture3d");
}

{
  const { parseFtIn, fmtFtIn } = await import("../src/units.js");
  const close = (a, b) => Math.abs(a - b) < 1e-6;
  assert.ok(close(parseFtIn(`6.25"`), 6.25 / 12), "decimal inches parse");
  assert.ok(close(parseFtIn(`3' 6.3"`), 3 + 6.3 / 12), "feet plus decimal inches parse");
  assert.equal(fmtFtIn(6.3 / 12), `6.3"`);
  assert.equal(fmtFtIn(3 + 6.3 / 12), `3'-6.3"`);
  assert.equal(fmtFtIn(3.5), `3'-6"`);
  assert.equal(fmtFtIn(6.25 / 12), `6 1/4"`);
  assert.ok(close(parseFtIn(fmtFtIn(3 + 6.3 / 12)), 3 + 6.3 / 12), "decimal offset round-trips");
  assert.equal(fmtFtIn(0), `0'`);
  console.log("ALL PASS decimal offsets");
}
{
  const { parseFtIn, fmtFtIn } = await import("../src/units.js");
  for (const ft of [3.5, 8.5, 10 + 3 / 12, 2 + 7.5 / 12, 0.5]) assert.ok(Math.abs(parseFtIn(fmtFtIn(ft)) - ft) < 1e-6, `${fmtFtIn(ft)} round-trips`);
  assert.ok(Math.abs(parseFtIn("8'6\"") - 8.5) < 1e-6 && Math.abs(parseFtIn("8-6") - 8.5) < 1e-6 && Math.abs(parseFtIn("-3'") + 3) < 1e-6);
  console.log("ALL PASS ft-in round trip");
}

{
  const { stageHeightIn, stageHeightFt, zoneHeightFt, floorHeightAt } = await import("../src/heights.js");
  assert.equal(stageHeightIn({ config: "burgdorff" }), 24, "old Burgdorff venue keeps 24 in");
  assert.equal(stageHeightIn({ config: "other" }), 0, "old non-Burgdorff venue starts at floor level");
  assert.equal(stageHeightIn({ config: "other", stageHeightIn: 36 }), 36);
  assert.equal(stageHeightFt({ stageHeightIn: 24 }), 2);
  assert.equal(zoneHeightFt({ heightIn: 18 }), 1.5);
  assert.equal(zoneHeightFt({}), 0);
  const v = { stageHeightIn: 24, stageOffX: 10, stageOffY: 12, audience: [{ x: 10, y: 30, w: 20, h: 10, heightIn: 12 }, { x: 10, y: 40, w: 20, h: 10, heightIn: 24 }] };
  assert.equal(floorHeightAt(v, 5, 5, true), 2, "on the stage");
  assert.equal(floorHeightAt(v, 5, 20, false), 1, "front zone");
  assert.equal(floorHeightAt(v, 5, 30, false), 2, "raised back zone");
  assert.equal(floorHeightAt(v, -9, 0, false), 0, "plain room floor");
  const { buildMVRxml } = await import("../src/mvr.js");
  const el = [{ id: "a", type: "source4", category: "lighting", x: 100, y: 100, z: 10, mount: "free" }];
  const mm = (floor) => { const all = [...buildMVRxml(el, { floorFt: floor }).matchAll(/<Matrix>.*?\{[^,}]*,[^,}]*,([-\d.]+)\}<\/Matrix>/g)]; return +all[all.length - 1][1]; };
  assert.ok(Math.abs(mm(2) - mm(0) - 2 * 304.8) < 0.01, "MVR lifts fixtures by the stage height");
  console.log("ALL PASS heights");
}

{
  const { chairLayout } = await import("../src/seatingLayout.js");
  // 28 ft wide, 8 ft deep: 36" aisles each side leave 22 ft = 13 chairs of 20" per row; 36" rows give 2 rows
  let L = chairLayout({ w: 28, h: 8 });
  assert.equal(L.perRow, 13); assert.equal(L.rows, 2); assert.equal(L.capacity, 26); assert.equal(L.total, 26);
  const xs = L.chairs.filter((c) => c.row === 0).map((c) => c.x);
  assert.ok(Math.abs(xs[0] - (3 + (22 - 13 * 20 / 12) / 2 + 10 / 12)) < 1e-6, "first chair sits inside the left aisle");
  assert.ok(Math.min(...xs) - 10 / 12 >= 3 - 1e-9 && Math.max(...xs) + 10 / 12 <= 25 + 1e-9, "chairs stay between the aisles");
  assert.ok(L.chairs.every((c) => c.z > 0 && c.z < 8), "chairs stay inside the zone depth");
  assert.ok(L.chairs.filter((c) => c.row === 0).every((c) => Math.abs(c.z - 1.5) < 1e-9), "front row is half a row pitch from the front edge");
  L = chairLayout({ w: 28, h: 8, seats: 20 });
  assert.equal(L.total, 20); assert.equal(L.chairs.filter((c) => c.row === 1).length, 7, "last row is partial and centred");
  L = chairLayout({ w: 28, h: 8, seats: 100 }); assert.equal(L.total, 26); assert.equal(L.wanted, 100);
  L = chairLayout({ w: 5, h: 8 }); assert.equal(L.total, 0, "zone narrower than its aisles has no chairs");
  L = chairLayout({ w: 28, h: 8, chairWIn: 24, rowPitchIn: 48, aisleIn: 0 }); assert.equal(L.perRow, 14); assert.equal(L.rows, 2);
  const { buildZoneChairs } = await import("../src/seating3d.js");
  const m = buildZoneChairs({ w: 28, h: 8, seats: 10 }, 5, 7, 2);
  assert.ok(m && m.geometry.getAttribute("position").count > 0, "merged mesh built");
  m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
  assert.ok(bb.min.y >= 2 - 1e-6 && bb.max.y < 2 + 3.5, "chairs stand on the zone floor and are about 3 ft tall");
  assert.ok(bb.min.x >= 5 + 3 - 1e-6 && bb.max.x <= 5 + 25 + 1e-6 && bb.min.z >= 7 && bb.max.z <= 7 + 8, "chairs are inside the zone");
  assert.equal(buildZoneChairs({ w: 4, h: 8 }, 0, 0, 0), null);
  console.log("ALL PASS seating");
}

{
  const { resolveAccess, stageEdges, roomEdges, wallSegments, sliceAlong, pointAlong, polyLength, settled } = await import("../src/access.js");
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`);
  const venue = { roomW: 36, roomH: 32, stageOffX: 0, stageOffY: 0, vomitories: [] };
  // old fraction positions still work: 0.5 on a 36 ft south wall is the 18 ft mark
  let r = resolveAccess({ ...venue, vomitories: [{ wall: "S", pos: 0.5, w: 4 }] }, 36, 24)[0];
  near(r.center, 18, "legacy centre"); near(r.hIn, 84, "default height"); near(r.w, 4, "width");
  near(r.pts[0][0], 16, "opening start x"); near(r.pts[1][0], 20, "opening end x"); near(r.pts[0][1], 32, "south wall y");
  // feet position wins; ft from the SR corner on the north wall, offset moves the wall
  r = resolveAccess({ ...venue, stageOffX: 5, stageOffY: 3, vomitories: [{ wall: "N", posFt: 10, w: 6, hIn: 96 }] }, 36, 24)[0];
  near(r.pts[0][0], -5 + 7, "N wall start follows stage offset"); near(r.pts[0][1], -3, "N wall y"); near(r.hFt, 8, "height in ft");
  // west wall is measured from the upstage corner
  r = resolveAccess({ ...venue, vomitories: [{ wall: "W", posFt: 8, w: 4 }] }, 36, 24)[0]; near(r.pts[0][1], 6, "W wall start y"); near(r.pts[1][1], 10, "W wall end y");
  // clamped to stay on the wall
  r = resolveAccess({ ...venue, vomitories: [{ wall: "S", posFt: 35.5, w: 4 }] }, 36, 24)[0]; near(r.s1, 36, "kept on the wall");
  r = resolveAccess({ ...venue, vomitories: [{ wall: "S", posFt: 0, w: 100 }] }, 36, 24)[0]; near(r.w, 36, "wider than the wall is cut to the wall");
  // stage edges
  const plain = stageEdges({ ...venue }, 36, 24), names = plain.map((e) => e.label);
  assert.deepEqual(names.sort(), ["Downstage", "SL side", "SR side", "Upstage"].sort(), "plain stage has four named edges");
  const apron = stageEdges({ ...venue, curvedApron: true }, 36, 24);
  assert.ok(apron.some((e) => e.arc && e.label.includes("apron")), "curved apron is one edge");
  assert.equal(apron.filter((e) => e.arc).length, 1);
  const arcE = apron.find((e) => e.arc); assert.ok(arcE.length > 36, "arc is longer than its chord");
  const both = stageEdges({ ...venue, curvedApron: true, notch: true }, 36, 24);
  assert.equal(new Set(both.map((e) => e.label)).size, both.length, "edge names are unique");
  // an entrance on the curved apron follows the curve
  const ai = apron.findIndex((e) => e.arc);
  r = resolveAccess({ ...venue, curvedApron: true, vomitories: [{ host: "stage", edge: ai, posFt: arcE.length / 2, w: 6 }] }, 36, 24)[0];
  assert.ok(r.pts.length > 2, "opening bends with the apron"); near(polyLength(r.pts), 6, "opening is 6 ft along the curve") ;
  assert.ok(Math.abs(r.ctr.x - 18) < 0.1 && r.ctr.y > 24, "apron centre is downstage of the plasterline");
  // stage side edge, measured from its start
  const sr = plain.findIndex((e) => e.label === "SR side");
  r = resolveAccess({ ...venue, vomitories: [{ host: "stage", edge: sr, posFt: 12, w: 4 }] }, 36, 24)[0];
  near(Math.abs(r.ctr.x), 0, "SR side is at x=0"); assert.ok(r.ctr.y > 9.9 && r.ctr.y < 14.1 || r.ctr.y > 9.9);
  // wall boxes leave the opening open up to its height
  const segs = wallSegments(36, [{ s0: 16, s1: 20, hFt: 7 }], 22);
  assert.equal(segs.length, 3); near(segs[0].s1, 16, "left piece"); near(segs[1].y0, 7, "header starts at door height"); near(segs[2].s0, 20, "right piece");
  assert.deepEqual(wallSegments(10, [], 22), [{ s0: 0, s1: 10, y0: 0, y1: 22 }]);
  // editing stores feet and drops the old fraction
  const s = settled({ wall: "S", pos: 0.25, w: 4, label: "A" }, resolveAccess({ ...venue, vomitories: [{ wall: "S", pos: 0.25, w: 4 }] }, 36, 24)[0]);
  near(s.posFt, 9, "stored in feet"); assert.equal(s.pos, undefined); assert.equal(s.host, "room"); near(s.hIn, 84, "stored height");
  near(pointAlong([[0, 0], [10, 0]], 4).x, 4, "pointAlong"); near(sliceAlong([[0, 0], [10, 0]], 2, 5)[1][0], 5, "sliceAlong");
  console.log("ALL PASS access");
}

{
  const { aimTarget, tiltPatch, panPatch, aimPatch, beamInfo, patchCSV } = await import("../src/lighting.js");
  const { GRID } = await import("../src/constants.js");
  const { buildMVRxml } = await import("../src/mvr.js");
  const near = (a, b, m, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} vs ${b}`);
  const mk = (o) => ({ id: "a", type: "ellipsoidal", category: "lighting", x: 10 * GRID, y: 10 * GRID, z: 15.5, mount: "free", ...o });
  const E = (l) => [l];
  // no aim, no tilt: straight down
  let a = aimTarget(mk({}), E(mk({}))); near(a.tiltDeg, 90, "straight down"); near(a.dir[2], -1, "dir down");
  // aim 10 ft downstage and 10 ft down to head height: 45 degrees, pan 0
  let l = mk({ aim: { x: 10 * GRID, y: 20 * GRID } }); a = aimTarget(l, E(l));
  near(a.tiltDeg, 45, "tilt from the aim point"); near(a.panDeg, 0, "pan toward the audience"); near(a.tgt[2], 5.5, "lands at head height");
  // aim toward stage left (+x) is positive pan; toward SR is negative
  l = mk({ aim: { x: 20 * GRID, y: 10 * GRID } }); near(aimTarget(l, E(l)).panDeg, 90, "pan toward stage left", 0.01);
  l = mk({ aim: { x: 0, y: 10 * GRID } }); near(aimTarget(l, E(l)).panDeg, -90, "pan toward stage right", 0.01);
  // beamInfo is unchanged for an aimed fixture and an unaimed one
  l = mk({ z: 12, aim: { x: 10 * GRID + 10 * GRID, y: 10 * GRID + 10 * GRID } }); near(beamInfo(l, E(l)).throwFt, Math.hypot(Math.hypot(10, 10), 6.5), "throw with aim");
  l = mk({ z: 12 }); near(beamInfo(l, E(l)).throwFt, 6.5, "throw without aim");
  // typing a tilt moves the aim point: tilt 45 from 15.5 ft up lands 10 ft away on the pan line
  l = mk({ aim: { x: 10 * GRID, y: 30 * GRID } });
  let patch = tiltPatch(l, E(l), 45); near(patch.tilt, 45, "tilt stored"); near(patch.pan, 0, "pan kept");
  near(patch.aim.x / GRID, 10, "aim stays on the pan line"); near(patch.aim.y / GRID, 20, "aim lands 10 ft away");
  let l2 = { ...l, ...patch }; near(aimTarget(l2, E(l2)).tiltDeg, 45, "tilt reads back"); near(beamInfo(l2, E(l2)).run, 10, "run");
  // steeper tilt pulls the aim in, shallower pushes it out
  patch = tiltPatch(l, E(l), 60); near(patch.aim.y / GRID - 10, 10 / Math.tan(60 * Math.PI / 180), "60 degrees lands closer", 1e-6);
  // tilt on a fixture with no aim creates an aim point where the beam lands
  l = mk({}); patch = tiltPatch(l, E(l), 45); assert.ok(patch.aim, "aim created"); near(patch.aim.y / GRID, 10 + 10, "lands downstage");
  // a low fixture tilted down lands on the floor; level or upward tilt creates no aim
  l = mk({ z: 3 }); patch = tiltPatch(l, E(l), 30); near(patch.aim.y / GRID - 10, 3 / Math.tan(30 * Math.PI / 180), "floor landing", 1e-6);
  l = mk({}); patch = tiltPatch(l, E(l), 0); assert.equal(patch.aim, undefined, "level tilt has no landing"); l2 = { ...l, ...patch }; near(aimTarget(l2, E(l2)).dir[2], 0, "level beam");
  l = mk({}); patch = tiltPatch(l, E(l), -20); l2 = { ...l, ...patch }; assert.ok(aimTarget(l2, E(l2)).dir[2] > 0.3, "negative tilt points up");
  // pan swings the aim around the fixture at the same distance
  l = mk({ aim: { x: 10 * GRID, y: 20 * GRID } }); patch = panPatch(l, E(l), 90);
  near(patch.aim.x / GRID, 20, "pan 90 puts the aim toward SL", 1e-6); near(patch.aim.y / GRID, 10, "same distance", 1e-6);
  l2 = { ...l, ...patch }; near(aimTarget(l2, E(l2)).panDeg, 90, "pan reads back"); near(aimTarget(l2, E(l2)).tiltDeg, 45, "tilt is kept", 1e-6);
  // moving the aim point afterwards makes the aim decide again
  l = mk({ tilt: 30, pan: 0, aim: { x: 10 * GRID, y: 14 * GRID } }); l2 = { ...l, ...aimPatch({ x: 10 * GRID, y: 20 * GRID }) };
  near(aimTarget(l2, E(l2)).tiltDeg, 45, "aim point wins after it is edited");
  // pan is kept when the aim sits on the fixture (straight down)
  l = mk({ pan: 40, tilt: 90, aim: { x: 10 * GRID, y: 10 * GRID } }); near(aimTarget(l, E(l)).panDeg, 40, "pan kept at 90 degrees tilt");
  // MVR and CSV carry the new angle
  const m = buildMVRxml([mk({ tilt: 45, pan: 0, aim: { x: 10 * GRID, y: 20 * GRID } })]); assert.ok(m.includes("Fixture"), "mvr builds");
  const csv = patchCSV([mk({ aim: { x: 10 * GRID, y: 20 * GRID } })], () => "Ellipsoidal").split("\n");
  assert.ok(csv[0].includes("Tilt (deg)") && csv[1].includes('"45"') && csv[1].includes('"0"'), "csv has tilt and pan");
  console.log("ALL PASS tilt");
}

{
  const { sharedFields, fieldValue, applyBulk, lockedCount } = await import("../src/bulkProps.js");
  const { GRID } = await import("../src/constants.js");
  const { aimTarget } = await import("../src/lighting.js");
  const keys = (picked) => sharedFields(picked).map((f) => f.key);
  const fl = (id, o = {}) => ({ id, type: "flat", category: "set", layer: "set", x: 100, y: 100, w: 80, h: 10, rotation: 0, elevation: 0, ...o });
  const lt = (id, o = {}) => ({ id, type: "ellipsoidal", category: "lighting", layer: "lighting", x: 200, y: 200, z: 15.5, mount: "free", ...o });
  const els = [fl("f1", { color: "#111111" }), fl("f2", { color: "#222222", elevation: 12 }), lt("l1", { focusAngle: 26 }), lt("l2", { focusAngle: 36, aim: { x: 200, y: 300 } }),
    { id: "b1", type: "batten", category: "lighting", layer: "battens", x1: 0, y1: 50, x2: 400, y2: 50 }, { id: "w1", type: "wall", category: "set", layer: "set", x1: 0, y1: 0, x2: 100, y2: 0 }];
  const P = (...ids) => els.filter((e) => ids.includes(e.id));
  // only properties every selected element has are offered
  assert.ok(keys(P("f1", "f2")).includes("color") && keys(P("f1", "f2")).includes("elevation") && keys(P("f1", "f2")).includes("w"), "flats share size and colour");
  assert.ok(!keys(P("f1", "f2")).includes("gelCode"), "flats do not offer gel");
  assert.ok(keys(P("l1", "l2")).includes("gelCode") && keys(P("l1", "l2")).includes("tilt") && keys(P("l1", "l2")).includes("focusAngle"), "fixtures share lighting fields");
  const mixedSel = keys(P("f1", "l1")); assert.ok(mixedSel.includes("layer") && mixedSel.includes("label") && mixedSel.includes("notes"), "flat + fixture share layer, label, notes");
  assert.ok(!mixedSel.includes("gelCode") && !mixedSel.includes("elevation") && !mixedSel.includes("color"), "and nothing that only one of them has");
  assert.ok(keys(P("b1")).includes("trim") && keys(P("f1", "b1")).includes("layer") && !keys(P("f1", "b1")).includes("rotation"), "battens have no rotation");
  assert.ok(!keys(P("w1", "f1")).includes("rotation"), "walls cannot rotate here");
  assert.deepEqual(keys([]), []);
  // mixed values
  let v = fieldValue(sharedFields(P("l1", "l2")).find((f) => f.key === "focusAngle"), P("l1", "l2"), { elevation: els }); assert.equal(v.mixed, true);
  v = fieldValue(sharedFields(P("f1", "f2")).find((f) => f.key === "w"), P("f1", "f2"), {}); assert.equal(v.mixed, false); assert.ok(Math.abs(v.value - 80 / GRID) < 1e-9);
  v = fieldValue(sharedFields(P("f1", "f2")).find((f) => f.key === "elevation"), P("f1", "f2"), {}); assert.equal(v.mixed, true, "different elevations are mixed");
  // apply: every selected element changes, others do not
  let out = applyBulk(els, ["f1", "f2"], "elevation", 2); assert.equal(out.find((e) => e.id === "f1").elevation, 24); assert.equal(out.find((e) => e.id === "f2").elevation, 24);
  assert.equal(out.find((e) => e.id === "l1").elevation, undefined, "unselected elements are untouched"); assert.equal(els.find((e) => e.id === "f2").elevation, 12, "input is not mutated");
  out = applyBulk(els, ["f1", "f2"], "w", 6); assert.equal(out.find((e) => e.id === "f1").w, 6 * GRID);
  out = applyBulk(els, ["f1", "f2"], "motion", true); assert.equal(out[0].motion, "moving"); out = applyBulk(out, ["f1"], "motion", false); assert.equal(out[0].motion, undefined);
  out = applyBulk(els, ["f1", "l1"], "layer", "notes"); assert.ok(out[0].layer === "notes" && out[2].layer === "notes");
  // locked layers are skipped and counted
  out = applyBulk(els, ["f1", "f2"], "elevation", 6, { layerLocked: { set: true } }); assert.equal(out, els, "nothing changes when everything is locked");
  out = applyBulk(els, ["f1", "l1"], "notes", "hi", { layerLocked: { set: true } }); assert.equal(out[0].notes, undefined); assert.equal(out[2].notes, "hi");
  assert.equal(lockedCount(els, ["f1", "l1"], { set: true }), 1);
  // tilt on fixtures: each keeps its own aim line and pan; both end at 60 degrees
  out = applyBulk(els, ["l1", "l2"], "tilt", 60, { battens: [] });
  for (const id of ["l1", "l2"]) { const e = out.find((x) => x.id === id); assert.ok(Math.abs(aimTarget(e, out).tiltDeg - 60) < 1e-6, id + " tilt"); }
  assert.ok(Math.abs(aimTarget(out.find((x) => x.id === "l2"), out).panDeg) < 1e-6, "l2 keeps its pan");
  out = applyBulk(els, ["l1", "l2"], "pan", 30); assert.ok(Math.abs(aimTarget(out.find((x) => x.id === "l2"), out).panDeg - 30) < 1e-6);
  // opening flats
  const dr = (id) => ({ id, type: "door_flat", category: "set", layer: "set", x: 0, y: 0, w: 80, h: 10 });
  const doors = [dr("d1"), { ...dr("d2"), construction: { openW: 36 } }];
  assert.ok(keys(doors).includes("hinge") && keys(doors).includes("openW") && !keys(doors).includes("archRise"));
  out = applyBulk(doors, ["d1", "d2"], "openW", 34); assert.equal(out[0].construction.openW, 34); assert.equal(out[1].construction.openW, 34);
  out = applyBulk(doors, ["d1", "d2"], "hinge", "right"); assert.equal(out[0].hinge, "right");
  out = applyBulk(doors, ["d1", "d2"], "showSwing", false); assert.equal(out[0].showSwing, false); out = applyBulk(out, ["d1"], "showSwing", true); assert.equal(out[0].showSwing, undefined);
  // clearing a height or mount height
  out = applyBulk([fl("f1", { height: 120 })], ["f1"], "height", null); assert.equal(out[0].height, undefined);
  out = applyBulk(els, ["l1", "l2"], "z", null); assert.equal(out[2].z, null);
  console.log("ALL PASS bulk");
}

{
  const { beamFootprint, aimTarget, specOf } = await import("../src/lighting.js");
  const { GRID } = await import("../src/constants.js");
  const near = (a, b, m, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} vs ${b}`);
  const mk = (o) => ({ id: "a", type: "ellipsoidal", category: "lighting", x: 10 * GRID, y: 10 * GRID, z: 15.5, mount: "free", ...o });
  // the plan beam ends exactly where the 3D beam does, for every direction
  const cases = [{ x: 20 * GRID, y: 10 * GRID }, { x: 10 * GRID, y: 20 * GRID }, { x: 0, y: 10 * GRID }, { x: 3 * GRID, y: 2 * GRID }, { x: 14 * GRID, y: 3 * GRID }];
  for (const aim of cases) {
    const l = mk({ aim }), b = beamFootprint(l, [l]), t = aimTarget(l, [l]), p = b.panDeg * Math.PI / 180;
    near(10 + b.run * Math.sin(p), t.tgt[0], "beam end x matches 3D"); near(10 + b.run * Math.cos(p), t.tgt[1], "beam end y matches 3D");
    near(b.r, t.throwFt * Math.tan(specOf(l).angle * Math.PI / 360), "beam radius matches the 3D cone");
  }
  // a pan and tilt typed in give the same footprint
  let l = mk({ tilt: 45, pan: 90, aim: { x: 20 * GRID - 0.0001, y: 10 * GRID } }); let b = beamFootprint(l, [l]);
  near(b.panDeg, 90, "pan", 1e-3); near(b.run, 10, "45 degrees from 15.5 ft lands 10 ft out", 1e-3); near(b.rEnd, b.r * Math.sin(Math.PI / 4), "end oval is foreshortened by the tilt", 1e-3);
  // symbol rotation no longer matters
  l = mk({ aim: { x: 20 * GRID, y: 10 * GRID }, rotation: 135 }); near(beamFootprint(l, [l]).panDeg, 90, "rotation does not turn the beam");
  // straight down: a round spot under the fixture
  l = mk({ focused: true }); b = beamFootprint(l, [l]); near(b.run, 0, "no run straight down"); near(b.rEnd, b.r, "round end"); near(b.tiltDeg, 90, "tilt");
  // beam width uses the fixture's real angle when none is typed (not a fixed 45)
  l = mk({ focused: true }); near(b.r, 15.5 * Math.tan(36 * Math.PI / 360), "ellipsoidal default 36 degrees"); l = mk({ focused: true, focusAngle: 50 }); near(beamFootprint(l, [l]).r, 15.5 * Math.tan(25 * Math.PI / 180), "typed angle wins");
  // visibility follows the 3D rule: aim, tilt or Show Beam; never for a hazer or an unaimed, unfocused fixture
  assert.equal(beamFootprint(mk({}), [mk({})]), null, "no beam until aimed or switched on");
  assert.ok(beamFootprint(mk({ aim: { x: 0, y: 0 } }), []) !== null && beamFootprint(mk({ tilt: 30 }), []) !== null && beamFootprint(mk({ focused: true }), []) !== null);
  assert.equal(beamFootprint(mk({ type: "hazer", focused: true }), []), null, "hazers have no beam");
  console.log("ALL PASS plan beams");
}

{
  const { sectionAxis } = await import("../src/lighting.js");
  const { X, sx } = sectionAxis(24, 820, 30, 20);
  assert.ok(X(0) < X(12) && X(12) < X(24), "side elevation: upstage (y=0) is left of downstage (y=stageH)");
  assert.equal(X(0), 30, "upstage wall at the left margin");
  assert.ok(Math.abs(X(24) - (820 - 20)) < 1e-9, "downstage edge at the right margin");
  assert.ok(X(20) > X(4), "a downstage batten is right of an upstage batten");
  assert.ok(Math.abs((X(10) - X(5)) - 5 * sx) < 1e-9);
  console.log("ALL PASS section view");
}

// ── print engine ──
{
  const { PAPERS, paperDims, normalizePrint, buildPrintDoc, DEFAULT_PRINT } = await import("../src/printDoc.js");
  assert.deepEqual(normalizePrint(null), DEFAULT_PRINT); assert.deepEqual(normalizePrint({ paper: "nope", orient: "x" }), DEFAULT_PRINT);
  assert.deepEqual(normalizePrint({ plot: { battens: false } }).plot, { setOnly: true, fixturesOnly: true, battens: false });
  assert.deepEqual(paperDims({ paper: "letter", orient: "landscape" }), { w: 11, h: 8.5 });
  assert.deepEqual(paperDims({ paper: "legal", orient: "portrait" }), { w: 8.5, h: 14 });
  assert.deepEqual(paperDims({ paper: "tabloid", orient: "landscape" }), { w: 17, h: 11 });
  const a4 = paperDims({ paper: "a4", orient: "landscape" }); assert.ok(Math.abs(a4.w - 11.6929) < 1e-3 && Math.abs(a4.h - 8.2677) < 1e-3);
  assert.equal(Object.keys(PAPERS).length, 5);
  const html = buildPrintDoc({ title: "Plot", sections: [{ doc: "A & B", sub: "s", html: "<table><thead><tr><th>x</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>" }],
    projectInfo: { title: "Show <1>", venue: "V" }, stageW: 36, stageH: 24, logo: "<svg id='L'></svg>", settings: { paper: "a3", orient: "portrait" }, now: "Jan 1, 2027" });
  assert.ok(/@page \{ size: 11\.6929in 16\.5354in; margin: 0; \}/.test(html), "page size written to @page");
  assert.ok(html.includes("Show &lt;1&gt;") && html.includes("data-doc=\"A &amp; B\"") && html.includes("<svg id='L'>"));
  assert.ok(html.includes("height: 26px; width: auto"), "logo is fixed-height so it cannot overlap text");
  assert.ok((html.match(/id="tpl-hdr"/g) || []).length === 1 && html.includes("Page \" + (i + 1) + \" of \""));
  console.log("ALL PASS print engine");
}

// ── plot pages ──
{
  const { battenGroups, plotPagePlan, focusRow } = await import("../src/plotPages.js");
  const B = (id, y, label) => ({ id, type: "batten", category: "battens", x1: 0, y1: y, x2: 400, y2: y, label, trim: 20 });
  const F = (id, ch, x, bid, extra = {}) => ({ id, type: "par", category: "lighting", channel: ch, x, y: 100, battenId: bid, w: 24, h: 24, ...extra });
  const els = [B("up", 100, "3 Electric"), B("ds", 400, "1 Electric"), F("a", 2, 300, "ds"), F("b", 1, 100, "ds", { aim: { x: 100, y: 300 } }), F("c", 5, 50, "up"), F("d", 9, 10, null), F("e", 8, 20, "gone"), { id: "hz", type: "hazer", category: "lighting", battenId: "ds" }];
  const g = battenGroups(els);
  assert.deepEqual(g.groups.map((x) => x.batten.id), ["ds", "up"], "downstage batten first");
  assert.deepEqual(g.groups[0].fixtures.map((f) => f.id), ["b", "a"], "by channel; hazers are not fixtures on the page");
  assert.deepEqual(g.unhung.map((f) => f.id).sort(), ["d", "e"], "missing or absent batten -> off-batten page");
  const pl = plotPagePlan(els, {}); assert.equal(pl.battens.length, 2); assert.ok(pl.setOnly && pl.fixturesOnly && pl.unhung.length === 2);
  const off = plotPagePlan(els, { battens: false, setOnly: false }); assert.equal(off.battens.length, 0); assert.equal(off.unhung.length, 0); assert.ok(!off.setOnly && off.fixturesOnly);
  assert.ok(!plotPagePlan([B("x", 10, "x")], {}).setOnly, "no fixtures: nothing extra");
  const r = focusRow(els.find((f) => f.id === "b"), els); assert.equal(r.aim, "5.0' , 15.0'"); assert.ok(/°$/.test(r.tilt) && /°$/.test(r.pan));
  assert.deepEqual([focusRow(els.find((f) => f.id === "a"), els).aim, focusRow(els.find((f) => f.id === "a"), els).tilt], ["—", "—"]);
  console.log("ALL PASS plot pages");
}

// ── plot zoom boxes ──
{
  const { fixtureBounds, battenBounds, pieceBounds, unionBounds, fitBox } = await import("../src/plotPages.js");
  const bt = { id: "b", type: "batten", category: "battens", x1: 100, y1: 200, x2: 500, y2: 200, trim: 20 };
  const fx = { id: "f", type: "par", category: "lighting", x: 300, y: 200, w: 24, h: 24, battenId: "b", aim: { x: 300, y: 400 } };
  const els = [bt, fx];
  const plain = fixtureBounds(fx, els, false), beam = fixtureBounds(fx, els, true);
  assert.ok(plain.x1 - plain.x0 < 60, "symbol only is small");
  assert.ok(beam.y1 > 400 && beam.y0 <= plain.y0 + 1e-6, "beam footprint reaches the aim point and below");
  const u = unionBounds([battenBounds(bt), beam]); assert.equal(u.x0, 90); assert.equal(u.x1, 510); assert.ok(u.y1 > 400);
  const fb = fitBox(u); assert.ok(fb.x < u.x0 && fb.x + fb.w > u.x1 && fb.y + fb.h > u.y1, "padded");
  const tiny = fitBox(pieceBounds({ type: "flat", x: 50, y: 50, w: 20, h: 8 })); assert.ok(tiny.w >= 12 * 20 - 1e-6 && tiny.h >= tiny.w * 0.3 - 1e-6, "pinpoint grows to a minimum crop");
  assert.equal(fitBox(null), null); assert.equal(unionBounds([null]), null);
  const wall = pieceBounds({ type: "wall", x1: 0, y1: 0, x2: 200, y2: 0 }); assert.ok(wall.x1 >= 200 && wall.x0 <= 0);
  console.log("ALL PASS plot zoom");
}

// ── Needs-to-be-built toggle, raised-off-floor bulk edit, Neo patch export ──
{
  const { neoPatch, neoPatchCSV, neoOutput } = await import("../src/neo.js");
  const { applyBulk, fieldByKey } = await import("../src/bulkProps.js");
  // unticked pieces are not generated; missing field means build it
  let rb = buildAll([S("a", "flat", 0.2, 4), S("b", "flat", 0.2, 4, { construction: { skip: true } })], shop, G);
  assert.equal(rb.pieces.length, 1); assert.equal(rb.others[0].el.id, "b");
  // bulk "Needs to be built" writes construction.skip and keeps the rest of construction
  let els = applyBulk([S("a", "flat", 0.2, 4, { construction: { template: "hollywood_flat" } })], ["a"], "build", false);
  assert.deepEqual(els[0].construction, { template: "hollywood_flat", skip: true });
  els = applyBulk(els, ["a"], "build", true); assert.equal(els[0].construction.skip, undefined);
  // raised off floor takes feet (ft-in field) and stores inches
  assert.equal(fieldByKey("elevation").kind, "ftin");
  els = applyBulk([S("w", "window", 4, 0.2, { elevation: 0 })], ["w"], "elevation", 7.5); assert.equal(els[0].elevation, 90);
  // Neo: absolute outputs, dimmer lists per channel, library fixtures quoted
  const L = (id, ch, u, a, extra = {}) => ({ id, type: "ellipsoidal", category: "lighting", channel: ch, universe: u, address: a, ...extra });
  assert.equal(neoOutput({ universe: 2, address: 10 }), 522);
  const { rows, problems } = neoPatch([L("1", 1, 1, 1), L("2", 1, 1, 2), L("3", 2, 1, 1), L("4", 5, 2, 10, { type: "moving_head", neoBrand: "Vari-Lite", neoFixture: "VL2600 Spot" }), L("5", 6, 1, 100, { type: "led_wash" }), L("6", undefined, 1, 300)]);
  assert.deepEqual(rows.map((r) => r.channel), [1, 2, 5, 6]);
  assert.deepEqual(rows[0].dimmers, [1, 2]);
  const csv = neoPatchCSV(rows).split("\r\n");
  assert.equal(csv[0], '1,"1,2","",""'); assert.equal(csv[2], '5,522,"Vari-Lite","VL2600 Spot"');
  assert.ok(problems.some((p) => /no channel/.test(p)) && problems.some((p) => /Channel 6/.test(p)) && problems.some((p) => /DMX 1 is on channel 1 and channel 2/.test(p)));
  console.log("needs-build, elevation and neo ok");
}

// ── production roles and the ground plan export ──
{
  const { normalizeProjectInfo, rolesFor, ROLES } = await import("../src/roles.js");
  const { buildPrintDoc } = await import("../src/printDoc.js");
  const { buildGroundPlanSVG, buildKey } = await import("../src/groundPlan.js");
  assert.deepEqual(ROLES.map((r) => r.label), ["Technical Director", "Set Designer", "Lighting Designer", "Director", "Producer"]);
  // an older file's single "designer" (shown as Lighting Designer) moves across; nothing else is lost
  const old = normalizeProjectInfo({ title: "T", designer: "Pat", director: "Sam", revision: "4" });
  assert.equal(old.lightingDesigner, "Pat"); assert.equal(old.director, "Sam"); assert.equal(old.revision, "4");
  assert.ok(!("designer" in old)); assert.equal(old.technicalDirector, ""); assert.equal(old.producer, "");
  assert.equal(normalizeProjectInfo({ designer: "Old", lightingDesigner: "New" }).lightingDesigner, "New");
  // each kind of paperwork prints its own roles in the title block
  assert.deepEqual(rolesFor("construction", old).map((r) => r.label), ["Technical Director", "Set Designer", "Producer"]);
  const hdr = buildPrintDoc({ title: "Construction", roles: "construction", sections: [], projectInfo: { technicalDirector: "Lee" }, settings: {} });
  assert.ok(hdr.includes(">Technical Director<") && hdr.includes(">Lee<") && !hdr.includes(">Lighting Designer<"));
  assert.ok(buildPrintDoc({ title: "Schedule", roles: "lighting", sections: [], projectInfo: { designer: "Pat" }, settings: {} }).includes(">Pat<"));
  // key: leading numbers group pieces ("1a" files under 1), the rest group by type after the highest number
  const P = (id, type, label, extra = {}) => ({ id, type, category: "set", layer: "set", label, x: 100, y: 100, w: 40, h: 20, color: "#3d5a9e", ...extra });
  const key = buildKey([P("a", "platform", "1 Gate platform"), P("b", "platform", "1a SR step"), P("c", "flat", "6 DSR Spinning leg SR", { notes: "Two-faced flat. Pivot SR." }),
    P("d", "flat", "6 USL Spinning leg SL", { notes: "Two-faced flat. Pivot SL." }), P("e", "leg_drape", "Leg Curtain"), P("f", "leg_drape", "Leg Curtain (copy)")],
    [{ id: "t", type: "textlabel", label: "9 APRON: direct address", color: "#e0b030" }]);
  assert.deepEqual(key.map((k) => k.num), [1, 6, 9, 10]);
  assert.equal(key[0].items.find((i) => i.el.id === "b").badge, "1a");
  assert.equal(key[1].title, "Spinning leg"); assert.equal(key[1].count, 2); assert.equal(key[1].desc, "Two-faced flat.");
  assert.equal(key[2].title, "Apron"); assert.equal(key[3].title, "Leg curtains"); assert.equal(key[3].count, 2);
  // the drawing: well-formed, escaped, team and notes in the legend, pieces far off the stage left out
  const gp = buildGroundPlanSVG({ elements: [P("a", "platform", "1 Gate <platform>"), P("z", "flat", "Stray", { x: 5000, y: 5000 })], venue: { curvedApron: true, notch: true },
    stageW: 35.5, stageH: 22.5, projectInfo: { title: "Show", setDesigner: "Douglas" }, notes: "Keep wings clear", date: "Jan 1" });
  assert.ok(gp.svg.startsWith("<svg") && gp.svg.endsWith("</svg>") && gp.svg.includes("Gate &lt;platform&gt;"));
  assert.ok(gp.svg.includes(">Douglas<") && gp.svg.includes("Keep wings clear") && gp.svg.includes("35'-6&quot;"));
  assert.equal(gp.key.length, 1);
  // branded like the printouts: title block with every role and the document name, footer with the logo
  assert.ok(gp.svg.includes(">GROUND PLAN<") && gp.svg.includes(">TECHNICAL DIRECTOR<") && gp.svg.includes(">Generated Jan 1<") && gp.svg.includes(">Page 1 of 1<"));
  const branded = buildGroundPlanSVG({ elements: [], stageW: 20, stageH: 16, logo: '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><title>Logo</title><rect width="40" height="10" fill="#CC8530"/></svg>' });
  assert.ok(branded.svg.includes('viewBox="0 0 40 10"') && branded.svg.includes('fill="#CC8530"') && !branded.svg.includes("<title>"));
  // one sheet per scene: moving pieces take each scene's pose, the key keeps its numbers, the footer counts pages
  const { buildGroundPlanPages, buildGroundPlanPrint } = await import("../src/groundPlan.js");
  const els = [P("w", "wagon", "Wagon", { motion: "moving" }), P("f", "flat", "Flat"), P("s", "stairs", "Stairs", { motion: "moving" })];
  const scs = [{ id: "s1", act: "1", scene: "1", name: "Home", pose: { w: { x: 100, y: 100 }, s: { x: 5000, y: 5000 } } },
    { id: "s2", act: "1", scene: "2", name: "", pose: { w: { x: 300, y: 200 }, s: { x: 200, y: 200 } } }];
  const pgs = buildGroundPlanPages({ elements: els, scenes: scs, stageW: 30, stageH: 20, projectInfo: { title: "Show" }, date: "Jan 1" });
  assert.equal(pgs.length, 2);
  assert.ok(pgs[0].svg.includes(">Page 1 of 2<") && pgs[1].svg.includes(">Page 2 of 2<"));
  assert.ok(pgs[0].svg.includes(">Home<") && pgs[0].svg.includes(">ACT 1 · SCENE 1<") && pgs[1].svg.includes(">Act 1 · Sc 2<"));
  const num = (pg, id) => pg.key.find((k) => k.items.some((it) => it.el.id === id))?.num;
  assert.equal(num(pgs[0], "s"), undefined);                 // stairs parked off the plan in scene 1
  assert.equal(num(pgs[0], "f"), num(pgs[1], "f")); assert.ok(num(pgs[1], "s"));
  assert.equal(pgs[1].key.find((k) => k.items.some((it) => it.el.id === "w")).items.find((it) => it.el.id === "w").el.x, 300);
  assert.equal(buildGroundPlanPages({ elements: els, stageW: 30, stageH: 20 }).length, 1);
  const doc = buildGroundPlanPrint(pgs, { title: "Show - ground plan", paper: { w: 11, h: 8.5 } });
  assert.equal((doc.match(/class="sheet"/g) || []).length, 2); assert.ok(doc.includes("size: 11in 8.5in"));
  // a long show name shrinks, then wraps, so it stays inside its part of the title block
  const long = buildGroundPlanSVG({ elements: [], stageW: 30, stageH: 20, date: "Jan 1",
    projectInfo: { title: "The Very Long Production Title of the Spring Season Musical Revue Unit Set Version Two", producer: "interACT Theatre Productions" } });
  const tl = [...long.svg.matchAll(/font-weight="900" fill="#111" letter-spacing="[^"]+">([^<]+)</g)].map((m) => m[1]).filter((t) => !/^(KEY|NOTES)$/.test(t));
  assert.ok(tl.length >= 2 && tl.join(" ").startsWith("The Very Long") && tl.join(" ").endsWith("Version Two"));
  console.log("roles and ground plan ok");
}
