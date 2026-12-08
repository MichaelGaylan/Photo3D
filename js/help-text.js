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
    '- **Undo** takes back the last Clean up or Crop. There is one step of Undo.',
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
    'The picture updates as you move a slider.',
  ] },
  { id: 'views', title: 'The picture: 3D look, Rotate 3D, Heightmap, Photo', lines: [
    'The buttons under the picture change what it shows:',
    '- **3D look**: the relief lit from the side, the closest to how the finished piece will look.',
    '- **Rotate 3D**: a 3D model you can turn. Drag to turn, pinch or scroll to zoom, double-tap to reset. It needs a connection the first time you open it.',
    '- **Heightmap**: the gray picture your machine gets. White is highest, black is lowest (deepest).',
    '- **Photo**: your photo.',
  ] },
  { id: 'export', title: '4 · Size and export', lines: [
    '**Machine** fills in starting values for your kind of machine and material and highlights the export that suits it: diode laser, CO2 laser, fiber laser, CNC router, fine-detail CNC, 3D printer lithophane or relief plaque. A tip for that machine shows below it. Pick **Custom** to keep your own numbers.',
    '- **Width (mm)**: how wide the finished piece is. The height follows the photo.',
    '- **Relief depth (mm)**: how deep the carving goes, from highest to lowest.',
    '- **Base (mm)**: a solid back under the relief (STL only).',
    '- **Resolution (px/mm)**: pixels per millimeter in the heightmap. 10 is right for most lasers and routers.',
    'Then download:',
    '- **Heightmap PNG (16-bit)**: smooth slopes for CNC software (Vectric, Carveco, Fusion) and LightBurn 3D Slice.',
    '- **PNG (8-bit, LightBurn)**: for laser software that reads ordinary images. In LightBurn use Grayscale mode.',
    '- **STL (3D model)**: a solid model for CAM software and 3D printers.',
  ] },
  { id: 'testcard', title: 'Test card', lines: [
    'Before a real piece, tap **Download test card** and run it on scrap of the same material. It has ten depth steps, a smooth ramp, fine rings and thin lines, so you can see how deep each gray carves and how much detail your machine holds.',
    'It uses the size and export set above. Change your power, speed or passes until the steps look even, then make the real piece with the same settings.',
  ] },
  { id: 'menu', title: 'Menu: share, themes, controls position, What\'s new', lines: [
    'Tap **☰** at the top right for the menu.',
    '- **Buy me a coffee**, at the top, opens a page where you can tip the developer (see Buy me a coffee).',
    '- **Share app** sends a link to Photo3D by message, email or any app on your device. Where sharing isn\'t available (some computers), it copies the link so you can paste it.',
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
    'Still stuck? Use **Report a problem**.',
  ] },
  { id: 'coffee', title: 'Buy me a coffee', lines: [
    'Photo3D is free, with no ads. If it helps you and you\'d like to say thanks, tap **Buy me a coffee** at the top of the menu (☰), or the button under **About** in the menu. It opens a Square payment page in a new tab.',
    'Photo3D asks gently at most once every two weeks, and never in your first few days. The ask takes turns: one time a small card drifts slowly along the bottom of the screen, the next time a little **Donate** coffee cup pops up and wiggles for a few seconds right after you export a relief, then goes away by itself.',
    'On the card, tap **×** to close it for now, or **Don\'t ask again** to stop both for good on this device. After you tap any coffee link, Photo3D doesn\'t ask again for about three months. The link at the top of the menu always stays.',
    'The reminder counts are kept only on this device. Nothing about them is sent anywhere.',
  ] },
  { id: 'privacy', title: 'Privacy', lines: [
    'Your photos never leave your device. The app goes online only to download the AI model and the 3D viewer the first time, and to send a report when you tap Send. A report carries what you typed, your email and screenshot if you added them, the app version, the step you were on and your device type. It goes to the Photo3D support desk, which is run by the app\'s maker. **Buy me a coffee** opens Square\'s payment page in a new tab; Photo3D itself sends nothing.',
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
