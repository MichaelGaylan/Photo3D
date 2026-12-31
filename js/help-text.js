// Help (P3D-019): the user guide, shown in the app (Help, ? in the header) and
// copied to USER-GUIDE.md and docs/Photo3D-User-Guide.pdf by tools/. The same
// text is sent to the support desk so its assistant answers from it (P3D-020).
// Every change to a screen, button, box title or setting updates its topic here,
// checked against the code, then: node tools/make-user-guide-md.mjs and
// node tools/make-user-guide-pdf.mjs.
//
// Each topic: id, title, lines. A line is a paragraph, or "- " for a bullet,
// or "1. " for a numbered step. **bold** works inside a line.

export const TOPICS = [
  { id: 'start', title: 'Getting started', lines: [
    'Photo3D turns a photo into a 3D relief you can carve or engrave: a heightmap picture for laser engravers and CNC routers, or an STL model for CAM software and 3D printers.',
    'It works in four steps, top to bottom:',
    '1. **Photo**: take or choose a photo, then Clean up or Crop it if you like.',
    '2. **Depth**: tap **Make relief** to work out how near or far each part of the photo is.',
    '3. **Adjust**: shape the relief with the sliders while you watch the picture.',
    '4. **Size and export**: pick your machine, set the size and download the file.',
    'Your photos never leave your device. Everything runs on your phone, tablet or computer.',
  ] },
  { id: 'install', title: 'Install the app', lines: [
    'Photo3D is a web app you can keep on your home screen like any other app. It then opens full screen and works offline.',
    '- **iPhone and iPad**: open the site in Safari, tap the Share button, then **Add to Home Screen**.',
    '- **Android**: open the site in Chrome, tap the ⋮ menu, then **Install app** (or **Add to Home screen**).',
    '- **Mac and Windows**: open the site in Chrome or Edge and click the install icon at the right end of the address bar, or ⋮ → **Install Photo3D**.',
  ] },
  { id: 'photo', title: '1 · Photo', lines: [
    'Tap **Take photo** to use the camera, or **Choose photo** to pick one you already have.',
    'Faces, pets and objects work best: even light, a plain background, and the subject filling most of the picture. Strong shadows and busy backgrounds carve as bumps.',
    'The photo is kept at up to 2048 pixels on its longest side (1600 on iPhone and iPad, to save memory). That is plenty for engraving.',
  ] },
  { id: 'cleanup', title: 'Clean up, Crop and Undo', lines: [
    'These appear once you have a photo.',
    '- **Clean up** removes dust and specks, evens out uneven light and stretches flat, gray levels. Set how strong it is with **Cleanup strength** before you tap it.',
    '- **Crop** puts a box over the photo. Drag the corners or the box, then tap **Apply crop** (or **Cancel**). Crop out anything you don\'t want carved.',
    '- **Undo** takes back the last Clean up or Crop. Tap it again to go further back: up to 6 steps (3 on iPhone and iPad, to save memory).',
    'After a Clean up or Crop, tap **Make relief** again, because the old depth no longer fits the photo.',
  ] },
  { id: 'depth', title: '2 · Depth: AI depth, Quick and Extra detail', lines: [
    'Pick how the depth is worked out, then tap **Make relief**.',
    '- **AI depth** uses an AI model on your device to judge what is near and far. It gives the best reliefs. The first time it downloads the model (about 27 to 50 MB), then it is kept for next time and works offline. It takes about 10 to 20 seconds on a phone.',
    '- **Extra detail** (with AI depth) also looks at the photo in 4 overlapping parts and blends them, for sharper detail. It is about 5 times slower.',
    '- **Quick** needs no download and is instant, but softer: it treats brighter parts as higher. Good for logos, text and flat artwork.',
    'If the page closed while AI depth was running (this can happen on older iPhones), Photo3D brings your photo back and switches to a lighter mode or to Quick.',
  ] },
  { id: 'stack', title: 'Lighting stack: several photos, light moved', lines: [
    'For coins, medals, carvings, embossed leather, leaves and fabric, a lighting stack gives much crisper and truer detail than one photo. Instead of guessing the depth, Photo3D measures the slope of the surface from how its shading changes as the light moves.',
    '- Put the phone on a stand or a stack of books, pointing down at the object, so it does not move between shots.',
    '- Use one light: a phone torch, a desk lamp or a window with the curtains half shut. Dim other lights.',
    '- Take 3 to 6 photos, moving only the light: left, top, right, bottom (and the corners for 5 or 6). Keep the light at about the same height, a little above the object, not straight overhead.',
    '- In 1 · Photo tap **Lighting stack** and choose all the photos at once.',
    'Photo3D lines the photos up and guesses where the light was in each. Under 2 · Depth, check the direction under each photo and fix any that are wrong, then tap **Make relief**. The relief style switches to **Classic**, which keeps the stack\'s fine detail best.',
    'Shiny metal works, but very glossy spots and deep shadows carry no information, so a slightly matte object gives the best result. Clean up and Crop set the stack aside, because an edited photo no longer lines up with the others.',
  ] },
  { id: 'adjust', title: '3 · Adjust: relief style and the sliders', lines: [
    'Pick a relief style first:',
    '- **Sculpted** (the default) works the way relief software such as Vectric Aspire and Carveco builds a bas-relief. The outlines of the subject become low steps instead of deep trenches, the edges of the depth line up with the edges in the photo, and fine shapes and texture stand out. Best for people, pets, animals, objects and carvings.',
    '- **Classic** is the relief from earlier versions. It can keep thin structures such as towers, fences and lattices taller, so try both on those photos.',
    'Then the sliders:',
    '- **Detail**: flattens big jumps in depth and brings out small shapes, like a carved bas-relief. Higher shows more fine detail. In Sculpted it also rounds the larger forms.',
    '- **Photo texture**: mixes in fine texture from the photo itself, such as hair, fabric or wood grain.',
    '- **Outline height** (Sculpted only): how tall the step at the outline of the subject stays. Low gives a flat, coin-like relief; high stands the subject further out from the background.',
    '- **Smoothing**: softens the surface. Raise it if the relief looks grainy or noisy.',
    '- **Contrast**: below the middle lifts the low parts, above the middle pushes them down.',
    '- **Remove background**: cuts the farthest parts down to the lowest level, so the background carves flat.',
    '- **Invert (lithophane or mold)**: swaps high and low. Use it for lithophanes and for molds.',
    '- **Smooth skin**: finds the faces in the photo and smooths the skin, while eyes, brows, nose and mouth stay sharp. The first time it downloads a face finder (about 20 MB), then works offline. It finds up to 8 faces, including smaller ones in group photos.',
    'The picture updates as you move a slider.',
    '**↶ Undo** and **↷ Redo** at the top of 3 · Adjust step back and forward through your changes to the sliders, the relief style, touch-ups, shape, frame and text.',
  ] },
  { id: 'touchup', title: 'Touch up: paint on the relief', lines: [
    'Touch up fixes one spot by hand, such as a nose that came out flat, a lumpy background or a dent in a cheek.',
    '1. In 3 · Adjust tap **Touch up**. A brush bar shows under the picture.',
    '2. Pick a brush: **Raise** builds the spot up, **Lower** carves it down, **Smooth** softens it, **Restore** takes earlier touch-ups away where you paint.',
    '3. Set **Brush size** and **Strength**. A ring on the picture shows the brush size.',
    '4. Paint on the picture with a finger or the mouse. Paint over the same spot again for more.',
    'Tap **Undo** in the brush bar to take back the last stroke, and **Done** when you finish. **Clear touch-ups** removes them all. Touch-ups stay put when you move the sliders, change the size or export. A new photo, Clean up or Crop clears them, because they no longer line up.',
  ] },
  { id: 'shape', title: 'Shape, frame and text', lines: [
    '**Shape** turns the relief into more than a flat plaque. The heightmap files (PNG and TIFF) always stay flat for lasers, rotary attachments and CNC; the shape goes into the STL, 3MF and OBJ files and shows in Rotate 3D.',
    '- **Flat**: a plaque, coaster, sign or flat lithophane.',
    '- **Curved panel**: bent around an arc, like a curved lithophane. **Curve** sets how far it bends, from 30 to 240 degrees.',
    '- **Cylinder (lamp shade)**: the photo wraps once around a tube. The **Width** is the distance around it, so a 250 mm width makes a tube about 80 mm across. Turn on Invert for a lamp shade.',
    '- **Ball (moon lamp)**: the photo wraps around a ball with an opening at the bottom for the light and a small one at the top. The Width is the distance around it. The photo is stretched to cover the ball.',
    '**Outline** (flat only) cuts the piece to a **Rectangle**, **Rounded corners**, an **Oval or circle** (a circle when the photo is square; Crop it square first) or a **Heart**. Outside the outline is dimmed in the picture: it is cut away in the 3D files, sits at the lowest level in the 16-bit heightmaps, and is see-through in the 8-bit PNG so laser software skips it. **Cut line (SVG)** in 4 · Size and export downloads the outline at its real size, for cutting the piece out with a laser or a CNC profile pass.',
    '**Frame**: **Frame width** puts a raised frame just inside the edge (0 for none). **Frame height** sets how tall it stands, as a share of the relief depth. **Rounded frame edge** gives it a soft, beaded top; turn it off for a flat, square frame.',
    '**Text**: type one line, such as a name and a date. Set **Letter height** in millimeters, **Place** it at the bottom, top or middle, make it **Raised** (to the top of the relief) or **Engraved** (cut to the bottom), and pick a **Font**. Long text is squeezed to fit the width. Text sits inside a heart or oval outline.',
  ] },
  { id: 'views', title: 'The picture: 3D look, Rotate 3D, Heightmap, Photo', lines: [
    'The buttons under the picture change what it shows:',
    '- **3D look**: the relief lit from the side, the closest to how the finished piece will look.',
    '- **Rotate 3D**: a 3D model you can turn, in the shape you picked (flat, curved, cylinder or ball). Drag to turn, pinch or scroll to zoom, double-tap to reset. It needs a connection the first time you open it.',
    '- **Heightmap**: the gray picture your machine gets. White is highest, black is lowest (deepest).',
    '- **Photo**: your photo.',
  ] },
  { id: 'export', title: '4 · Size and export', lines: [
    '**Machine** fills in starting values for your kind of machine and material and highlights the export that suits it: diode laser, CO2 laser, fiber laser, CNC router, fine-detail CNC, 3D printer lithophane, lithophane lamp (cylinder), relief plaque or crystal inner engraving. A tip for that machine shows below it. Pick **Custom** to keep your own numbers.',
    '- **Width (mm)**: how wide the finished piece is. The height follows the photo.',
    '- **Relief depth (mm)**: how deep the carving goes, from highest to lowest.',
    '- **Base (mm)**: a solid back under the relief (3D files only). For a cylinder or ball it is the wall thickness, at least 0.6 mm.',
    '- **Resolution (px/mm)**: pixels per millimeter in the heightmap. 10 is right for most lasers and routers.',
    'Then download:',
    '- **Heightmap PNG (16-bit)**: smooth slopes for CNC software (Vectric, Carveco, Fusion) and LightBurn 3D Slice.',
    '- **PNG (8-bit, LightBurn)**: for laser software that reads ordinary images. In LightBurn use Grayscale mode. With **Smooth 8-bit (dither)** on, the 256 gray levels are blended with a fine dot pattern, so smooth slopes don\'t carve as visible steps (banding). Turn it off for the plain 8-bit file.',
    '- **TIFF (16-bit)**: the same as the 16-bit PNG, for software that prefers TIFF.',
    '- **STL (3D model)**: a solid model for CAM software and 3D printers.',
    '- **3MF**: the same model in the 3MF format, which slicers (PrusaSlicer, Bambu Studio, Cura, OrcaSlicer) open in millimeters with no scaling.',
    '- **OBJ**: the same model for 3D software such as Blender.',
    '- **Cut line (SVG)**: shows when the outline is not a rectangle (see Shape, frame and text).',
    'All the image files carry their print size, so they open at the right size in LightBurn and CNC software. Big 3D files take a few seconds; "Making the file…" shows meanwhile.',
    '**Save project** saves your work as one project file, or updates it if it already has one (see My projects).',
    '**Send to Miniatures** shows only when Photo3D is open inside the Miniatures app. It puts the 8-bit picture straight on your design at the Width you set, with nothing to download. My projects there is a separate list from the one in Photo3D by itself.',
  ] },
  { id: 'extras', title: 'Lithophane extras', lines: [
    'Under 4 · Size and export, open **Lithophane extras**:',
    '- **Stand (STL)**, for a flat piece: a base with a slot that holds it upright. The slot fits the Base plus the Relief depth, with a little room.',
    '- **Lamp base (STL)**, for a cylinder: a round base the lamp shade sits in, with a hole in the middle for an LED tea light.',
    '- **Ball stand (STL)**, for a ball: a ring the ball rests on, with a hole for the light.',
    '- **Color print (PNG)**: your photo at the piece\'s exact size (about 300 dpi). Print it on thin paper or film and place it behind the lithophane, print side toward it, for a color lithophane.',
    'Use LED lights only: they stay cool. Print lithophanes in white PLA at 100% infill.',
  ] },
  { id: 'crystal', title: 'Crystal 3D photo (inner engraving)', lines: [
    'Subsurface lasers, such as xTool\'s inner engraving, mark tiny white points inside a block of glass or crystal. Under 4 · Size and export, open **Crystal 3D photo** and tap **Crystal point cloud (PLY)**.',
    '- The points follow the shape of the relief, so the picture has real depth when you turn the block.',
    '- **Width** sets the size, and **Relief depth** is how deep the picture goes inside the glass. 5 to 20 mm suits most cubes; leave a few millimeters of glass all round.',
    '- **Dot spacing** is the distance between points. Smaller is denser and brighter but takes longer to engrave. 0.1 mm is a good start. If a file would be very large (over 3 million points), Photo3D widens the spacing and says so.',
    '- **Photo shading** puts more points where the photo is bright, so the photo shows from the front. Turn it off for an evenly filled surface.',
    'The **Crystal · inner engraving** machine profile sets a good starting size. Open the PLY in your laser\'s software and place it inside the block.',
  ] },
  { id: 'gcode', title: 'CNC G-code', lines: [
    'Photo3D can write the toolpaths for a CNC router itself, so you don\'t need CAM software for a relief. Under 4 · Size and export, open **CNC G-code**.',
    '- **Roughing pass**: a flat end mill clears most of the wood, level by level (**Step down** each time), leaving **Leave for finish** millimeters on the surface.',
    '- **Finishing pass**: a ball nose goes back and forth along X and carves the final surface. **Stepover** is how far apart the passes are, as a share of the ball\'s diameter: 8 to 10% gives a smooth finish, 15 to 20% is faster.',
    '- Set the tool sizes, **Feed**, **Plunge**, **Spindle** speed and **Safe Z** for your machine and wood. They are kept on this device.',
    'Before you run them: put X0 Y0 at the lower-left corner of the piece and Z0 on the top of the stock. The relief is cut from Z0 down to minus the Relief depth. Run the roughing file with the end mill, change to the ball nose, zero Z again on the stock top, then run the finishing file. Each file says its tool, size and estimated time at the top.',
    'The files are plain G-code in millimeters for GRBL, Carbide Motion, Universal Gcode Sender, Mach3/4 and LinuxCNC. Always check the toolpath in your sender\'s preview first, and stay with the machine. A heart or oval outline is carved down to the lowest level around the shape; cut the piece out with your own profile toolpath, or use the Cut line (SVG).',
  ] },
  { id: 'testcard', title: 'Test card', lines: [
    'Before a real piece, tap **Download test card** and run it on scrap of the same material. It has ten depth steps, a smooth ramp, fine rings and thin lines, so you can see how deep each gray carves and how much detail your machine holds.',
    'It uses the size and export set above. Change your power, speed or passes until the steps look even, then make the real piece with the same settings.',
  ] },
  { id: 'projects', title: 'My projects', lines: [
    'A project is one file with everything in it: the photo, its depth, the faces found, every slider, touch-up, shape, frame and text setting, and the size. Its name ends in **.photo3d**. Come back to a piece later, or make it again in another size.',
    '- **Computer (Windows, Mac, Linux or Chromebook) with Chrome or Edge**: install Photo3D once (**Install Photo3D** in the menu, or see Install the app). After that, double-click a project file and Photo3D opens with that work loaded. The first time, the browser may ask if Photo3D may open these files: choose **Allow**.',
    '- **Save project** (in 4 · Size and export) or **Ctrl+S** (**Cmd+S** on a Mac) saves. The first time you choose the folder and the name; after that, Save updates that same file and never makes another copy. The browser may ask once if Photo3D may save changes to the file: say yes.',
    '- **My projects** (in 1 · Photo and in the menu) lists your recent project files. **Open** carries on where you left off, **Open a project file** finds one that is not in the list, and **Save as a new file** makes a separate copy on purpose. **Remove from list** only takes a file off the list; the file itself stays where it is.',
    '- **Android with Chrome**: double-click does not exist there. Use **Open a project file** in My projects. Save updates the same file.',
    '- **iPhone, iPad, Safari and Firefox**: these can\'t open a project by tapping the file, and can\'t update a file in place. **Save** keeps the project inside the app. **Save as a file** makes the project file: on iPhone and iPad choose **Save to Files**, and pick the same folder and name to replace the older one. **Open a project file** opens one.',
    'Projects you saved before version 0.10.0 are still in My projects, marked **Inside the app, not a file yet**. Open one and tap **Save project** to turn it into a file. **Delete** on one of these asks once more (**Delete?**) before it removes it for good.',
    'Project files are yours: back them up, move them or send them like any other file. Nothing is uploaded. Clearing the app\'s data empties the list and removes projects still kept inside the app, but never your files.',
  ] },
  { id: 'menu', title: 'Menu: share, themes, controls position, What\'s new', lines: [
    'Tap **☰** at the top right for the menu.',
    '- **Buy me a coffee**, at the top, opens a page where you can tip the developer (see Buy me a coffee).',
    '- **Share app** sends a link to Photo3D by message, email or any app on your device. Where sharing isn\'t available (some computers), it copies the link so you can paste it.',
    '- **My projects** opens your saved projects.',
    '- **Install Photo3D** shows in the menu on a computer or Android phone when the browser can install the app. It puts Photo3D on the device with its own icon.',
    '- **Language** switches the app between English, Español, Français, Deutsch and Português. The first time, Photo3D picks your device\'s language if it has it.',
    '- **Theme** changes the app\'s colors.',
    '- **Controls position** puts the controls to the left, right or below the picture on a tablet or computer. The ◧ ⬓ ◨ buttons at the top do the same. On a phone held upright the controls always sit below the picture.',
    '- **What\'s new** lists the changes in each version.',
    '- **About** shows the version and build, privacy, credits, and a Buy me a coffee button.',
  ] },
  { id: 'updates', title: 'Updates and offline', lines: [
    'When a new version is ready, a bar says **An update is ready**. Tap **Update now**, or **Later** to finish what you are doing. After Later, the menu keeps an **Install the update** button.',
    'Once the app and the AI model have loaded once, Photo3D works without a connection.',
  ] },
  { id: 'report', title: 'Report a problem and My tickets', lines: [
    'Tap **Report a problem** in the menu (☰) or at the bottom of Help. It goes to the Photo3D support desk.',
    '1. Write what went wrong or what you need.',
    '2. Add your email if you want answers by email too.',
    '3. Tap **Add screenshot** to attach one picture of the problem, if it helps (**Remove** takes it off).',
    '4. Tap **Send**. The app adds its version, the step you were on, your device and the depth mode, so you don\'t have to.',
    'You get a ticket number, like SUP-0012. Sometimes an answer comes right away; otherwise a person replies.',
    '**My tickets**, below the form, lists the reports sent from this device with their status: New, Answered, Waiting on a person or Closed. Tap one to read the answers, **Send reply**, **Close ticket** when it is sorted, or **Reopen** it. My tickets belongs to this device and browser: on another device, or after clearing the app\'s data, the list starts empty, but email replies still reach you.',
    '**Notifications**: under My tickets, tap **Turn on notifications** and allow them, and this device shows a notification whenever someone replies to one of your tickets. Tap the notification to open that ticket. **Turn off** stops them. The notification only says a reply came; the reply itself shows in My tickets.',
    'On iPhone and iPad (iOS 16.4 or later), notifications only work when Photo3D is opened from the Home Screen: in Safari tap Share, then **Add to Home Screen**, and open it from there. If you blocked notifications, allow them again in Settings → Notifications → Photo3D (or your browser\'s site settings).',
    'Never type card, bank or Social Security numbers; the app blanks long numbers before sending anyway. Your photo is not sent, only a screenshot you add.',
    'You can send up to 5 reports an hour. If the desk says to try later, wait a while.',
    'If the desk can\'t be reached, the report goes by email instead (without the screenshot). If that fails too, the report text is copied so you can paste it into an email. **Copy report text** does the same at any time.',
  ] },
  { id: 'trouble', title: 'Troubleshooting', lines: [
    '- **AI depth fails or the page closes**: try **Quick**, or turn off Extra detail. Close other apps and tabs first on an older phone.',
    '- **The first AI depth is stuck downloading**: it needs a connection for about 27 to 50 MB the first time. Try again on Wi-Fi.',
    '- **The relief looks noisy**: raise **Smoothing**, lower **Photo texture**, or tap **Clean up** on the photo.',
    '- **A lighting stack looks tilted, bumpy or inside out**: a light direction is probably set wrong under 2 · Depth. Fix it and tap Make relief again.',
    '- **Thin parts (towers, fences, lattices) look flat**: switch the relief style to **Classic**, or raise **Outline height**.',
    '- **The background carves as bumps**: raise **Remove background**, or **Crop** it out.',
    '- **Carving is too deep or too shallow**: change **Relief depth**, and run the **Test card** to match your machine.',
    '- **Rotate 3D stays blank**: it needs a connection the first time you open it.',
    '- **Smooth skin does nothing**: it says whether it found a face under the slider. Faces turned far away, very small or hidden are missed; Crop closer to the faces and try again.',
    '- **A 3D file is very big**: shaped and cut-out models have two full surfaces. Lower the Resolution, or use 3MF, which is compressed.',
    '- **The G-code cuts in the air or too deep**: check that Z0 is on the top of the stock and X0 Y0 at the lower-left corner, and that the tool sizes match your bits.',
    'Still stuck? Use **Report a problem**.',
  ] },
  { id: 'coffee', title: 'Buy me a coffee', lines: [
    'Photo3D is free, with no ads. If it helps you and you\'d like to say thanks, tap **Buy me a coffee** at the top of the menu (☰), or the button under **About** in the menu. It opens a Square payment page in a new tab.',
    'Photo3D asks gently at most once every two weeks, and never in your first few days. The ask takes turns: one time a small card drifts slowly along the bottom of the screen, the next time a little **Donate** coffee cup pops up and wiggles for a few seconds right after you export a relief, then goes away by itself.',
    'On the card, tap **×** to close it for now, or **Don\'t ask again** to stop both for good on this device. After you tap any coffee link, Photo3D doesn\'t ask again for about three months. The link at the top of the menu always stays.',
    'The reminder counts are kept only on this device. Nothing about them is sent anywhere.',
  ] },
  { id: 'privacy', title: 'Privacy', lines: [
    'Your photos never leave your device. The app goes online only to download the AI model, the 3D viewer and the face finder the first time, and to send a report when you tap Send. Saved projects stay on this device. A report carries what you typed, your email and screenshot if you added them, the app version, the step you were on and your device type. It goes to the Photo3D support desk, which is run by the app\'s maker. **Buy me a coffee** opens Square\'s payment page in a new tab; Photo3D itself sends nothing.',
  ] },
];

// The whole guide as Markdown (USER-GUIDE.md and the support desk's guide).
export function guideMarkdown(version) {
  const out = ['# Photo3D user guide', '', `Version ${version}.`, ''];
  for (const t of TOPICS) {
    out.push(`## ${t.title}`, '');
    let inList = false;
    for (const l of t.lines) {
      const li = /^(- |\d+\. )/.test(l);
      if (!li && inList) out.push('');
      out.push(l);
      if (!li) out.push('');
      inList = li;
    }
    if (inList) out.push('');
  }
  return out.join('\n');
}
