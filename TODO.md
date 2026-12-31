# Photo3D — Build list

Project code: **P3D**

Standing rule (Gaylan, 2026-11-28): only free services, and only models, libraries, fonts and assets whose licenses allow commercial use (no non-commercial or research-only licenses), so reliefs made with the app can be sold.

## 🔴 Needs you

## 🔵 Build list

## 🟡 Hold
- [ ] P3D-026 · AI surface-normal detail pass (real shape inside faces and objects; the depth model sees faces as nearly flat) · Data · L · added 2026-12-08 — on hold 2026-12-08: no phone-sized model with a confirmed commercial-use license. MoGe-2 ViT-L normal is MIT but about 1.3 GB (too big for a phone, would need the paid server of P3D-004); MoGe-2 ViT-S/ViT-B normal carry no license on their model pages; Metric3D v2 code is BSD-2-Clause but its weights have no license and the authors ask for commercial inquiries. Pick up if the MoGe authors confirm MIT for ViT-S, then test download size and memory on phones
- [ ] P3D-004 · Server "High detail" mode on Render (Depth Anything 3 Mono-Large or MoGe-2) · Infra · L · added 2026-11-27 — on hold 2026-11-28 (Gaylan). Needs a paid Render instance, which is ruled out for now (no paid services). Candidate models are commercial-use (DA3 Mono-Large Apache 2.0, MoGe-2 MIT); the CC BY-NC Large variants are ruled out
- [ ] P3D-018 · AI background cut-out (part of P3D-006) · UI · M · added 2026-11-28 — on hold 2026-11-28 (Gaylan). RMBG-2.0 is ruled out (non-commercial license). If picked up later, use a commercial-use model: BiRefNet (MIT, large download) or MODNet / U2-Net-p (Apache 2.0, small, rougher). The depth-based Remove background slider and Crop cover most cases meanwhile

