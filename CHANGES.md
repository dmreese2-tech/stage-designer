# Stage Designer update — what changed and how to install

Baseline: the `main` branch of dmreese2-tech/stage-designer as of the 2026-10-31 upload (App.jsx, 2,575 lines).


## Upstage Systems top navigation bar
- Stage Designer now opens with the same top bar as the other Upstage Systems pages: the Upstage Systems logo (links to upstage.systems) and Recent, Earlier, Resume, Contact and Apps, with Apps marked in orange.
- On windows narrower than about 680 px the links fold into a Menu button on the right; on short windows (a phone or tablet on its side) the bar is slimmer so the plan keeps its room. It leaves room for the iPhone and iPad status bar when the app is added to the Home Screen, and it is left off printouts.
- The app's own top bar is unchanged below it, except that the small Apps button on desktop is gone, since the site bar has Apps.
- On a phone held sideways (a window under 500 px tall) the site bar is left out and its links move to the bottom of the More menu. The app's top bar is slimmer there, the bottom status bar is hidden (Grid, Scale, grid size, door swings and Snap are in the More menu, as on phones), and the floating tool rail packs into two columns, Add to plot moves to the bottom right, and Fit to screen sizes the plan to the space beside the tools, so the plan gets most of the screen.

## Production roles
- Project info now has Technical Director, Set Designer, Lighting Designer, Director and Producer.
- Each printout's title block shows the roles that matter to it: the Plot PDF shows the set designer, lighting designer and director; the instrument schedule and magic sheet the lighting designer, director and producer; Build sheets the technical director, set designer and producer; the shift list the technical director, director and producer.
- Older files open unchanged: their single Designer field (shown as Lighting Designer) moves into Lighting Designer.

