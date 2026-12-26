# Photo3D

Turn a photo into a 3D relief for laser engravers and CNC machines. It is an installable web app (PWA) for iPhone, iPad, Android, Mac and Windows: open the site, then **Add to Home Screen** (iPhone/iPad, Safari share menu) or **Install app** (Chrome/Edge on Android and computers).

No build step: plain HTML, CSS and JavaScript modules, served as static files (GitHub Pages works as-is).

## How it works
1. **Photo**: take one or pick one. It is scaled to 2048 px (1600 px on iPhone/iPad) and never leaves the device. **Clean up** (dust and specks, uneven light, flat levels) and **Crop** can be undone up to 6 steps (3 on iPhone/iPad).
2. **Depth**: *AI depth* runs [Depth Anything V2 Small](https://github.com/DepthAnything/Depth-Anything-V2) (Apache-2.0) in the browser with [transformers.js](https://github.com/huggingface/transformers.js), on the GPU (WebGPU) when the device has it, else on the CPU (WebAssembly). The model (~27 MB CPU / ~50 MB GPU) downloads from Hugging Face the first time and is cached. *Extra detail* also runs the model on 2 × 2 overlapping parts of the photo and merges them (each part is matched to the whole-photo depth, so they can't drift apart). *Quick* needs no download and makes a softer, brightness-based relief.
3. **Adjust**: relief style (Sculpted or Classic), detail, photo texture, outline height, smoothing, contrast, background removal, invert, and Smooth skin (faces found with [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), Apache-2.0, loaded on first use). Touch-up brushes (raise, lower, smooth, restore), Undo/Redo for every change, shapes (flat, curved panel, cylinder, ball), outlines (rounded, oval, heart), frame and one line of text. Previews as a lit 3D look, a 3D model you can turn ([three.js](https://threejs.org), loaded from jsDelivr on first use), the raw heightmap, or the photo.
4. **Export**: pick a machine profile (diode, CO2, fiber, CNC, lithophane, relief print) for starting values, and download a calibration test card. 16-bit grayscale PNG and TIFF (with print size set), dithered 8-bit PNG for laser software such as LightBurn, watertight STL, 3MF and OBJ in the chosen shape, an SVG cut line, lithophane stand / lamp base / color print, a PLY point cloud for crystal inner engraving, and CNC G-code (roughing and ball-nose finishing). Each project is one `.photo3d` file (photo, depth, settings): double-click opens it in the installed app (Chrome or Edge on a computer) and Save writes back to the same file; Safari and Firefox keep projects in the app and open/save files by hand.

Languages: English, Spanish, French, German, Portuguese. Screens translate from `js/i18n-table.js`; Help has one file per language.

Why these choices: see the research doc "Choosing an AI Depth Model for the Photo-to-3D Engraving App".

## Layout
- `index.html`, `css/app.css`: the app and its look
- `js/config.js`: version, build, What's new, Report a problem key, depth model id
- `js/depth.js`: AI and Quick depth
- `js/relief.js`: depth map → heightmap (normalize, smoothing, detail, texture, background, contrast) and the previews
- `js/export.js`: 16-bit PNG, dithered 8-bit PNG, 16-bit TIFF, color print PNG
- `js/mesh.js`: STL / 3MF / OBJ meshes for every shape, stand, lamp base, ball stand
- `js/finish.js`: touch-ups, outline mask, frame, text, skin smoothing; `js/face.js`: face finder (MediaPipe, from jsDelivr and Google's model storage on first use)
- `js/crystal.js`: PLY point cloud; `js/gcode.js`: CNC G-code; `js/projects.js`: My projects list (IndexedDB: links to files, and projects kept inside the app); `js/projectfile.js`: the `.photo3d` file format (a zip: project.json, photo.jpg, depth.f32), open and save
- `js/i18n.js`, `js/i18n-table.js`: languages for the screens (every new English text on screen needs a row)
- `js/cleanup.js`: photo cleanup; `js/view3d.js`: rotatable 3D view; `js/profiles.js`: machine profiles and test card; `js/theme.js`: screen themes
- `js/app.js`: the screens, crop, docking, menu, About, updates
- `js/help-text.js`, `js/help.js`: Help, the in-app user guide (the English source of the guide text); `js/help-es.js`, `help-fr.js`, `help-de.js`, `help-pt.js`: the same topics translated (change them with the English)
- `js/support.js`: Report a problem and My tickets on Gaylan's shared support desk on Tallward's relay (tipline repo, `SUPPORT-DESK-FOR-APPS.md` and `FORMAT.md` → Support desk → Personal apps), signed with a per-install device key; Web3Forms email only when the desk can't be reached
- `tools/make-user-guide-md.mjs`, `tools/make-user-guide-pdf.mjs`: `USER-GUIDE.md` and `docs/Photo3D-User-Guide.pdf` from the Help text (the PDF needs Playwright)
- transformers.js 4.3.2 and its WebAssembly runtime load from jsDelivr on first AI use (pinned in `js/depth.js`)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and install
- `TODO.md`: the build lists

## Releasing
Bump `VERSION` and `BUILD` in `js/config.js`, add a line to `WHATS_NEW`, and bump `CACHE` in `sw.js` (add any new file to its list). If a screen, button, box title or setting changed, update its Help topic in `js/help-text.js` (checked against the code) and in the four translated help files, add rows to `js/i18n-table.js` for any new on-screen text, then run `node tools/make-user-guide-md.mjs` and `node tools/make-user-guide-pdf.mjs`. Installed apps then show "An update is ready".

## Run locally
`python3 -m http.server` in this folder, then open http://localhost:8000.