## 🟣 Done
### 0.11.0 · build 2026.12.31-1
- [x] P3D-042 · Send to Miniatures (Gaylan, 2026-12-31): when Photo3D is open inside the Miniatures app, a button under Size and export hands the 8-bit picture straight to it, only to Miniatures' own addresses (MINIATURES in js/config.js). Inside another page Save project uses Save as a file, because browsers refuse the save window there. Help in 5 languages, guide · UI · S
### 0.10.0 · build 2026.12.26-1
- [x] P3D-041 · One file per piece of work (Gaylan, 2026-12-25): each project is a `.photo3d` file (js/projectfile.js; zip of project.json, photo.jpg, depth.f32, exact). Installed from Chrome or Edge on a computer, double-click opens it in its own window (manifest file_handlers + launchQueue); Save and Ctrl+S write back to the same file, with a warning when the file changed elsewhere or changes are unsaved. My projects links to files instead of keeping second copies; projects saved in the browser still open and become a file on their first save. Install Photo3D button. iPhone, iPad, Safari, Firefox: Open a project file / Save as a file (no double-click or save-back there). Also fixed: starting a lighting stack kept the previous project open, so Save would have overwritten it. Help, 5 languages, guide · Data · L
### 0.9.1 · build 2026.12.13-1
- [x] P3D-040 · Copyright now reads "Software © 2026 Gaelstone. All rights reserved." in About (all 5 languages); LICENSE rewritten as a Gaelstone proprietary license modeled on restaurant-app's (Gaylan, 2026-12-13). Photo3D has no admin, staff, property or tenant pages · Docs · S
### 0.9.0 · build 2026.12.09-1
- [x] P3D-033 · Dithered 8-bit PNG (Floyd–Steinberg, on by default, Smooth 8-bit checkbox), 16-bit TIFF and color print PNG with print size; 3MF (zip, millimeters) and OBJ besides STL · Data · S
- [x] P3D-030 · Touch-up brushes (Raise, Lower, Smooth, Restore, size, strength, stroke undo), plus Undo/Redo for every slider, style, touch-up, shape, frame and text change · UI · L
- [x] P3D-031 · Shapes in the 3D files and Rotate 3D: flat, curved panel (30–240°), cylinder (lamp shade, Width = distance around), ball (moon lamp, light opening); outlines rectangle, rounded, oval/circle, heart, with SVG cut line; heightmaps stay flat · Data · M
- [x] P3D-032 · Frame (width, height, rounded edge) and one line of text (size, top/middle/bottom, raised/engraved, 3 fonts) · UI · M
- [x] P3D-034 · My projects in IndexedDB (photo, depth, faces, all settings, size; save, save as new, open, delete); photo Undo now 6 steps (3 on iPhone/iPad) · UI · M
- [x] P3D-035 · CNC G-code from the app: flat end mill roughing by levels with finish allowance, ball-nose zigzag finishing with stepover, time estimate, settings kept on device; GRBL-style millimeters · Data · L
- [x] P3D-036 · Crystal 3D photo: binary PLY point cloud following the relief, dot spacing, photo shading, 3 million point cap; Crystal machine profile · Data · M
- [x] P3D-037 · Lithophane extras: stand with slot, lamp base for the cylinder (LED tea light hole), ball stand, color print; Lithophane lamp machine profile · Data · M
- [x] P3D-038 · Smooth skin: MediaPipe Face Landmarker (tasks-vision 1.3.0, Apache-2.0; face_landmarker model card says Apache 2.0), whole photo plus 4 tiles for small faces, up to 8 faces; eyes, brows, nose and mouth kept sharp · Data · M
- [x] P3D-039 · Spanish, French, German and Portuguese for every screen (table in js/i18n-table.js, device language first, Language in the menu) and the whole Help guide (js/help-es/fr/de/pt.js). USER-GUIDE.md and the PDF stay English · i18n · M
### 0.8.0 · build 2026.12.08-5
- [x] P3D-029 · Buy me a coffee (Gaylan's donate handoff, 2026-12-08, same scheme as Dulypad BILL-039/043/051): cup link at the top of the menu and a button in About, opening Photo3D's Square link (DONATE_URL in js/config.js) in a new tab. Gentle asks taking turns: a card drifting along the bottom of the main screen (×, Don't ask again), or a wiggling DONATE cup right after a relief file is exported. Nothing for 3 days and 5 opens, then one ask per 2 weeks in total, none for 90 days after any donate tap, Don't ask again is for good. Counters only in localStorage p3d.coffee; nothing sent. English only (the app has no other language yet). Help topic added, Menu and Privacy topics updated · UI · S
### 0.7.1 · build 2026.12.08-4
- [x] P3D-028 · Support desk address moved: Gaylan renamed the Cloudflare workers.dev subdomain (2026-12-08), so the desk is now https://tipline-relay.vybeon.workers.dev/support (DESK_URL in js/config.js). The old michaelgaylan.workers.dev address errors, which broke Report a problem, My tickets and reply notifications · Bug · S
### 0.7.0 · build 2026.12.08-3
- [x] P3D-025 · Lighting stack (Gaylan, 2026-12-08): 3 to 8 photos from a steady phone with one light moved; photos lined up (coarse-to-fine shift on edges), light direction guessed from the light falloff and editable per photo, photometric stereo (Woodham) with shadows and shine left out, slopes reintegrated (DCT Poisson), near-light bowl removed (quadratic fit). Relief style switches to Classic for it. Help topic and troubleshooting added. Tested on a rendered coin stack · Data · L
### 0.6.0 · build 2026.12.08-2
- [x] P3D-024 · Sculpted relief style (Gaylan, 2026-12-08: close the gap with Vectric Aspire / Carveco). Gradient-domain bas-relief: depth edges snapped to the photo (guided filter), outline jumps cut to a low step, slopes log-compressed, fine and broad form boosted, edge-aware photo shading added, then reintegrated (DCT Poisson solve). No new model or download. Default style; Classic kept as a switch. New Outline height slider. Help topic updated · Data · M
- [x] P3D-027 · Share app in the menu (Gaylan, 2026-12-08): the phone's share sheet with the app's public link, or Copy link where sharing isn't available, with the link shown if copying is blocked. Help topic updated · UI · S
### 0.5.0 · build 2026.12.08-1
- [x] P3D-023 · Phone notifications when a ticket gets a reply (Gaylan, 2026-12-08), using Tallward's desk push (FORMAT.md TPL-149): Turn on notifications under My tickets, subscription sent with the device key, new subscription re-sent when the browser changes it, Turn off; sw.js shows "Reply to SUP-…" and tapping it opens that ticket. iPhone/iPad Safari not on the Home Screen gets the Add to Home Screen hint. Help topic updated. Tested with a stub desk and a real push event to the service worker · UI · M
### 0.4.0 · build 2026.12.07-2
- [x] P3D-021 · Support desk takes Photo3D tickets · Infra · S — done on Tallward's side (Tallward 0.32.0, TPL-138, tipline PR 57, 2026-12-07)
- [x] P3D-022 · Report a problem and My tickets on the support desk: each install signs with its own device key (no secret in the app), app tag `photo3d` on every call, ticket number, screenshot, My tickets from the desk with reply, close and reopen, the desk's "try later" (429) message shown, guide sent once per new version, Web3Forms email only when the desk can't be reached. Help topic updated. Tested against a stub desk · UI · M
### 0.3.0 · build 2026.12.07-1
- [x] P3D-019 · Help section: the user guide in the app (? at the top and Help in the menu), 13 topics, search, one topic open at a time; the same text makes USER-GUIDE.md and docs/Photo3D-User-Guide.pdf (tools/) · Docs · M
- [x] P3D-020 · Report a problem on its own screen (menu and Help), after SUPPORT-DESK-FOR-APPS.md: optional email for an answer, step, version, device and depth mode attached, card, bank and SSN numbers blanked, Copy report text fallback. Support desk client built (create, screenshot, My tickets, reply, close, guide upload) and tested against a stub desk; off until P3D-021, sends by Web3Forms until then · UI · M
### 0.2.0 · build 2026.11.28-5
- [x] P3D-016 · About section in the menu: version and build, privacy, model and library credits, © 2026 VYBEON · UI · S
- [x] P3D-017 · Liquid glass buttons and a sliding glass bubble on the view and dock switches, after VYBEON Make's tab bar · UI · M
- [x] P3D-015 · Screen themes: VYBEON, Blush, Mocha, Coastal, Linen, Midnight, Rosewood, Forest (VYBEON swatch colors, same set as VYBEON Make) · UI · M
- [x] P3D-010 · Dockable controls: left, right or bottom of the picture (header buttons and menu); phones held upright keep the picture on top · UI · M
- [x] P3D-009 · Clean up button: dust and specks, even light, levels, with a strength slider and Undo · UI · M
- [x] P3D-006 · Crop before depth, with Undo (AI background cut-out split out as P3D-018) · UI · M
- [x] P3D-005 · Rotate 3D view (three.js, loaded on first use, kept offline afterwards; smaller mesh on iPhone, freed when you leave the view) · UI · M
- [x] P3D-007 · Machine and material profiles (diode, CO2, fiber, CNC, fine CNC, lithophane, relief print) and a calibration test card · Data · L
- [x] P3D-008 · Extra detail: AI depth on the whole photo plus 2 × 2 overlapping parts, merged · Data · M

### 0.1.4 · build 2026.11.28-4
- [x] P3D-002 · Report a problem sends via Web3Forms (key from Gaylan) · Infra · S

### 0.1.3 · build 2026.11.28-3
- [x] P3D-003 · Try AI depth on iPhone · Safety · S — confirmed working by Gaylan 2026-11-28
- [x] P3D-014 · Update notice stays until Update now or Later is tapped; Install the update in the menu; checks for updates when the app is reopened · UI · S
- [x] P3D-013 · iPhone still reloaded after AI depth: the model now runs in a Web Worker that is closed after each run, so all its memory is freed; photo kept at 1600 px on iOS · Bug · M

### 0.1.2 · build 2026.11.28-2
- [x] P3D-012 · iPhone: moving the sliders after AI depth sent the app back to the start (memory). Model unloaded after use on iOS, smaller cached preview, throttled redraws, session restored after a reload · Bug · M

### 0.1.1 · build 2026.11.28-1
- [x] P3D-011 · iPhone: AI depth sent the app back to the start screen (Safari memory limit). Lighter iOS mode, photo restored after a crash, Quick fallback · Bug · M

### 0.1.0 · build 2026.11.27-1
- [x] P3D-001 · Turn on GitHub Pages · Infra · S — live at https://michaelgaylan.github.io/Photo3D/
- [x] P3D-000 · First version: photo in, AI depth on device (WebGPU/WASM), Quick depth, relief sliders, 3D-look preview, 16-bit PNG, 8-bit PNG and STL export, installable PWA with offline support and updates, Report a problem (copy text until the key is set)

## ⚪ Dropped