## Ground plan export
- Export > Ground plan opens a preview with PDF, PNG and SVG. A show with scenes gets one sheet per scene, with each moving piece where it stands in that scene; PDF opens every sheet in the print window (one page each), and PNG / SVG save the sheet shown. Arrows and a list step through the scenes in the preview.
- Each sheet is letter size, landscape, branded like the other printouts: the Upstage Systems title block across the top (show, venue, all five roles, scene, date, revision, and the act and scene above GROUND PLAN), and the footer with the Stage Designer logo, the generated date, show and venue, and Page X of Y.
- The show name shrinks (14 pt down to 11 pt) and then wraps so it always fits its part of the title block; text is measured with the browser's own fonts.
- The drawing is the stage to scale with dimension lines, the centre line and plaster line, the set pieces colour-coded and numbered, and entrances in the stage edges lettered A, B, C. It takes all the room the key column leaves.
- The key column on the right is as narrow as it can be (from about 2.5") while every entry still fits. Notes and the 10 ft scale bar sit under the drawing.
- Pieces whose label starts with a number ("7 Bench 2", "1a SR step") share that number in the key; others are grouped by type and numbered after them. Numbers are the same on every scene's sheet. A text label that starts with an unused number ("9 APRON: direct address") gets its own key entry. Lights, battens and the house are left off.
- The notes box in the dialog fills the Notes on every sheet and is saved with the show.

## Needs to be built check box
- Properties has a new "Needs to be built" check box on every set piece the Build screen can make (flats, platforms, stairs, walls, columns, soft goods and so on). It starts ticked, so existing plans are unchanged.
- Untick it for stock, rented or borrowed pieces: the piece is left out of the Build screen's drawings, steps, cut list, buy list and build status, and shows only in the small "Not generated" list with a "build it" link to tick it again. The Build screen's own "Don't build" box is the same setting.
- Bulk edit has it too, so several pieces can be marked at once.

## Raised off floor takes feet and inches, and pieces stack correctly
- "Raised off floor" (and a platform's deck height) now takes feet and inches like Height, for example 7' or 7'-6". It is still saved in inches, so older files open unchanged. Bulk edit and the set-piece schedule in the Plot PDF use feet and inches too.
- Under the box, the panel shows where the top of the piece lands (raised off floor plus height), so to stack one piece on another you set its Raised off floor to the lower piece's top.
- Fixed: the 3D view added a hidden 3 ft sill to every window on top of its Raised off floor, so a window set to 7' drew from 10' to 14' while the side section and labels said 7' to 11'. Windows now start exactly at their Raised off floor value in every view. New windows are placed with a 3' raised off floor so they look the same as before; a window in an older file that was left at 0" will now sit on the floor in 3D, so give it a Raised off floor if it needs one.

## Neo patch export
- Export > Neo patch (CSV), and a "Neo patch CSV" button in Paperwork > Patch, write a patch file for the Vari-Lite Neo console. Load it on the Neo with Options > Import Patch Data from CSV File.
- One row per channel in Neo's documented format: channel, dimmer, fixture brand, fixture name. The dimmer is the DMX output counted across universes (universe 2 address 10 is 522); a channel with several fixtures gets the list of outputs in quotes.
- Each fixture's Properties has Neo brand and Neo fixture name boxes (and Bulk edit). Leave them blank for conventionals on dimmers. For LED and moving lights, type the names exactly as Neo's fixture library spells them; without them Neo patches the unit as a single dimmer.
- Paperwork > Patch lists anything to check before exporting: fixtures with no channel or address, moving lights with no Neo fixture name, a library fixture sharing a channel, and a DMX output used on two channels.

## Show Beam toggle works again on the plan
- A fixture's beam markings (cone and lit ellipse) on the plan now follow its Show Beam On/Off setting again. The small aim pointer on the symbol still shows when a fixture is aimed.
- The per-batten and off-batten Plot PDF pages always show beams, since they are the focus pages; the overview plot follows the toggles.

## Plot PDF pages zoom to what they show
- The no-fixtures, fixtures-only, per-batten, off-batten and set-piece plot pages are now cropped to the items they are about instead of the whole room: a batten page frames the batten's full width plus where its beams land, a set-piece sheet frames those pieces, and so on. The overview plot still shows the whole room.
- A cropped plot is sized to its own shape, so the table below it gets the rest of the page. Dark plot backgrounds now print without needing the browser's background-graphics option.

## Set-piece plots no longer show light fixtures
- The numbered plot sheets for each set-piece type (platforms, flats, furniture, soft goods and so on) now draw the set without fixtures or beams, so the numbers are easy to read. Battens and pipes stay.

## Magic sheet, construction printouts and shift list use the same print engine
- The magic sheet, every construction sheet (drawings, build steps, cut list, buy list, build status) and the scene shift list now print on the paper chosen in Export > Page setup, with the same header and footer and Page X of Y on every page.
- Tables and build-step cards break cleanly between pages; build steps pack three across on landscape paper.

## Plot PDF: no-fixtures, fixtures-only and per-batten focus pages
- After the design plot, the Plot PDF now adds: a page with the set and pipes but no fixtures; a page with just the fixtures and battens and no beams or aim markers; and one page per batten (downstage first) showing only that batten's fixtures with their beams and aim pointers, with the set faded for reference, plus a focus table (channel, fixture, gel, position, aim, tilt, pan, notes).
- Fixtures that are not on a batten get their own page. Set-piece numbering pages follow.
- Export > Page setup has check boxes to include or leave out each of these.
- Plots now share a page with their table where they fit.

## Print engine: page size, clean page breaks, same header and footer on every page
- New **Export > Page setup...**: Letter, Legal, Tabloid, A4 or A3, landscape or portrait (default Letter landscape, remembered). The Plot PDF and Schedule PDF print on that paper.
- Every page now has the same header (show, venue, designer, director, stage size, date, revision, paperwork name) and footer (logo, date, show | venue, Page X of Y).
- Tables break between rows and repeat their column heads on each page; a heading is never left alone at the bottom; the plot is scaled to fit its page.
- The logo no longer overlaps the footer text.

## Magic sheet no longer cuts off fixtures aimed past downstage
- The sheet now grows to include the whole stage outline (curved apron and recess included) and every channel tag, so lights focused onto the apron or into the house are no longer clipped.
- It draws the real stage shape instead of a plain rectangle, and the "Downstage / audience" label sits below the lowest tag.

## Fixed: side section was drawn backwards
- Paperwork > Side section drew upstage on the right and downstage on the left, although the labels and caption said the opposite. Battens, fixtures and set pieces now sit where they are: the upstage wall at the left, the downstage edge at the right, as seen from stage right.

## Fixture colour ring on the plan
- Every lighting symbol on the plan now has a ring in its fixture type's colour (ellipsoidal yellow, fresnel blue, PAR orange, LED wash purple, and so on), the same colour as the band on the 3D model. When a gel colours the symbol, the ring still shows the type. The PDF export gets it too.

## Plan beams now match the 3D view
- The beam drawn on the plan follows the fixture's aim (pan and tilt), like the 3D beam, instead of always pointing down the page. It runs the real distance to where it lands, and ends in an oval that is round straight down and flatter at a shallow tilt.
- Beam width uses the fixture's focus angle or its type's default, the same as 3D (the plan used to assume 45°).
- A beam shows on the plan whenever the fixture has an aim point or tilt, or Show Beam is on, the same rule as the 3D view. A small white pointer on the symbol shows which way each aimed fixture points.
- The symbol's Rotation now only turns how the symbol is drawn; it no longer turns the beam. The PDF export uses the same drawing.

## Bulk edit
- Select several items and the right-hand panel has an "Edit all selected" section with every property the selected items have in common: label, layer, notes, moves between scenes, colour, rotation, size, height, raised-off-floor, and for fixtures gel, focus angle, wattage, mount, mount height, batten, tilt and pan; for battens load capacity and trim; for door and arch flats the opening size, hinge and swing.
- A property only shows when every selected item has it. If the items disagree, the box says "— mixed —"; type or pick a value to set it on all of them.
- One change is one Undo step, however many items it touches. Items on a locked layer are skipped, and the panel says how many.
- Left out on purpose: channel and DMX address (each must be unique; use Auto-number in the paperwork), and X/Y position (use Align and Distribute).

## Fixture tilt and pan
- Properties > Aim: new Tilt and Pan boxes for every fixture. Tilt is degrees below horizontal (90 = straight down, 0 = level, negative = up); pan is degrees from straight downstage, positive toward stage left.
- Typing a tilt or pan moves the aim point to match, and editing the aim point updates the tilt and pan shown, so the plot, 3D view and paperwork always agree. Fixtures already focused by aim point keep their exact beam.
- A tilt lands the beam at head height (5'6"), or on the floor for a fixture hung lower than that. Level and upward tilts have no landing, so they don't create an aim point.
- The 3D view, beam cones, MVR export, focus chart (new Tilt and Pan columns) and patch CSV (new Tilt and Pan columns) use the same angles.

## Access entrances in 3D, on stage edges, placed in feet and inches
- Venue editor > Access: each entrance is cut through either a room wall or any stage edge (including each step of the upstage recess and the curved apron, measured along the curve).
- Position is the distance to the centre of the opening, from the start of the wall or edge, in feet and inches (with a Centre button). Width and height are in feet and inches too; height defaults to 7'.
- 3D view: every entrance gets a frame, and room walls have a real opening cut in them. They are included in glTF and AR exports.
- Plan and PDF show the opening on both room walls and stage edges, with its label.
- Existing venues keep their entrances: the old 0–1 position is read as a fraction of the wall and converted to feet the first time you edit it.

## 3D theater chairs
- Audience seating zones show theatre chairs in 3D: rows facing the stage, an aisle on the left and right of each zone, standing on the zone's floor height.
- Each zone has Chair width (20"), Row spacing (36") and Side aisles (36") in the Venue editor, which also says how many chairs fit. If the zone's seat count is more than fits, the 3D view draws what fits.
- A "Seats" button in the 3D toolbar turns the chairs off. Chairs are one merged mesh per zone, so they export in glTF and AR files and stay light on an iPad.

## Stage height and seating height
- Venue editor: "Stage height above the room floor" (Burgdorff default 24") and a "Floor height" for each seating zone, both in feet and inches.
- 3D view: the stage deck and raised seating zones use these heights. The 3D "Stage height" box is now in inches and starts from the venue value (changing it there is temporary).
- Sightlines: the seat sits at the zone's floor height plus the seated eye height, so a raised back zone sees over the front zone.
- Walk mode follows the floor up and down between the room, the stage and raised zones.
- MVR export lifts fixtures by the stage height so they match the glTF. Older venues keep 24" if they are Burgdorff, otherwise start at floor level.

## Stage offset in feet and inches
- Venue editor: "Offset from SR Wall" and "Offset from US Wall" take feet and inches (for example `2'-6.5"`), including decimal inches. Stored as feet, so existing files are unchanged.
- Values off the 1/8" grid now show as decimal inches instead of being rounded.
- Fixed: a value shown as `3'-6"` was read back as 2'-6" when typed. Every feet-inches box was affected.

## 3D furniture and windows
- **Furniture models:** chair (legs, seat, back), table, round table (pedestal and base), stool, sofa (arms, seat and back cushions), bed (frame, mattress, headboard, footboard, pillows, blanket) and podium (sloped reading desk). Columns get a base, shaft and capital.
- **Windows:** a real frame with a cutout, glass, muntins and a sill, instead of a floating box. The glass doesn't block the sightline check.
- **Swing doors:** the standalone Door piece gets a frame, a closed leaf and a knob.
- **Orientation:** the back of a chair, sofa, bed or podium is the top (upstage) edge of the piece on the plan, so it faces the audience until you rotate it. Parts scale to the piece's footprint and height from Properties.
- Practical lamps and stairs are unchanged.

## 3D light fixtures
- Every fixture type now has its own 3D model instead of one grey cylinder: ellipsoidal (barrel, shutter section, lens tube), Fresnel (barn doors), PAR can, LED wash, strobe, hazer, moving head (base, yoke arms and head), strip light and follow spot.
- Fixtures hang from the pipe on a yoke and C-clamp. Floor and boom mounted ones sit on a stand. Fixtures with an aim point tilt and pan so the lens points down the beam, and the beam cone starts at the lens.
- The glowing lens or LED face takes the gel colour; the trim ring takes the fixture's type colour.
- Models are built in code (no model files), so the 3D view stays light and the glTF / USDZ exports include them. The MVR export still leaves fixtures out so you can pick real models in the receiving software. Sizes are look-alikes, not manufacturer geometry.

## Door and arch flat openings
- **Door and arch flats now show their opening.** The plan draws the flat as two pieces with a real gap and jamb ticks, and the 3D view cuts the opening through the slab (a rounded head for arches). A door flat hangs a closed door leaf in the opening in 3D; sightlines see through arches.
- **Inside opening** in Properties: width and height in inches, plus arch rise on arch flats. These are the same numbers as the Build dialog's Opening W / H, so the plan, 3D and the shop drawing agree. The opening is centred in the flat. A warning shows when less than 3.5" is left each side.
- **Door swing:** the plan shows the door open with its arc. Flip the hinge side or the swing side per door; untick "Show door swing" for one door, or use the Swings button in the status bar to hide all arcs. With swings off, the door is drawn closed.
- **Default door is now 32"** (was 36") in Shop Standards, so a 4' × 8' door flat leaves 8" each side. If you already saved your own Shop Standards, your saved door size is kept.

## Rotate 45° and an adjustable grid
- **Rotate:** ⟲ / ⟳ 45° buttons in Properties, in the group panel and in the status bar, plus `Q` / `E` shortcuts. Each piece turns about its own centre. Walls, battens, text labels and pins are skipped.
- **Place at angle:** a setting at the top of the Add to plot list; new pieces drop in already turned.
- **Grid spacing:** Auto (default), 5 ft, 1 ft, 6 in, 3 in or 1 in. Auto picks the finest spacing that keeps lines about 20 px apart at the current zoom, so the grid gets finer as you zoom in. Ruler labels follow the grid (every 1 ft or 2 ft at 3 in, and so on) and keep a readable size.
- **Zoom** now goes to 1600% (was 400%).
- **Snap** gains 3 in and "Follow grid", which snaps to whatever spacing the grid is showing.

## Practicals and CueControl export
- New set items: table lamp, floor lamp and wall sconce practicals.
- Build: a "Practical lamp" template gives a parts list (lamp, bulb, cord, plug, inline dimmer or switch) with bulb watts, cord length, channel and control per piece. Shop Standards has a Practical lamps section and a new item to confirm.
- Scenes: "CueControl CSV" export (Cue, Type, Name, Note; type SCENE) next to the full shift CSV. CueControl's importer maps columns, so headers only need to be recognisable.

## Scenes and the shift list
- **Scenes:** a plan can hold one layout per scene, with an Act and Scene number, a name, a cue number, shift crew and notes. A scene strip under the top bar shows the current scene with previous and next buttons; tap it to open the Scenes page.
- **Stationary or Moving:** every piece is stationary by default and keeps one position in every scene. Tick "Moves between scenes" in a piece's Properties (or in the Moving pieces tab) and it keeps its own position, rotation, height and, for battens, trim in each scene. Move a piece to the wings to strike it; move it back to bring it on.
- **New scene:** Add scene copies where everything is now, so you only move what changes.
- **Shift list:** compares each scene with the one before and lists every moving piece that changed, with from and to positions as distance from the centre line and from the downstage edge. Export it as CSV (Cue, Act, Scene, Scene name, Item, Action, From, To, Crew, Notes) or print it for the crew. The CSV columns are a starting point until we match CueControl's import.
- Scenes are saved with the plan in autosave, JSON files and share links.

## Dialogs on phones, and the magic sheet
- **Venue editor, Project info, Instrument schedule and Compare** now share one dialog frame: a centred card on tablet and desktop, full screen on phones, with a 44 px close button, a scrolling body and a footer that stays in view. The Venue editor's tab row scrolls sideways and its live preview is hidden on phones; the Instrument schedule tables scroll sideways.
- **Magic sheet** (Paperwork > Magic sheet): a plan view of the stage where each channel is a tag coloured by its gel and placed where that light is aimed (or at the fixture when no aim is set). Nearby channels stack. A Print button gives a one-page landscape sheet for the console or the booth.

## Responsive GUI (desktop, tablet, phone)
- **Three layouts** chosen by window width: desktop (1100px and up) keeps the tool rail, library and inspector; tablet (600-1099px) uses a floating tool rail with the library and inspector as bottom sheets; phone (under 600px) uses a bottom tool strip, a workspace tab bar (Plan, 3D, Paperwork, Build, Notes) and sheets.
- **Touch-friendly:** 44px minimum targets, 16px inputs (no iOS zoom), safe-area insets, `100dvh`, no text-selection or callout on the canvas. Selecting a piece opens its properties sheet on tablet and phone; a floating action bar offers Duplicate, Copy, Paste and Delete.
- **Fit to window** on tablet and phone, plus zoom buttons and a Fit control.
- **Cross-browser CSS:** Firefox and WebKit scrollbars, `:focus-visible` rings, reduced-motion support.
- **Dialogs:** calibrate, comment pin and label now use an in-app text dialog instead of `window.prompt`, which works on iOS home-screen apps.
- **Menus:** Export, Venue editor, Project info and Instrument schedule move into a More menu on narrow screens.
- Testing note: verified in Chromium at 1440, 820 and 390 widths with touch emulation. Firefox, Safari and a real iPad or phone are still worth a quick check.

## Workspace pages on mobile
- **3D, Paperwork, Build and Notes now open inside the app**, under the top bar and above the bottom tab bar, so you can jump between Plan, 3D, Paperwork, Build and Notes from any page. The active tab is highlighted. Before, each page covered the whole screen and the tab bar was hidden.
- **Same look as the Plan page:** one shared page frame (Oswald title, tab row, amber primary action). On phones the secondary actions fold into a menu.
- **Build:** the pieces list and the piece detail show one at a time on phones, with an "All pieces" back button.
- **Paperwork:** wide tables scroll sideways instead of overflowing.
- **3D:** the toolbar scrolls sideways, and the Audience sightlines panel opens from a Sightlines button on tablet and phone.

## Install
1. Unzip `stage-designer-src.zip`. It contains a `src/` folder.
2. Upload everything in it to the repo's `src/` folder (replace App.jsx and add the new files). `package.json`, `vite.config.js` and the workflow are unchanged; there are no new dependencies.
3. App.jsx is now a main file plus modules, so the old 2,575-line App.jsx must be replaced, not merged.

## Quick wins
- **Stock-size set library** (Elems > Set): Flat 2'x8', Flat 3'x8', Door Flat 6'x8', Platform 4'x8' @ 24", 4'x8' @ 12", 4'x4' @ 24". They are placed as ordinary flats, door flats and platforms, so the Build dialog treats them normally.
- **Snap options** in the top bar: 1 ft, 6 in, 1 in, Off. Remembered between visits.
- **Feet-and-inches input** for size, position, batten endpoints, batten depth and trim. Accepts `8'6"`, `8' 6 1/2"`, `8-6`, `102"` or a plain number of feet.
- **Numeric batten trim.** Stored as feet; old text values still print as typed until you edit them.
- **Touch support:** one finger on an empty canvas pans, two fingers pinch-zoom and pan. Apple Pencil and mouse still draw and box-select.
- **Autosave** to this browser (800 ms after any change), with a "Saved" indicator and a New button.

## Foundation
- **Undo / redo** (buttons, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Y). Drags, typing and nudges merge into one step each. Covers the plan elements; project info, venue and view settings are not part of undo.
- **Align and distribute** for a group selection (left/centre/right, top/middle/bottom, even spacing horizontally/vertically).
- **Layer lock** (padlock next to each layer): locked layers can't be selected, dragged, box-selected or deleted by click.
- **Data model v3:** JSON files are now version 3 and also save the Shop Standards, layer locks and underlay. Version 1 and 2 files open as before. New element fields: `height` (set pieces, inches), `mount`, `z` (mount height, ft) and `aim` (point) for fixtures. Nothing draws from `z` and `aim` yet; they are there for the 3D view.
- **Ground-plan underlay:** Layers tab > load an image, Calibrate (click two points, enter the real distance), opacity, offset, rotation.
- **Split into modules:** constants.js, units.js, renderers.jsx, pdf.js, ui.jsx, VenueEditorModal.jsx, modals.jsx, panels.jsx, plus App.jsx. Behaviour is unchanged.

## Construction (Build button)
The Build dialog from the previous round is now wired into the app: top-bar Build button, Shop Standards saved in the project JSON, piece height from the new Piece Height field, and `tri_platform` handled by the triangle template. See the Build dialog tabs: Pieces, Cut List, Buy List, Build Status, Shop Standards. Exports: CSV, DXF (sheet cut layouts), Print / PDF.

## Known limits
- Autosave uses browser storage (about 5 MB). A large underlay image won't autosave; the app says so, and the image is still saved in exported JSON.
- Undo does not cover project info, venue, layer visibility or the underlay.
- The venue editor logs a harmless `<svg> attribute height` console warning (it was there before).

## Round 3 — 3D view, lighting paperwork, share links
- **🧊 3D** (View3D.jsx, three.js loaded only when opened): Burgdorff stage outline, set pieces at their heights/elevations, battens at trim height, fixtures with beam cones (gel colour, field angle, aim point; "All beams" shows straight-down beams for unaimed fixtures), orbit camera presets, stage-deck height, glTF (.glb) export.
- **Seat sightlines**: choose an audience zone and seat position/eye height; shows % of the stage visible (5'6" performer, standing on platforms), red dots for hidden spots, "View from this seat".
- **💡 Paperwork** (lighting.js, LightingModal.jsx): channel auto-number (SR→SL, DS battens first), DMX universe/address auto-assign with conflict warning, batten load vs capacity, watts/amps totals, colour cut list, equipment key, patch CSV. Fixture Properties gain universe, address, wattage, weight, colour-frame size, hang height/throw/beam width; battens gain load capacity.
- **🔗 Share**: whole plan compressed into the URL (#share=…); opened links show a banner and don't overwrite the recipient's saved plan. New dependencies: three, fflate.
- Fixture wattage/weight/footprint defaults are generic placeholders; set real values for your inventory.

## Round 3b
- Paperwork gets **Focus chart** (aim point from centre line and downstage edge, throw, beam width) and **Side section** (looking from stage right: battens at trim, fixtures with aim lines, set piece heights).
- **⇄ Compare** (CompareModal.jsx): load an earlier JSON plan and list items added, removed or changed (position, size, colour, channel, etc.), matched by item ID.

## Round 4 — rows 30, 42, 44, 45
- **Walk-through and AR (row 30):** 3D view gets 🚶 Walk (eye-height first person, drag to look, WASD/arrows or on-screen buttons, no collision) and 📱 AR (.usdz) export, which opens at real size in AR Quick Look on iPhone/iPad. glTF and USDZ exports are now in metres (they were feet before, so Blender showed the set 3.3x too big). USDZ not yet tried on a real device.
- **New build templates (row 44):** Curved Flat (ribs cut from sheet in segments, studs, bending-ply skin, radius/arc length, plan + elevation drawing), Round Column (rings, skin, 4 stiffeners), Arch Flat (door flat plus two plywood spandrels, arched opening drawn), Soft Goods yardage (traveler, leg curtain, backdrop, scrim: panels, fabric yards, heading webbing, tie lines, weight chain, fullness setting). New library items: Curved Flat, Column (round), Arch Flat; curved flats draw as an arc on the plot and in 3D. Practicals are not done.
- **Exploded views (row 45):** stairs (stringers, cleat, risers, treads) and triangle platform (rims, joists, legs, deck) now have exploded drawings and per-step pictures.
- **Template defaults (row 42):** Shop Standards opens with a checklist of 12 defaults to confirm against your own builds; the Shop Standards tab shows how many are still unconfirmed. New settings for rib spacing, rib width, bending skin, fabric width, fullness and hems.
- Engine tests extended (curved, column, arch, soft goods, stairs/triangle exploded); all pass.

## Round 4b — template rules are now settings (row 42)
Every rule that was fixed in the templates is now a Shop Standards setting, with defaults equal to the old behaviour: leg spacing, wagon caster steps, leg braces on/off, brace lumber and minimum height, triangle mid-leg spans, stringer count/spacing/extra length, corner block and keystone sizes, screws per joint/waste/deck screws, curved flat stud spacing, skin overlap, bend radius and column diameter warnings, stiffener count, fabric seam allowance/waste, tie spacing. The 'Defaults to check' list reads these live. Still fixed: the lumber nominal-to-actual size table.

## Round 5
- **Comment pins** (💬 tool / C): click the plot to drop a numbered note; edit in Props, resolve, list in 💬 Notes (hide resolved, select, CSV). Pins live in the Notes layer, save in JSON and share links, and are excluded from PDF piece counts.
- **Venue library** (Venue editor > Library tab): save the current venue by name, import/export library files, load any saved venue. Browser + file based, not a server-shared library.
- **MVR export** (3D view > MVR): GeneralSceneDescription.xml with fixtures (position, aim, channel as FixtureID, universe/address, gel colour) grouped by batten, plus the set as set.glb. No GDTF models: choose real fixture types in Vision/Capture/grandMA3.
- **Part outline DXF** (Build > Part outlines): true shapes of curved ribs, column rings, arch spandrels and triangle decks.
- Engine tests extended (ALL PASS 3).

- Shop Standards: "Confirm all defaults as they are" button.
- The logo links back to apps.upstage.systems on phone and tablet (desktop keeps the Apps button).

- Properties panel has a Height field for upright pieces (3D and Build read it); Build height edits update the same field. Elevation relabelled "Elevation / deck height".

- Properties: Size is now "Footprint on plan" (Width, Depth); one Height (ft-in) field drives 3D and Build; elevation is "Raised off floor" (platforms: Height, top of deck). Build no longer has its own height box.

- A new plan opens a "Choose a venue" dialog: pick a saved venue or a starting layout, or create a new venue. Skip keeps the default. It also appears after New project.

- The Burgdorff layout is now called "Apron with Upstage Cove" (curved downstage apron, recessed upstage cove). Saved plans keep working.

- Stage Designer branding: new Stage Designer logo (top bar lockup and mark, favicon, home-screen icon, PDF footer) from the Upstage Tool Logos set.
